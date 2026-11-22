import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface TemplateZoneUpsertRequest {
  id?: string;
  zoneName: string;
  x: number;
  y: number;
  widthPercent: number;
  heightPercent: number;
  zIndex: number;
  allowedMediaTypes?: string;
}

export interface TemplateUpsertRequest {
  organizationId?: string | null;
  facilityId: string;
  templateName: string;
  description?: string | null;
  width: number;
  height: number;
  layoutConfigJson?: string | null;
  isActive: boolean;
  zones: TemplateZoneUpsertRequest[];
}

export interface TemplateZoneResponse {
  id: string;
  zoneName: string;
  x: number;
  y: number;
  widthPercent: number;
  heightPercent: number;
  zIndex: number;
  allowedMediaTypes: string;
}

export interface TemplateResponse {
  id: string;
  organizationId: string;
  facilityId: string;
  templateName: string;
  description?: string | null;
  width: number;
  height: number;
  layoutConfigJson?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string | null;
  createdByName?: string | null;
  zones: TemplateZoneResponse[];
}

export interface GetTemplatesParams {
  organizationId?: string;
  facilityId?: string;
}

const checkResult = <T>(result: ApiResponse<T>): T => {
  if (!result.success) {
    throw new Error(result.message || "Thao tác không thành công");
  }
  return result.data;
};

export const templateApi = {
  getAll: async (params?: GetTemplatesParams): Promise<TemplateResponse[]> => {
    const response = await axiosInstance.get<ApiResponse<TemplateResponse[]>>(
      "/templates",
      { params },
    );
    return checkResult(response.data);
  },

  getById: async (id: string): Promise<TemplateResponse> => {
    const response = await axiosInstance.get<ApiResponse<TemplateResponse>>(
      `/templates/${encodeURIComponent(id)}`,
    );
    return checkResult(response.data);
  },

  create: async (data: TemplateUpsertRequest): Promise<TemplateResponse> => {
    const response = await axiosInstance.post<ApiResponse<TemplateResponse>>(
      "/templates",
      data,
    );
    return checkResult(response.data);
  },

  update: async (
    id: string,
    data: TemplateUpsertRequest,
  ): Promise<TemplateResponse> => {
    const response = await axiosInstance.put<ApiResponse<TemplateResponse>>(
      `/templates/${encodeURIComponent(id)}`,
      data,
    );
    return checkResult(response.data);
  },

  delete: async (id: string): Promise<void> => {
    const response = await axiosInstance.delete<ApiResponse<object>>(
      `/templates/${encodeURIComponent(id)}`,
    );
    checkResult(response.data);
  },
};

export default templateApi;

