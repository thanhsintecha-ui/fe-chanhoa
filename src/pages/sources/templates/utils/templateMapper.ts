import type { TemplateResponse } from "../../../../api/templateApi";

import { mapTemplateResponseToFormData } from "../../../../utils/templateMapper";

import type {
  SourceTemplate,
  StoredSourceTemplate,
} from "../types/sourceTemplate.types";

/**
 * Chuyển dữ liệu API thành dữ liệu danh sách bản mẫu.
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
    createdBy: item.createdByName || "—",

    // TODO: Đồng bộ khi Backend cung cấp trạng thái sử dụng.
    usageStatus: "unused",
  };
}

/**
 * Chuyển dữ liệu API thành dữ liệu chi tiết bản mẫu.
 * Sử dụng mapper Form dùng chung.
 */
export function mapTemplateResponseToStoredSourceTemplate(
  item: TemplateResponse,
): StoredSourceTemplate {
  const formData = mapTemplateResponseToFormData(item);

  return {
    ...formData,
    id: item.id,
    facilityId: item.facilityId,
    organizationId: item.organizationId,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt || item.createdAt,
    createdBy: item.createdByName || "—",
    usageStatus: "unused",
  };
}
