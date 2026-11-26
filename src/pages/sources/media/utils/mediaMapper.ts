import type { MediaApiItem } from "../../../../api/mediaApi";

import type { MediaStatus } from "../../../../types/media.types";

import type {
  SourceMediaItem,
  SourceMediaType,
  SourceMediaContentType,
} from "../types/sourceMedia.types";

// Chuyển thời lượng từ giây sang HH:mm:ss
function formatDuration(totalSeconds: number | null): string {
  if (
    totalSeconds == null ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds <= 0
  ) {
    return "00:00:00";
  }

  const seconds = Math.floor(totalSeconds);

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  const pad = (value: number) => String(value).padStart(2, "0");

  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

// Chuyển trạng thái phê duyệt
function mapStatus(status: string | null | undefined): MediaStatus {
  switch (status?.trim().toLowerCase()) {
    case "approved":
    case "đã duyệt":
      return "approved";

    case "pending":
    case "chờ duyệt":
      return "pending";

    case "rejected":
    case "từ chối duyệt":
      return "rejected";

    case "processing":
    case "đang xử lý":
      return "processing";

    default:
      return "processing";
  }
}

// Chuyển loại Media
function mapMediaType(
  fileType: string | null,
  fileName: string | null,
  sourceType: number,
): SourceMediaType {
  if (sourceType === 2) {
    return "video";
  }

  if (sourceType === 3) {
    return "audio";
  }

  const type = fileType?.trim().toLowerCase() || "";
  const name = fileName?.trim().toLowerCase() || "";

  switch (type) {
    case "image":
      return "image";

    case "audio":
    case "frequency":
      return "audio";

    case "video":
    case "livestream":
      return "video";
  }

  if (/\.(jpg|jpeg|png|gif|webp|svg)$/.test(name)) {
    return "image";
  }

  if (/\.(mp3|wav|ogg|aac|m4a)$/.test(name)) {
    return "audio";
  }

  return "video";
}

// Chuyển phương thức cung cấp nội dung
function mapContentType(
  sourceType: number,
): SourceMediaContentType | undefined {
  switch (sourceType) {
    case 0:
      return "file";

    case 1:
      return "url";

    case 2:
      return "live";

    case 3:
      return "frequency";

    default:
      return undefined;
  }
}

// Lấy giá trị nội dung
function mapContentValue(item: MediaApiItem): string | undefined {
  switch (item.sourceType) {
    case 1:
      return item.sourceUrl || item.url || undefined;

    case 2:
      return item.url || item.sourceUrl || undefined;

    case 3:
      return item.frequencyHz != null ? String(item.frequencyHz) : undefined;

    default:
      return undefined;
  }
}

// Chuyển dữ liệu API sang dữ liệu giao diện
export function mapMediaApiItemToSourceMediaItem(
  item: MediaApiItem,
  categoryMap: Record<string, string> = {},
): SourceMediaItem {
  const type = mapMediaType(item.fileType, item.fileName, item.sourceType);

  const status = mapStatus(item.approvalStatus);
  const contentType = mapContentType(item.sourceType);
  const contentValue = mapContentValue(item);

  const sizeMB = Number(((item.fileSize ?? 0) / (1024 * 1024)).toFixed(2));

  const categoryName =
    (item.categoryId && categoryMap[item.categoryId]) || "Chưa phân loại";

  const sharedFacilityNames = item.sharedFacilityNames ?? [];

  return {
    // Thông tin cơ bản
    id: item.id,
    title: item.mediaName,
    fileName: item.fileName ?? "",

    // Phạm vi quản lý
    facilityId: item.facilityId,
    organizationId: item.organizationId,

    // Danh mục
    category: categoryName,
    categoryId: item.categoryId,

    // Loại Media
    type,
    fileType: item.fileType ?? undefined,
    sourceType: item.sourceType,

    // Nguồn nội dung
    contentType,
    contentValue,
    sourceUrl: item.sourceUrl,
    url: item.url ?? undefined,
    frequencyHz: item.frequencyHz,

    // Thumbnail ảnh từ URL.
    // Ảnh upload sẽ được lấy qua API stream.
    thumbnail:
      type === "image" && contentType === "url" ? (contentValue ?? "") : "",

    // Dung lượng và thời lượng
    sizeMB,
    detailSizeLabel: `${sizeMB} MB`,
    duration: formatDuration(item.durationSeconds),
    durationSeconds: item.durationSeconds,

    attachmentOrLink: item.fileName || contentValue || "—",

    // Thông tin người tạo
    createdById: item.createdBy,
    createdBy: item.createdByName?.trim() || "Không xác định",

    createdAt: item.createdAt,
    updatedAt: item.updatedAt,

    // Trạng thái phê duyệt
    status,
    approvalStatus: item.approvalStatus,

    approvedById: item.approvedBy,
    approvedByName: item.approvedByName,
    approvedBy: item.approvedByName?.trim() || "—",
    approvedAt: item.approvedAt,

    // Thông tin từ chối
    rejectedBy: item.rejectedBy,
    rejectedByName: item.rejectedByName,
    rejectedAt: item.rejectedAt,
    rejectionReason: item.rejectionReason ?? undefined,

    // Thông tin chia sẻ
    sharedFacilityNames,
    sharedArea:
      sharedFacilityNames.length > 0 ? sharedFacilityNames.join(", ") : "—",

    // Thông tin HLS
    hlsProcessingStatus: item.hlsProcessingStatus,
    hlsPlaybackUrl: item.hlsPlaybackUrl,

    // Backend chưa cung cấp danh sách độ phân giải.
    resolutions: [],
  };
}
