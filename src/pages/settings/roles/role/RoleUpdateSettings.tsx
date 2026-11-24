import { useCallback, useEffect, useMemo, useState } from "react";
import { Checkbox, Form, message } from "antd";
import { Check, X } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import AppForm from "../../../../components/common/AppForm";
import AppInput from "../../../../components/common/AppInput";
import { useActionPanel } from "../../../../contexts/ActionPanelContext";

import type { AppActionPanelItem } from "../../../../components/common/AppActionPanel";
import { rolesApi, type Permission, type RoleDetail } from "../../../../api/rolesApi";

import "./RoleUpdateSettings.css";

interface RoleFormValues {
  name: string;
  code: string;
  description: string;
}

interface RolePermissionGroup {
  id: string;
  name: string;
  permissions: { id: string; name: string }[];
}

interface RoleUpdateSettingsProps {
  roleId?: string;
  onCancel?: () => void;
  onSaved?: (values: RoleFormValues, permissions: string[]) => void;
}

function RoleUpdateSettings({
  roleId,
  onCancel,
  onSaved,
}: RoleUpdateSettingsProps) {
  const navigate = useNavigate();
  const params = useParams<{ id: string }>();
  const { setActions } = useActionPanel();

  const [form] = Form.useForm<RoleFormValues>();

  const currentRoleId = roleId ?? params.id;
  const isCreate = !currentRoleId || currentRoleId === "create";

  const [role, setRole] = useState<RoleDetail | null>(null);
  const [allPermissions, setAllPermissions] = useState<Permission[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Nạp danh mục quyền và thông tin vai trò
  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const perms = await rolesApi.getPermissions().catch(() => []);
        if (isMounted) {
          setAllPermissions(perms);
        }

        if (!isCreate && currentRoleId) {
          const roleData = await rolesApi.getRoleById(currentRoleId);
          if (isMounted && roleData) {
            setRole(roleData);
            form.setFieldsValue({
              name: roleData.roleName,
              code: roleData.roleCode,
              description: roleData.description ?? "",
            });

            // Khởi tạo các quyền đã được gán
            const assignedIds = (roleData.permissions || [])
              .filter((p) => p.isAssigned)
              .map((p) => p.id);
            setSelectedPermissions(assignedIds);
          }
        }
      } catch (err: unknown) {
        console.error("Lỗi khi tải thông tin vai trò:", err);
        message.error("Không thể tải thông tin vai trò");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [currentRoleId, isCreate, form]);

  // Gom nhóm danh mục quyền theo Module
  const permissionGroups = useMemo<RolePermissionGroup[]>(() => {
    const map = new Map<string, RolePermissionGroup>();

    for (const p of allPermissions) {
      const groupName = p.moduleGroup || "Chức năng chung";
      if (!map.has(groupName)) {
        map.set(groupName, {
          id: groupName,
          name: groupName,
          permissions: [],
        });
      }

      map.get(groupName)!.permissions.push({
        id: p.id,
        name: p.permissionName || p.permissionCode,
      });
    }

    return Array.from(map.values());
  }, [allPermissions]);

  const handleCancel = useCallback(() => {
    if (onCancel) {
      onCancel();
      return;
    }

    navigate("/settings/roles");
  }, [navigate, onCancel]);

  const handleSave = useCallback(async () => {
    try {
      const values = await form.validateFields();

      if (onSaved) {
        onSaved(values, selectedPermissions);
        return;
      }

      if (isCreate) {
        const newRole = await rolesApi.createRole({
          roleCode: values.code,
          roleName: values.name,
          description: values.description,
        });

        if (selectedPermissions.length > 0) {
          await rolesApi.assignPermissions(newRole.id, {
            permissionIds: selectedPermissions,
          });
        }

        message.success("Tạo vai trò và phân quyền thành công");
      } else if (currentRoleId) {
        await rolesApi.assignPermissions(currentRoleId, {
          permissionIds: selectedPermissions,
        });

        message.success("Cập nhật phân quyền vai trò thành công");
      }

      navigate("/settings/roles");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Thao tác vai trò thất bại";
      message.error(msg);
    }
  }, [form, isCreate, currentRoleId, selectedPermissions, onSaved, navigate]);

  const actions = useMemo<AppActionPanelItem[]>(
    () => [
      {
        key: "save-role",
        icon: <Check size={24} color="#52C41A" />,
        tooltip: "Lưu thay đổi",
        onClick: handleSave,
      },
      {
        key: "cancel-role",
        icon: <X size={24} color="#FF4D4F" />,
        tooltip: "Hủy",
        onClick: handleCancel,
      },
    ],
    [handleSave, handleCancel],
  );

  useEffect(() => {
    setActions(actions);
  }, [actions, setActions]);

  const togglePermission = (permissionId: string, checked: boolean) => {
    setSelectedPermissions((prev) =>
      checked
        ? [...new Set([...prev, permissionId])]
        : prev.filter((id) => id !== permissionId),
    );
  };

  const toggleGroup = (group: RolePermissionGroup, checked: boolean) => {
    const groupIds = group.permissions.map((item) => item.id);

    setSelectedPermissions((prev) =>
      checked
        ? [...new Set([...prev, ...groupIds])]
        : prev.filter((id) => !groupIds.includes(id)),
    );
  };

  if (loading) {
    return <div style={{ padding: 24 }}>Đang tải thông tin vai trò...</div>;
  }

  if (!isCreate && !role) {
    return (
      <div style={{ padding: 24 }}>Không tìm thấy vai trò cần cập nhật.</div>
    );
  }

  return (
    <div className="role-update-settings">
      <section className="role-update-settings__info">
        <h2 className="role-update-settings__title">
          {isCreate ? "Thêm mới vai trò" : "Cập nhật vai trò"}
        </h2>

        <AppForm<RoleFormValues>
          form={form}
          className="role-update-settings__form">
          <Form.Item
            name="name"
            label="Tên vai trò"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập tên vai trò",
              },
            ]}>
            <AppInput width="100%" placeholder="Tên vai trò" />
          </Form.Item>

          <Form.Item
            name="code"
            label="Mã vai trò"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập mã vai trò",
              },
            ]}>
            <AppInput
              width="100%"
              placeholder="Mã vai trò"
              disabled={!isCreate}
            />
          </Form.Item>

          <Form.Item name="description" label="Mô tả">
            <AppInput width="100%" placeholder="Nhập mô tả" />
          </Form.Item>
        </AppForm>

        <p className="role-update-settings__note">
          <span>*</span> là những trường thông tin bắt buộc
        </p>
      </section>

      <section className="role-update-settings__permissions">
        <h2 className="role-update-settings__title">Phân quyền chức năng</h2>

        <div className="role-update-settings__permission-table">
          <div className="role-update-settings__table-head">
            <span>STT</span>
            <span>Nhóm chức năng</span>
            <span>Chức năng</span>
          </div>

          <div className="role-update-settings__table-body">
            {permissionGroups.map((group, index) => {
              const groupIds = group.permissions.map((item) => item.id);

              const selectedCount = groupIds.filter((id) =>
                selectedPermissions.includes(id),
              ).length;

              const allChecked =
                groupIds.length > 0 && selectedCount === groupIds.length;

              const indeterminate =
                selectedCount > 0 && selectedCount < groupIds.length;

              return (
                <div
                  className="role-update-settings__permission-row"
                  key={group.id}>
                  <div className="role-update-settings__row-index">
                    {index + 1}
                  </div>

                  <div className="role-update-settings__group-name">
                    {group.name}
                  </div>

                  <div className="role-update-settings__permission-list">
                    <Checkbox
                      checked={allChecked}
                      indeterminate={indeterminate}
                      onChange={(event) =>
                        toggleGroup(group, event.target.checked)
                      }>
                      Chọn tất cả
                    </Checkbox>

                    {group.permissions.map((permission) => (
                      <Checkbox
                        key={permission.id}
                        checked={selectedPermissions.includes(permission.id)}
                        onChange={(event) =>
                          togglePermission(permission.id, event.target.checked)
                        }>
                        {permission.name}
                      </Checkbox>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

export default RoleUpdateSettings;
