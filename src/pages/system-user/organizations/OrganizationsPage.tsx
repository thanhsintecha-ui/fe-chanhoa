import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useNavigate, useParams } from "react-router-dom";
import {
  FilePlus,
  Info,
  Menu,
  Plus,
  SquarePen,
  Trash2,
  X,
  AlertTriangle,
} from "lucide-react";
import { message, Spin } from "antd";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";

import { SYSTEM_ROUTES } from "../../../constants/route.constants";
import { useActionPanel } from "../../../contexts/ActionPanelContext";

import AppTable from "../../../components/common/AppTable";
import AppTableActions from "../../../components/common/AppTableActions";
import AppSearch from "../../../components/common/AppSearch";
import AppFilter, {
  AppFilterField,
} from "../../../components/common/AppFilter";
import AppDateRangePicker from "../../../components/common/AppDateRangePicker";
import AppSelect from "../../../components/common/AppSelect";
import AppConfirmModal from "../../../components/common/AppConfirmModal";
import AppStatusTag from "../../../components/common/AppStatusTag";

import type {
  OrganizationItem,
  ConfirmModalType,
} from "./types/organization.types";

import { organizationApi } from "../../../api/organizationApi";
import { subscriptionApi } from "../../../api/subscriptionApi";
import { facilityApi } from "../../../api/facilityApi";

import OrganizationDetailPage from "./OrganizationDetailPage";
import OrganizationForm from "./components/OrganizationForm";
import OrganizationPackage from "./components/OrganizationPackage";

import "./OrganizationsPage.css";

