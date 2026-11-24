import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface MediaCategoryApiItem {
  id: string;
  categoryName: string;
  description: string | null;
  isDefault: boolean;
  organizationId: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateMediaCategoryRequest {
  categoryName: string;
  description?: string | null;
  isDefault?: boolean;
}

export interface UpdateMediaCategoryRequest {
  categoryName: string;
  description?: string | null;
  isDefault?: boolean;
}

type MediaCategoryListResponse = ApiResponse<MediaCategoryApiItem[]>;
type MediaCategoryDetailResponse = ApiResponse<MediaCategoryApiItem>;

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Không thể thực hiện thao tác Lĩnh vực Media");
  }

  return result.data;
};

const mediaCategoryApi = {
  // Lấy danh sách lĩnh vực Media
  getAll: async (): Promise<MediaCategoryApiItem[]> => {
    const response =
      await axiosInstance.get<MediaCategoryListResponse>("/media-categories");

    return checkResult(response.data);
  },

  // Lấy chi tiết một lĩnh vực Media
  getById: async (id: string): Promise<MediaCategoryApiItem> => {
    const response = await axiosInstance.get<MediaCategoryDetailResponse>(
      `/media-categories/${encodeURIComponent(id)}`,
    );

    return checkResult(response.data);
  },

  // Tạo mới lĩnh vực Media
  create: async (
    request: CreateMediaCategoryRequest,
  ): Promise<MediaCategoryApiItem> => {
    const response = await axiosInstance.post<MediaCategoryDetailResponse>(
      "/media-categories",
      request,
    );

    return checkResult(response.data);
  },

  // Cập nhật lĩnh vực Media
  update: async (
    id: string,
    request: UpdateMediaCategoryRequest,
  ): Promise<MediaCategoryApiItem> => {
    const response = await axiosInstance.put<MediaCategoryDetailResponse>(
      `/media-categories/${encodeURIComponent(id)}`,
      request,
    );

    return checkResult(response.data);
  },

  // Xóa lĩnh vực Media
  delete: async (id: string): Promise<void> => {
    const response = await axiosInstance.delete<ApiResponse<object>>(
      `/media-categories/${encodeURIComponent(id)}`,
    );

    checkResult(response.data);
  },
};

export { mediaCategoryApi };
export default mediaCategoryApi;
