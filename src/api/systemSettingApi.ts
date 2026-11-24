import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface OrganizationBroadcastSettingDto {
  broadcastMode: string; // "Phát theo cơ sở" | "Phát theo thiết bị"
  timezone: string;
}

export interface UserPersonalSettingDto {
  userId: string;
  timezone: string;
  broadcastViewMode: string; // "table" | "calendar" | "grid"
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Thao tác trên cấu hình thất bại");
  }
  return result.data;
};

export const systemSettingApi = {
  // Lấy cấu hình chế độ phát và múi giờ của tổ chức
  getBroadcastSetting: async (
    organizationId: string,
  ): Promise<OrganizationBroadcastSettingDto> => {
    const response = await axiosInstance.get<
      ApiResponse<OrganizationBroadcastSettingDto>
    >(`/SystemSettings/organization/${encodeURIComponent(organizationId)}/broadcast-mode`);
    return checkResult(response.data);
  },

  // Cập nhật cấu hình chế độ phát và múi giờ của tổ chức
  updateBroadcastSetting: async (
    organizationId: string,
    dto: OrganizationBroadcastSettingDto,
  ): Promise<void> => {
    const response = await axiosInstance.put<ApiResponse<unknown>>(
      `/SystemSettings/organization/${encodeURIComponent(organizationId)}/broadcast-mode`,
      dto,
    );
    checkResult(response.data);
  },

  // Lấy cấu hình cá nhân của người dùng
  getUserPersonalSetting: async (
    userId: string,
  ): Promise<UserPersonalSettingDto> => {
    const response = await axiosInstance.get<
      ApiResponse<UserPersonalSettingDto>
    >(`/SystemSettings/user/${encodeURIComponent(userId)}`);
    return checkResult(response.data);
  },

  // Cập nhật cấu hình cá nhân của người dùng
  updateUserPersonalSetting: async (
    dto: UserPersonalSettingDto,
  ): Promise<void> => {
    const response = await axiosInstance.put<ApiResponse<unknown>>(
      "/SystemSettings/user",
      dto,
    );
    checkResult(response.data);
  },
};

export default systemSettingApi;

