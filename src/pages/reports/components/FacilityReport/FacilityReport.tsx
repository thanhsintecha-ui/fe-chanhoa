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
import AppSearch from "../../../../components/common/AppSearch";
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
  FacilityReportItem,
  FacilityProviderStatistic,
  FacilityCircleStatistic,
} from "../../types/report.types";

import ReportDetailModal from "../ReportDetailModal/ReportDetailModal";
import { exportToCsv } from "../../../../utils/exportCsv";
import { ROUTES } from "../../../../constants/route.constants";

import "./FacilityReport.css";

// Cấu hình các cột biểu đồ dành cho tab Cơ sở
const facilityBarSeries: ReportBarSeries[] = [
  {
    dataKey: "provider3",
    name: "Nhà cung cấp 3",
    color: "#9CC3FF",
  },
  {
    dataKey: "provider2",
    name: "Nhà cung cấp 2",
    color: "#72F27F",
  },
  {
    dataKey: "provider1",
    name: "Nhà cung cấp 1",
    color: "#FF85B1",
  },
  {
    dataKey: "viettel",
    name: "Viettel",
    color: "#FFC93F",
  },
  {
    dataKey: "mobifone",
    name: "MobiFone",
    color: "#C1B6F2",
  },
];

function FacilityReport() {
  const { setActions } = useActionPanel();
  const { selectedFacility } = useFacility();

  const [reports, setReports] = useState<FacilityReportItem[]>([]);
  const [providerStats, setProviderStats] = useState<
    FacilityProviderStatistic[]
  >([]);
  const [circleStats, setCircleStats] = useState<FacilityCircleStatistic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Bộ lọc ngày, giờ và từ khóa
  const [selectedDate, setSelectedDate] = useState<Dayjs | null>(null);
  const [selectedTime, setSelectedTime] = useState<Dayjs | null>(null);
  const [keyword, setKeyword] = useState("");

  // Modal chi tiết
  const [detailItem, setDetailItem] = useState<FacilityReportItem | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Nạp dữ liệu báo cáo từ API
  useEffect(() => {
    let isMounted = true;
    const fetchReportData = async () => {
      try {
        setLoading(true);
        const data = await reportApi.getFacilityReports({
          organizationId: selectedFacility?.organizationId || undefined,
          date: selectedDate,
          time: selectedTime,
        });

        if (isMounted) {
          setReports(data.items);
          setProviderStats(data.providerStats);
          setCircleStats(data.circleStats);
        }
      } catch (err) {
        console.error("Lỗi khi tải báo cáo cơ sở:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchReportData();

    return () => {
      isMounted = false;
    };
  }, [selectedFacility?.organizationId, selectedDate, selectedTime]);

  // Lọc danh sách cơ sở theo từ khóa
  const filteredReports = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    if (!search) {
      return reports;
    }

    return reports.filter((item) =>
      item.facilityName.toLowerCase().includes(search),
    );
  }, [reports, keyword]);

  // Lọc dữ liệu biểu đồ cột theo danh sách cơ sở
  const filteredProviderStatistics = useMemo(() => {
    const facilityNames = new Set(
      filteredReports.map((item) => item.facilityName),
    );

    return providerStats.filter((item) =>
      facilityNames.has(item.facilityName),
    );
  }, [filteredReports, providerStats]);

  // Lọc dữ liệu biểu đồ tròn theo danh sách cơ sở
  const filteredCircleStatistics = useMemo(() => {
    const facilityNames = new Set(
      filteredReports.map((item) => item.facilityName),
    );

    return circleStats.filter((item) =>
      facilityNames.has(item.facilityName),
    );
  }, [filteredReports, circleStats]);

  // Chuyển dữ liệu biểu đồ cột sang cấu trúc dùng chung
  const facilityBarData: ReportBarData[] = useMemo(
    () =>
      filteredProviderStatistics.map((item) => ({
        name: item.facilityName,
        provider3: item.provider3,
        provider2: item.provider2,
        provider1: item.provider1,
        viettel: item.viettel,
        mobifone: item.mobifone,
      })),
    [filteredProviderStatistics],
  );

  // Chuyển dữ liệu biểu đồ tròn sang cấu trúc dùng chung
  const facilityCircleData: ReportCircleData[] = useMemo(
    () =>
      filteredCircleStatistics.map((item) => ({
        id: item.id,
        name: item.facilityName,
        value: item.value,
        color: item.color,
        backgroundColor: item.backgroundColor,
      })),
    [filteredCircleStatistics],
  );

  // Xử lý xuất báo cáo CSV
  const handleExport = useCallback(() => {
    if (filteredReports.length === 0) {
      message.warning("Không có dữ liệu cơ sở để xuất báo cáo");
      return;
    }

    const headers = [
      "STT",
      "Mã cơ sở",
      "Tên cơ sở",
      "Tổng số cấp con",
      "Viettel",
      "MobiFone",
      "Nhà cung cấp 1",
      "Nhà cung cấp 2",
      "Nhà cung cấp 3",
    ];

    const rows = filteredReports.map((item, index) => {
      const pStat = providerStats.find(
        (p) => p.facilityName === item.facilityName,
      );
      return [
        index + 1,
        item.id,
        item.facilityName,
        item.totalChildren,
        pStat?.viettel ?? 0,
        pStat?.mobifone ?? 0,
        pStat?.provider1 ?? 0,
        pStat?.provider2 ?? 0,
        pStat?.provider3 ?? 0,
      ];
    });

    const filename = `Bao_cao_co_so_${dayjs().format("YYYYMMDD_HHmmss")}.csv`;
    exportToCsv(filename, headers, rows);
    message.success("Xuất báo cáo cơ sở thành công!");
  }, [filteredReports, providerStats]);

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

  // Xử lý xem chi tiết
  const handleViewDetail = (record: FacilityReportItem) => {
    setDetailItem(record);
    setIsDetailOpen(true);
  };

  // Chi tiết cơ sở được chọn
  const selectedProviderStat = useMemo(() => {
    if (!detailItem) return null;
    return providerStats.find((p) => p.facilityName === detailItem.facilityName);
  }, [detailItem, providerStats]);

  // Cấu hình bảng báo cáo cơ sở
  const columns: ColumnsType<FacilityReportItem> = [
    {
      title: "STT",
      key: "index",
      width: 60,
      align: "center",
      render: (_value, _record, index) => index + 1,
    },
    {
      title: "Cơ sở",
      dataIndex: "facilityName",
      key: "facilityName",
      width: 165,
    },
    {
      title: "Tổng số cấp con",
      dataIndex: "totalChildren",
      key: "totalChildren",
      width: 124,
    },
    {
      title: "Chi tiết",
      key: "actions",
      align: "center",
      width: 100,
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
    <div className="facility-report">
      <div className="facility-report__layout">
        {/* Bên trái: Bộ lọc, tìm kiếm và bảng dữ liệu */}
        <div className="facility-report__left">
          <AppFilter
            showActions={false}
            gap={16}
            className="facility-report__filters">
            <AppFilterField width={222}>
              <label className="facility-report__label">Chọn ngày</label>

              <AppDatePicker
                width="100%"
                value={selectedDate}
                onChange={(date) => setSelectedDate(date)}
              />
            </AppFilterField>

            <AppFilterField width={222}>
              <label className="facility-report__label">Chọn giờ</label>

              <AppTimePicker
                width="100%"
                value={selectedTime}
                format="HH:mm:ss"
                onChange={(time) => setSelectedTime(time)}
              />
            </AppFilterField>
          </AppFilter>

          {/* Tìm kiếm theo từ khóa */}
          <div className="facility-report__search">
            <label className="facility-report__label">Từ khóa</label>

            <AppSearch
              width="100%"
              placeholder="Tìm kiếm cơ sở"
              value={keyword}
              onChange={setKeyword}
            />
          </div>

          {/* Bảng danh sách cơ sở */}
          <div className="facility-report__table-section">
            <h3 className="facility-report__heading">Báo cáo về cơ sở</h3>

            <AppTable<FacilityReportItem>
              columns={columns}
              dataSource={filteredReports}
              rowKey="id"
              selectable={false}
              pagination={false}
              loading={loading}
            />
          </div>
        </div>

        {/* Bên phải: Biểu đồ dùng chung */}
        <div className="facility-report__right">
          <ReportCharts
            barData={facilityBarData}
            barSeries={facilityBarSeries}
            circleData={facilityCircleData}
          />
        </div>
      </div>

      {/* Modal xem chi tiết */}
      {detailItem && (
        <ReportDetailModal
          visible={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          title="Chi tiết Báo cáo Cơ sở"
          facilityName={detailItem.facilityName}
          details={[
            { label: "Mã cơ sở", value: detailItem.id },
            { label: "Tổng số cấp con", value: detailItem.totalChildren },
            {
              label: "Thiết bị Viettel",
              value: selectedProviderStat?.viettel ?? 0,
            },
            {
              label: "Thiết bị MobiFone",
              value: selectedProviderStat?.mobifone ?? 0,
            },
            {
              label: "Nhà cung cấp 1",
              value: selectedProviderStat?.provider1 ?? 0,
            },
            {
              label: "Nhà cung cấp 2",
              value: selectedProviderStat?.provider2 ?? 0,
            },
            {
              label: "Nhà cung cấp 3",
              value: selectedProviderStat?.provider3 ?? 0,
            },
          ]}
          targetRoute={ROUTES.FACILITIES}
          targetRouteLabel="Đến Quản lý cơ sở"
        />
      )}
    </div>
  );
}

export default FacilityReport;
