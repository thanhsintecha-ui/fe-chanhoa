import type {
  TemplateResponse,
  TemplateUpsertRequest,
  TemplateZoneUpsertRequest,
} from "../api/templateApi";

import type { MediaApiItem } from "../api/mediaApi";
import type {
  TemplateFormData,
  TemplateLayer,
  TemplateSource,
  TemplateSourceType,
} from "../types/template.types";

const GUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

const MAX_INTEGER = 2147483647;

const DEFAULT_DURATION = "00:00:00";

const DEFAULT_ALLOWED_MEDIA_TYPES = "Video,Audio,Image,URL";

function isGuid(value: unknown): value is string {
  return (
    typeof value === "string" && GUID_REGEX.test(value) && value !== EMPTY_GUID
  );
}

interface TemplateLayoutConfig {
  duration?: string;
  layers?: TemplateLayer[];
}

// Đọc cấu hình bố cục đã lưu.
function parseLayoutConfig(
  layoutConfigJson?: string | null,
): TemplateLayoutConfig {
  if (!layoutConfigJson) {
    return {};
  }

  try {
    const parsed = JSON.parse(layoutConfigJson);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const layers = Array.isArray(parsed.layers)
      ? parsed.layers.filter(
          (layer: unknown) =>
            layer !== null &&
            typeof layer === "object" &&
            !Array.isArray(layer),
        )
      : [];

    return {
      duration:
        typeof parsed.duration === "string"
          ? parsed.duration
          : DEFAULT_DURATION,

      layers,
    };
  } catch {
    console.warn("Cấu hình bố cục bản mẫu không hợp lệ");

    return {};
  }
}

// Chuyển dữ liệu Backend thành dữ liệu Form.
export function mapTemplateResponseToFormData(
  item: TemplateResponse,
): TemplateFormData {
  const config = parseLayoutConfig(item.layoutConfigJson);

  const savedLayers = config.layers ?? [];

  const zones = [...(item.zones ?? [])].sort((a, b) => a.zIndex - b.zIndex);

  // Theo dõi các layer đã được ghép với zone.
  const usedLayerIndexes = new Set<number>();

  const matchedLayerIndexes = new Map<string, number>();

  // Ưu tiên đối chiếu chính xác bằng zoneId hoặc id.
  zones.forEach((zone) => {
    const index = savedLayers.findIndex(
      (layer, layerIndex) =>
        !usedLayerIndexes.has(layerIndex) &&
        (layer.zoneId === zone.id || layer.id === zone.id),
    );

    if (index >= 0) {
      matchedLayerIndexes.set(zone.id, index);
      usedLayerIndexes.add(index);
    }
  });

  // Đối chiếu theo thông số bố cục đối với zone mới.
  zones.forEach((zone) => {
    if (matchedLayerIndexes.has(zone.id)) {
      return;
    }

    const index = savedLayers.findIndex(
      (layer, layerIndex) =>
        !usedLayerIndexes.has(layerIndex) &&
        layer.zIndex === zone.zIndex &&
        Math.round(layer.x) === zone.x &&
        Math.round(layer.y) === zone.y &&
        Math.abs(Number(layer.width) - Number(zone.widthPercent)) < 0.001 &&
        Math.abs(Number(layer.height) - Number(zone.heightPercent)) < 0.001,
    );

    if (index >= 0) {
      matchedLayerIndexes.set(zone.id, index);
      usedLayerIndexes.add(index);
    }
  });

  // Tương thích với cấu hình bản mẫu cũ.
  zones.forEach((zone) => {
    if (matchedLayerIndexes.has(zone.id)) {
      return;
    }

    const candidates = savedLayers
      .map((layer, index) => ({
        layer,
        index,
      }))
      .filter(
        ({ layer, index }) =>
          !usedLayerIndexes.has(index) && layer.zIndex === zone.zIndex,
      );

    // Chỉ ghép khi xác định được duy nhất một layer.
    if (candidates.length === 1) {
      const index = candidates[0].index;

      matchedLayerIndexes.set(zone.id, index);
      usedLayerIndexes.add(index);
    }
  });

  const layers: TemplateLayer[] = zones.map((zone) => {
    const matchedIndex = matchedLayerIndexes.get(zone.id);

    const savedLayer =
      matchedIndex !== undefined ? savedLayers[matchedIndex] : undefined;

    return {
      id: zone.id,
      zoneId: zone.id,

      zoneName: zone.zoneName,

      allowedMediaTypes: zone.allowedMediaTypes || DEFAULT_ALLOWED_MEDIA_TYPES,

      sourceId:
        typeof savedLayer?.sourceId === "string" ? savedLayer.sourceId : "",

      x: zone.x,
      y: zone.y,

      width: Number(zone.widthPercent),
      height: Number(zone.heightPercent),

      zIndex: zone.zIndex,

      hasAudio: savedLayer?.hasAudio === true,
    };
  });

  return {
    name: item.templateName,

    screenWidth: item.width,
    screenHeight: item.height,

    duration: config.duration || DEFAULT_DURATION,

    description: item.description ?? null,

    isActive: item.isActive,

    layers,
  };
}

