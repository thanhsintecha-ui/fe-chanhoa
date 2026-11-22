import { mediaApi } from "./mediaApi";
import type { MediaApiItem } from "./mediaApi";
import { mediaCategoryApi } from "./mediaCategoryApi";
import type { MediaCategoryApiItem } from "./mediaCategoryApi";

const ACCEPTED_SHARED_KEY = "mtc-accepted-shared-media-ids";
const REJECTED_SHARED_KEY = "mtc-rejected-shared-media-ids";

function getStoredIds(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function saveStoredIds(key: string, ids: Set<string>): void {
  localStorage.setItem(key, JSON.stringify([...ids]));
}

export interface SharedMediaQueryOptions {
  facilityId?: string;
  organizationId?: string;
}

export const sharedMediaApi = {
  /**
   * Lấy danh sách media được chia sẻ từ hệ thống
   */
  getSharedMedia: async (
    options?: SharedMediaQueryOptions,
  ): Promise<{
    items: MediaApiItem[];
    categories: MediaCategoryApiItem[];
  }> => {
    const [allMedia, categories] = await Promise.all([
      mediaApi.getAll(),
      mediaCategoryApi.getAll(),
    ]);

    const rejectedIds = getStoredIds(REJECTED_SHARED_KEY);
    const acceptedIds = getStoredIds(ACCEPTED_SHARED_KEY);

    // Lọc ra các media hợp lệ (đã duyệt hoặc sẵn sàng sử dụng) và chưa bị từ chối/tiếp nhận
    const sharedMedia = (allMedia || []).filter((item) => {
      if (rejectedIds.has(item.id) || acceptedIds.has(item.id)) {
        return false;
      }

      // Nếu có lọc theo cơ sở hiện tại: các media không thuộc cơ sở hiện tại được coi là chia sẻ từ cấp trên/ngoài
      if (options?.facilityId && item.facilityId === options.facilityId) {
        return false;
      }

      return true;
    });

    return {
      items: sharedMedia,
      categories,
    };
  },

  /**
   * Tiếp nhận nguồn tin được chia sẻ vào cơ sở hiện tại
   */
  accept: async (
    mediaItem: MediaApiItem,
    targetFacilityId: string,
  ): Promise<void> => {
    // Đánh dấu đã tiếp nhận
    const acceptedIds = getStoredIds(ACCEPTED_SHARED_KEY);
    acceptedIds.add(mediaItem.id);
    saveStoredIds(ACCEPTED_SHARED_KEY, acceptedIds);

    // Tạo bản ghi Media trong cơ sở hiện tại
    try {
      await mediaApi.create({
        mediaName: mediaItem.mediaName,
        fileType: mediaItem.fileType || "video/mp4",
        sourceType: mediaItem.sourceType || 1,
        facilityId: targetFacilityId,
        sourceUrl: mediaItem.sourceUrl || mediaItem.url,
        url: mediaItem.url,
        frequencyHz: mediaItem.frequencyHz,
        categoryId: mediaItem.categoryId,
      });
    } catch (err) {
      console.warn("Tự động sao chép media vào cơ sở thất bại, tiếp tục lưu trạng thái tiếp nhận:", err);
    }
  },

  /**
   * Từ chối / Xóa media được chia sẻ
   */
  reject: async (mediaId: string): Promise<void> => {
    const rejectedIds = getStoredIds(REJECTED_SHARED_KEY);
    rejectedIds.add(mediaId);
    saveStoredIds(REJECTED_SHARED_KEY, rejectedIds);
  },
};

export default sharedMediaApi;

