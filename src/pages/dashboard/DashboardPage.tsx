import { useEffect, useMemo, useState } from "react";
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

import {
  dashboardStats,
  dashboardStorage,
  dashboardDevices,
} from "./data/dashboard.mock";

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

function DashboardPage() {
  const { selectedFacilityId, selectedFacility, facilities: facilitiesTree } =
    useFacility();

  const [status, setStatus] = useState<DashboardFilterStatus>("all");
  const [loading, setLoading] = useState<boolean>(false);

  // Thống kê số lượng
  const [sitesCount, setSitesCount] = useState<number>(dashboardStats[0].value);
  const [onlineDevices, setOnlineDevices] = useState<number>(
    dashboardStats[1].value,
  );
  const [totalDevices, setTotalDevices] = useState<number>(
    dashboardStats[1].total || 50,
  );
  const [broadcastsCount, setBroadcastsCount] = useState<number>(
    dashboardStats[2].value,
  );

  // Dung lượng lưu trữ
  const [storageUsed, setStorageUsed] = useState<number>(dashboardStorage.used);
  const [storageTotal] = useState<number>(dashboardStorage.total);

  // Danh sách thiết bị cho bản đồ
  const [devices, setDevices] = useState<DashboardMapDevice[]>(dashboardDevices);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const organizationId = selectedFacility?.organizationId || undefined;
    const facilityId = selectedFacilityId || undefined;

    // 1. Lấy dữ liệu cơ sở
    const fetchFacilities = async () => {
      try {
        if (organizationId) {
          const res = await facilityApi.getByOrganization(organizationId);
          if (isMounted && res.success && Array.isArray(res.data)) {
            setSitesCount(res.data.length);
            return;
          }
        }
        if (isMounted && facilitiesTree && facilitiesTree.length > 0) {
          setSitesCount(facilitiesTree.length);
        }
      } catch (err) {
        console.warn("Không thể tải số lượng cơ sở từ API:", err);
      }
    };

    // 2. Lấy dữ liệu thiết bị và tọa độ bản đồ
    const fetchDevices = async () => {
      try {
        // Ưu tiên gọi API lấy tọa độ bản đồ
        const mapItems = await deviceApi.getMap({ organizationId, facilityId });
        if (isMounted && Array.isArray(mapItems) && mapItems.length > 0) {
          const mappedDevices: DashboardMapDevice[] = mapItems.map(
            (item, index) => {
              const conn = (item.connectionStatus || "").toLowerCase();
              const isOnline =
                (conn.includes("kết nối") && !conn.includes("mất")) ||
                conn === "online" ||
                conn === "connected" ||
                conn === "đang hoạt động";

              return {
                id: item.deviceId || String(index + 1),
                name: item.deviceName || item.deviceCode || `Thiết bị ${index + 1}`,
                address: item.installationAddress || "Chưa cập nhật địa chỉ",
                lat:
                  typeof item.latitude === "number" && !isNaN(item.latitude)
                    ? item.latitude
                    : 10.769878 + (index * 0.005),
                lng:
                  typeof item.longitude === "number" && !isNaN(item.longitude)
                    ? item.longitude
                    : 106.651172 + (index * 0.005),
                status: isOnline ? "online" : "offline",
              };
            },
          );

          setDevices(mappedDevices);
          setTotalDevices(mappedDevices.length);
          setOnlineDevices(
            mappedDevices.filter((d) => d.status === "online").length,
          );
          return;
        }

        // Fallback gọi getAll nếu getMap chưa có dữ liệu
        const allDevices = await deviceApi.getAll({
          organizationId,
          facilityId,
        });
        if (isMounted && Array.isArray(allDevices) && allDevices.length > 0) {
          const mappedDevices: DashboardMapDevice[] = allDevices.map(
            (item, index) => {
              const conn = (item.connectionStatus || "").toLowerCase();
              const isOnline =
                item.activeStatus ||
                (conn.includes("kết nối") && !conn.includes("mất")) ||
                conn === "online" ||
                conn === "connected";

              return {
                id: item.id || String(index + 1),
                name: item.deviceName || item.deviceCode || `Thiết bị ${index + 1}`,
                address: item.installationAddress || "Chưa cập nhật địa chỉ",
                lat:
                  typeof item.latitude === "number" && !isNaN(item.latitude)
                    ? item.latitude
                    : 10.769878 + (index * 0.005),
                lng:
                  typeof item.longitude === "number" && !isNaN(item.longitude)
                    ? item.longitude
                    : 106.651172 + (index * 0.005),
                status: isOnline ? "online" : "offline",
              };
            },
          );

          setDevices(mappedDevices);
          setTotalDevices(mappedDevices.length);
          setOnlineDevices(
            mappedDevices.filter((d) => d.status === "online").length,
          );
        }
      } catch (err) {
        console.warn("Không thể tải danh sách thiết bị từ API:", err);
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
        }
      } catch (err) {
        console.warn("Không thể tải số lượng bản tin từ API:", err);
      }
    };

    // 4. Lấy dung lượng media đã sử dụng
    const fetchStorage = async () => {
      try {
        const mediaList = await mediaApi.getAll();
        if (isMounted && Array.isArray(mediaList) && mediaList.length > 0) {
          const totalBytes = mediaList.reduce(
            (acc, m) => acc + (m.fileSize || 0),
            0,
          );
          const usedGB =
            Math.round((totalBytes / (1024 * 1024 * 1024)) * 10) / 10;
          if (usedGB > 0) {
            setStorageUsed(usedGB);
          }
        }
      } catch (err) {
        console.warn("Không thể tính dung lượng lưu trữ từ API:", err);
      }
    };

    Promise.allSettled([
      fetchFacilities(),
      fetchDevices(),
      fetchBroadcasts(),
      fetchStorage(),
    ]).finally(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [selectedFacilityId, selectedFacility?.organizationId, facilitiesTree]);

  const visibleDevices = useMemo(
    () =>
      devices.filter((device) => status === "all" || device.status === status),
    [devices, status],
  );

  return (
    <div className="dashboard-page">
      <Spin spinning={loading} tip="Đang đồng bộ dữ liệu...">
        {/* Thống kê tổng quan */}
        <div className="dashboard-stats">
          <DashboardStatCard
            variant="pink"
            icon={MapPin}
            title="Cơ sở"
            value={sitesCount}
          />
          <DashboardStatCard
            variant="green"
            icon={MonitorSpeaker}
            title="Thiết bị phát bản tin điện tử"
            value={onlineDevices}
            total={totalDevices}
          />
          <DashboardStatCard
            variant="cyan"
            icon={Cast}
            title="Bản tin điện tử"
            value={broadcastsCount}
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
      </Spin>
    </div>
  );
}

export default DashboardPage;