// Chuyển dữ liệu Form thành request gửi Backend.
export function mapFormDataToTemplateUpsertRequest(
  data: TemplateFormData,
  facilityId: string,
  organizationId: string,
): TemplateUpsertRequest {
  const name = data.name.trim();

  // Kiểm tra tên bản mẫu.
  if (!name || name.length > 255) {
    throw new Error("Tên bản mẫu bắt buộc và không vượt quá 255 ký tự");
  }

  // Kiểm tra cơ sở và tổ chức.
  if (!isGuid(facilityId) || !isGuid(organizationId)) {
    throw new Error("Thông tin cơ sở hoặc tổ chức không hợp lệ");
  }

  const width = Number(data.screenWidth);
  const height = Number(data.screenHeight);

  // Kiểm tra kích thước màn hình.
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    width > MAX_INTEGER ||
    height > MAX_INTEGER
  ) {
    throw new Error("Kích thước màn hình không hợp lệ");
  }

  const description = data.description ?? null;

  if (description !== null && description.length > 1000) {
    throw new Error("Mô tả bản mẫu không vượt quá 1000 ký tự");
  }

  const layers = data.layers ?? [];

  const usedZoneIds = new Set<string>();

  // Chuẩn hóa và kiểm tra dữ liệu từng layer.
  const normalizedLayers: TemplateLayer[] = layers.map((layer, index) => {
    const position = index + 1;

    const x = Math.round(layer.x);
    const y = Math.round(layer.y);

    const widthPercent = Number(Number(layer.width).toFixed(2));

    const heightPercent = Number(Number(layer.height).toFixed(2));

    // Kiểm tra vị trí và kích thước.
    if (
      ![x, y, widthPercent, heightPercent].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      x > MAX_INTEGER ||
      y > MAX_INTEGER ||
      widthPercent < 0.01 ||
      widthPercent > 100 ||
      heightPercent < 0.01 ||
      heightPercent > 100
    ) {
      throw new Error(
        `Vị trí hoặc kích thước khu vực ${position} không hợp lệ`,
      );
    }

    const layerWidthPx = (width * widthPercent) / 100;

    const layerHeightPx = (height * heightPercent) / 100;

    // Không cho phép layer vượt khỏi màn hình.
    if (x + layerWidthPx > width + 0.5 || y + layerHeightPx > height + 0.5) {
      throw new Error(`Khu vực ${position} vượt quá kích thước màn hình`);
    }

    // Kiểm tra z-index.
    if (
      !Number.isInteger(layer.zIndex) ||
      layer.zIndex < 0 ||
      layer.zIndex > MAX_INTEGER
    ) {
      throw new Error(`Z-index của khu vực ${position} không hợp lệ`);
    }

    // Kiểm tra Media ID nếu vùng đã có Media.
    const sourceId = layer.sourceId || "";

    if (sourceId && !isGuid(sourceId)) {
      throw new Error(`Nguồn thông tin của khu vực ${position} không hợp lệ`);
    }

    // Giữ zoneId đối với vùng đã tồn tại.
    const zoneId = isGuid(layer.zoneId) ? layer.zoneId : undefined;

    if (zoneId) {
      const normalizedZoneId = zoneId.toLowerCase();

      if (usedZoneIds.has(normalizedZoneId)) {
        throw new Error(`Khu vực ${position} bị trùng mã vùng`);
      }

      usedZoneIds.add(normalizedZoneId);
    }

    const zoneName = layer.zoneName?.trim() || `Khu vực ${position}`;

    if (zoneName.length > 100) {
      throw new Error(`Tên khu vực ${position} không vượt quá 100 ký tự`);
    }

    const allowedMediaTypes =
      layer.allowedMediaTypes?.trim() || DEFAULT_ALLOWED_MEDIA_TYPES;

    if (allowedMediaTypes.length > 200) {
      throw new Error(`Loại Media của khu vực ${position} không hợp lệ`);
    }

    return {
      ...layer,

      zoneId,
      zoneName,
      sourceId,

      x,
      y,

      width: widthPercent,
      height: heightPercent,

      zIndex: layer.zIndex,

      hasAudio: layer.hasAudio === true,

      allowedMediaTypes,
    };
  });

  // Tạo danh sách zone gửi Backend.
  const zones: TemplateZoneUpsertRequest[] = normalizedLayers.map((layer) => ({
    id: layer.zoneId,

    zoneName: layer.zoneName!,

    x: layer.x,
    y: layer.y,

    widthPercent: layer.width,
    heightPercent: layer.height,

    zIndex: layer.zIndex,

    allowedMediaTypes: layer.allowedMediaTypes || DEFAULT_ALLOWED_MEDIA_TYPES,
  }));

  // Sử dụng cùng một bộ dữ liệu đã chuẩn hóa
  // cho layoutConfigJson và zones.
  const layoutConfigJson = JSON.stringify({
    duration: data.duration || DEFAULT_DURATION,

    layers: normalizedLayers,
  });

  return {
    organizationId,
    facilityId,

    templateName: name,

    description,

    width,
    height,

    isActive: data.isActive ?? true,

    layoutConfigJson,

    zones,
  };
}

