import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnsType } from "antd/es/table";
import type { Dayjs } from "dayjs";

import dayjs from "dayjs";
import { message } from "antd";
import { FileInput, Info } from "lucide-react";

import AppFilter, {
  AppFilterField,
} from "../../../../components/common/AppFilter";
import AppDatePicker from "../../../../components/common/AppDatePicker";
import AppTimePicker from "../../../../components/common/AppTimePicker";
import AppSelect from "../../../../components/common/AppSelect";
import AppTable from "../../../../components/common/AppTable";
import AppTableActions from "../../../../components/common/AppTableActions";

import { useActionPanel } from "../../../../contexts/ActionPanelContext";
import { useFacility } from "../../../../contexts/FacilityContext";

import ReportCharts from "../ReportCharts/ReportCharts";

import type {
  ReportBarData,
  ReportBarSeries,
  ReportCircleData,
} from "../ReportCharts/ReportCharts";

import { reportApi } from "../../../../api/reportApi";
import type {
  DeviceReportItem,
  DeviceBroadcastStatistic,
  DeviceCircleStatistic,
} from "../../types/deviceReport.types";

import ReportDetailModal from "../ReportDetailModal/ReportDetailModal";
import { exportToCsv } from "../../../../utils/exportCsv";
import { ROUTES } from "../../../../constants/route.constants";

import "./DeviceReport.css";

// Cấu hình biểu đồ cột theo Figma
const deviceBarSeries: ReportBarSeries[] = [
  {
    dataKey: "playing",
    name: "Bản tin đang phát",
    color: "#9CC3FF",
  },
  {
    dataKey: "cancelled",
    name: "Bản tin đã hủy",
    color: "#72F27F",
  },
  {
    dataKey: "completed",
    name: "Bản tin đã phát xong",
    color: "#FF85B1",
  },
  {
    dataKey: "unscheduled",
    name: "Bản tin chưa đến lịch",
    color: "#FFC93F",
  },
];

