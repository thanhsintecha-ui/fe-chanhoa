import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Cast, MapPin, MonitorSpeaker } from "lucide-react";
import { Spin } from "antd";

import DashboardStatCard from "../../components/dashboard/DashboardStatCard/DashboardStatCard";
import DashboardStorageCard from "./components/DashboardStorageCard";
import DashboardMap from "../../components/dashboard/DashboardMap/DashboardMap";
import AppSelect from "../../components/common/AppSelect";

import { useFacility } from "../../contexts/FacilityContext";
import deviceApi from "../../api/deviceApi";
import { facilityApi } from "../../api/facilityApi";
import { broadcastApi } from "../../api/broadcastApi";
import mediaApi from "../../api/mediaApi";
import subscriptionApi from "../../api/subscriptionApi";
import { ROUTES } from "../../constants/route.constants";

import type { DashboardFilterStatus } from "./types/dashboard.types";
import type { DashboardMapDevice } from "../../components/dashboard/dashboard.types";

import "leaflet/dist/leaflet.css";
import "./DashboardPage.css";

const statusOptions = [
  {
    label: "Tất cả",
    value: "all",
  },
  {
    label: "Đang hoạt động",
    value: "online",
  },
  {
    label: "Ngưng hoạt động",
    value: "offline",
  },
];

// Hàm kiểm tra thống nhất trạng thái Online theo dữ liệu Backend
export function isDeviceOnline(connectionStatus?: string | null): boolean {
  if (!connectionStatus) return false;
  const conn = connectionStatus.trim().toLowerCase();
  return (
    (conn.includes("kết nối") && !conn.includes("mất")) ||
    conn === "online" ||
    conn === "connected" ||
    conn === "đang hoạt động" ||
    conn === "đang kết nối"
  );
}

// Hàm kiểm tra tọa độ GPS thực tế
function hasValidCoordinates(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    !isNaN(lat) &&
    lat !== 0 &&
    typeof lng === "number" &&
    !isNaN(lng) &&
    lng !== 0
  );
}

