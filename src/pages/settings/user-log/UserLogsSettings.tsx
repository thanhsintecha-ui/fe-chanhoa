import { useEffect, useMemo, useState, useCallback } from "react";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";

import AppTable from "../../../components/common/AppTable";
import AppDateRangePicker from "../../../components/common/AppDateRangePicker";
import { useActionPanel } from "../../../contexts/ActionPanelContext";

import {
  activityLogApi,
  type DeviceActivityLogResponse,
} from "../../../api/activityLogApi";

import "./UserLogsSettings.css";

interface LogDisplayItem {
  id: string | number;
  actor: string;
  actionTime: string;
  functionName: string;
  oldContent: string;
  newContent: string;
}

const columns: ColumnsType<LogDisplayItem> = [
  {
    title: "STT",
    key: "stt",
    width: 70,
    align: "center",
    render: (_val, _record, index) => index + 1,
  },
  {
    title: "Người tác động",
    dataIndex: "actor",
    key: "actor",
    width: 170,
  },
  {
    title: "Thời gian tác động",
    dataIndex: "actionTime",
    key: "actionTime",
    width: 185,
    render: (value: string) => dayjs(value).format("DD/MM/YYYY HH:mm:ss"),
  },
  {
    title: "Chức năng bị tác động",
    dataIndex: "functionName",
    key: "functionName",
    width: 200,
  },
  {
    title: "Nội dung / Chi tiết",
    dataIndex: "newContent",
    key: "newContent",
  },
];

function UserLogsSettings() {
  const { setActions } = useActionPanel();

  const [logs, setLogs] = useState<LogDisplayItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    null,
    null,
  ]);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Trang nhật ký không có ActionPanel
  useEffect(() => {
    setActions([]);

    return () => {
      setActions([]);
    };
  }, [setActions]);

  // Nạp dữ liệu nhật ký hoạt động từ API
  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const data = await activityLogApi.getLogs().catch(() => []);

      const mapped: LogDisplayItem[] = (data || []).map((item: DeviceActivityLogResponse) => ({
        id: item.id,
        actor: item.performedByName || item.performedBy || "Hệ thống",
        actionTime: item.createdAt,
        functionName: item.actionType || "Hoạt động thiết bị",
        oldContent: item.result || "",
        newContent: item.details || item.result || "Thực hiện thành công",
      }));

      setLogs(mapped);
    } catch (err: unknown) {
      console.error("Lỗi khi tải nhật ký hoạt động:", err);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Lọc nhật ký theo khoảng thời gian
  const filteredLogs = useMemo(() => {
    const [startDate, endDate] = dateRange;

    return logs.filter((log) => {
      const logDate = dayjs(log.actionTime);

      if (startDate && logDate.isBefore(startDate, "day")) {
        return false;
      }

      if (endDate && logDate.isAfter(endDate, "day")) {
        return false;
      }

      return true;
    });
  }, [logs, dateRange]);

  return (
    <div className="user-logs">
      <h2 className="user-logs__title">Nhật ký người dùng</h2>

      {/* Bộ lọc thời gian */}
      <div className="user-logs__filter">
        <label className="user-logs__filter-label">Thời gian:</label>

        <AppDateRangePicker
          value={dateRange}
          onChange={(dates) => {
            setDateRange(dates || [null, null]);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Bảng dữ liệu nhật ký */}
      <div className="user-logs__table">
        <AppTable<LogDisplayItem>
          columns={columns}
          dataSource={filteredLogs}
          rowKey="id"
          loading={loading}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredLogs.length,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
        />
      </div>
    </div>
  );
}

export default UserLogsSettings;
