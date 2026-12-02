import { useState } from "react";

import type { Facility } from "../../../types/facility.types";
import type { MediaApiItem } from "../../../api/mediaApi";

import { descendantIds, useDashboardDetails } from "./useDashboardDetails";

import {
  DetailLayout,
  FacilityFilter,
  StatusPie,
  DetailTable,
} from "./DashboardDetailShared";

const MEDIA_STATUS_GROUPS = [
  {
    key: "approved",
    name: "Đã phê duyệt",
    color: "#286bd2",
  },
  {
    key: "pending",
    name: "Chưa phê duyệt",
    color: "#bfbfbf",
  },
  {
    key: "rejected",
    name: "Từ chối phê duyệt",
    color: "#f44747",
  },
  {
    key: "unknown",
    name: "Chưa xác định",
    color: "#888888",
  },
];

function getMediaStatus(value?: string | null) {
  const status = (value || "").trim().toLowerCase();

  if (["approved", "đã duyệt", "đã phê duyệt"].includes(status)) {
    return "approved";
  }

  if (["rejected", "từ chối duyệt", "từ chối phê duyệt"].includes(status)) {
    return "rejected";
  }

  if (
    [
      "pending",
      "chờ duyệt",
      "chưa duyệt",
      "chưa phê duyệt",
      "processing",
      "đang xử lý",
    ].includes(status)
  ) {
    return "pending";
  }

  return "unknown";
}

function formatSize(bytes?: number | null) {
  if (bytes == null) return "—";

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatDuration(seconds?: number | null) {
  if (seconds == null) return "—";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function DashboardFacilitiesPage() {
  const data = useDashboardDetails(true);

  const [facilityId, setFacilityId] = useState("");

  const allowedIds = facilityId
    ? descendantIds(data.facilities, facilityId)
    : null;

  const facilities = data.facilities.filter(
    (facility) => !allowedIds || allowedIds.has(facility.id),
  );

  const media = data.media.filter(
    (item) =>
      !allowedIds || (!!item.facilityId && allowedIds.has(item.facilityId)),
  );

  const activeFacilities = facilities.filter((facility) => facility.isActive);

  const inactiveFacilities = facilities.filter(
    (facility) => !facility.isActive,
  );

  const countChildren = (facility: Facility) =>
    data.facilities.filter((item) => item.parentId === facility.id).length;

  const countDevices = (facility: Facility) =>
    data.devices.filter((device) => device.facilityId === facility.id).length;

  const facilityChartData = [
    {
      name: "Hoạt động",
      value: activeFacilities.length,
      color: "#286bd2",
    },
    {
      name: "Ngưng hoạt động",
      value: inactiveFacilities.length,
      color: "#f44747",
    },
  ];

  const mediaChartData = MEDIA_STATUS_GROUPS.map((group) => ({
    name: group.name,
    color: group.color,
    value: media.filter(
      (item) => getMediaStatus(item.approvalStatus) === group.key,
    ).length,
  }));

  const renderFacilityTable = (title: string, rows: Facility[]) => (
    <DetailTable<Facility>
      key={`${facilityId}-${title}`}
      title={title}
      rows={rows}
      columns={[
        {
          title: "Cơ sở",
          dataIndex: "facilityName",
        },
        {
          title: "Số cơ sở cấp con",
          align: "center",
          render: (_, facility) => countChildren(facility),
        },
        {
          title: "Số thiết bị",
          align: "center",
          render: (_, facility) => countDevices(facility),
        },
      ]}
      describe={(facility) => [
        {
          label: "Mã cơ sở",
          value: facility.facilityCode,
        },
        {
          label: "Tên cơ sở",
          value: facility.facilityName,
        },
        {
          label: "Trạng thái",
          value: facility.isActive ? "Hoạt động" : "Ngưng hoạt động",
        },
        {
          label: "Số cơ sở cấp con",
          value: countChildren(facility),
        },
        {
          label: "Số thiết bị trực thuộc",
          value: countDevices(facility),
        },
      ]}
    />
  );

  return (
    <DetailLayout
      title="Dashboard cơ sở và nguồn tin"
      loading={data.loading}
      error={data.error}
      retry={data.retry}>
      <div className="dashboard-detail-filters">
        <FacilityFilter
          facilities={data.facilities}
          value={facilityId}
          onChange={setFacilityId}
        />
      </div>

      <div className="dashboard-detail-grid">
        {/* Thống kê cơ sở */}

        <div>
          <StatusPie
            title="Tỷ lệ hoạt động của cơ sở"
            data={facilityChartData}
          />

          {renderFacilityTable("Danh sách cơ sở hoạt động", activeFacilities)}

          {renderFacilityTable(
            "Danh sách cơ sở ngưng hoạt động",
            inactiveFacilities,
          )}
        </div>

        {/* Thống kê nguồn tin */}

        <div>
          <StatusPie title="Tỷ lệ xử lý media" data={mediaChartData} />

          {MEDIA_STATUS_GROUPS.filter(
            (group) =>
              group.key !== "unknown" ||
              media.some(
                (item) => getMediaStatus(item.approvalStatus) === "unknown",
              ),
          ).map((group) => (
            <DetailTable<MediaApiItem>
              key={`${facilityId}-${group.key}`}
              title={`Danh sách media ${group.name.toLowerCase()}`}
              rows={media.filter(
                (item) => getMediaStatus(item.approvalStatus) === group.key,
              )}
              columns={[
                {
                  title: "Media",
                  dataIndex: "mediaName",
                },
                {
                  title: "Kích thước",
                  render: (_, item) => formatSize(item.fileSize),
                },
                {
                  title: "Thời lượng",
                  render: (_, item) => formatDuration(item.durationSeconds),
                },
              ]}
              describe={(item) => [
                {
                  label: "Tên media",
                  value: item.mediaName,
                },
                {
                  label: "Trạng thái",
                  value: item.approvalStatus,
                },
                {
                  label: "Kích thước",
                  value: formatSize(item.fileSize),
                },
                {
                  label: "Thời lượng",
                  value: formatDuration(item.durationSeconds),
                },
                {
                  label: "Lý do từ chối",
                  value: item.rejectionReason || "—",
                },
              ]}
            />
          ))}
        </div>
      </div>
    </DetailLayout>
  );
}

export default DashboardFacilitiesPage;
