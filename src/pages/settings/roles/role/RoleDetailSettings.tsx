import { useEffect, useMemo, useState, useCallback } from "react";
import type { ColumnsType } from "antd/es/table";
import { Form, message } from "antd";
import { SquarePen } from "lucide-react";
import { useParams } from "react-router-dom";

import AppTable from "../../../../components/common/AppTable";
import AppTableActions from "../../../../components/common/AppTableActions";
import AppModal from "../../../../components/common/AppModal";
import AppButton from "../../../../components/common/AppButton";
import AppForm from "../../../../components/common/AppForm";
import AppSelect from "../../../../components/common/AppSelect";

import { useActionPanel } from "../../../../contexts/ActionPanelContext";

import type { RoleUser } from "../../types/roleUsers.types";
import { rolesApi, type RoleDetail, type Role } from "../../../../api/rolesApi";
import { userApi, type UserDto } from "../../../../api/userApi";

import "./RoleDetailSettings.css";

interface RoleDetailSettingsProps {
  roleId?: string;
}

interface EditUserRoleValues {
  roleId: string;
}

function RoleDetailSettings({ roleId }: RoleDetailSettingsProps) {
  const params = useParams<{ id: string }>();
  const { setActions } = useActionPanel();

  const currentRoleId = roleId ?? params.id;

  const [role, setRole] = useState<RoleDetail | null>(null);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<RoleUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [editingUser, setEditingUser] = useState<RoleUser | null>(null);
  const [form] = Form.useForm<EditUserRoleValues>();

  useEffect(() => {
    setActions([]);
  }, [setActions]);

  // Nạp dữ liệu vai trò và danh sách người dùng
  const fetchData = useCallback(async () => {
    if (!currentRoleId) return;
    try {
      setLoading(true);
      const [roleData, rolesList, usersRes] = await Promise.all([
        rolesApi.getRoleById(currentRoleId),
        rolesApi.getRoles().catch(() => []),
        userApi.getAll({ Page: 1, PageSize: 100 }).catch(() => ({ items: [] })),
      ]);

      setRole(roleData);
      setAllRoles(rolesList);

      // Lọc người dùng thuộc vai trò này
      const filteredApiUsers = (usersRes.items || []).filter(
        (u: UserDto) =>
          u.roleId === roleData.id ||
          u.roleCode === roleData.roleCode ||
          u.roleName === roleData.roleName,
      );

      const mappedUsers: RoleUser[] = filteredApiUsers.map((u, idx) => ({
        id: idx + 1,
        rawId: u.id,
        username: u.username,
        fullName: u.fullName,
        email: u.email,
        phone: u.phoneNumber || "",
        identityNumber: "",
        role: u.roleName || u.roleCode || roleData.roleName,
        roleId: u.roleId || roleData.id,
        status: u.isActive ? "active" : "inactive",
        timezone: "Asia/Ho_Chi_Minh",
        updatedAt: u.createdAt
          ? new Date(u.createdAt).toLocaleDateString("vi-VN")
          : "",
        organizationId: u.organizationId,
        facilityId: u.facilityId,
      }));

      setUsers(mappedUsers);
    } catch (err: unknown) {
      console.error("Lỗi khi tải chi tiết vai trò:", err);
      message.error("Không thể tải thông tin vai trò");
    } finally {
      setLoading(false);
    }
  }, [currentRoleId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const roleOptions = useMemo(
    () =>
      allRoles.map((item) => ({
        label: item.roleName,
        value: item.id,
      })),
    [allRoles],
  );

  useEffect(() => {
    if (editingUser) {
      form.setFieldsValue({ roleId: editingUser.roleId || "" });
    }
  }, [editingUser, form]);

  const handleSaveUserRole = async () => {
    try {
      const values = await form.validateFields();
      if (!editingUser || !editingUser.rawId) return;

      const newRoleObj = allRoles.find((r) => r.id === values.roleId);

      // Cập nhật người dùng qua userApi
      await userApi.update(editingUser.rawId, {
        fullName: editingUser.fullName,
        email: editingUser.email,
        phoneNumber: editingUser.phone,
        organizationId:
          editingUser.organizationId ||
          "94edb2c4-12d3-4ac2-b637-a39a82e0f589",
        facilityId:
          editingUser.facilityId || "00000000-0000-0000-0000-000000000000",
        roleId: values.roleId,
        isActive: editingUser.status === "active",
      });

      message.success("Cập nhật vai trò người dùng thành công");
      setEditingUser(null);
      fetchData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Cập nhật vai trò thất bại";
      message.error(msg);
    }
  };

  const columns = useMemo<ColumnsType<RoleUser>>(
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
        title: "Tên người dùng",
        dataIndex: "fullName",
        key: "fullName",
      },
      {
        title: "Tên đăng nhập",
        dataIndex: "username",
        key: "username",
      },
      {
        title: "Vai trò",
        dataIndex: "role",
        key: "role",
      },
      {
        title: "Thời gian cập nhật",
        dataIndex: "updatedAt",
        key: "updatedAt",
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
                key: "edit",
                icon: <SquarePen size={24} color="#F26D21" />,
                tooltip: "Chỉnh sửa vai trò",
                onClick: () => setEditingUser(record),
              },
            ]}
          />
        ),
      },
    ],
    [currentPage, pageSize],
  );

  return (
    <div className="role-detail-settings">
      <div className="role-detail-settings__header">
        <h2 className="role-detail-settings__title">
          Chi tiết vai trò: {role?.roleName || ""}
        </h2>

        <div className="role-detail-settings__meta">
          <div>
            <span className="role-detail-settings__label">Mã vai trò:</span>
            <span className="role-detail-settings__value">
              {role?.roleCode || "--"}
            </span>
          </div>

          <div>
            <span className="role-detail-settings__label">Mô tả:</span>
            <span className="role-detail-settings__value">
              {role?.description || "--"}
            </span>
          </div>
        </div>
      </div>

      <div className="role-detail-settings__table">
        <h3 className="role-detail-settings__table-title">
          Danh sách người dùng có vai trò này ({users.length})
        </h3>

        <AppTable<RoleUser>
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          pagination={{
            current: currentPage,
            pageSize,
            total: users.length,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
        />
      </div>

      {/* Modal Chỉnh sửa vai trò */}
      <AppModal
        open={Boolean(editingUser)}
        title="Chỉnh sửa vai trò người dùng"
        onCancel={() => setEditingUser(null)}
        footer={
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 12,
            }}>
            <AppButton variant="outline" onClick={() => setEditingUser(null)}>
              Hủy
            </AppButton>
            <AppButton variant="primary" onClick={handleSaveUserRole}>
              Lưu
            </AppButton>
          </div>
        }>
        <AppForm form={form} layout="vertical">
          <Form.Item label="Người dùng">
            <div>
              <strong>{editingUser?.fullName}</strong> ({editingUser?.username})
            </div>
          </Form.Item>

          <Form.Item
            name="roleId"
            label="Chọn vai trò mới"
            rules={[{ required: true, message: "Vui lòng chọn vai trò" }]}>
            <AppSelect options={roleOptions} width="100%" />
          </Form.Item>
        </AppForm>
      </AppModal>
    </div>
  );
}

export default RoleDetailSettings;
