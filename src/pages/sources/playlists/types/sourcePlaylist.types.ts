import type { SourceMediaType } from "../../media/types/sourceMedia.types";

/** Nguồn thông tin của một phần tử trong danh sách phát. */
export type PlaylistSourceType = "media" | "template";

/** Chế độ phát: ngẫu nhiên hoặc theo thứ tự. */
export type PlaylistPlayMode = "random" | "sequential";

/** SRS 4.3.2: Không sửa / xóa danh sách phát đã được sử dụng. */
export type PlaylistUsageStatus = "in_use" | "unused";

/**
 * Loại bản tin của danh sách phát.
 * Quy tắc xác định loại bản tin chưa được Backend xác nhận.
 */
export type PlaylistNewsType = "radio" | "electronic";

/** Một nguồn phát nằm trong danh sách phát. */
export interface PlaylistEntry {
  id: string;
  sourceId: string;
  sourceType: PlaylistSourceType;
  name: string;
  duration: string;
  mediaType?: SourceMediaType;
  thumbnail?: string;
}

/** Dữ liệu danh sách phát từ API. */
export interface SourcePlaylistItem {
  id: string;
  facilityId: string;
  organizationId: string;
  name: string;
  category: string;
  newsType: PlaylistNewsType;
  playMode: PlaylistPlayMode;
  description: string;
  createdBy: string;
  createdAt: string;
  usageStatus: PlaylistUsageStatus;
  entries: PlaylistEntry[];
}

/** Dữ liệu form khi tạo / cập nhật danh sách phát. */
export interface SourcePlaylistFormValues {
  name: string;
  category: string;
  playMode: PlaylistPlayMode;
  description: string;
  entries: PlaylistEntry[];
}

/** Nguồn có thể chọn để thêm vào danh sách phát. */
export interface PlaylistPickableSource {
  sourceId: string;
  sourceType: PlaylistSourceType;
  name: string;
  duration: string;
  category?: string;
  mediaType?: SourceMediaType;
  thumbnail?: string;
  createdBy: string;
  createdAt: string;
}
