import { useCallback, useEffect, useMemo, useState } from "react";
import type { Key } from "react";
import type { ColumnsType } from "antd/es/table";
import { message } from "antd";
import { Plus, SquarePen, Trash2 } from "lucide-react";
import { useLocation } from "react-router-dom";

import AppSelect from "../../../../components/common/AppSelect";
import AppSearch from "../../../../components/common/AppSearch";
import AppTable from "../../../../components/common/AppTable";
import AppTableActions from "../../../../components/common/AppTableActions";
import AppStatusTag from "../../../../components/common/AppStatusTag";
import AppConfirmModal from "../../../../components/common/AppConfirmModal";

import { useActionPanel } from "../../../../contexts/ActionPanelContext";
import type { AppActionPanelItem } from "../../../../components/common/AppActionPanel";

import RoleUserModal from "./RoleUserModal";
import type { RoleUserModalMode } from "./RoleUserModal";

import type {
  RoleUser,
  RoleUserFormValues,
  RoleUserStatus,
} from "../../types/roleUsers.types";

import { userApi, type UserDto } from "../../../../api/userApi";
import { rolesApi, type Role } from "../../../../api/rolesApi";

import "./RoleUsersSettings.css";

type PermissionTab = "assigned" | "unassigned";

type SystemRoleUser = RoleUser & {
  phoneNumber?: string;
  phone?: string;
  identityNumber?: string;
  citizenId?: string;
  isAssigned?: boolean;
};

const getAssignedStatus = (user: SystemRoleUser): boolean => {
  if (typeof user.isAssigned === "boolean") {
    return user.isAssigned;
  }
  return Boolean(user.role && user.role.trim() && user.role !== "Chưa phân quyền");
};

