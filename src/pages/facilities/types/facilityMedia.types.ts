import type { MediaItem, MediaContentType } from "../../../types/media.types";

export type {
  MediaType,
  MediaStatus,
  MediaContentType,
} from "../../../types/media.types";

export interface FacilityMediaItem extends MediaItem {
  facilityId: string;
  organizationId?: string | null;
  categoryId?: string | null;

  // Trạng thái nguồn
  sourceStatus: "active" | "inactive";
  sourceType?: number;
  sourceUrl?: string | null;

  // Nội dung Media
  contentType?: MediaContentType;
  contentValue?: string;
  fileName?: string;
  mimeType?: string;
  durationSeconds?: number | null;
  frequencyHz?: number | null;

  // Thông tin phê duyệt
  approvalStatus?: string;
  approvedBy?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;

  // Thông tin từ chối
  rejectedBy?: string | null;
  rejectedByName?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;

  // Thông tin người tạo và cập nhật
  createdById?: string | null;
  updatedAt?: string | null;

  // Xử lý và phát HLS
  hlsProcessingStatus?: string | null;
  hlsPlaybackUrl?: string | null;

  // Thông tin chia sẻ
  sharedFacilityNames?: string[];
}

export interface FacilityMediaFormValues {
  title: string;
  category: string;
  contentType: MediaContentType;
  contentValue?: string;
  file?: File | null;
  fileType?: "Image" | "Audio" | "Video";
}
