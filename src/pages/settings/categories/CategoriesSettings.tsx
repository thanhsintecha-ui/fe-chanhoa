import { useCallback, useEffect, useMemo, useState } from "react";
import type { Key } from "react";
import type { ColumnsType } from "antd/es/table";
import { message } from "antd";
import { Info, Plus, SquarePen, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

import AppTable from "../../../components/common/AppTable";
import AppSearch from "../../../components/common/AppSearch";
import AppTableActions from "../../../components/common/AppTableActions";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import { useActionPanel } from "../../../contexts/ActionPanelContext";
import type { AppActionPanelItem } from "../../../components/common/AppActionPanel";

import CategoryModal from "./CategoryModal";
import type { CategoryModalMode } from "./CategoryModal";

import type { Category, CategoryFormValues } from "../types/categories.types";
import { mediaCategoryApi } from "../../../api/mediaCategoryApi";

import "./CategoriesSettings.css";

function CategoriesSettings() {
  const { setActions } = useActionPanel();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [keyword, setKeyword] = useState("");
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<CategoryModalMode>("create");

  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Nạp danh sách lĩnh vực từ API
  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      const data = await mediaCategoryApi.getAll();
      const mapped: Category[] = (data || []).map((item) => ({
        id: item.id,
        code: item.description || item.categoryName.substring(0, 10).toUpperCase(),
        name: item.categoryName,
        description: item.description,
      }));
      setCategories(mapped);
    } catch (err: unknown) {
      console.error("Lỗi khi tải danh sách lĩnh vực:", err);
      message.error("Không thể tải danh sách lĩnh vực");
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const filteredCategories = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    if (!search) return categories;

    return categories.filter((item) =>
      [item.code, item.name].some((value) =>
        value.toLowerCase().includes(search),
      ),
    );
  }, [categories, keyword]);

  const openCreateModal = useCallback(() => {
    setEditingCategory(null);
    setModalMode("create");
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((category: Category) => {
    setEditingCategory(category);
    setModalMode("edit");
    setModalOpen(true);
  }, []);

  const openViewModal = useCallback(
    (category: Category) => {
      navigate(`/settings/categories/${category.id}`);
    },
    [navigate],
  );

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingCategory(null);
  }, []);

  const handleSaveCategory = async (values: CategoryFormValues) => {
    try {
      if (modalMode === "create") {
        await mediaCategoryApi.create({
          categoryName: values.name,
          description: values.code,
        });
        message.success("Thêm lĩnh vực thành công");
      } else if (modalMode === "edit" && editingCategory) {
        await mediaCategoryApi.update(String(editingCategory.id), {
          categoryName: values.name,
          description: values.code,
        });
        message.success("Cập nhật lĩnh vực thành công");
      }
      closeModal();
      fetchCategories();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Thao tác lĩnh vực thất bại";
      message.error(msg);
    }
  };

  const openDeleteModal = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn lĩnh vực cần xóa");
      return;
    }

    setDeleteModalOpen(true);
  }, [selectedRowKeys.length]);

  const handleConfirmDelete = async () => {
    try {
      for (const id of selectedRowKeys) {
        await mediaCategoryApi.delete(String(id));
      }
      message.success("Xóa lĩnh vực thành công");
      setSelectedRowKeys([]);
      setCurrentPage(1);
      setDeleteModalOpen(false);
      fetchCategories();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Xóa lĩnh vực thất bại";
      message.error(msg);
    }
  };

  const actions = useMemo<AppActionPanelItem[]>(
    () => [
      {
        key: "add-category",
        icon: <Plus size={24} />,
        tooltip: "Thêm mới lĩnh vực",
        onClick: openCreateModal,
      },
      {
        key: "delete-category",
        icon: <Trash2 size={24} color="#F26D21" />,
        tooltip: "Xóa lĩnh vực đã chọn",
        onClick: openDeleteModal,
      },
    ],
    [openCreateModal, openDeleteModal],
  );

  useEffect(() => {
    setActions(actions);
  }, [actions, setActions]);

  useEffect(() => {
    return () => {
      setActions([]);
    };
  }, [setActions]);

  const columns = useMemo<ColumnsType<Category>>(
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
        title: "Mã lĩnh vực",
        dataIndex: "code",
        key: "code",
        width: 150,
      },
      {
        title: "Tên lĩnh vực",
        dataIndex: "name",
        key: "name",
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
                onClick: () => openViewModal(record),
              },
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
    [currentPage, pageSize, openEditModal, openViewModal],
  );

  return (
    <div className="categories-settings">
      <h2 className="categories-settings__title">Lĩnh vực</h2>

      <div className="categories-settings__search">
        <AppSearch
          placeholder="Tìm kiếm theo mã, tên lĩnh vực"
          width={320}
          value={keyword}
          onChange={(value) => {
            setKeyword(value);
            setCurrentPage(1);
          }}
        />
      </div>

      <div className="categories-settings__table">
        <AppTable<Category>
          columns={columns}
          dataSource={filteredCategories}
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
            total: filteredCategories.length,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
        />
      </div>

      <CategoryModal
        open={modalOpen}
        mode={modalMode}
        category={editingCategory}
        categories={categories}
        onSave={handleSaveCategory}
        onCancel={closeModal}
      />

      <AppConfirmModal
        open={deleteModalOpen}
        title="Xác nhận xóa"
        description={`Bạn có chắc chắn muốn xóa ${selectedRowKeys.length} lĩnh vực đã chọn không?`}
        confirmText="Xóa"
        cancelText="Hủy"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}

export default CategoriesSettings;