function DeviceReport() {
  const { setActions } = useActionPanel();
  const { selectedFacility: currentFacility } = useFacility();

  const [reports, setReports] = useState<DeviceReportItem[]>([]);
  const [statistics, setStatistics] = useState<DeviceBroadcastStatistic[]>([]);
  const [circles, setCircles] = useState<DeviceCircleStatistic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Bộ lọc ngày, giờ và cơ sở
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(null);
  const [selectedTime, setSelectedTime] = useState<Dayjs | null>(null);
  const [selectedFacility, setSelectedFacility] = useState("all");

  // Phân trang
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modal chi tiết
  const [detailItem, setDetailItem] = useState<DeviceReportItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Nạp dữ liệu báo cáo thiết bị từ API
  useEffect(() => {
    let isMounted = true;
    const fetchReport = async () => {
      try {
        setLoading(true);
        const data = await reportApi.getDeviceReports({
          organizationId: currentFacility?.organizationId || undefined,
          date: selectedDate,
          time: selectedTime,
        });

        if (isMounted) {
          setReports(data.items);
          setStatistics(data.stats);
          setCircles(data.circleStats);
        }
      } catch (err) {
        console.error("Lỗi khi tải báo cáo thiết bị:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchReport();

    return () => {
      isMounted = false;
    };
  }, [currentFacility?.organizationId, selectedDate, selectedTime]);

  // Danh sách cơ sở cho bộ lọc
  const facilityOptions = useMemo(
    () => [
      { label: "Tất cả", value: "all" },
      ...reports.map((item) => ({
        label: item.facilityName,
        value: item.facilityName,
      })),
    ],
    [reports],
  );

  // Lọc bảng theo cơ sở
  const filteredReports = useMemo(() => {
    if (selectedFacility === "all") {
      return reports;
    }

    return reports.filter(
      (item) => item.facilityName === selectedFacility,
    );
  }, [reports, selectedFacility]);

  // Lọc dữ liệu biểu đồ cột theo danh sách cơ sở
  const filteredStatistics = useMemo(() => {
    const facilityNames = new Set(
      filteredReports.map((item) => item.facilityName),
    );

    return statistics.filter((item) =>
      facilityNames.has(item.facilityName),
    );
  }, [filteredReports, statistics]);

  // Lọc dữ liệu biểu đồ tròn theo danh sách cơ sở
  const filteredCircles = useMemo(() => {
    const facilityNames = new Set(
      filteredReports.map((item) => item.facilityName),
    );

    return circles.filter((item) =>
      facilityNames.has(item.facilityName),
    );
  }, [filteredReports, circles]);

  // Chuyển dữ liệu biểu đồ cột sang cấu trúc dùng chung
  const deviceBarData: ReportBarData[] = useMemo(
    () =>
      filteredStatistics.map((item) => ({
        name: item.facilityName,
        playing: item.playing,
        cancelled: item.cancelled,
        completed: item.completed,
        unscheduled: item.unscheduled,
      })),
    [filteredStatistics],
  );

  // Chuyển dữ liệu biểu đồ tròn sang cấu trúc dùng chung
  const deviceCircleData: ReportCircleData[] = useMemo(
    () =>
      filteredCircles.map((item) => ({
        id: item.id,
        name: item.facilityName,
        value: item.value,
        color: item.color,
        backgroundColor: item.backgroundColor,
      })),
    [filteredCircles],
  );

  // Xử lý xuất báo cáo CSV
  const handleExport = useCallback(() => {
    if (filteredReports.length === 0) {
      message.warning("Không có dữ liệu thiết bị để xuất báo cáo");
      return;
    }

    const headers = [
      "STT",
      "Mã cơ sở",
      "Tên cơ sở",
      "Số lượng thiết bị",
      "Số lượng thiết bị khác",
      "Bản tin đang phát",
      "Bản tin đã hủy",
      "Bản tin đã phát xong",
      "Bản tin chưa đến lịch",
    ];

    const rows = filteredReports.map((item, index) => {
      const stat = statistics.find((s) => s.facilityName === item.facilityName);
      return [
        index + 1,
        item.id,
        item.facilityName,
        item.deviceCount,
        item.otherDeviceCount,
        stat?.playing ?? 0,
        stat?.cancelled ?? 0,
        stat?.completed ?? 0,
        stat?.unscheduled ?? 0,
      ];
    });

    const filename = `Bao_cao_thiet_bi_${dayjs().format("YYYYMMDD_HHmmss")}.csv`;
    exportToCsv(filename, headers, rows);
    message.success("Xuất báo cáo thiết bị thành công!");
  }, [filteredReports, statistics]);

  // Đăng ký nút xuất báo cáo với MainLayout
  useEffect(() => {
    setActions([
      {
        key: "export",
        icon: <FileInput size={24} color="#F26D21" />,
        tooltip: "Xuất báo cáo",
        onClick: handleExport,
      },
    ]);

    return () => {
      setActions([]);
    };
  }, [setActions, handleExport]);

  // Xem chi tiết
  const handleViewDetail = (record: DeviceReportItem) => {
    setDetailItem(record);
    setIsDetailOpen(true);
  };

  const selectedDeviceStat = useMemo(() => {
    if (!detailItem) return null;
    return statistics.find((s) => s.facilityName === detailItem.facilityName);
  }, [detailItem, statistics]);

  // Cấu hình bảng
  const columns: ColumnsType<DeviceReportItem> = [
    {
      title: "STT",
      key: "index",
      width: 50,
      align: "center",
      render: (_value, _record, index) =>
        (currentPage - 1) * pageSize + index + 1,
    },
    {
      title: "Cơ sở",
      dataIndex: "facilityName",
      key: "facilityName",
      width: 150,
    },
    {
      title: "Số lượng thiết bị",
      dataIndex: "deviceCount",
      key: "deviceCount",
      width: 115,
      align: "center",
    },
    {
      title: "Số lượng thiết bị khác",
      dataIndex: "otherDeviceCount",
      key: "otherDeviceCount",
      width: 145,
      align: "center",
    },
    {
      title: "Chi tiết",
      key: "actions",
      width: 70,
      align: "center",
      render: (_value, record) => (
        <AppTableActions
          actions={[
            {
              key: "detail",
              icon: <Info size={24} color="#F26D21" />,
              tooltip: "Xem chi tiết",
              onClick: () => handleViewDetail(record),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="device-report">
      <div className="device-report__layout">
        {/* Bên trái: Bộ lọc và bảng dữ liệu */}
        <div className="device-report__left">
          <AppFilter
            showActions={false}
            gap={16}
            className="device-report__filters">
            <AppFilterField width={143}>
              <label className="device-report__label">Chọn ngày</label>

              <AppDatePicker
                width="100%"
                value={selectedDate}
                onChange={(date) => setSelectedDate(date)}
              />
            </AppFilterField>

            <AppFilterField width={143}>
              <label className="device-report__label">Chọn giờ</label>

              <AppTimePicker
                width="100%"
                value={selectedTime}
                format="HH:mm:ss"
                onChange={(time) => setSelectedTime(time)}
              />
            </AppFilterField>

            <AppFilterField width={143}>
              <label className="device-report__label">Cơ sở</label>

              <AppSelect
                width="100%"
                value={selectedFacility}
                options={facilityOptions}
                onChange={setSelectedFacility}
              />
            </AppFilterField>
          </AppFilter>

          {/* Bảng báo cáo */}
          <div className="device-report__table-section">
            <h3 className="device-report__heading">Báo cáo về thiết bị</h3>

            <AppTable<DeviceReportItem>
              columns={columns}
              dataSource={filteredReports}
              rowKey="id"
              selectable={false}
              loading={loading}
              pagination={{
                current: currentPage,
                pageSize,
                total: filteredReports.length,
                onChange: (page) => setCurrentPage(page),
              }}
            />
          </div>
        </div>

        {/* Bên phải: Biểu đồ dùng chung */}
        <div className="device-report__right">
          <ReportCharts
            barData={deviceBarData}
            barSeries={deviceBarSeries}
            circleData={deviceCircleData}
          />
        </div>
      </div>

      {/* Modal xem chi tiết */}
      {detailItem && (
        <ReportDetailModal
          visible={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          title="Chi tiết Báo cáo Thiết bị"
          facilityName={detailItem.facilityName}
          details={[
            { label: "Mã cơ sở", value: detailItem.id },
            { label: "Số lượng thiết bị", value: detailItem.deviceCount },
            {
              label: "Số lượng thiết bị khác",
              value: detailItem.otherDeviceCount,
            },
            {
              label: "Bản tin đang phát",
              value: selectedDeviceStat?.playing ?? 0,
            },
            {
              label: "Bản tin đã hủy",
              value: selectedDeviceStat?.cancelled ?? 0,
            },
            {
              label: "Bản tin đã phát xong",
              value: selectedDeviceStat?.completed ?? 0,
            },
            {
              label: "Bản tin chưa đến lịch",
              value: selectedDeviceStat?.unscheduled ?? 0,
            },
          ]}
          targetRoute={ROUTES.DEVICES}
          targetRouteLabel="Đến Quản lý thiết bị"
        />
      )}
    </div>
  );
}

export default DeviceReport;
