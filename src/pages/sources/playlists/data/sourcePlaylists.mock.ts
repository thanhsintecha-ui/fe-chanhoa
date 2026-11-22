import type { SourceUsedNewsItem } from "../../types/sourceUsedNews.types";
import type { SourcePlaylistItem } from "../types/sourcePlaylist.types";

/** Danh mục lĩnh vực */
export const PLAYLIST_CATEGORY_OPTIONS = [
  "Tin tức",
  "Thể dục dưỡng sinh",
  "Văn nghệ giải trí",
  "Giáo dục",
  "Thông báo hành chính",
].map((label) => ({ label, value: label }));

/** Danh sách playlist ban đầu (đã xóa toàn bộ mock data tĩnh) */
export const INITIAL_SOURCE_PLAYLISTS: SourcePlaylistItem[] = [];

/** Danh sách bản tin sử dụng playlist ban đầu (đã xóa toàn bộ mock data tĩnh) */
export const MOCK_PLAYLIST_USED_NEWS: SourceUsedNewsItem[] = [];
