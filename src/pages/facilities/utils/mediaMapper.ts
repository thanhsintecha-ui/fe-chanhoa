import type { MediaApiItem } from "../../../api/mediaApi";
import type { MediaCategoryApiItem } from "../../../api/mediaCategoryApi";

import type {
  FacilityMediaItem,
  MediaStatus,
  MediaType,
  MediaContentType,
} from "../types/facilityMedia.types";

// Chuyển trạng thái phê duyệt
function mapMediaStatus(status: string | null | undefined): MediaStatus {
  switch (status?.trim().toLowerCase()) {
    case "đã duyệt":
    case "approved":
      return "approved";

    case "chờ duyệt":
    case "pending":
      return "pending";

    case "từ chối duyệt":
    case "rejected":
      return "rejected";

    case "đang xử lý":
    case "processing":
      return "processing";

    default:
      return "processing";
  }
}

// Chuyển loại Media
function mapMediaType(fileType: string | null): MediaType {
  switch (fileType?.trim().toLowerCase()) {
    case "image":
      return "image";

    case "audio":
    case "frequency":
      return "audio";

    case "video":
    case "livestream":
      return "video";

    default:
      return "image";
  }
}

// Chuyển phương thức cung cấp nội dung
function mapContentType(sourceType: number): MediaContentType | undefined {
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

// Lấy giá trị nội dung tương ứng
function mapContentValue(media: MediaApiItem): string | undefined {
  switch (media.sourceType) {
    case 1:
      return media.sourceUrl ?? undefined;

    case 2:
      return media.url ?? undefined;

    case 3:
      return media.frequencyHz != null ? String(media.frequencyHz) : undefined;

    default:
      return undefined;
  }
}

// Chuyển dữ liệu API sang dữ liệu giao diện
export function mapMediaToFacilityItem(
  media: MediaApiItem,
  categories: MediaCategoryApiItem[],
): FacilityMediaItem {
  const category = categories.find((item) => item.id === media.categoryId);

  return {
    // Thông tin cơ bản
    id: media.id,
    title: media.mediaName,
    facilityId: media.facilityId ?? "",
    organizationId: media.organizationId,

    // Danh mục
    category: category?.categoryName ?? "Chưa phân loại",
    categoryId: media.categoryId,

    // Loại Media
    type: mapMediaType(media.fileType),
    fileType: media.fileType ?? undefined,

    // Trạng thái phê duyệt
    status: mapMediaStatus(media.approvalStatus),
    approvalStatus: media.approvalStatus,

    // Thông tin người duyệt
    approvedBy: media.approvedBy,
    approvedByName: media.approvedByName,
    approvedAt: media.approvedAt,

    // Thông tin từ chối
    rejectedBy: media.rejectedBy,
    rejectedByName: media.rejectedByName,
    rejectedAt: media.rejectedAt,
    rejectionReason: media.rejectionReason,

    // Backend chưa cung cấp trạng thái nguồn.
    // Tạm giữ để tương thích với giao diện hiện tại.
    sourceStatus: "active",

    // Thông tin người tạo
    createdById: media.createdBy,
    createdBy: media.createdByName?.trim() || "Không xác định",

    createdAt: media.createdAt,
    updatedAt: media.updatedAt,

    // Chuyển dung lượng từ bytes sang MB
    sizeMB: Number(((media.fileSize ?? 0) / (1024 * 1024)).toFixed(2)),

    // Thông tin tệp
    fileName: media.fileName ?? undefined,
    mimeType: undefined,

    // Thông tin nguồn
    thumbnail: "",
    url: media.url ?? undefined,
    sourceUrl: media.sourceUrl,
    sourceType: media.sourceType,

    contentType: mapContentType(media.sourceType),
    contentValue: mapContentValue(media),

    durationSeconds: media.durationSeconds,
    frequencyHz: media.frequencyHz,

    // Thông tin HLS
    hlsProcessingStatus: media.hlsProcessingStatus,
    hlsPlaybackUrl: media.hlsPlaybackUrl,

    // Thông tin chia sẻ
    sharedFacilityNames: media.sharedFacilityNames ?? [],
  };
}
