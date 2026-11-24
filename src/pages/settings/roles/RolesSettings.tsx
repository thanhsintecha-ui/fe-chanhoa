import { useCallback, useEffect, useMemo, useState } from "react";
import type { Key } from "react";
import type { ColumnsType } from "antd/es/table";
import { message } from "antd";
import { Info, Plus, SquarePen, Trash2 } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES, SYSTEM_ROUTES } from "../../../constants/route.constants";

import AppTabs from "../../../components/common/AppTabs";
import AppSearch from "../../../components/common/AppSearch";
import AppTable from "../../../components/common/AppTable";
import AppTableActions from "../../../components/common/AppTableActions";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import { useActionPanel } from "../../../contexts/ActionPanelContext";
import type { AppActionPanelItem } from "../../../components/common/AppActionPanel";

import type { Role } from "../types/roles.types";
import { rolesApi } from "../../../api/rolesApi";

import RoleUsersSettings from "./user/RoleUsersSettings";

import "./RolesSettings.css";

type RoleTab = "roles" | "users";

const roleTabs = [
  { key: "roles", label: "Danh sách vai trò" },
  { key: "users", label: "Người dùng" },
];

function RolesSettings() {
  const { setActions } = useActionPanel();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isSystemUser = pathname.startsWith(`${SYSTEM_ROUTES.ROOT}/`);

  const rolesBasePath = isSystemUser
    ? SYSTEM_ROUTES.SETTINGS_ROLES
    : ROUTES.SETTINGS_ROLES;

  const [activeTab, setActiveTab] = useState<RoleTab>("roles");

  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [keyword, setKeyword] = useState("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Nạp danh sách vai trò từ API
  const fetchRoles = useCallback(async () => {
    try {
      setLoading(true);
      const data = await rolesApi.getRoles();
      const mapped: Role[] = (data || []).map((item) => ({
        id: item.id,
        name: item.roleName,
        code: item.roleCode,
        description: item.description || "",
        updatedAt: new Date().toLocaleDateString("vi-VN"),
        isSystemRole: item.isSystemRole,
      }));
      setRoles(mapped);
    } catch (err: unknown) {
      console.error("Lỗi khi tải danh sách vai trò:", err);
      message.error("Không thể tải danh sách vai trò");
      setRoles([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  const filteredRoles = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    if (!search) return roles;

    return roles.filter((role) =>
      [role.name, role.code, role.description].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(search),
      ),
    );
  }, [roles, keyword]);

  const openCreateRole = useCallback(() => {
    navigate(`${rolesBasePath}/create`);
  }, [navigate, rolesBasePath]);

  const openDeleteModal = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn vai trò cần xóa");
      return;
    }

    setDeleteModalOpen(true);
  }, [selectedRowKeys.length]);

  const handleConfirmDelete = () => {
    const selectedIds = new Set(selectedRowKeys);

    setRoles((prev) => prev.filter((role) => !selectedIds.has(role.id)));

    setSelectedRowKeys([]);
    setCurrentPage(1);
    setDeleteModalOpen(false);

    message.success("Đã xóa vai trò khỏi danh sách hiển thị");
  };

  const actions = useMemo<AppActionPanelItem[]>(
    () => [
      {
        key: "add-role",
        icon: <Plus size={24} />,
        tooltip: "Thêm vai trò",
        onClick: openCreateRole,
      },
      {
        key: "delete-role",
        icon: <Trash2 size={24} color="#F26D21" />,
        tooltip: "Xóa vai trò",
        onClick: openDeleteModal,
      },
    ],
    [openCreateRole, openDeleteModal],
  );

  useEffect(() => {
    if (activeTab === "roles") {
      setActions(actions);
    }
  }, [activeTab, actions, setActions]);

  const columns = useMemo<ColumnsType<Role>>(
    () => [
      {
        title: "STT",
        key: "stt",
        width: 70,
        align: "center",
        render: (_value, _record, index) =>
          (currentPage - 1) * pageSize + index + 1,
      },
      {
        title: "Tên vai trò",
        dataIndex: "name",
        key: "name",
        width: 200,
      },
      {
        title: "Mã vai trò",
        dataIndex: "code",
        key: "code",
        width: 150,
      },
      {
        title: "Mô tả",
        dataIndex: "description",
        key: "description",
      },
      {
        title: "Cập nhật",
        key: "actions",
        width: 100,
        align: "center",
        render: (_value, record) => (
          <AppTableActions
            actions={[
              {
                key: "view",
                icon: <Info size={24} color="#F26D21" />,
                tooltip: "Chi tiết",
                onClick: () => navigate(`${rolesBasePath}/${record.id}`),
              },
              {
                key: "edit",
                icon: <SquarePen size={24} color="#F26D21" />,
                tooltip: "Chỉnh sửa",
                onClick: () => navigate(`${rolesBasePath}/${record.id}/edit`),
              },
            ]}
          />
        ),
      },
    ],
    [currentPage, pageSize, navigate, rolesBasePath],
  );

  return (
    <div className="roles-settings">
      <AppTabs
        items={roleTabs}
        activeKey={activeTab}
        onChange={(key) => {
          setActiveTab(key as RoleTab);
          setSelectedRowKeys([]);
        }}
      />

      {activeTab === "roles" ? (
        <>
          <div className="roles-settings__search">
            <AppSearch
              placeholder="Tìm kiếm theo mã, tên, mô tả"
              width={320}
              value={keyword}
              onChange={(value) => {
                setKeyword(value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="roles-settings__table">
            <AppTable<Role>
              columns={columns}
              dataSource={filteredRoles}
              rowKey="id"
              loading={loading}
              selectable
              rowSelection={{
                selectedRowKeys,
                onChange: setSelectedRowKeys,
              }}
              pagination={{
                current: currentPage,
                pageSize,
                total: filteredRoles.length,
                onChange: (page, size) => {
                  setCurrentPage(page);
                  setPageSize(size);
                },
              }}
            />
          </div>

          <AppConfirmModal
            open={deleteModalOpen}
            title="Xác nhận xóa vai trò"
            description={`Bạn có chắc chắn muốn xóa ${selectedRowKeys.length} vai trò đã chọn không?`}
            confirmText="Xóa"
            cancelText="Hủy"
            onConfirm={handleConfirmDelete}
            onCancel={() => setDeleteModalOpen(false)}
          />
        </>
      ) : (
        <RoleUsersSettings />
      )}
    </div>
  );
}

export default RolesSettings;
