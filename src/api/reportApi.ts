import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { facilityApi } from "./facilityApi";
import { deviceApi } from "./deviceApi";
import { broadcastApi } from "./broadcastApi";
import { mediaApi } from "./mediaApi";

import type {
  FacilityReportItem,
  FacilityProviderStatistic,
  FacilityCircleStatistic,
} from "../pages/reports/types/report.types";

import type {
  BroadcastReportItem,
  BroadcastStatistic,
  BroadcastCircleStatistic,
} from "../pages/reports/types/broadcastReport.types";

import type {
  DeviceReportItem,
  DeviceBroadcastStatistic,
  DeviceCircleStatistic,
} from "../pages/reports/types/deviceReport.types";

import type {
  SourceReportItem,
  SourceBroadcastStatistic,
  SourceCircleStatistic,
} from "../pages/reports/types/sourceReport.types";

export interface ReportFilterParams {
  organizationId?: string;
  date?: Dayjs | null;
  time?: Dayjs | null;
}

const CHART_COLORS = [
  { color: "#34CD26", bg: "#E3FFE1" },
  { color: "#5490EB", bg: "#E1EDFF" },
  { color: "#FEB700", bg: "#FFF5E1" },
  { color: "#FF85B1", bg: "#FFE8F0" },
  { color: "#C1B6F2", bg: "#F1EDFF" },
  { color: "#72F27F", bg: "#E7FDE9" },
  { color: "#FFC93F", bg: "#FFF7DF" },
];

