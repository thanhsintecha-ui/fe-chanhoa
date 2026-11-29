import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface OrganizationItem {
  id: string;
  organizationCode: string;
  organizationName: string;
  taxCode?: string;
  address?: string;
  status?: string;
  effectiveDate?: string;
  createdAt?: string;
}

export interface CreateOrganizationRequest {
  organizationCode: string;
  organizationName: string;
  taxCode?: string;
  address?: string;
  effectiveDate?: string;
}

export interface UpdateOrganizationRequest {
  organizationName: string;
  taxCode?: string;
  address?: string;
  status?: string;
}

export const organizationApi = {
  getAll: async (): Promise<ApiResponse<OrganizationItem[]>> => {
    const response =
      await axiosInstance.get<ApiResponse<OrganizationItem[]>>("/Organizations");

    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<OrganizationItem>> => {
    const response =
      await axiosInstance.get<ApiResponse<OrganizationItem>>(`/Organizations/${id}`);

    return response.data;
  },

  create: async (
    data: CreateOrganizationRequest,
  ): Promise<ApiResponse<OrganizationItem>> => {
    const response = await axiosInstance.post<ApiResponse<OrganizationItem>>(
      "/Organizations",
      data,
    );

    return response.data;
  },

  update: async (
    id: string,
    data: UpdateOrganizationRequest,
  ): Promise<ApiResponse<OrganizationItem>> => {
    const response = await axiosInstance.put<ApiResponse<OrganizationItem>>(
      `/Organizations/${id}`,
      data,
    );

    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<void>> => {
    const response = await axiosInstance.delete<ApiResponse<void>>(
      `/Organizations/${id}`,
    );

    return response.data;
  },
};

export default organizationApi;
