import { useEffect, useMemo, useState } from "react";
import { MapPin, MonitorPlay, AudioLines, RefreshCw } from "lucide-react";
import { Spin } from "antd";

import DashboardStatCard from "../../../components/dashboard/DashboardStatCard/DashboardStatCard";
import DashboardMap from "../../../components/dashboard/DashboardMap/DashboardMap";
import AppSelect from "../../../components/common/AppSelect";

import type {
  DashboardStatCardProps,
  DashboardMapDevice,
} from "../../../components/dashboard/dashboard.types";
import type { FilterStatus } from "./types/dashboardAdmin.types";

import { organizationApi } from "../../../api/organizationApi";
import type { OrganizationItem } from "../../../api/organizationApi";
import { subscriptionApi } from "../../../api/subscriptionApi";
import { mediaApi } from "../../../api/mediaApi";
import { deviceApi } from "../../../api/deviceApi";

import "./DashboardPage.css";

const STATUS_OPTIONS = [
  { label: "Tất cả", value: "all" },
  { label: "Đang hoạt động", value: "online" },
  { label: "Ngưng hoạt động", value: "offline" },
];

interface DashboardStats {
  totalOrgs: number;
  expiredOrgs: number;
  activeOrgs: number;
  usedStorageGB: number;
  totalRegisteredStorageGB: number;
}

