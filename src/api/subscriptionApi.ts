import axiosInstance from "./axiosInstance";
import type { ApiResponse } from "../types/api.types";

export interface SubscriptionItem {
  id: string;
  organizationId: string;
  packageId?: string | null;
  startDate: string;
  endDate: string;
  status: string;
  customStorageGB?: number | null;
  customMaxDevices?: number | null;
  customDurationMonths?: number | null;
  customPrice?: number | null;
  customPackageName?: string | null;
  actualPrice: number;
  notes?: string | null;
}

export interface PackageItem {
  id: string;
  packageCode: string;
  packageName: string;
  description?: string | null;
  pricePerMonth: number;
  maxDevices: number;
  maxStorageGB: number;
  durationMonths: number;
  status: string;
  isActive: boolean;
}

export const subscriptionApi = {
  // Lấy toàn bộ danh sách đăng ký thuê bao
  getSubscriptions: async (): Promise<SubscriptionItem[]> => {
    try {
      const response =
        await axiosInstance.get<ApiResponse<SubscriptionItem[]>>("/Subscriptions");
      if (response.data?.success && Array.isArray(response.data.data)) {
        return response.data.data;
      }
      return [];
    } catch {
      return [];
    }
  },

  // Lấy danh sách các gói cước
  getPackages: async (): Promise<PackageItem[]> => {
    try {
      const response =
        await axiosInstance.get<ApiResponse<PackageItem[]>>("/Packages");
      if (response.data?.success && Array.isArray(response.data.data)) {
        return response.data.data;
      }
      return [];
    } catch {
      return [];
    }
  },

  // Lấy tổng dung lượng được cấp (GB) của tổ chức
  getOrganizationStorageQuota: async (
    organizationId?: string,
  ): Promise<number> => {
    if (!organizationId) return 0;
    try {
      const [subs, pkgs] = await Promise.all([
        subscriptionApi.getSubscriptions(),
        subscriptionApi.getPackages(),
      ]);

      const orgSub = subs.find(
        (s) =>
          s.organizationId === organizationId &&
          (s.status?.toLowerCase().includes("hoạt động") ||
            s.status?.toLowerCase().includes("còn hạn") ||
            s.status?.toLowerCase().includes("active")),
      ) || subs.find((s) => s.organizationId === organizationId);

      if (!orgSub) return 0;

      if (
        typeof orgSub.customStorageGB === "number" &&
        orgSub.customStorageGB > 0
      ) {
        return orgSub.customStorageGB;
      }

      if (orgSub.packageId) {
        const pkg = pkgs.find((p) => p.id === orgSub.packageId);
        if (pkg && typeof pkg.maxStorageGB === "number" && pkg.maxStorageGB > 0) {
          return pkg.maxStorageGB;
        }
      }

      return 0;
    } catch {
      return 0;
    }
  },
};

export default subscriptionApi;

