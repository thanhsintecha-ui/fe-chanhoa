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
export interface OrganizationQuota {
  maxDevices: number | null;
  maxStorageGB: number;
}
export const subscriptionApi = {
  // Lấy toàn bộ danh sách đăng ký thuê bao
  getSubscriptions: async (): Promise<SubscriptionItem[]> => {
    try {
      const response =
        await axiosInstance.get<ApiResponse<SubscriptionItem[]>>(
          "/Subscriptions",
        );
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
  // Lấy giới hạn thiết bị và dung lượng của tổ chức
  getOrganizationQuota: async (
    organizationId?: string,
  ): Promise<OrganizationQuota> => {
    const emptyQuota: OrganizationQuota = {
      maxDevices: null,
      maxStorageGB: 0,
    };

    if (!organizationId) return emptyQuota;

    const [subs, pkgs] = await Promise.all([
      subscriptionApi.getSubscriptions(),
      subscriptionApi.getPackages(),
    ]);

    const now = Date.now();

    const orgSub = subs
      .filter((sub) => {
        const status = sub.status.trim().toLowerCase();

        return (
          sub.organizationId === organizationId &&
          ["còn hạn", "hoạt động", "active"].includes(status) &&
          new Date(sub.startDate).getTime() <= now &&
          new Date(sub.endDate).getTime() >= now
        );
      })
      .sort(
        (a, b) =>
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      )[0];

    if (!orgSub) return emptyQuota;

    const pkg = pkgs.find((item) => item.id === orgSub.packageId);

    return {
      maxDevices: orgSub.customMaxDevices ?? pkg?.maxDevices ?? null,

      maxStorageGB: orgSub.customStorageGB ?? pkg?.maxStorageGB ?? 0,
    };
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

      const orgSub =
        subs.find(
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
        if (
          pkg &&
          typeof pkg.maxStorageGB === "number" &&
          pkg.maxStorageGB > 0
        ) {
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
