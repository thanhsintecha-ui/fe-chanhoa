import { useEffect, useMemo, useState } from "react";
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
  SourceReportItem,
  SourceBroadcastStatistic,
  SourceCircleStatistic,
} from "../../types/sourceReport.types";

import "./SourceReport.css";

// Cấu hình các cột biểu đồ dùng cho tab Nguồn tin
const sourceBarSeries: ReportBarSeries[] = [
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

function SourceReport() {
  const { setActions } = useActionPanel();
  const { selectedFacility: currentFacility } = useFacility();

  const [reports, setReports] = useState<SourceReportItem[]>([]);
  const [statistics, setStatistics] = useState<SourceBroadcastStatistic[]>([]);
  const [circles, setCircles] = useState<SourceCircleStatistic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Bộ lọc
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(dayjs());
  const [selectedTime, setSelectedTime] = useState<Dayjs | null>(dayjs());
  const [selectedFacility, setSelectedFacility] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const pageSize = 10;

  // Nạp dữ liệu báo cáo nguồn tin từ API
  useEffect(() => {
    let isMounted = true;
    const fetchReport = async () => {
      try {
        setLoading(true);
        const data = await reportApi.getSourceReports(
          currentFacility?.organizationId || undefined,
        );

        if (isMounted) {
          setReports(data.items);
          setStatistics(data.stats);
          setCircles(data.circleStats);
        }
      } catch (err) {
        console.error("Lỗi khi tải báo cáo nguồn tin:", err);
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
  }, [currentFacility?.organizationId]);

  // Đăng ký nút xuất báo cáo
  useEffect(() => {
    setActions([
      {
        key: "export",
        icon: <FileInput size={24} color="#F26D21" />,
        tooltip: "Xuất báo cáo",
        onClick: () => {
          message.info("Chức năng xuất báo cáo sẽ được tích hợp sau.");
        },
      },
    ]);

    return () => {
      setActions([]);
    };
  }, [setActions]);

  // Danh sách cơ sở cho AppSelect
  const facilityOptions = useMemo(
    () => [
      {
        label: "Tất cả",
        value: "all",
      },
      ...reports.map((item) => ({
        label: item.facilityName,
        value: item.facilityName,
      })),
    ],
    [reports],
  );

  // Lọc bảng
  const filteredReports = useMemo(() => {
    if (selectedFacility === "all") {
      return reports;
    }

    return reports.filter(
      (item) => item.facilityName === selectedFacility,
    );
  }, [reports, selectedFacility]);

  // Lọc biểu đồ cột
  const filteredStatistics = useMemo(() => {
    const facilityNames = new Set(
      filteredReports.map((item) => item.facilityName),
    );

    return statistics.filter((item) =>
      facilityNames.has(item.facilityName),
    );
  }, [filteredReports, statistics]);

  // Lọc biểu đồ tròn
  const filteredCircles = useMemo(() => {
    const facilityNames = new Set(
      filteredReports.map((item) => item.facilityName),
    );

    return circles.filter((item) =>
      facilityNames.has(item.facilityName),
    );
  }, [filteredReports, circles]);

  // Dữ liệu biểu đồ cột dùng chung
  const sourceBarData: ReportBarData[] = useMemo(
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

  // Dữ liệu biểu đồ tròn dùng chung
  const sourceCircleData: ReportCircleData[] = useMemo(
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

  // Xem chi tiết
  const handleViewDetail = (record: SourceReportItem) => {
    message.info(`Xem chi tiết nguồn tin tại: ${record.facilityName}`);
  };

  // Cấu hình bảng
  const columns: ColumnsType<SourceReportItem> = [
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
    <div className="source-report">
      <div className="source-report__layout">
        {/* Bên trái: Bộ lọc và bảng dữ liệu */}
        <div className="source-report__left">
          <AppFilter
            showActions={false}
            gap={16}
            className="source-report__filters">
            <AppFilterField width={143}>
              <label className="source-report__label">Chọn ngày</label>

              <AppDatePicker
                width="100%"
                value={selectedDate}
                onChange={(date) => setSelectedDate(date)}
              />
            </AppFilterField>

            <AppFilterField width={143}>
              <label className="source-report__label">Chọn giờ</label>

              <AppTimePicker
                width="100%"
                value={selectedTime}
                format="HH:mm:ss"
                onChange={(time) => setSelectedTime(time)}
              />
            </AppFilterField>

            <AppFilterField width={143}>
              <label className="source-report__label">Cơ sở</label>

              <AppSelect
                width="100%"
                value={selectedFacility}
                options={facilityOptions}
                onChange={setSelectedFacility}
              />
            </AppFilterField>
          </AppFilter>

          {/* Bảng báo cáo */}
          <div className="source-report__table-section">
            <h3 className="source-report__heading">Báo cáo về nguồn tin</h3>

            <AppTable<SourceReportItem>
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
        <div className="source-report__right">
          <ReportCharts
            barData={sourceBarData}
            barSeries={sourceBarSeries}
            circleData={sourceCircleData}
          />
        </div>
      </div>
    </div>
  );
}

export default SourceReport;