function DashboardPage() {
  const navigate = useNavigate();
  const {
    organizationId,
    loading: facilitiesLoading,
    error: facilitiesError,
  } = useFacility();

  const [status, setStatus] = useState<DashboardFilterStatus>("all");
  const [loading, setLoading] = useState<boolean>(false);

  // Thống kê số lượng: khởi tạo bằng 0, không sử dụng số liệu mock
  const [sitesCount, setSitesCount] = useState<number>(0);
  const [totalDevices, setTotalDevices] = useState<number>(0);
  const [broadcastsCount, setBroadcastsCount] = useState<number>(0);
  const [maxDevices, setMaxDevices] = useState<number | null>(null);

  // Dung lượng lưu trữ: khởi tạo bằng 0
  const [storageUsed, setStorageUsed] = useState<number>(0);
  const [storageTotal, setStorageTotal] = useState<number>(0);

  // Danh sách thiết bị cho bản đồ: khởi tạo mảng rỗng
  const [devices, setDevices] = useState<DashboardMapDevice[]>([]);

  useEffect(() => {
    // Chờ Context xác định xong phạm vi tổ chức.
    if (facilitiesLoading) {
      setLoading(true);
      return;
    }
    if (facilitiesError || !organizationId) {
      setSitesCount(0);

      setTotalDevices(0);
      setBroadcastsCount(0);
      setStorageUsed(0);
      setStorageTotal(0);
      setDevices([]);
      setLoading(false);
      setMaxDevices(null);
      return;
    }

    let isMounted = true;
    setLoading(true);

    const facilityId: string | undefined = undefined;
    // 1. Lấy số lượng cơ sở từ Backend
    const fetchFacilities = async () => {
      try {
        const res = await facilityApi.getByOrganization(organizationId);

        if (!isMounted) return;

        if (!res.success || !Array.isArray(res.data)) {
          throw new Error("Dữ liệu cơ sở không hợp lệ.");
        }

        setSitesCount(res.data.length);
      } catch (err) {
        if (!isMounted) return;

        console.error("Không thể tải số lượng cơ sở:", err);
      }
    };

    // 2. Lấy dữ liệu thiết bị (tổng số thiết bị của tổ chức + chỉ hiển thị thiết bị có GPS thực tế trên bản đồ)
    const fetchDevices = async () => {
      try {
        // Lấy toàn bộ thiết bị theo tổ chức/cơ sở để xác định tổng số lượng chuẩn xác
        const allDevices = await deviceApi
          .getAll({ organizationId, facilityId })
          .catch(() => []);

        if (!isMounted) return;

        if (Array.isArray(allDevices) && allDevices.length > 0) {
          const total = allDevices.length;

          setTotalDevices(total);

          // Lọc các thiết bị có tọa độ thực tế để hiển thị trên bản đồ (không gán tọa độ giả)
          const validCoordsDevices: DashboardMapDevice[] = allDevices
            .filter((item) =>
              hasValidCoordinates(item.latitude, item.longitude),
            )
            .map((item) => ({
              id: item.id,
              name: item.deviceName || item.deviceCode || "Thiết bị",
              address: item.installationAddress || "Chưa cập nhật địa chỉ",
              lat: item.latitude as number,
              lng: item.longitude as number,
              status: isDeviceOnline(item.connectionStatus)
                ? "online"
                : "offline",
            }));

          setDevices(validCoordsDevices);
          return;
        }

        // Thử lấy thêm từ API getMap nếu getAll không có bản ghi
        const mapItems = await deviceApi
          .getMap({ organizationId, facilityId })
          .catch(() => []);

        if (!isMounted) return;

        if (Array.isArray(mapItems) && mapItems.length > 0) {
          const total = mapItems.length;

          setTotalDevices(total);

          const validMapDevices: DashboardMapDevice[] = mapItems
            .filter((item) =>
              hasValidCoordinates(item.latitude, item.longitude),
            )
            .map((item) => ({
              id: item.deviceId,
              name: item.deviceName || item.deviceCode || "Thiết bị",
              address: item.installationAddress || "Chưa cập nhật địa chỉ",
              lat: item.latitude as number,
              lng: item.longitude as number,
              status: isDeviceOnline(item.connectionStatus)
                ? "online"
                : "offline",
            }));

          setDevices(validMapDevices);
          return;
        }

        // Nếu API trả rỗng hoặc không có dữ liệu
        setTotalDevices(0);

        setDevices([]);
      } catch (err) {
        console.warn("Không thể tải danh sách thiết bị từ API:", err);
        if (isMounted) {
          setTotalDevices(0);

          setDevices([]);
        }
      }
    };

    // 3. Lấy số lượng bản tin
    const fetchBroadcasts = async () => {
      try {
        const res = await broadcastApi.getList({
          organizationId,
          facilityId,
          pageIndex: 1,
          pageSize: 1,
        });

        if (isMounted && res && typeof res.totalCount === "number") {
          setBroadcastsCount(res.totalCount);
        } else if (isMounted) {
          setBroadcastsCount(0);
        }
      } catch (err) {
        console.warn("Không thể tải số lượng bản tin từ API:", err);
        if (isMounted) {
          setBroadcastsCount(0);
        }
      }
    };
    // 4. Lấy giới hạn gói cước và dung lượng đã sử dụng
    const fetchStorage = async () => {
      try {
        const [quota, mediaList] = await Promise.all([
          subscriptionApi.getOrganizationQuota(organizationId),
          mediaApi.getAll().catch(() => []),
        ]);

        if (!isMounted) return;

        // Giới hạn được cấp theo gói cước
        setMaxDevices(quota.maxDevices);
        setStorageTotal(quota.maxStorageGB);

        // Tính dung lượng đã sử dụng
        if (Array.isArray(mediaList) && mediaList.length > 0) {
          const filteredMedia = mediaList.filter((m) => {
            if (
              organizationId &&
              m.organizationId &&
              m.organizationId !== organizationId
            ) {
              return false;
            }

            if (facilityId && m.facilityId && m.facilityId !== facilityId) {
              return false;
            }

            return true;
          });

          const totalBytes = filteredMedia.reduce(
            (acc, m) => acc + (m.fileSize || 0),
            0,
          );

          const usedGB =
            Math.round((totalBytes / (1024 * 1024 * 1024)) * 10) / 10;

          setStorageUsed(usedGB);
        } else {
          setStorageUsed(0);
        }
      } catch (err) {
        console.warn("Không thể tải thông tin gói cước và dung lượng:", err);

        if (isMounted) {
          setMaxDevices(null);
          setStorageUsed(0);
          setStorageTotal(0);
        }
      }
    };
    Promise.allSettled([
      fetchFacilities(),
      fetchDevices(),
      fetchBroadcasts(),
      fetchStorage(),
    ]).finally(() => {
      if (isMounted) {
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [organizationId, facilitiesLoading, facilitiesError]);

  const visibleDevices = useMemo(
    () =>
      devices.filter((device) => status === "all" || device.status === status),
    [devices, status],
  );

  return (
    <div className="dashboard-page" translate="no" aria-busy={loading}>
      {loading && (
        <div className="dashboard-loading" role="status">
          <Spin size="large" />
          <span>Đang đồng bộ dữ liệu...</span>
        </div>
      )}

      <div className="dashboard-spin">
        {/* Thống kê tổng quan */}
        <div className="dashboard-stats">
          <DashboardStatCard
            variant="pink"
            icon={MapPin}
            title="Cơ sở"
            value={sitesCount}
            onClick={() => navigate(ROUTES.DASHBOARD_FACILITIES)}
          />

          <DashboardStatCard
            variant="green"
            icon={MonitorSpeaker}
            title="Thiết bị phát bản tin điện tử"
            value={totalDevices}
            subtitle={
              maxDevices !== null
                ? `Tối đa: ${maxDevices} thiết bị`
                : "Chưa xác định giới hạn"
            }
            onClick={() => navigate(ROUTES.DASHBOARD_DEVICES)}
          />

          <DashboardStatCard
            variant="cyan"
            icon={Cast}
            title="Bản tin điện tử"
            value={broadcastsCount}
            onClick={() => navigate(ROUTES.DASHBOARD_BROADCASTS)}
          />

          <DashboardStorageCard used={storageUsed} total={storageTotal} />
        </div>

        {/* Lọc trạng thái thiết bị */}
        <div className="dashboard-filter">
          <label htmlFor="dashboard-status" className="dashboard-filter__label">
            Trạng thái
          </label>

          <AppSelect
            id="dashboard-status"
            value={status}
            onChange={(value) => setStatus(value as DashboardFilterStatus)}
            options={statusOptions}
            className="dashboard-filter__select"
            width={210}
          />
        </div>

        {/* Bản đồ thiết bị */}
        <DashboardMap devices={visibleDevices} />
      </div>
    </div>
  );
}

export default DashboardPage;
