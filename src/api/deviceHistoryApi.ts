import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface DevicePlayHistoryItem {
  id: string;
  deviceId: string;
  deviceCode: string;
  deviceName: string;
  broadcastId: string;
  broadcastCode: string;
  broadcastName: string;
  broadcastScheduleId?: string | null;
  startedAt: string;
  endedAt?: string | null;
  playResult: string;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface GetPlayHistoriesParams {
  deviceId?: string;
  broadcastId?: string;
  result?: string;
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Thao tác trên lịch sử phát thất bại");
  }
  return result.data;
};

export const deviceHistoryApi = {
  getPlayHistories: async (
    params?: GetPlayHistoriesParams,
  ): Promise<DevicePlayHistoryItem[]> => {
    const response = await axiosInstance.get<
      ApiResponse<DevicePlayHistoryItem[]>
    >("/device-play-histories", { params });
    return checkResult(response.data);
  },

  deletePlayHistory: async (id: string): Promise<void> => {
    await axiosInstance.delete(`/device-play-histories/${encodeURIComponent(id)}`);
  },
};

export default deviceHistoryApi;