function getTemplateSourceType(
  fileType?: string | null,
): TemplateSourceType | null {
  const type = (fileType || "").trim().toLowerCase();

  if (type === "image" || type.startsWith("image/")) {
    return "image";
  }

  if (type === "audio" || type.startsWith("audio/")) {
    return "audio";
  }

  if (type === "video" || type.startsWith("video/")) {
    return "video";
  }

  return null;
}

export function mapMediaToTemplateSource(
  item: MediaApiItem,
  facilityId?: string,
): TemplateSource | null {
  if (facilityId && item.facilityId !== facilityId) {
    return null;
  }

  const status = item.approvalStatus?.trim().toLowerCase();

  if (status !== "đã duyệt" && status !== "approved") {
    return null;
  }

  if (item.sourceType !== 0 && item.sourceType !== 1) {
    return null;
  }

  const type = getTemplateSourceType(item.fileType);

  if (!type) {
    return null;
  }

  const url = item.sourceType === 1 ? item.url || item.sourceUrl || "" : "";

  return {
    id: item.id,
    name: item.mediaName,
    type,
    thumbnail: type === "image" ? url : "",
    url,
    sourceType: item.sourceType,
    hlsPlaybackUrl: item.hlsPlaybackUrl || undefined,
    hlsProcessingStatus: item.hlsProcessingStatus || undefined,
    createdBy: item.createdByName || undefined,
    createdAt: item.createdAt,
  };
}

export function mapMediaListToTemplateSources(
  items: MediaApiItem[],
  facilityId?: string,
): TemplateSource[] {
  return items
    .map((item) => mapMediaToTemplateSource(item, facilityId))
    .filter((item): item is TemplateSource => item !== null);
}