const OrganizationsPage: React.FC = () => {
  const { id: routeOrgId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setActions } = useActionPanel();

  const [loading, setLoading] = useState<boolean>(true);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [totalDistricts, setTotalDistricts] = useState<number>(0);

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchKeyword, setSearchKeyword] = useState<string>("");
  const [effectiveDateRange, setEffectiveDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);
  const [expiryDateRange, setExpiryDateRange] = useState<
    [Dayjs | null, Dayjs | null] | null
  >(null);

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<OrganizationItem | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPackageModalOpen, setIsPackageModalOpen] = useState(false);

  const [confirmType, setConfirmType] = useState<ConfirmModalType>(null);
  const [targetOrg, setTargetOrg] = useState<OrganizationItem | null>(null);

  const targetId = routeOrgId || searchParams.get("id");
  const isEditAction =
    searchParams.get("action") === "edit" ||
    searchParams.get("view") === "detail" ||
    Boolean(targetId);

  // Tải danh sách tổ chức & thuê bao & cơ sở từ Backend API
  const fetchOrganizations = useCallback(async () => {
    setLoading(true);
    try {
      const [orgsRes, subsRes, pkgsRes] = await Promise.allSettled([
        organizationApi.getAll(),
        subscriptionApi.getSubscriptions(),
        subscriptionApi.getPackages(),
      ]);

      const rawOrgs =
        orgsRes.status === "fulfilled" && orgsRes.value?.data
          ? Array.isArray(orgsRes.value.data)
            ? orgsRes.value.data
            : []
          : [];

      const subs = subsRes.status === "fulfilled" ? subsRes.value : [];
      const pkgs = pkgsRes.status === "fulfilled" ? pkgsRes.value : [];

      const pkgMap = new Map<string, string>();
      pkgs.forEach((p) => {
        pkgMap.set(p.id, p.packageName);
      });

      // Lấy số lượng cơ sở trực thuộc (địa bàn) cho mỗi tổ chức
      let calculatedDistricts = 0;
      const districtCountMap = new Map<string, number>();

      await Promise.allSettled(
        rawOrgs.map(async (org) => {
          try {
            const facRes = await facilityApi.getByOrganization(org.id);
            if (facRes?.success && Array.isArray(facRes.data)) {
              districtCountMap.set(org.id, facRes.data.length);
              calculatedDistricts += facRes.data.length;
            } else {
              districtCountMap.set(org.id, 0);
            }
          } catch {
            districtCountMap.set(org.id, 0);
          }
        }),
      );

      setTotalDistricts(calculatedDistricts);

      // Ánh xạ dữ liệu tổ chức sang dạng hiển thị trên bảng
      const now = dayjs();
      const mappedList: OrganizationItem[] = rawOrgs.map((org, index) => {
        // Tìm subscription của tổ chức
        const orgSub = subs.find((s) => s.organizationId === org.id);

        let pkgName = "5GB / 10GB";
        if (orgSub?.customPackageName) {
          pkgName = orgSub.customPackageName;
        } else if (orgSub?.packageId && pkgMap.has(orgSub.packageId)) {
          pkgName = pkgMap.get(orgSub.packageId)!;
        }

        const effDateStr = orgSub?.startDate
          ? dayjs(orgSub.startDate).format("DD/MM/YYYY")
          : org.effectiveDate
            ? dayjs(org.effectiveDate).format("DD/MM/YYYY")
            : "—";

        const expDateStr = orgSub?.endDate
          ? dayjs(orgSub.endDate).format("DD/MM/YYYY")
          : "—";

        let expDays: number | string = "—";
        let statusKey = "green";
        let statusText = "Còn hạn";

        const orgStatusLower = (org.status || "").toLowerCase();

        if (orgStatusLower.includes("hủy") || orgStatusLower.includes("cancel")) {
          statusKey = "darkRed";
          statusText = "Hủy bỏ tổ chức";
        } else if (orgSub?.endDate) {
          const expDayjs = dayjs(orgSub.endDate);
          const diffDays = expDayjs.diff(now, "day");
          expDays = diffDays;

          if (diffDays < 0) {
            statusKey = "red";
            statusText = "Hết hạn";
          } else if (orgSub.startDate && dayjs(orgSub.startDate).isAfter(now)) {
            statusKey = "orange";
            statusText = "Chưa diễn ra";
          } else {
            statusKey = "green";
            statusText = "Còn hạn";
          }
        } else if (
          orgStatusLower.includes("hết hạn") ||
          orgStatusLower.includes("expired")
        ) {
          statusKey = "red";
          statusText = "Hết hạn";
        } else if (orgStatusLower.includes("chưa")) {
          statusKey = "orange";
          statusText = "Chưa diễn ra";
        }

        const dCount = districtCountMap.get(org.id) || 0;

        return {
          id: org.id,
          stt: index + 1,
          code: org.organizationCode || `ORG-${index + 1}`,
          name: org.organizationName,
          districtCount: dCount,
          packageInfo: pkgName,
          effectiveDate: effDateStr,
          expiryDate: expDateStr,
          expiredDays: expDays,
          status: statusKey,
          statusLabel: statusText,
          taxCode: org.taxCode || "",
          representativeLastName: "",
          representativeFirstName: "",
          phone: "",
          birthday: "",
          username: "",
          email: "",
          timezone: "Hà Nội (GMT+07:00)",
        };
      });

      setOrganizations(mappedList);
    } catch (err) {
      console.error("Lỗi khi tải danh sách tổ chức:", err);
      message.error("Không thể tải danh sách tổ chức từ máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrganizations();
  }, [fetchOrganizations]);

  // Đồng bộ tổ chức được chọn từ URL hoặc state
  useEffect(() => {
    if (targetId) {
      const found = organizations.find(
        (item) => item.id === targetId || item.code === targetId,
      );

      if (found) {
        setSelectedOrg(found);
      } else if (organizations.length > 0) {
        setSelectedOrg(organizations[0]);
      }
    } else if (isEditAction && organizations.length > 0 && !selectedOrg) {
      setSelectedOrg(organizations[0]);
    } else if (!isEditAction && !targetId && selectedOrg) {
      setSelectedOrg(null);
    }
  }, [targetId, isEditAction, organizations, selectedOrg]);

  // Thiết lập Action Panel bên phải
  useEffect(() => {
    if (selectedOrg) {
      setActions([]);
      return;
    }

    setActions([
      {
        key: "add",
        icon: <Plus />,
        tooltip: "Thêm mới",
        onClick: () => setIsCreateModalOpen(true),
      },
      {
        key: "trash",
        icon: <Trash2 />,
        tooltip: "Thùng rác",
        danger: true,
        onClick: () => {
          if (selectedRowKeys.length === 0) {
            message.warning("Vui lòng chọn tổ chức cần xóa");
            return;
          }

          const org = organizations.find(
            (item) => item.id === selectedRowKeys[0],
          );

          if (org) {
            setTargetOrg(org);
            setConfirmType("DELETE_ORG");
          }
        },
      },
    ]);

    return () => setActions([]);
  }, [setActions, selectedOrg, organizations, selectedRowKeys]);

  const handleSelectOrg = (org: OrganizationItem, openEdit = false) => {
    setSelectedOrg(org);
    setSearchParams({ action: "edit", id: org.id });

    if (openEdit) {
      setIsEditModalOpen(true);
    }
  };

  const handleBackFromDetail = () => {
    setSelectedOrg(null);
    setSearchParams({});
    navigate(SYSTEM_ROUTES.ORGANIZATIONS);
  };

  // Lọc dữ liệu tổ chức
  const filteredOrganizations = useMemo(() => {
    return organizations.filter((item) => {
      const matchSearch =
        item.name.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        item.code.toLowerCase().includes(searchKeyword.toLowerCase());

      const matchStatus =
        statusFilter === "ALL" || item.status === statusFilter;

      let matchEffective = true;
      if (effectiveDateRange && effectiveDateRange[0] && effectiveDateRange[1]) {
        const itemDate = dayjs(item.effectiveDate, "DD/MM/YYYY");
        if (itemDate.isValid()) {
          matchEffective =
            itemDate.isAfter(effectiveDateRange[0].startOf("day")) &&
            itemDate.isBefore(effectiveDateRange[1].endOf("day"));
        }
      }

      let matchExpiry = true;
      if (expiryDateRange && expiryDateRange[0] && expiryDateRange[1]) {
        const itemDate = dayjs(item.expiryDate, "DD/MM/YYYY");
        if (itemDate.isValid()) {
          matchExpiry =
            itemDate.isAfter(expiryDateRange[0].startOf("day")) &&
            itemDate.isBefore(expiryDateRange[1].endOf("day"));
        }
      }

      return matchSearch && matchStatus && matchEffective && matchExpiry;
    });
  }, [
    organizations,
    searchKeyword,
    statusFilter,
    effectiveDateRange,
    expiryDateRange,
  ]);

  // Thêm tổ chức mới qua Backend API
  const handleCreateOrganization = async (payload: Record<string, any>) => {
    try {
      const res = await organizationApi.create({
        organizationCode:
          payload.code || `ORG-${String(Date.now()).slice(-4)}`,
        organizationName: payload.name || "Tổ chức mới",
        taxCode: payload.taxCode || "",
        address: payload.address || "",
        effectiveDate: payload.effectiveDate
          ? dayjs(payload.effectiveDate, "DD/MM/YYYY").toISOString()
          : new Date().toISOString(),
      });

      if (res?.success) {
        message.success("Thêm mới tổ chức thành công");
        await fetchOrganizations();
      } else {
        message.error(res?.message || "Không thể tạo tổ chức.");
      }
    } catch (err: any) {
      console.error("Lỗi khi tạo tổ chức:", err);
      message.error(err?.message || "Đã xảy ra lỗi khi tạo tổ chức.");
    }
  };

  // Cập nhật tổ chức qua Backend API
  const handleEditOrganization = async (payload: Record<string, any>) => {
    if (!selectedOrg) return;

    try {
      const res = await organizationApi.update(selectedOrg.id, {
        organizationName: payload.name || selectedOrg.name,
        taxCode: payload.taxCode || selectedOrg.taxCode || "",
        address: payload.address || "",
        status: payload.status || selectedOrg.statusLabel || "Còn hạn",
      });

      if (res?.success) {
        message.success("Cập nhật thông tin tổ chức thành công");
        await fetchOrganizations();
      } else {
        message.error(res?.message || "Không thể cập nhật tổ chức.");
      }
    } catch (err: any) {
      console.error("Lỗi khi cập nhật tổ chức:", err);
      message.error(err?.message || "Đã xảy ra lỗi khi cập nhật tổ chức.");
    }
  };

  // Xử lý xác nhận hành động modal (Xóa / Hủy bỏ tổ chức)
  const handleConfirmAction = async () => {
    if (confirmType === "DELETE_ORG" && targetOrg) {
      try {
        const res = await organizationApi.delete(targetOrg.id);
        if (res?.success) {
          message.success("Xóa tổ chức thành công");
          setSelectedRowKeys((prev) =>
            prev.filter((key) => key !== targetOrg.id),
          );
          if (selectedOrg?.id === targetOrg.id) {
            setSelectedOrg(null);
            setSearchParams({});
          }
          await fetchOrganizations();
        } else {
          message.error(res?.message || "Không thể xóa tổ chức.");
        }
      } catch (err: any) {
        console.error("Lỗi khi xóa tổ chức:", err);
        message.error(err?.message || "Đã xảy ra lỗi khi xóa tổ chức.");
      }
    } else if (confirmType === "CANCEL_ORG" && targetOrg) {
      try {
        const res = await organizationApi.update(targetOrg.id, {
          organizationName: targetOrg.name,
          status: "Hủy bỏ",
        });

        if (res?.success) {
          message.success("Đã hủy bỏ tổ chức");
          await fetchOrganizations();
        } else {
          message.error(res?.message || "Không thể hủy bỏ tổ chức.");
        }
      } catch (err: any) {
        console.error("Lỗi khi hủy bỏ tổ chức:", err);
        message.error(err?.message || "Đã xảy ra lỗi khi hủy bỏ tổ chức.");
      }
    }

    setConfirmType(null);
    setTargetOrg(null);
  };

  const orgColumns = [
    {
      title: "Mã định danh",
      dataIndex: "code",
      key: "code",
      width: 120,
    },
    {
      title: "Tên tổ chức",
      dataIndex: "name",
      key: "name",
      width: 220,
      render: (name: string, record: OrganizationItem) => (
        <span
          className="org-table-name"
          onClick={() => handleSelectOrg(record)}>
          {name}
        </span>
      ),
    },
    {
      title: "Địa bàn trực thuộc",
      dataIndex: "districtCount",
      key: "districtCount",
      width: 150,
    },
    {
      title: "Gói cước gia hạn",
      dataIndex: "packageInfo",
      key: "packageInfo",
      width: 150,
    },
    {
      title: "Thời gian hiệu lực",
      dataIndex: "effectiveDate",
      key: "effectiveDate",
      width: 150,
    },
    {
      title: "Thời gian hết hạn",
      dataIndex: "expiryDate",
      key: "expiryDate",
      width: 150,
    },
    {
      title: "Số ngày hết hạn",
      dataIndex: "expiredDays",
      key: "expiredDays",
      width: 130,
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 160,
      render: (status: string, record: OrganizationItem) => (
        <AppStatusTag
          type="status"
          variant={status as any}
          label={record.statusLabel}
        />
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 210,
      render: (_: unknown, record: OrganizationItem) => (
        <AppTableActions
          actions={[
            {
              key: "edit",
              icon: <SquarePen />,
              tooltip: "Chỉnh sửa",
              onClick: () => handleSelectOrg(record, true),
            },
            {
              key: "renew",
              icon: <FilePlus />,
              tooltip: "Gia hạn / Đổi gói",
              onClick: () => setIsPackageModalOpen(true),
            },
            {
              key: "cancel",
              icon: <X />,
              tooltip: "Hủy tổ chức",
              onClick: () => {
                setTargetOrg(record);
                setConfirmType("CANCEL_ORG");
              },
            },
            {
              key: "list",
              icon: <Menu />,
              tooltip: "Danh sách địa bàn",
              onClick: () => handleSelectOrg(record),
            },
            {
              key: "info",
              icon: <Info />,
              tooltip: "Thông tin chi tiết",
              onClick: () => handleSelectOrg(record),
            },
          ]}
        />
      ),
    },
  ];

  const getConfirmConfig = () => {
    switch (confirmType) {
      case "DELETE_ORG":
        return {
          title: "Xác nhận xóa tổ chức",
          description: "Tổ chức này sẽ bị xóa khỏi hệ thống và không thể khôi phục.",
          type: "delete" as const,
          icon: <Trash2 size={42} />,
          confirmText: "Tiếp tục",
        };

      case "CANCEL_ORG":
        return {
          title: "Xác nhận hủy bỏ tổ chức",
          description: (
            <>
              Gói cước <strong>{targetOrg?.packageInfo || "—"}</strong> sẽ bị
              hủy và trạng thái của tổ chức sẽ chuyển sang Hủy bỏ.
            </>
          ),
          type: "delete" as const,
          icon: <X size={42} />,
          confirmText: "Đồng ý",
        };

      case "RENEW_PACKAGE":
        return {
          title: "Xác nhận gia hạn gói cước",
          description: (
            <>
              Gói cước <strong>{targetOrg?.packageInfo || "—"}</strong> sẽ được
              tiếp tục gia hạn. Vui lòng xác nhận để tiếp tục.
            </>
          ),
          type: "restart" as const,
          icon: <FilePlus size={42} />,
          confirmText: "Tiếp tục",
        };

      case "PACKAGE_INACTIVE":
        return {
          title: "Gói cước ngừng hoạt động",
          description: (
            <>
              Không thể gia hạn vì gói cước{" "}
              <strong>{targetOrg?.packageInfo || "—"}</strong> đã ngừng hoạt
              động. Vui lòng lựa chọn gói cước khác để sử dụng.
            </>
          ),
          type: "delete" as const,
          icon: <AlertTriangle size={42} />,
          confirmText: "Tiếp tục",
        };

      case "CANCEL_PACKAGE_CHANGE":
        return {
          title: "Xác nhận hủy gói cước thay đổi",
          description: (
            <>
              Gói cước thay đổi <strong>{targetOrg?.packageInfo || "—"}</strong>{" "}
              sẽ hủy bỏ.
            </>
          ),
          type: "delete" as const,
          icon: <X size={42} />,
          confirmText: "Đồng ý",
        };

      default:
        return {
          title: "",
          description: "",
          type: "success" as const,
          icon: <X size={42} />,
          confirmText: "Đồng ý",
        };
    }
  };

  const confirmCfg = getConfirmConfig();

  return (
    <div className="org-page-wrapper">
      {!selectedOrg ? (
        <div className="org-list-container">
          {/* 2 Thẻ thống kê tổng quan */}
          <div className="org-summary-cards">
            <div className="org-stat-card org-stat-card--pink">
              <div className="org-stat-card__value">{organizations.length}</div>
              <div className="org-stat-card__label">Tổng số tổ chức</div>
            </div>

            <div className="org-stat-card org-stat-card--blue">
              <div className="org-stat-card__value">{totalDistricts}</div>
              <div className="org-stat-card__label">Tổng số địa bàn</div>
            </div>
          </div>

          {/* Bộ lọc */}
          <div className="org-filter-container">
            <AppFilter showActions={false} gap={16} className="org-filter">
              <AppFilterField width="100%" className="org-filter-status">
                <label className="org-filter-label">Trạng thái</label>

                <AppSelect
                  width="100%"
                  value={statusFilter}
                  onChange={(value) =>
                    setStatusFilter((value as string) ?? "ALL")
                  }
                  options={[
                    { label: "Tất cả", value: "ALL" },
                    { label: "Còn hạn", value: "green" },
                    { label: "Hết hạn", value: "red" },
                    { label: "Chưa diễn ra", value: "orange" },
                    { label: "Hủy bỏ tổ chức", value: "darkRed" },
                  ]}
                />
              </AppFilterField>

              <AppFilterField width="100%" className="org-filter-effective">
                <label className="org-filter-label">Thời gian hiệu lực</label>

                <AppDateRangePicker
                  width="100%"
                  startPlaceholder="02/02/2000"
                  endPlaceholder="00/00/0000"
                  value={effectiveDateRange}
                  onChange={(val) => setEffectiveDateRange(val)}
                />
              </AppFilterField>

              <AppFilterField width="100%" className="org-filter-expiry">
                <label className="org-filter-label">Thời gian hết hạn</label>

                <AppDateRangePicker
                  width="100%"
                  startPlaceholder="02/02/2000"
                  endPlaceholder="00/00/0000"
                  value={expiryDateRange}
                  onChange={(val) => setExpiryDateRange(val)}
                />
              </AppFilterField>

              <AppFilterField width="100%" className="org-filter-search">
                <label className="org-filter-label">Từ khóa</label>

                <AppSearch
                  width="100%"
                  placeholder="Tên đăng nhập/ tên người dùng..."
                  value={searchKeyword}
                  onChange={(value) => setSearchKeyword(value)}
                />
              </AppFilterField>
            </AppFilter>
          </div>

          {/* Bảng danh sách tổ chức */}
          <div className="org-table-section">
            <h3 className="org-table-title">Danh sách tổ chức</h3>
            <div className="org-table-wrapper">
              {loading ? (
                <div style={{ textAlign: "center", padding: "40px" }}>
                  <Spin tip="Đang tải dữ liệu tổ chức..." />
                </div>
              ) : (
                <AppTable
                  className="org-table"
                  columns={orgColumns}
                  dataSource={filteredOrganizations}
                  rowKey="id"
                  selectable
                  rowSelection={{
                    selectedRowKeys,
                    onChange: (keys) => setSelectedRowKeys([...keys]),
                  }}
                  pagination={{
                    pageSize: 7,
                    showSizeChanger: true,
                    pageSizeOptions: ["7", "10", "20", "50"],
                  }}
                />
              )}
            </div>
            {selectedRowKeys.length > 0 && (
              <div
                style={{
                  color: "#ff7a45",
                  fontSize: 13,
                  fontWeight: 600,
                  marginTop: 8,
                }}>
                {String(selectedRowKeys.length).padStart(2, "0")} tổ chức đã được chọn
              </div>
            )}
          </div>
        </div>
      ) : (
        <OrganizationDetailPage
          org={selectedOrg}
          onBack={handleBackFromDetail}
          onEdit={() => setIsEditModalOpen(true)}
          onChangePackage={() => setIsPackageModalOpen(true)}
        />
      )}

      {/* Modal tạo tổ chức */}
      <OrganizationForm
        open={isCreateModalOpen}
        mode="create"
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={async (data) => {
          await handleCreateOrganization(data);
          setIsCreateModalOpen(false);
        }}
      />

      {/* Modal sửa tổ chức */}
      <OrganizationForm
        open={isEditModalOpen}
        mode="edit"
        initialData={selectedOrg}
        onClose={() => setIsEditModalOpen(false)}
        onSubmit={async (data) => {
          await handleEditOrganization(data);
          setIsEditModalOpen(false);
        }}
      />

      {/* Modal gói cước */}
      <OrganizationPackage
        open={isPackageModalOpen}
        onClose={() => setIsPackageModalOpen(false)}
      />

      {/* Modal xác nhận thao tác */}
      {confirmType && (
        <AppConfirmModal
          open={confirmType !== null}
          type={confirmCfg.type}
          icon={confirmCfg.icon}
          title={confirmCfg.title}
          description={confirmCfg.description}
          confirmText={confirmCfg.confirmText}
          onConfirm={handleConfirmAction}
          onCancel={() => {
            setConfirmType(null);
            setTargetOrg(null);
          }}
        />
      )}
    </div>
  );
};

export default OrganizationsPage;
