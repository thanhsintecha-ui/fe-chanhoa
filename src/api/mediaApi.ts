import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface MediaApiItem {
  id: string;
  mediaName: string;
  fileName: string | null;
  fileType: string | null;
  sourceType: number;
  fileSize: number;
  durationSeconds: number | null;

  // HLS
  hlsProcessingStatus?: string | null;
  hlsPlaybackUrl?: string | null;

  // Phê duyệt
  approvalStatus: string;
  rejectionReason: string | null;
  approvedBy?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  rejectedBy?: string | null;
  rejectedByName?: string | null;
  rejectedAt?: string | null;

  // Nguồn Media
  url: string | null;
  sourceUrl: string | null;
  frequencyHz: number | null;

  // Phạm vi quản lý
  categoryId: string | null;
  organizationId: string | null;
  facilityId: string | null;

  // Thông tin người tạo
  createdBy: string | null;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string | null;

  // Chia sẻ
  sharedFacilityNames?: string[] | null;
}
export interface CreateMediaRequest {
  mediaName: string;
  fileType: string;
  sourceType: number;
  facilityId: string;
  sourceUrl?: string | null;
  url?: string | null;
  frequencyHz?: number | null;
  categoryId?: string | null;
}
export interface UpdateMediaRequest {
  mediaName: string;
  fileType: string;
  sourceType: number;
  facilityId: string;
  sourceUrl?: string | null;
  url?: string | null;
  frequencyHz?: number | null;
  categoryId?: string | null;
}
export interface RejectMediaRequest {
  rejectionReason: string;
}
export interface ShareMediaRequest {
  mediaId: string;
  toFacilityId: string;
}

export interface ShareMediaResult {
  successIds: string[];
  failures: {
    facilityId: string;
    message: string;
  }[];
}
type MediaListResponse = ApiResponse<MediaApiItem[]>;
type MediaDetailResponse = ApiResponse<MediaApiItem>;

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Không thể tải dữ liệu Media");
  }

  return result.data;
};

const mediaApi = {
  getAll: async (): Promise<MediaApiItem[]> => {
    const response = await axiosInstance.get<MediaListResponse>("/media");
    return checkResult(response.data);
  },

  getById: async (id: string): Promise<MediaApiItem> => {
    const response = await axiosInstance.get<MediaDetailResponse>(
      `/media/${encodeURIComponent(id)}`,
    );

    return checkResult(response.data);
  },
  getStream: async (id: string, signal?: AbortSignal): Promise<Blob> => {
    const response = await axiosInstance.get<Blob>(
      `/media/${encodeURIComponent(id)}/stream`,
      {
        responseType: "blob",
        timeout: 120000,
        signal,
      },
    );

    return response.data;
  },
  create: async (data: CreateMediaRequest): Promise<MediaApiItem> => {
    const response = await axiosInstance.post<ApiResponse<MediaApiItem>>(
      "/media",
      data,
    );

    return checkResult(response.data);
  },
  update: async (
    id: string,
    data: UpdateMediaRequest,
  ): Promise<MediaApiItem> => {
    const response = await axiosInstance.put<ApiResponse<MediaApiItem>>(
      `/media/${encodeURIComponent(id)}`,
      data,
    );

    return checkResult(response.data);
  },
  approve: async (id: string): Promise<MediaApiItem> => {
    const response = await axiosInstance.post<ApiResponse<MediaApiItem>>(
      `/media/${encodeURIComponent(id)}/approve`,
    );

    return checkResult(response.data);
  },
  reject: async (
    id: string,
    data: RejectMediaRequest,
  ): Promise<MediaApiItem> => {
    const response = await axiosInstance.post<ApiResponse<MediaApiItem>>(
      `/media/${encodeURIComponent(id)}/reject`,
      data,
    );

    return checkResult(response.data);
  },
  delete: async (id: string): Promise<void> => {
    await axiosInstance.delete(`/media/${encodeURIComponent(id)}`);
  },
  share: async (
    id: string,
    targetFacilityIds: string[],
  ): Promise<ShareMediaResult> => {
    const uniqueIds = [...new Set(targetFacilityIds)];

    const result: ShareMediaResult = {
      successIds: [],
      failures: [],
    };

    for (const facilityId of uniqueIds) {
      try {
        const request: ShareMediaRequest = {
          mediaId: id,
          toFacilityId: facilityId,
        };

        const response = await axiosInstance.post<ApiResponse<unknown>>(
          "/shared-media",
          request,
        );

        checkResult(response.data);

        result.successIds.push(facilityId);
      } catch (err: any) {
        const status = err?.response?.status;
        const responseData = err?.response?.data;

        const errorMessage =
          status === 409
            ? "Media đã được chia sẻ đến cơ sở này."
            : status === 403
              ? "Bạn không có quyền chia sẻ Media."
              : typeof responseData === "string"
                ? responseData
                : responseData?.message ||
                  err?.message ||
                  "Không thể chia sẻ Media.";

        result.failures.push({
          facilityId,
          message: errorMessage,
        });
      }
    }

    return result;
  },
};

export { mediaApi };
export default mediaApi;
