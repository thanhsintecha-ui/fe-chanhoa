import { useEffect, useMemo, useState } from "react";

import { authApi } from "../../../api/authApi";
import { facilityApi } from "../../../api/facilityApi";
import { broadcastApi } from "../../../api/broadcastApi";

import type { Facility } from "../../../types/facility.types";

import type { BroadcastListResponseDto } from "../../../types/broadcast.types";

import { descendantIds } from "./useDashboardDetails";

import {
  DetailLayout,
  FacilityFilter,
  StatusPie,
  DetailTable,
} from "./DashboardDetailShared";

import "./DashboardDetails.css";

const CHART_COLORS = [
  "#286bd2",
  "#f44747",
  "#bfbfbf",
  "#52c41a",
  "#faad14",
  "#722ed1",
  "#13c2c2",
];

function groupBy(
  rows: BroadcastListResponseDto[],
  getKey: (row: BroadcastListResponseDto) => string,
) {
  const groups = new Map<string, BroadcastListResponseDto[]>();

  rows.forEach((row) => {
    const key = getKey(row)?.trim() || "Chưa xác định";

    const items = groups.get(key) ?? [];

    items.push(row);

    groups.set(key, items);
  });

  return Array.from(groups.entries()).map(([name, items], index) => ({
    name,
    items,
    value: items.length,
    color: CHART_COLORS[index % CHART_COLORS.length],
  }));
}

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("vi-VN");
}

function DashboardBroadcastsPage() {
  const [facilities, setFacilities] = useState<Facility[]>([]);

  const [broadcasts, setBroadcasts] = useState<BroadcastListResponseDto[]>([]);

  const [facilityId, setFacilityId] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  /* =========================
     Lấy dữ liệu Backend
  ========================= */

  useEffect(() => {
    let alive = true;

    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const user = await authApi.getMe();

        const organizationId = user.organizationId;

        if (!organizationId) {
          throw new Error("Tài khoản không thuộc tổ chức.");
        }

        const facilityResult =
          await facilityApi.getByOrganization(organizationId);

        if (!facilityResult.success || !Array.isArray(facilityResult.data)) {
          throw new Error("Không thể tải danh sách cơ sở.");
        }

        const allFacilities = facilityResult.data.filter(
          (item) => item.organizationId === organizationId,
        );

        const allowedIds = user.facilityId
          ? descendantIds(allFacilities, user.facilityId)
          : new Set(allFacilities.map((item) => item.id));

        const scopedFacilities = allFacilities.filter((item) =>
          allowedIds.has(item.id),
        );

        /* Lấy toàn bộ các trang bản tin */

        const items: BroadcastListResponseDto[] = [];

        let pageIndex = 1;
        const pageSize = 100;

        while (alive) {
          const result = await broadcastApi.getList({
            organizationId,
            requestingFacilityId: user.facilityId || undefined,
            pageIndex,
            pageSize,
          });

          items.push(...result.items);

          if (!result.hasNextPage || result.items.length === 0) {
            break;
          }

          pageIndex += 1;
        }

        if (!alive) return;

        const uniqueItems = Array.from(
          new Map(items.map((item) => [item.id, item])).values(),
        );

        setFacilities(scopedFacilities);

        setBroadcasts(
          uniqueItems.filter(
            (item) =>
              item.organizationId === organizationId &&
              allowedIds.has(item.facilityId),
          ),
        );
      } catch (err) {
        if (!alive) return;

        setError(
          err instanceof Error ? err.message : "Không thể tải dữ liệu bản tin.",
        );
      } finally {
        if (alive) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      alive = false;
    };
  }, [revision]);

  /* =========================
     Lọc theo cơ sở
  ========================= */

  const filteredBroadcasts = useMemo(() => {
    if (!facilityId) {
      return broadcasts;
    }

    const ids = descendantIds(facilities, facilityId);

    return broadcasts.filter((item) => ids.has(item.facilityId));
  }, [broadcasts, facilities, facilityId]);

  /* =========================
     Thống kê trạng thái
  ========================= */

  const statusGroups = useMemo(
    () => groupBy(filteredBroadcasts, (item) => item.status),
    [filteredBroadcasts],
  );

  /* =========================
     Thống kê loại bản tin
  ========================= */

  const typeGroups = useMemo(
    () => groupBy(filteredBroadcasts, (item) => item.broadcastType),
    [filteredBroadcasts],
  );

  const getFacilityName = (item: BroadcastListResponseDto) =>
    item.facilityName ||
    facilities.find((facility) => facility.id === item.facilityId)
      ?.facilityName ||
    "—";

  /* =========================
     Bảng danh sách bản tin
  ========================= */

  const renderBroadcastTable = (
    title: string,
    rows: BroadcastListResponseDto[],
  ) => (
    <DetailTable<BroadcastListResponseDto>
      title={title}
      rows={rows}
      columns={[
        {
          title: "Bản tin",
          dataIndex: "broadcastName",
        },
        {
          title: "Cơ sở",
          render: (_value, item) => getFacilityName(item),
        },
        {
          title: "Trạng thái",
          dataIndex: "status",
        },
      ]}
      describe={(item) => [
        {
          label: "Mã bản tin",
          value: item.broadcastCode,
        },
        {
          label: "Tên bản tin",
          value: item.broadcastName,
        },
        {
          label: "Cơ sở",
          value: getFacilityName(item),
        },
        {
          label: "Loại bản tin",
          value: item.broadcastType,
        },
        {
          label: "Loại nội dung",
          value: item.contentType,
        },
        {
          label: "Trạng thái",
          value: item.status,
        },
        {
          label: "Độ ưu tiên",
          value: item.priority,
        },
        {
          label: "Số lịch phát",
          value: item.totalSchedules,
        },
        {
          label: "Ngày tạo",
          value: formatDate(item.createdAt),
        },
        {
          label: "Ngày phê duyệt",
          value: formatDate(item.approvedAt),
        },
        {
          label: "Mô tả",
          value: item.description || "—",
        },
      ]}
    />
  );

  /* =========================
     Giao diện
  ========================= */

  return (
    <DetailLayout
      title="Dashboard bản tin"
      loading={loading}
      error={error}
      retry={() => setRevision((value) => value + 1)}>
      {/* Bộ lọc */}

      <div className="dashboard-detail-filters">
        <FacilityFilter
          facilities={facilities}
          value={facilityId}
          onChange={setFacilityId}
        />
      </div>

      {/* Biểu đồ và danh sách */}

      <div className="dashboard-detail-grid">
        {/* Cột trái: Trạng thái */}

        <div>
          <StatusPie title="Tỷ lệ trạng thái bản tin" data={statusGroups} />

          {statusGroups.length > 0
            ? statusGroups.map((group) => (
                <div key={group.name}>
                  {renderBroadcastTable(
                    `Danh sách bản tin ${group.name.toLowerCase()}`,
                    group.items,
                  )}
                </div>
              ))
            : renderBroadcastTable("Danh sách bản tin", [])}
        </div>

        {/* Cột phải: Loại bản tin */}

        <div>
          <StatusPie title="Tỷ lệ loại bản tin" data={typeGroups} />

          {typeGroups.length > 0
            ? typeGroups.map((group) => (
                <div key={group.name}>
                  {renderBroadcastTable(
                    `Danh sách bản tin ${group.name.toLowerCase()}`,
                    group.items,
                  )}
                </div>
              ))
            : renderBroadcastTable("Danh sách bản tin theo loại", [])}
        </div>
      </div>
    </DetailLayout>
  );
}

export default DashboardBroadcastsPage;
