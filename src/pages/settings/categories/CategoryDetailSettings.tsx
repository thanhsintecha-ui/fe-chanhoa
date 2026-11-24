import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams } from "react-router-dom";
import type { ColumnsType } from "antd/es/table";
import { message } from "antd";
import { SquarePen } from "lucide-react";

import AppTable from "../../../components/common/AppTable";
import AppTableActions from "../../../components/common/AppTableActions";

import { useActionPanel } from "../../../contexts/ActionPanelContext";

import CategoryUserModal from "./CategoryUserModal";

import type { Category } from "../types/categories.types";
import type {
  CategoryUser,
  CategoryUserFormValues,
} from "../types/categoryUsers.types";

import { mediaCategoryApi } from "../../../api/mediaCategoryApi";
import { userApi } from "../../../api/userApi";

import "./CategoryDetailSettings.css";

function CategoryDetailSettings() {
  const { id } = useParams<{ id: string }>();
  const { setActions } = useActionPanel();

  const [category, setCategory] = useState<Category | null>(null);
  const [users, setUsers] = useState<CategoryUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<CategoryUser | null>(null);

  useEffect(() => {
    setActions([]);
  }, [setActions]);

  // Nạp chi tiết lĩnh vực và danh sách người dùng từ API
  const fetchData = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [catData, usersRes] = await Promise.all([
        mediaCategoryApi.getById(id).catch(() => null),
        userApi.getAll({ Page: 1, PageSize: 100 }).catch(() => ({ items: [] })),
      ]);

      if (catData) {
        setCategory({
          id: catData.id,
          code: catData.description || catData.categoryName.substring(0, 10).toUpperCase(),
          name: catData.categoryName,
          description: catData.description,
        });
      }

      const mappedUsers: CategoryUser[] = (usersRes.items || []).map((u, idx) => ({
        id: idx + 1,
        rawId: u.id,
        categoryId: 1, // mapping hiển thị
        username: u.username,
        fullName: u.fullName,
        email: u.email,
        phone: u.phoneNumber || "",
        identityNumber: "",
        role: u.roleName || u.roleCode || "Quản trị viên",
        organizationId: u.organizationId,
        facilityId: u.facilityId,
      }));

      setUsers(mappedUsers);
    } catch (err: unknown) {
      console.error("Lỗi khi tải chi tiết lĩnh vực:", err);
      message.error("Không thể tải thông tin chi tiết lĩnh vực");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openEditModal = (user: CategoryUser) => {
    setEditingUser(user);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingUser(null);
  };

  const handleSaveUser = async (values: CategoryUserFormValues) => {
    if (!editingUser) return;

    try {
      const targetUser = users.find((u) => u.id === editingUser.id);
      const rawUserId = (targetUser as any)?.rawId || String(editingUser.id);

      // Cập nhật người dùng qua userApi
      await userApi.update(rawUserId, {
        fullName: values.fullName,
        email: values.email,
        phoneNumber: values.phone,
        organizationId: (targetUser as any)?.organizationId || "94edb2c4-12d3-4ac2-b637-a39a82e0f589",
        facilityId: (targetUser as any)?.facilityId || "00000000-0000-0000-0000-000000000000",
        roleId: "00000000-0000-0000-0000-000000000000",
        isActive: true,
      });

      setUsers((prev) =>
        prev.map((user) =>
          user.id === editingUser.id ? { ...user, ...values } : user,
        ),
      );

      message.success("Cập nhật tài khoản quản trị thành công");
      closeModal();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Cập nhật tài khoản thất bại";
      message.error(msg);
    }
  };

  const columns = useMemo<ColumnsType<CategoryUser>>(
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
        title: "Vai trò",
        dataIndex: "role",
        key: "role",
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
                tooltip: "Chỉnh sửa",
                onClick: () => openEditModal(record),
              },
            ]}
          />
        ),
      },
    ],
    [currentPage, pageSize],
  );

  return (
    <div className="category-detail">
      <h2 className="category-detail__title">Lĩnh vực: {category?.name || "Chi tiết"}</h2>

      <div className="category-detail__info">
        <div className="category-detail__field">
          <label className="category-detail__label">Mã lĩnh vực</label>
          <span className="category-detail__value">{category?.code || "--"}</span>
        </div>

        <div className="category-detail__field">
          <label className="category-detail__label">Tên lĩnh vực</label>
          <span className="category-detail__value">{category?.name || "--"}</span>
        </div>
      </div>

      <div className="category-detail__table">
        <h3 className="category-detail__table-title">Danh sách tài khoản</h3>

        <AppTable<CategoryUser>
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

      <CategoryUserModal
        open={modalOpen}
        user={editingUser}
        onSave={handleSaveUser}
        onCancel={closeModal}
      />
    </div>
  );
}

export default CategoryDetailSettings;