function RoleUsersSettings() {
  const { pathname } = useLocation();
  const isSystemUser = pathname.startsWith("/system/");

  const { setActions } = useActionPanel();

  const [users, setUsers] = useState<RoleUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [permissionTab, setPermissionTab] = useState<PermissionTab>("assigned");

  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [keyword, setKeyword] = useState("");

  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<RoleUserModalMode>("create");
  const [editingUser, setEditingUser] = useState<RoleUser | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Nạp dữ liệu người dùng và vai trò từ API
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [usersRes, rolesRes] = await Promise.all([
        userApi.getAll({ Page: 1, PageSize: 200 }).catch(() => ({ items: [] })),
        rolesApi.getRoles().catch(() => []),
      ]);

      setRoles(rolesRes || []);

      const mappedUsers: RoleUser[] = (usersRes.items || []).map(
        (u: UserDto, idx) => ({
          id: idx + 1,
          rawId: u.id,
          username: u.username,
          fullName: u.fullName,
          email: u.email,
          phone: u.phoneNumber || "",
          identityNumber: "",
          role: u.roleName || u.roleCode || "Chưa phân quyền",
          roleId: u.roleId,
          status: u.isActive ? "active" : "inactive",
          timezone: "Asia/Ho_Chi_Minh",
          updatedAt: u.createdAt
            ? new Date(u.createdAt).toLocaleDateString("vi-VN")
            : "",
          organizationId: u.organizationId,
          facilityId: u.facilityId,
          isAssigned: Boolean(u.roleId || u.roleCode || u.roleName),
        }),
      );

      setUsers(mappedUsers);
    } catch (err: unknown) {
      console.error("Lỗi khi tải dữ liệu người dùng:", err);
      message.error("Không thể tải danh sách người dùng");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const roleOptions = useMemo(
    () =>
      roles.map((r) => ({
        label: r.roleName,
        value: r.roleCode,
      })),
    [roles],
  );

  const filteredUsers = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    return users.filter((user) => {
      const systemUser = user as SystemRoleUser;

      if (isSystemUser) {
        const isAssigned = getAssignedStatus(systemUser);

        if (permissionTab === "assigned" && !isAssigned) {
          return false;
        }

        if (permissionTab === "unassigned" && isAssigned) {
          return false;
        }
      }

      const matchesStatus =
        statusFilter === "all" || user.status === statusFilter;

      const matchesRole =
        isSystemUser || roleFilter === "all" || user.role === roleFilter;

      const matchesKeyword =
        !search ||
        [
          user.username,
          user.fullName,
          user.email,
          user.role,
          systemUser.phoneNumber,
          systemUser.phone,
          systemUser.identityNumber,
          systemUser.citizenId,
        ].some((value) =>
          String(value ?? "")
            .toLowerCase()
            .includes(search),
        );

      return matchesStatus && matchesRole && matchesKeyword;
    });
  }, [users, isSystemUser, permissionTab, statusFilter, roleFilter, keyword]);

  const handlePermissionTabChange = (tab: PermissionTab) => {
    setPermissionTab(tab);
    setSelectedRowKeys([]);
    setCurrentPage(1);
    setStatusFilter("all");
    setKeyword("");
  };

  const openCreateModal = useCallback(() => {
    setEditingUser(null);
    setModalMode("create");
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((user: RoleUser) => {
    setEditingUser(user);
    setModalMode("edit");
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingUser(null);
  }, []);

  const handleSaveUser = async (values: RoleUserFormValues) => {
    try {
      const matchedRole = roles.find(
        (r) => r.roleCode === values.role || r.roleName === values.role,
      );
      const roleId = matchedRole?.id || "00000000-0000-0000-0000-000000000000";

      if (modalMode === "create") {
        await userApi.create({
          username: values.username,
          password: values.password || "User@123456",
          fullName: values.fullName,
          email: values.email,
          phoneNumber: values.phone,
          organizationId: "94edb2c4-12d3-4ac2-b637-a39a82e0f589",
          facilityId: "00000000-0000-0000-0000-000000000000",
          roleId,
          isActive: values.status === "active",
        });

        message.success("Thêm tài khoản thành công");
      } else if (editingUser && editingUser.rawId) {
        await userApi.update(editingUser.rawId, {
          fullName: values.fullName,
          email: values.email,
          phoneNumber: values.phone,
          organizationId:
            editingUser.organizationId ||
            "94edb2c4-12d3-4ac2-b637-a39a82e0f589",
          facilityId:
            editingUser.facilityId || "00000000-0000-0000-0000-000000000000",
          roleId,
          isActive: values.status === "active",
        });

        message.success("Cập nhật tài khoản thành công");
      }

      closeModal();
      fetchData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Thao tác người dùng thất bại";
      message.error(msg);
    }
  };

  const openDeleteModal = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn người dùng cần xóa");
      return;
    }

    setDeleteModalOpen(true);
  }, [selectedRowKeys.length]);

  const handleConfirmDelete = async () => {
    try {
      const selectedUsers = users.filter((u) => selectedRowKeys.includes(u.id));

      for (const u of selectedUsers) {
        if (u.rawId) {
          await userApi.updateStatus(u.rawId, false);
        }
      }

      message.success("Đã khóa các tài khoản người dùng đã chọn");
      setSelectedRowKeys([]);
      setCurrentPage(1);
      setDeleteModalOpen(false);
      fetchData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Thao tác khóa người dùng thất bại";
      message.error(msg);
    }
  };

  const actions = useMemo<AppActionPanelItem[]>(
    () => [
      ...(!isSystemUser
        ? [
            {
              key: "add-user",
              icon: <Plus size={24} />,
              tooltip: "Thêm tài khoản quản trị",
              onClick: openCreateModal,
            },
          ]
        : []),
      {
        key: "delete-user",
        icon: <Trash2 size={24} />,
        tooltip: "Khóa người dùng",
        danger: true,
        disabled: selectedRowKeys.length === 0,
        onClick: openDeleteModal,
      },
    ],
    [isSystemUser, openCreateModal, openDeleteModal, selectedRowKeys.length],
  );

  useEffect(() => {
    setActions(actions);
  }, [actions, setActions]);

  useEffect(() => {
    return () => {
      setActions([]);
    };
  }, [setActions]);

  const columns = useMemo<ColumnsType<RoleUser>>(() => {
    const result: ColumnsType<RoleUser> = [
      {
        title: "Tên đăng nhập",
        dataIndex: "username",
        key: "username",
        width: 150,
      },
      {
        title: "Tên người dùng",
        dataIndex: "fullName",
        key: "fullName",
        width: 180,
      },
    ];

    if (isSystemUser) {
      result.push({
        title: "Số điện thoại",
        key: "phoneNumber",
        width: 150,
        render: (_value, record) => {
          const user = record as SystemRoleUser;
          return user.phoneNumber || user.phone || "—";
        },
      });
    }

    result.push({
      title: "Email",
      dataIndex: "email",
      key: "email",
      width: 220,
    });

    if (isSystemUser) {
      result.push({
        title: "Số CMND/CCCD",
        key: "identityNumber",
        width: 160,
        render: (_value, record) => {
          const user = record as SystemRoleUser;
          return user.identityNumber || user.citizenId || "—";
        },
      });
    }

    if (!isSystemUser || permissionTab === "assigned") {
      result.push({
        title: "Vai trò",
        dataIndex: "role",
        key: "role",
        width: 150,
        render: (value: string) =>
          roleOptions.find((r) => r.value === value)?.label ?? value ?? "—",
      });
    }

    result.push({
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 170,
      render: (status: RoleUserStatus) => (
        <AppStatusTag
          type="status"
          variant={status === "active" ? "green" : "yellow"}
          label={status === "active" ? "Đang hoạt động" : "Ngưng hoạt động"}
        />
      ),
    });

    if (!isSystemUser) {
      result.push({
        title: "Cập nhật lần cuối",
        dataIndex: "updatedAt",
        key: "updatedAt",
        width: 190,
      });
    }

    result.push({
      title: "Cập nhật",
      key: "actions",
      width: 100,
      align: "center",
      render: (_value, record) => (
        <AppTableActions
          actions={[
            {
              key: "edit",
              icon: <SquarePen size={20} />,
              tooltip: "Cập nhật người dùng",
              onClick: () => openEditModal(record),
            },
          ]}
        />
      ),
    });

    return result;
  }, [isSystemUser, permissionTab, roleOptions, openEditModal]);

  return (
    <section className="role-users-settings">
      {isSystemUser && (
        <div className="role-users-settings__permission-tabs">
          <button
            type="button"
            className={permissionTab === "assigned" ? "active" : ""}
            onClick={() => handlePermissionTabChange("assigned")}>
            Đã phân quyền
          </button>

          <button
            type="button"
            className={permissionTab === "unassigned" ? "active" : ""}
            onClick={() => handlePermissionTabChange("unassigned")}>
            Chưa phân quyền
          </button>
        </div>
      )}

      <h2 className="role-users-settings__title">
        {isSystemUser && permissionTab === "unassigned"
          ? "Danh sách tài khoản chưa phân quyền"
          : "Danh sách người dùng hệ thống"}
      </h2>

      <div className="role-users-settings__filters">
        <div className="role-users-settings__filter-group">
          <label>Trạng thái</label>

          <AppSelect
            width={180}
            value={statusFilter}
            options={[
              { label: "Tất cả", value: "all" },
              { label: "Đang hoạt động", value: "active" },
              { label: "Ngưng hoạt động", value: "inactive" },
            ]}
            onChange={(value) => {
              setStatusFilter(String(value ?? "all"));
              setCurrentPage(1);
            }}
          />
        </div>

        {!isSystemUser && (
          <div className="role-users-settings__filter-group">
            <label>Vai trò</label>

            <AppSelect
              width={180}
              value={roleFilter}
              options={[{ label: "Tất cả", value: "all" }, ...roleOptions]}
              onChange={(value) => {
                setRoleFilter(String(value ?? "all"));
                setCurrentPage(1);
              }}
            />
          </div>
        )}

        <div className="role-users-settings__filter-group role-users-settings__search">
          <label htmlFor="role-users-search">Từ khóa</label>

          <AppSearch
            id="role-users-search"
            width={345}
            value={keyword}
            placeholder="Nhập từ khóa"
            onChange={(value) => {
              setKeyword(value);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <div className="role-users-settings__table">
        <AppTable<RoleUser>
          rowKey="id"
          columns={columns}
          dataSource={filteredUsers}
          loading={loading}
          selectable
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => {
              setSelectedRowKeys([...keys]);
            },
            preserveSelectedRowKeys: true,
          }}
          selectedLabel="người dùng"
          showSelectedCount
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredUsers.length,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
        />
      </div>

      <RoleUserModal
        open={modalOpen}
        mode={modalMode}
        user={editingUser}
        existingUsers={users}
        roleOptions={roleOptions}
        onSave={handleSaveUser}
        onCancel={closeModal}
      />

      <AppConfirmModal
        open={deleteModalOpen}
        type="delete"
        title="Xác nhận khóa người dùng"
        description={
          <>
            Các tài khoản người dùng được chọn sẽ bị khóa hoạt động.
            <br />
            Tiếp tục khóa hay Hủy bỏ?
          </>
        }
        confirmText="Tiếp tục"
        cancelText="Hủy"
        showIcon={false}
        width={500}
        className="role-users-delete-modal"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </section>
  );
}

export default RoleUsersSettings;
