import axiosInstance from "./axiosInstance";

import type { ApiResponse } from "../types/api.types";
import type {
  DeviceVendor,
  GetDeviceVendorsParams,
} from "../types/deviceVendor.types";

export interface CreateDeviceVendorRequest {
  organizationId?: string | null;
  vendorCode: string;
  vendorName: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  address?: string | null;
  isDefault?: boolean;
}

export interface UpdateDeviceVendorRequest {
  organizationId?: string | null;
  vendorCode: string;
  vendorName: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
  address?: string | null;
  isDefault?: boolean;
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(
      result.message || "Thao tác trên Nhà phân phối thiết bị thất bại",
    );
  }

  return result.data;
};

const deviceVendorApi = {
  // Lấy danh sách nhà phân phối
  getAll: async (params?: GetDeviceVendorsParams): Promise<DeviceVendor[]> => {
    const response = await axiosInstance.get<ApiResponse<DeviceVendor[]>>(
      "/device-vendors",
      { params },
    );

    return checkResult(response.data);
  },

  // Lấy chi tiết một nhà phân phối
  getById: async (id: string): Promise<DeviceVendor> => {
    const response = await axiosInstance.get<ApiResponse<DeviceVendor>>(
      `/device-vendors/${encodeURIComponent(id)}`,
    );

    return checkResult(response.data);
  },

  // Tạo mới nhà phân phối
  create: async (
    request: CreateDeviceVendorRequest,
  ): Promise<DeviceVendor> => {
    const response = await axiosInstance.post<ApiResponse<DeviceVendor>>(
      "/device-vendors",
      request,
    );

    return checkResult(response.data);
  },

  // Cập nhật thông tin nhà phân phối
  update: async (
    id: string,
    request: UpdateDeviceVendorRequest,
  ): Promise<DeviceVendor> => {
    const response = await axiosInstance.put<ApiResponse<DeviceVendor>>(
      `/device-vendors/${encodeURIComponent(id)}`,
      request,
    );

    return checkResult(response.data);
  },

  // Xóa nhà phân phối
  delete: async (id: string): Promise<void> => {
    const response = await axiosInstance.delete<ApiResponse<object>>(
      `/device-vendors/${encodeURIComponent(id)}`,
    );

    checkResult(response.data);
  },
};

export { deviceVendorApi };
export default deviceVendorApi;
