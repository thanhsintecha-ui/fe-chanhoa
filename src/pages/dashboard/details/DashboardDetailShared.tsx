import { useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { Alert, Descriptions, Empty, Spin } from "antd";
import type { TableColumnsType } from "antd";

import { ChevronLeft, Info } from "lucide-react";

import {
  PieChart,
  Pie,
  Cell,
  Legend,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import AppButton from "../../../components/common/AppButton";
import AppSelect from "../../../components/common/AppSelect";
import AppTable from "../../../components/common/AppTable";
import AppModal from "../../../components/common/AppModal";
import AppIconButton from "../../../components/common/AppIconButton";

import { ROUTES } from "../../../constants/route.constants";

import type { Facility } from "../../../types/facility.types";

import "./DashboardDetails.css";

interface DetailLayoutProps {
  title: string;
  loading: boolean;
  error: string;
  retry: () => void;
  children: ReactNode;
}

interface FacilityFilterProps {
  facilities: Facility[];
  value: string;
  onChange: (value: string) => void;
}

interface DetailFilterProps {
  label: string;
  value: string;
  options: {
    value: string;
    label: string;
  }[];
  onChange: (value: string) => void;
}

interface StatusPieItem {
  name: string;
  value: number;
  color: string;
}

interface StatusPieProps {
  title: string;
  data: StatusPieItem[];
}

interface DetailDescription {
  label: string;
  value: ReactNode;
}

interface DetailTableProps<T extends { id: string }> {
  title: string;
  rows: T[];
  columns: TableColumnsType<T>;
  describe: (row: T) => DetailDescription[];
}

/* Layout dùng chung */

export function DetailLayout({
  title,
  loading,
  error,
  retry,
  children,
}: DetailLayoutProps) {
  const navigate = useNavigate();

  return (
    <section className="dashboard-detail" translate="no" aria-busy={loading}>
      <div className="dashboard-detail-header">
        <AppIconButton
          icon={<ChevronLeft />}
          tooltip="Quay lại Dashboard"
          size={32}
          iconSize={22}
          onClick={() => navigate(ROUTES.DASHBOARD)}
        />

        <h2 className="dashboard-detail-title">{title}</h2>
      </div>

      {loading ? (
        <div className="dashboard-detail-loading" role="status">
          <Spin size="large" />
          <span>Đang đồng bộ dữ liệu...</span>
        </div>
      ) : error ? (
        <div className="dashboard-detail-error">
          <Alert type="error" showIcon message={error} />

          <AppButton variant="outline" width={120} onClick={retry}>
            Thử lại
          </AppButton>
        </div>
      ) : (
        <div className="dashboard-detail-content">{children}</div>
      )}
    </section>
  );
}

/* Dropdown dùng chung cho các trang chi tiết */

export function DetailFilter({
  label,
  value,
  options,
  onChange,
}: DetailFilterProps) {
  return (
    <label className="dashboard-detail-filter">
      <span className="dashboard-detail-filter__label">{label}</span>

      <AppSelect
        width="100%"
        value={value}
        options={options}
        onChange={(nextValue) => onChange(nextValue as string)}
      />
    </label>
  );
}

/* Bộ lọc cơ sở */

export function FacilityFilter({
  facilities,
  value,
  onChange,
}: FacilityFilterProps) {
  return (
    <DetailFilter
      label="Cơ sở"
      value={value}
      onChange={onChange}
      options={[
        {
          value: "",
          label: "Tất cả",
        },
        ...facilities.map((facility) => ({
          value: facility.id,
          label: facility.facilityName,
        })),
      ]}
    />
  );
}

/* Biểu đồ tròn thống kê */

export function StatusPie({ title, data }: StatusPieProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  const hasData = total > 0;

  return (
    <section className="dashboard-detail-section">
      <h3 className="dashboard-detail-section__title">{title}</h3>

      <div className="dashboard-detail-chart">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                outerRadius="75%"
                isAnimationActive={false}
                labelLine={false}
                label={({ percent }) =>
                  percent && percent > 0 ? `${(percent * 100).toFixed(0)}%` : ""
                }>
                {data.map((item) => (
                  <Cell key={item.name} fill={item.color} />
                ))}
              </Pie>

              <Tooltip />

              <Legend layout="vertical" align="right" verticalAlign="middle" />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="dashboard-detail-empty">
            <Empty description="Không có dữ liệu" />
          </div>
        )}
      </div>
    </section>
  );
}

/* Bảng thống kê dùng chung */

export function DetailTable<T extends { id: string }>({
  title,
  rows,
  columns,
  describe,
}: DetailTableProps<T>) {
  const [selected, setSelected] = useState<T | null>(null);

  const [page, setPage] = useState(1);

  const pageSize = 5;

  const maxPage = Math.max(1, Math.ceil(rows.length / pageSize));

  const currentPage = Math.min(page, maxPage);

  const tableColumns: TableColumnsType<T> = [
    {
      title: "STT",
      key: "index",
      width: 60,
      align: "center",
      render: (_value, _record, index) =>
        (currentPage - 1) * pageSize + index + 1,
    },

    ...columns,

    {
      title: "Thông tin",
      key: "information",
      width: 80,
      align: "center",
      render: (_value, record) => (
        <AppIconButton
          icon={<Info />}
          tooltip="Xem thông tin"
          size={30}
          iconSize={18}
          onClick={() => setSelected(record)}
        />
      ),
    },
  ];

  return (
    <section className="dashboard-detail-section">
      <h3 className="dashboard-detail-section__title">{title}</h3>

      <AppTable<T>
        className="dashboard-detail-table"
        rowKey="id"
        columns={tableColumns}
        dataSource={rows}
        selectable={false}
        size="small"
        scroll={{ x: "max-content" }}
        pagination={{
          current: currentPage,
          pageSize,
          total: rows.length,
          onChange: (nextPage) => setPage(nextPage),
        }}
        locale={{
          emptyText: "Không có dữ liệu",
        }}
      />

      <AppModal
        open={selected !== null}
        title="Thông tin chi tiết"
        width={600}
        onCancel={() => setSelected(null)}
        footer={
          <AppButton
            variant="outline"
            width={120}
            onClick={() => setSelected(null)}>
            Đóng
          </AppButton>
        }>
        {selected && (
          <Descriptions
            column={1}
            items={describe(selected).map((item, index) => ({
              key: index,
              label: item.label,
              children: item.value ?? "—",
            }))}
          />
        )}
      </AppModal>
    </section>
  );
}
