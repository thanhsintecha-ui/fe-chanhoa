import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface PlaylistItemUpsertRequest {
  mediaId: string;
  durationSeconds: number;
}

export interface PlaylistUpsertRequest {
  organizationId?: string | null;
  facilityId: string;
  playlistName: string;
  description?: string | null;
  playMode: string;
  items: PlaylistItemUpsertRequest[];
}

export interface PlaylistItemResponse {
  id: string;
  mediaId: string;
  mediaName: string;
  fileType: string;
  displayOrder: number;
  durationSeconds: number;
  mediaDurationSeconds: number;
}

export interface PlaylistResponse {
  id: string;
  organizationId: string;
  facilityId: string;
  playlistName: string;
  description?: string | null;
  playMode: string;
  totalDurationSeconds: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string | null;
  items: PlaylistItemResponse[];
}

export interface GetPlaylistsParams {
  organizationId?: string;
  facilityId?: string;
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Thao tác không thành công");
  }
  return result.data;
};

export const playlistApi = {
  getAll: async (params?: GetPlaylistsParams): Promise<PlaylistResponse[]> => {
    const response = await axiosInstance.get<ApiResponse<PlaylistResponse[]>>(
      "/playlists",
      { params },
    );
    return checkResult(response.data);
  },

  getById: async (id: string): Promise<PlaylistResponse> => {
    const response = await axiosInstance.get<ApiResponse<PlaylistResponse>>(
      `/playlists/${encodeURIComponent(id)}`,
    );
    return checkResult(response.data);
  },

  create: async (data: PlaylistUpsertRequest): Promise<PlaylistResponse> => {
    const response = await axiosInstance.post<ApiResponse<PlaylistResponse>>(
      "/playlists",
      data,
    );
    return checkResult(response.data);
  },

  update: async (
    id: string,
    data: PlaylistUpsertRequest,
  ): Promise<PlaylistResponse> => {
    const response = await axiosInstance.put<ApiResponse<PlaylistResponse>>(
      `/playlists/${encodeURIComponent(id)}`,
      data,
    );
    return checkResult(response.data);
  },

  delete: async (id: string): Promise<void> => {
    const response = await axiosInstance.delete<ApiResponse<object>>(
      `/playlists/${encodeURIComponent(id)}`,
    );
    checkResult(response.data);
  },

  getItems: async (id: string): Promise<PlaylistItemResponse[]> => {
    const response = await axiosInstance.get<
      ApiResponse<PlaylistItemResponse[]>
    >(`/playlists/${encodeURIComponent(id)}/items`);
    return checkResult(response.data);
  },

  replaceItems: async (
    id: string,
    items: PlaylistItemUpsertRequest[],
  ): Promise<PlaylistItemResponse[]> => {
    const response = await axiosInstance.put<
      ApiResponse<PlaylistItemResponse[]>
    >(`/playlists/${encodeURIComponent(id)}/items`, items);
    return checkResult(response.data);
  },

  addItem: async (
    id: string,
    item: PlaylistItemUpsertRequest,
  ): Promise<PlaylistItemResponse> => {
    const response = await axiosInstance.post<
      ApiResponse<PlaylistItemResponse>
    >(`/playlists/${encodeURIComponent(id)}/items`, item);
    return checkResult(response.data);
  },

  removeItem: async (id: string, mediaId: string): Promise<void> => {
    const response = await axiosInstance.delete<ApiResponse<object>>(
      `/playlists/${encodeURIComponent(id)}/items/${encodeURIComponent(mediaId)}`,
    );
    checkResult(response.data);
  },
};

export default playlistApi;

