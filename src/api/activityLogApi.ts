import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface DeviceActivityLogResponse {
  id: string;
  deviceId: string;
  deviceName?: string | null;
  actionType: string;
  result: string;
  details?: string | null;
  performedBy?: string | null;
  performedByName?: string | null;
  createdAt: string;
}

export interface GetActivityLogsParams {
  deviceId?: string;
  actionType?: string;
  result?: string;
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Không thể tải nhật ký hoạt động");
  }
  return result.data;
};

export const activityLogApi = {
  // Lấy danh sách nhật ký hoạt động
  getLogs: async (
    params?: GetActivityLogsParams,
  ): Promise<DeviceActivityLogResponse[]> => {
    const response = await axiosInstance.get<
      ApiResponse<DeviceActivityLogResponse[]>
    >("/device-activity-logs", { params });

    return checkResult(response.data);
  },
};

export default activityLogApi;

