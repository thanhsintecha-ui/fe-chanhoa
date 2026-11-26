import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface SharedMediaApiItem {
  id: string;
  mediaId: string;

  mediaName: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  durationSeconds: number;

  approvalStatus: string;

  hlsStatus: string;
  hlsPlaybackUrl: string | null;

  categoryName: string | null;

  sourceFacilityName: string;
  receivingFacilityName: string;

  createdByName: string | null;
  approvedByName: string | null;

  createdAt: string;
  sharedAt: string;

  status: string;
  respondedAt: string | null;
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(
      result.message || "Không thể xử lý nguồn tin được chia sẻ.",
    );
  }

  return result.data;
};

export const sharedMediaApi = {
  /**
   * Lấy danh sách nguồn tin được chia sẻ
   * đến cơ sở của tài khoản hiện tại.
   */
  getSharedMedia: async (): Promise<SharedMediaApiItem[]> => {
    const response =
      await axiosInstance.get<ApiResponse<SharedMediaApiItem[]>>(
        "/shared-media",
      );

    return checkResult(response.data);
  },

  /**
   * Lấy chi tiết nguồn tin được chia sẻ.
   */
  getById: async (id: string): Promise<SharedMediaApiItem> => {
    const response = await axiosInstance.get<ApiResponse<SharedMediaApiItem>>(
      `/shared-media/${encodeURIComponent(id)}`,
    );

    return checkResult(response.data);
  },

  /**
   * Tiếp nhận nguồn tin được chia sẻ.
   */
  accept: async (id: string): Promise<SharedMediaApiItem> => {
    const response = await axiosInstance.post<ApiResponse<SharedMediaApiItem>>(
      `/shared-media/${encodeURIComponent(id)}/accept`,
    );

    return checkResult(response.data);
  },

  /**
   * Xóa nguồn tin được chia sẻ.
   */
  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(`/shared-media/${encodeURIComponent(id)}`);
  },
};

export default sharedMediaApi;