export const reportApi = {
  /**
   * Báo cáo cơ sở: danh sách cơ sở, số cấp con, phân bố thiết bị theo nhà cung cấp
   */
  getFacilityReports: async (
    params?: ReportFilterParams,
  ): Promise<{
    items: FacilityReportItem[];
    providerStats: FacilityProviderStatistic[];
    circleStats: FacilityCircleStatistic[];
  }> => {
    try {
      const orgId = params?.organizationId || "94edb2c4-12d3-4ac2-b637-a39a82e0f589";
      const [facilitiesRes, devices] = await Promise.all([
        facilityApi.getByOrganization(orgId),
        deviceApi.getAll({ organizationId: orgId }).catch(() => []),
      ]);

      const facilities = facilitiesRes.data || [];
      if (facilities.length === 0) {
        return {
          items: [],
          providerStats: [],
          circleStats: [],
        };
      }

      // Lọc thiết bị theo ngày/giờ nếu có
      let filteredDevices = devices || [];
      if (params?.date) {
        filteredDevices = filteredDevices.filter((d) =>
          d.createdAt ? dayjs(d.createdAt).isSame(params.date, "day") : true,
        );
      }
      if (params?.time) {
        filteredDevices = filteredDevices.filter((d) =>
          d.createdAt ? dayjs(d.createdAt).format("HH") === params.time!.format("HH") : true,
        );
      }

      // Lấy danh sách cơ sở cấp 1 hoặc tất cả cơ sở
      const rootFacilities = facilities.filter(
        (f) => !f.parentId || f.parentId === "00000000-0000-0000-0000-000000000000",
      );
      const displayFacilities =
        rootFacilities.length > 0 ? rootFacilities : facilities;

      // Đếm số cấp con của từng cơ sở
      const items: FacilityReportItem[] = displayFacilities.map((f) => {
        const childrenCount = facilities.filter((c) => c.parentId === f.id).length;
        return {
          id: f.id,
          facilityName: f.facilityName,
          totalChildren: childrenCount,
        };
      });

      // Thống kê thiết bị theo nhà cung cấp cho từng cơ sở (số liệu thực tế)
      const providerStats: FacilityProviderStatistic[] = displayFacilities.map(
        (f) => {
          const facDevices = filteredDevices.filter((d) => d.facilityId === f.id);

          let viettel = 0;
          let mobifone = 0;
          let provider1 = 0;
          let provider2 = 0;
          let provider3 = 0;

          facDevices.forEach((d) => {
            const vName = (d.vendorName || "").toLowerCase();
            if (vName.includes("viettel")) viettel += 1;
            else if (vName.includes("mobifone")) mobifone += 1;
            else if (vName.includes("1")) provider1 += 1;
            else if (vName.includes("2")) provider2 += 1;
            else provider3 += 1;
          });

          return {
            facilityName: f.facilityName,
            provider3,
            provider2,
            provider1,
            viettel,
            mobifone,
          };
        },
      );

      // Thống kê biểu đồ tròn phân bố thiết bị theo cơ sở
      const circleStats: FacilityCircleStatistic[] = displayFacilities.map(
        (f, idx) => {
          const colorPair = CHART_COLORS[idx % CHART_COLORS.length];
          const facDevices = filteredDevices.filter((d) => d.facilityId === f.id);

          return {
            id: f.id,
            facilityName: f.facilityName,
            value: facDevices.length,
            color: colorPair.color,
            backgroundColor: colorPair.bg,
          };
        },
      );

      return {
        items,
        providerStats,
        circleStats,
      };
    } catch (err) {
      console.error("Lỗi khi tổng hợp báo cáo cơ sở:", err);
      return {
        items: [],
        providerStats: [],
        circleStats: [],
      };
    }
  },

  /**
   * Báo cáo bản tin: trạng thái bản tin theo cơ sở
   */
  getBroadcastReports: async (
    params?: ReportFilterParams,
  ): Promise<{
    items: BroadcastReportItem[];
    stats: BroadcastStatistic[];
    circleStats: BroadcastCircleStatistic[];
  }> => {
    try {
      const orgId = params?.organizationId || "94edb2c4-12d3-4ac2-b637-a39a82e0f589";
      const [facilitiesRes, broadcastsRes, devices] = await Promise.all([
        facilityApi.getByOrganization(orgId),
        broadcastApi.getList({ pageIndex: 1, pageSize: 500, organizationId: orgId }).catch(() => ({ items: [] })),
        deviceApi.getAll({ organizationId: orgId }).catch(() => []),
      ]);

      const facilities = facilitiesRes.data || [];
      const broadcasts = broadcastsRes.items || [];

      if (facilities.length === 0) {
        return {
          items: [],
          stats: [],
          circleStats: [],
        };
      }

      // Lọc bản tin theo ngày/giờ nếu có
      let filteredBroadcasts = broadcasts;
      if (params?.date) {
        filteredBroadcasts = filteredBroadcasts.filter((b) =>
          b.createdAt ? dayjs(b.createdAt).isSame(params.date, "day") : false,
        );
      }
      if (params?.time) {
        filteredBroadcasts = filteredBroadcasts.filter((b) =>
          b.createdAt ? dayjs(b.createdAt).format("HH") === params.time!.format("HH") : false,
        );
      }

      const displayFacilities = facilities;

      const items: BroadcastReportItem[] = displayFacilities.map((f) => {
        const facDevices = (devices || []).filter((d) => d.facilityId === f.id);
        const count = facDevices.length;
        const otherDevices = facDevices.filter(
          (d) => (d.vendorName || "").toLowerCase().includes("khác") || !d.vendorName,
        );
        return {
          id: f.id,
          facilityName: f.facilityName,
          deviceCount: count,
          otherDeviceCount: otherDevices.length,
        };
      });

      const stats: BroadcastStatistic[] = displayFacilities.map((f) => {
        const facBroadcasts = filteredBroadcasts.filter((b) => b.facilityId === f.id);
        let playing = 0;
        let cancelled = 0;
        let completed = 0;
        let unscheduled = 0;

        facBroadcasts.forEach((b) => {
          const status = (b.status || "").toLowerCase();
          if (status.includes("đang phát") || status.includes("playing")) {
            playing += 1;
          } else if (status.includes("hủy") || status.includes("cancelled")) {
            cancelled += 1;
          } else if (status.includes("xong") || status.includes("completed")) {
            completed += 1;
          } else {
            unscheduled += 1;
          }
        });

        return {
          facilityName: f.facilityName,
          playing,
          cancelled,
          completed,
          unscheduled,
        };
      });

      const circleStats: BroadcastCircleStatistic[] = displayFacilities.map(
        (f, idx) => {
          const colorPair = CHART_COLORS[idx % CHART_COLORS.length];
          const facBroadcasts = filteredBroadcasts.filter((b) => b.facilityId === f.id);

          return {
            id: f.id,
            facilityName: f.facilityName,
            value: facBroadcasts.length,
            color: colorPair.color,
            backgroundColor: colorPair.bg,
          };
        },
      );

      return {
        items,
        stats,
        circleStats,
      };
    } catch (err) {
      console.error("Lỗi khi tổng hợp báo cáo bản tin:", err);
      return {
        items: [],
        stats: [],
        circleStats: [],
      };
    }
  },

  /**
   * Báo cáo thiết bị: số lượng thiết bị và tình trạng bản tin trên thiết bị theo cơ sở
   */
  getDeviceReports: async (
    params?: ReportFilterParams,
  ): Promise<{
    items: DeviceReportItem[];
    stats: DeviceBroadcastStatistic[];
    circleStats: DeviceCircleStatistic[];
  }> => {
    try {
      const orgId = params?.organizationId || "94edb2c4-12d3-4ac2-b637-a39a82e0f589";
      const [facilitiesRes, devices, broadcastsRes] = await Promise.all([
        facilityApi.getByOrganization(orgId),
        deviceApi.getAll({ organizationId: orgId }).catch(() => []),
        broadcastApi.getList({ pageIndex: 1, pageSize: 500, organizationId: orgId }).catch(() => ({ items: [] })),
      ]);

      const facilities = facilitiesRes.data || [];
      if (facilities.length === 0) {
        return {
          items: [],
          stats: [],
          circleStats: [],
        };
      }

      let filteredDevices = devices || [];
      if (params?.date) {
        filteredDevices = filteredDevices.filter((d) =>
          d.createdAt ? dayjs(d.createdAt).isSame(params.date, "day") : true,
        );
      }
      if (params?.time) {
        filteredDevices = filteredDevices.filter((d) =>
          d.createdAt ? dayjs(d.createdAt).format("HH") === params.time!.format("HH") : true,
        );
      }

      let filteredBroadcasts = broadcastsRes.items || [];
      if (params?.date) {
        filteredBroadcasts = filteredBroadcasts.filter((b) =>
          b.createdAt ? dayjs(b.createdAt).isSame(params.date, "day") : false,
        );
      }
      if (params?.time) {
        filteredBroadcasts = filteredBroadcasts.filter((b) =>
          b.createdAt ? dayjs(b.createdAt).format("HH") === params.time!.format("HH") : false,
        );
      }

      const displayFacilities = facilities;

      const items: DeviceReportItem[] = displayFacilities.map((f) => {
        const facDevices = filteredDevices.filter((d) => d.facilityId === f.id);
        const count = facDevices.length;
        const otherDevices = facDevices.filter(
          (d) => (d.vendorName || "").toLowerCase().includes("khác") || !d.vendorName,
        );
        return {
          id: f.id,
          facilityName: f.facilityName,
          deviceCount: count,
          otherDeviceCount: otherDevices.length,
        };
      });

      const stats: DeviceBroadcastStatistic[] = displayFacilities.map((f) => {
        const facBroadcasts = filteredBroadcasts.filter((b) => b.facilityId === f.id);
        let playing = 0;
        let cancelled = 0;
        let completed = 0;
        let unscheduled = 0;

        facBroadcasts.forEach((b) => {
          const status = (b.status || "").toLowerCase();
          if (status.includes("đang phát") || status.includes("playing")) playing += 1;
          else if (status.includes("hủy") || status.includes("cancelled")) cancelled += 1;
          else if (status.includes("xong") || status.includes("completed")) completed += 1;
          else unscheduled += 1;
        });

        return {
          facilityName: f.facilityName,
          playing,
          cancelled,
          completed,
          unscheduled,
        };
      });

      const circleStats: DeviceCircleStatistic[] = displayFacilities.map(
        (f, idx) => {
          const colorPair = CHART_COLORS[idx % CHART_COLORS.length];
          const facDevices = filteredDevices.filter((d) => d.facilityId === f.id);

          return {
            id: f.id,
            facilityName: f.facilityName,
            value: facDevices.length,
            color: colorPair.color,
            backgroundColor: colorPair.bg,
          };
        },
      );

      return {
        items,
        stats,
        circleStats,
      };
    } catch (err) {
      console.error("Lỗi khi tổng hợp báo cáo thiết bị:", err);
      return {
        items: [],
        stats: [],
        circleStats: [],
      };
    }
  },

  /**
   * Báo cáo nguồn tin: thống kê nguồn tin và trạng thái phát sóng theo cơ sở
   */
  getSourceReports: async (
    params?: ReportFilterParams,
  ): Promise<{
    items: SourceReportItem[];
    stats: SourceBroadcastStatistic[];
    circleStats: SourceCircleStatistic[];
  }> => {
    try {
      const orgId = params?.organizationId || "94edb2c4-12d3-4ac2-b637-a39a82e0f589";
      const [facilitiesRes, mediaList, broadcastsRes] = await Promise.all([
        facilityApi.getByOrganization(orgId),
        mediaApi.getAll().catch(() => []),
        broadcastApi.getList({ pageIndex: 1, pageSize: 500, organizationId: orgId }).catch(() => ({ items: [] })),
      ]);

      const facilities = facilitiesRes.data || [];
      if (facilities.length === 0) {
        return {
          items: [],
          stats: [],
          circleStats: [],
        };
      }

      let filteredMedia = mediaList || [];
      if (params?.date) {
        filteredMedia = filteredMedia.filter((m) =>
          m.createdAt ? dayjs(m.createdAt).isSame(params.date, "day") : false,
        );
      }
      if (params?.time) {
        filteredMedia = filteredMedia.filter((m) =>
          m.createdAt ? dayjs(m.createdAt).format("HH") === params.time!.format("HH") : false,
        );
      }

      let filteredBroadcasts = broadcastsRes.items || [];
      if (params?.date) {
        filteredBroadcasts = filteredBroadcasts.filter((b) =>
          b.createdAt ? dayjs(b.createdAt).isSame(params.date, "day") : false,
        );
      }
      if (params?.time) {
        filteredBroadcasts = filteredBroadcasts.filter((b) =>
          b.createdAt ? dayjs(b.createdAt).format("HH") === params.time!.format("HH") : false,
        );
      }

      const displayFacilities = facilities;

      const items: SourceReportItem[] = displayFacilities.map((f) => {
        const facMedia = filteredMedia.filter((m) => m.facilityId === f.id);
        return {
          id: f.id,
          facilityName: f.facilityName,
          deviceCount: facMedia.length,
          otherDeviceCount: 0,
        };
      });

      const stats: SourceBroadcastStatistic[] = displayFacilities.map((f) => {
        const facBroadcasts = filteredBroadcasts.filter((b) => b.facilityId === f.id);
        let playing = 0;
        let cancelled = 0;
        let completed = 0;
        let unscheduled = 0;

        facBroadcasts.forEach((b) => {
          const status = (b.status || "").toLowerCase();
          if (status.includes("đang phát") || status.includes("playing")) playing += 1;
          else if (status.includes("hủy") || status.includes("cancelled")) cancelled += 1;
          else if (status.includes("xong") || status.includes("completed")) completed += 1;
          else unscheduled += 1;
        });

        return {
          facilityName: f.facilityName,
          playing,
          cancelled,
          completed,
          unscheduled,
        };
      });

      const circleStats: SourceCircleStatistic[] = displayFacilities.map(
        (f, idx) => {
          const colorPair = CHART_COLORS[idx % CHART_COLORS.length];
          const facMedia = filteredMedia.filter((m) => m.facilityId === f.id);

          return {
            id: f.id,
            facilityName: f.facilityName,
            value: facMedia.length,
            color: colorPair.color,
            backgroundColor: colorPair.bg,
          };
        },
      );

      return {
        items,
        stats,
        circleStats,
      };
    } catch (err) {
      console.error("Lỗi khi tổng hợp báo cáo nguồn tin:", err);
      return {
        items: [],
        stats: [],
        circleStats: [],
      };
    }
  },
};

export default reportApi;