function DashboardPage() {
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [orgFilter, setOrgFilter] = useState<string>("all");

  const [orgList, setOrgList] = useState<OrganizationItem[]>([]);
  const [rawDevices, setRawDevices] = useState<DashboardMapDevice[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalOrgs: 0,
    expiredOrgs: 0,
    activeOrgs: 0,
    usedStorageGB: 0,
    totalRegisteredStorageGB: 0,
  });

  // Tải dữ liệu tổng hợp từ các API Backend
  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [orgsRes, subsRes, pkgsRes, mediaRes, mapDevicesRes] =
        await Promise.allSettled([
          organizationApi.getAll(),
          subscriptionApi.getSubscriptions(),
          subscriptionApi.getPackages(),
          mediaApi.getAll(),
          deviceApi.getMap(),
        ]);

      // 1. Tổ chức
      let orgs: OrganizationItem[] = [];
      if (orgsRes.status === "fulfilled" && orgsRes.value?.data) {
        orgs = Array.isArray(orgsRes.value.data) ? orgsRes.value.data : [];
      }
      setOrgList(orgs);

      const orgMap = new Map<string, string>();
      orgs.forEach((o) => {
        orgMap.set(o.id, o.organizationName);
      });

      // 2. Thuê bao & Gói cước
      const subs = subsRes.status === "fulfilled" ? subsRes.value : [];
      const pkgs = pkgsRes.status === "fulfilled" ? pkgsRes.value : [];

      const pkgMap = new Map<string, number>();
      pkgs.forEach((p) => {
        pkgMap.set(p.id, p.maxStorageGB || 0);
      });

      // Phân loại tổ chức còn hạn / hết hạn
      const now = new Date();
      let activeOrgCount = 0;
      let expiredOrgCount = 0;

      orgs.forEach((org) => {
        const orgSubs = subs.filter((s) => s.organizationId === org.id);
        if (orgSubs.length === 0) {
          const statusLower = (org.status || "").toLowerCase();
          if (statusLower.includes("hết hạn") || statusLower.includes("expired")) {
            expiredOrgCount++;
          } else {
            activeOrgCount++;
          }
        } else {
          const hasActiveSub = orgSubs.some((s) => {
            const sLower = (s.status || "").toLowerCase();
            const isActiveStatus =
              sLower.includes("còn hạn") ||
              sLower.includes("hoạt động") ||
              sLower.includes("active");
            const isNotExpiredDate = s.endDate ? new Date(s.endDate) > now : true;
            return isActiveStatus && isNotExpiredDate;
          });

          if (hasActiveSub) {
            activeOrgCount++;
          } else {
            expiredOrgCount++;
          }
        }
      });

      // Tính tổng dung lượng đăng ký (GB)
      let totalRegisteredGB = 0;
      subs.forEach((sub) => {
        if (typeof sub.customStorageGB === "number" && sub.customStorageGB > 0) {
          totalRegisteredGB += sub.customStorageGB;
        } else if (sub.packageId) {
          totalRegisteredGB += pkgMap.get(sub.packageId) || 0;
        }
      });

      // 3. Dung lượng đã sử dụng (GB)
      let usedGB = 0;
      if (mediaRes.status === "fulfilled" && Array.isArray(mediaRes.value)) {
        const totalBytes = mediaRes.value.reduce(
          (acc, m) => acc + (Number(m.fileSize) || 0),
          0,
        );
        usedGB = Math.round((totalBytes / (1024 * 1024 * 1024)) * 100) / 100;
      }

      setStats({
        totalOrgs: orgs.length,
        expiredOrgs: expiredOrgCount,
        activeOrgs: activeOrgCount,
        usedStorageGB: usedGB,
        totalRegisteredStorageGB: totalRegisteredGB,
      });

      // 4. Thiết bị trên bản đồ
      let loadedDevices: DashboardMapDevice[] = [];
      if (
        mapDevicesRes.status === "fulfilled" &&
        Array.isArray(mapDevicesRes.value)
      ) {
        loadedDevices = mapDevicesRes.value
          .filter(
            (d) =>
              Number.isFinite(d.latitude) &&
              Number.isFinite(d.longitude) &&
              d.latitude !== 0 &&
              d.longitude !== 0,
          )
          .map((d) => ({
            id: d.deviceId,
            name: d.deviceName || d.deviceCode,
            organizationId: d.organizationId,
            organization: orgMap.get(d.organizationId) || "Tổ chức",
            address: d.installationAddress || "Chưa có địa chỉ",
            lat: d.latitude,
            lng: d.longitude,
            status:
              (d.connectionStatus || "").toLowerCase() === "online"
                ? "online"
                : "offline",
          }));
      }

      // Nếu API map không có thiết bị có tọa độ, thử kiểm tra deviceApi.getAll()
      if (loadedDevices.length === 0) {
        try {
          const allDevs = await deviceApi.getAll().catch(() => []);
          loadedDevices = (allDevs || [])
            .filter(
              (d) =>
                d.latitude !== null &&
                d.longitude !== null &&
                Number.isFinite(d.latitude) &&
                Number.isFinite(d.longitude) &&
                d.latitude !== 0 &&
                d.longitude !== 0,
            )
            .map((d) => ({
              id: d.id,
              name: d.deviceName || d.deviceCode,
              organizationId: d.organizationId,
              organization: orgMap.get(d.organizationId || "") || "Tổ chức",
              address: d.installationAddress || "Chưa có địa chỉ",
              lat: Number(d.latitude),
              lng: Number(d.longitude),
              status:
                (d.connectionStatus || "").toLowerCase() === "online"
                  ? "online"
                  : "offline",
            }));
        } catch {
          // Không thể lấy thêm thiết bị
        }
      }

      setRawDevices(loadedDevices);
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu Dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboardData();
  }, []);

  // Danh sách options cho bộ lọc Tổ chức
  const orgOptions = useMemo(() => {
    return [
      { label: "Tất cả", value: "all" },
      ...orgList.map((org) => ({
        label: org.organizationName,
        value: org.id,
      })),
    ];
  }, [orgList]);

  // Lọc thiết bị hiển thị trên bản đồ theo tổ chức và trạng thái
  const visibleDevices = useMemo(() => {
    return rawDevices.filter((device) => {
      const matchStatus =
        statusFilter === "all" || device.status === statusFilter;

      const matchOrg =
        orgFilter === "all" ||
        device.organizationId === orgFilter ||
        device.organization === orgFilter;

      return matchStatus && matchOrg;
    });
  }, [rawDevices, statusFilter, orgFilter]);

  // Danh sách các thẻ thống kê tổng quan
  const statCards: (DashboardStatCardProps & { key: string })[] = [
    {
      key: "orgs",
      variant: "pink",
      icon: MapPin,
      title: "Tổ chức",
      value: stats.totalOrgs,
    },
    {
      key: "expired",
      variant: "green",
      icon: MonitorPlay,
      title: "Tổ chức hết hạn",
      value: stats.expiredOrgs,
    },
    {
      key: "active",
      variant: "light-pink",
      icon: AudioLines,
      title: "Tổ chức còn hạn",
      value: stats.activeOrgs,
    },
    {
      key: "used_storage",
      variant: "blue",
      title: "Dung lượng tổ chức đã sử dụng",
      value: stats.usedStorageGB,
      unit: "GB",
    },
    {
      key: "total_storage",
      variant: "orange",
      title: "Dung lượng tổ chức đã đăng ký",
      value: stats.totalRegisteredStorageGB,
      unit: "GB",
    },
  ];

  return (
    <div className="dash-admin-wrapper">
      {/* 5 Thẻ thống kê tổng quan */}
      <div className="dash-admin-stats">
        {statCards.map(({ key, ...props }) => (
          <DashboardStatCard key={key} {...props} />
        ))}
      </div>

      {/* Bộ lọc Tổ chức & Trạng thái hoạt động */}
      <div className="dash-admin-filters">
        <div className="dash-admin-filter-field">
          <label htmlFor="dash-admin-org" className="dash-admin-filter-label">
            Tổ chức
          </label>

          <AppSelect
            id="dash-admin-org"
            width={210}
            value={orgFilter}
            onChange={(value) => setOrgFilter(value as string)}
            options={orgOptions}
          />
        </div>

        <div className="dash-admin-filter-field">
          <label
            htmlFor="dash-admin-status"
            className="dash-admin-filter-label">
            Trạng thái hoạt động
          </label>

          <AppSelect
            id="dash-admin-status"
            width={210}
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as FilterStatus)}
            options={STATUS_OPTIONS}
          />
        </div>

        {/* Nút làm mới dữ liệu */}
        <button
          type="button"
          className="dash-admin-refresh-btn"
          onClick={() => void fetchDashboardData()}
          title="Làm mới dữ liệu"
          disabled={loading}>
          <RefreshCw size={16} className={loading ? "spin-icon" : ""} />
        </button>
      </div>

      {/* Bản đồ thiết bị */}
      <div className="dash-admin-map-container">
        {loading && (
          <div className="dash-admin-map-loading">
            <Spin tip="Đang tải dữ liệu bản đồ..." />
          </div>
        )}
        <DashboardMap devices={visibleDevices} />
      </div>
    </div>
  );
}

export default DashboardPage;
