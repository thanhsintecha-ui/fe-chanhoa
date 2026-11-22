import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface DeviceGroupResponse {
  id: string;
  organizationId: string;
  facilityId: string;
  groupName: string;
  description?: string | null;
  isActive: boolean;
  deviceCount: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface GetDeviceGroupsParams {
  organizationId?: string;
  facilityId?: string;
  search?: string;
}

export const deviceGroupApi = {
  getAll: async (
    params?: GetDeviceGroupsParams,
  ): Promise<DeviceGroupResponse[]> => {
    try {
      const response = await axiosInstance.get<
        ApiResponse<DeviceGroupResponse[]>
      >("/device-groups", { params });

      if (response.data && response.data.data) {
        return response.data.data;
      }
      return [];
    } catch (error) {
      console.warn("Failed to fetch device groups from API:", error);
      return [];
    }
  },

  getById: async (id: string): Promise<DeviceGroupResponse> => {
    const response = await axiosInstance.get<ApiResponse<DeviceGroupResponse>>(
      `/device-groups/${id}`,
    );
    if (!response.data.success) {
      throw new Error(
        response.data.message || "Không thể tải thông tin nhóm thiết bị",
      );
    }
    return response.data.data;
  },
};

export default deviceGroupApi;

