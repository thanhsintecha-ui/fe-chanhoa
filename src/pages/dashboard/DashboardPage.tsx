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
import type { Facility } from "../../types/facility.types";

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
function hasValidCoordinates(
  lat: unknown,
  lng: unknown,
): lat is number {
  return (
    typeof lat === "number" &&
    !isNaN(lat) &&
    lat !== 0 &&
    typeof lng === "number" &&
    !isNaN(lng) &&
    lng !== 0
  );
}

// Đếm đệ quy toàn bộ cơ sở trong cây phân cấp
function countAllFacilityNodes(nodes: Array<{ id: string; children?: any[] }>): number {
  let count = 0;
  for (const node of nodes) {
    count += 1;
    if (node.children && Array.isArray(node.children) && node.children.length > 0) {
      count += countAllFacilityNodes(node.children);
    }
  }
  return count;
}

// Tìm cơ sở trong cây và đếm toàn bộ cơ sở con trực thuộc
function findAndCountSubtree(
  nodes: Array<{ id: string; children?: any[] }>,
  targetId: string,
): number | null {
  for (const node of nodes) {
    if (node.id === targetId) {
      return countAllFacilityNodes([node]);
    }
    if (node.children && Array.isArray(node.children) && node.children.length > 0) {
      const subCount = findAndCountSubtree(node.children, targetId);
      if (subCount !== null) return subCount;
    }
  }
  return null;
}

// Đếm tất cả cơ sở con cháu từ mảng phẳng theo parentId
function countFlatSubtree(allFacilities: Facility[], rootId: string): number {
  const childIds = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const fac of allFacilities) {
      if (fac.parentId && childIds.has(fac.parentId) && !childIds.has(fac.id)) {
        childIds.add(fac.id);
        added = true;
      }
    }
  }
  return childIds.size;
}

function DashboardPage() {
  const navigate = useNavigate();
  const { selectedFacilityId, selectedFacility, facilities: facilitiesTree } =
    useFacility();

  const [status, setStatus] = useState<DashboardFilterStatus>("all");
  const [loading, setLoading] = useState<boolean>(false);

  // Thống kê số lượng: khởi tạo bằng 0, không sử dụng số liệu mock
  const [sitesCount, setSitesCount] = useState<number>(0);
  const [onlineDevices, setOnlineDevices] = useState<number>(0);
  const [totalDevices, setTotalDevices] = useState<number>(0);
  const [broadcastsCount, setBroadcastsCount] = useState<number>(0);

  // Dung lượng lưu trữ: khởi tạo bằng 0
  const [storageUsed, setStorageUsed] = useState<number>(0);
  const [storageTotal, setStorageTotal] = useState<number>(0);

  // Danh sách thiết bị cho bản đồ: khởi tạo mảng rỗng
  const [devices, setDevices] = useState<DashboardMapDevice[]>([]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    const organizationId = selectedFacility?.organizationId || undefined;
    const facilityId = selectedFacilityId || undefined;

    // 1. Lấy dữ liệu cơ sở (xác định đúng phạm vi và đếm cả cơ sở phân cấp)
    const fetchFacilities = async () => {
      try {
        if (organizationId) {
          const res = await facilityApi.getByOrganization(organizationId);
          if (isMounted && res.success && Array.isArray(res.data)) {
            const allFacs = res.data;
            if (facilityId) {
              const count = countFlatSubtree(allFacs, facilityId);
              setSitesCount(count);
            } else {
              setSitesCount(allFacs.length);
            }
            return;
          }
        }

        // Fallback từ cây cơ sở context nếu API rỗng/lỗi
        if (isMounted && facilitiesTree && facilitiesTree.length > 0) {
          if (facilityId) {
            const subCount = findAndCountSubtree(facilitiesTree, facilityId);
            setSitesCount(subCount !== null ? subCount : 1);
          } else {
            setSitesCount(countAllFacilityNodes(facilitiesTree));
          }
          return;
        }

        if (isMounted) {
          setSitesCount(0);
        }
      } catch (err) {
        console.warn("Không thể tải số lượng cơ sở từ API:", err);
        if (isMounted) {
          setSitesCount(0);
        }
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
          const online = allDevices.filter((d) =>
            isDeviceOnline(d.connectionStatus),
          ).length;

          setTotalDevices(total);
          setOnlineDevices(online);

          // Lọc các thiết bị có tọa độ thực tế để hiển thị trên bản đồ (không gán tọa độ giả)
          const validCoordsDevices: DashboardMapDevice[] = allDevices
            .filter((item) => hasValidCoordinates(item.latitude, item.longitude))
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
          const online = mapItems.filter((d) =>
            isDeviceOnline(d.connectionStatus),
          ).length;

          setTotalDevices(total);
          setOnlineDevices(online);

          const validMapDevices: DashboardMapDevice[] = mapItems
            .filter((item) => hasValidCoordinates(item.latitude, item.longitude))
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
        setOnlineDevices(0);
        setDevices([]);
      } catch (err) {
        console.warn("Không thể tải danh sách thiết bị từ API:", err);
        if (isMounted) {
          setTotalDevices(0);
          setOnlineDevices(0);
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

    // 4. Lấy dung lượng được cấp và đã sử dụng theo đúng tổ chức từ Backend
    const fetchStorage = async () => {
      try {
        const [quotaGB, mediaList] = await Promise.all([
          subscriptionApi.getOrganizationStorageQuota(organizationId),
          mediaApi.getAll().catch(() => []),
        ]);

        if (!isMounted) return;

        setStorageTotal(quotaGB || 0);

        if (Array.isArray(mediaList) && mediaList.length > 0) {
          // Lọc đúng phạm vi tổ chức và cơ sở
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
        console.warn("Không thể tính dung lượng lưu trữ từ API:", err);
        if (isMounted) {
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
        {/* Thống kê tổng quan: hỗ trợ nhấn vào từng card để xem chi tiết tương ứng */}
        <div className="dashboard-stats">
          <DashboardStatCard
            variant="pink"
            icon={MapPin}
            title="Cơ sở"
            value={sitesCount}
            onClick={() => navigate(ROUTES.FACILITIES)}
          />
          <DashboardStatCard
            variant="green"
            icon={MonitorSpeaker}
            title="Thiết bị phát bản tin điện tử"
            value={onlineDevices}
            total={totalDevices}
            onClick={() => navigate(ROUTES.DEVICES)}
          />
          <DashboardStatCard
            variant="cyan"
            icon={Cast}
            title="Bản tin điện tử"
            value={broadcastsCount}
            onClick={() => navigate(ROUTES.BROADCASTS)}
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

        {/* Bản đồ thiết bị: chỉ hiển thị các thiết bị có tọa độ GPS thực tế */}
        <DashboardMap devices={visibleDevices} />
      </Spin>
    </div>
  );
}

export default DashboardPage;
