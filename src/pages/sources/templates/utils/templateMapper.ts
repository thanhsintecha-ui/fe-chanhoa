import type {
  TemplateResponse,
  TemplateUpsertRequest,
  TemplateZoneUpsertRequest,
} from "../../../../api/templateApi";
import type {
  TemplateFormData,
  TemplateLayer,
} from "../../../../types/template.types";
import type {
  SourceTemplate,
  StoredSourceTemplate,
} from "../types/sourceTemplate.types";

const GUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isGuid(value: unknown): value is string {
  return typeof value === "string" && GUID_REGEX.test(value);
}

/**
 * Chuyển đổi TemplateResponse từ API thành SourceTemplate cho bảng danh sách
 */
export function mapTemplateResponseToSourceTemplate(
  item: TemplateResponse,
): SourceTemplate {
  return {
    id: item.id,
    name: item.templateName,
    aspectRatio:
      item.width && item.height ? `${item.width} x ${item.height}` : "-",
    createdAt: item.createdAt,
    createdBy: item.createdByName || "Quản trị viên",
    usageStatus: "unused",
  };
}

/**
 * Chuyển đổi TemplateResponse từ API thành StoredSourceTemplate / TemplateFormData để nạp vào Form
 */
export function mapTemplateResponseToStoredSourceTemplate(
  item: TemplateResponse,
): StoredSourceTemplate {
  let layers: TemplateLayer[] = [];
  let duration = "00:00:00";

  if (item.layoutConfigJson) {
    try {
      const parsed = JSON.parse(item.layoutConfigJson);
      if (Array.isArray(parsed.layers)) {
        layers = parsed.layers;
      }
      if (typeof parsed.duration === "string") {
        duration = parsed.duration;
      }
    } catch {
      // Bỏ qua lỗi parse JSON nếu format cũ
    }
  }

  // Nếu trong layoutConfigJson không có layers nhưng có zones từ backend
  if (layers.length === 0 && item.zones && item.zones.length > 0) {
    layers = item.zones.map((zone, idx) => ({
      id: zone.id || `layer-${idx + 1}`,
      sourceId: "",
      x: zone.x,
      y: zone.y,
      width: Math.round(((item.width || 1920) * Number(zone.widthPercent)) / 100),
      height: Math.round(((item.height || 1080) * Number(zone.heightPercent)) / 100),
      zIndex: zone.zIndex ?? idx,
    }));
  }

  return {
    id: item.id,
    name: item.templateName,
    screenWidth: item.width || 1920,
    screenHeight: item.height || 1080,
    duration,
    layers,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt || item.createdAt,
    createdBy: item.createdByName || "Quản trị viên",
    usageStatus: "unused",
  };
}

/**
 * Chuyển đổi dữ liệu Form (TemplateFormData) thành TemplateUpsertRequest gửi lên backend
 */
export function mapFormDataToTemplateUpsertRequest(
  data: TemplateFormData,
  facilityId: string,
  organizationId?: string | null,
): TemplateUpsertRequest {
  const width = data.screenWidth || 1920;
  const height = data.screenHeight || 1080;

  const zones: TemplateZoneUpsertRequest[] = (data.layers || []).map(
    (layer, index) => {
      const wPercent = Math.min(
        100,
        Math.max(0.01, Number(((layer.width / width) * 100).toFixed(2))),
      );
      const hPercent = Math.min(
        100,
        Math.max(0.01, Number(((layer.height / height) * 100).toFixed(2))),
      );

      return {
        id: isGuid(layer.id) ? layer.id : undefined,
        zoneName: `Khu vực ${index + 1}`,
        x: Math.max(0, Math.round(layer.x)),
        y: Math.max(0, Math.round(layer.y)),
        widthPercent: wPercent,
        heightPercent: hPercent,
        zIndex: layer.zIndex ?? index,
        allowedMediaTypes: "Video,Audio,Image,URL",
      };
    },
  );

  return {
    organizationId: isGuid(organizationId) ? organizationId : null,
    facilityId,
    templateName: data.name.trim(),
    description: null,
    width,
    height,
    layoutConfigJson: JSON.stringify({
      duration: data.duration,
      layers: data.layers,
    }),
    isActive: true,
    zones,
  };
}

