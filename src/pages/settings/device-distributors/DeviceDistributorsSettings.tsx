import { useCallback, useEffect, useMemo, useState } from "react";
import type { Key } from "react";
import type { ColumnsType } from "antd/es/table";
import { message } from "antd";
import { Plus, SquarePen, Trash2 } from "lucide-react";

// Common components
import AppTable from "../../../components/common/AppTable";
import AppSearch from "../../../components/common/AppSearch";
import AppTableActions from "../../../components/common/AppTableActions";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

// ActionPanel
import { useActionPanel } from "../../../contexts/ActionPanelContext";
import type { AppActionPanelItem } from "../../../components/common/AppActionPanel";

// Modal thêm / sửa
import DeviceDistributorModal from "./DeviceDistributorModal";
import type { DeviceDistributorFormValues } from "./DeviceDistributorModal";

// Types & API
import type { DeviceDistributor } from "../types/deviceDistributors.types";
import { deviceVendorApi } from "../../../api/deviceVendorApi";

// CSS
import "./DeviceDistributorsSettings.css";

function DeviceDistributorsSettings() {
  const { setActions } = useActionPanel();

  // =========================
  // DATA
  // =========================

  const [distributors, setDistributors] = useState<DeviceDistributor[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Nạp danh sách nhà phân phối từ API
  const fetchDistributors = useCallback(async () => {
    try {
      setLoading(true);
      const data = await deviceVendorApi.getAll();
      const mapped: DeviceDistributor[] = (data || []).map((item) => ({
        id: item.id,
        code: item.vendorCode,
        name: item.vendorName,
        description: item.address || item.website || "",
      }));
      setDistributors(mapped);
    } catch (err: unknown) {
      console.error("Lỗi khi tải danh sách nhà phân phối:", err);
      message.error("Không thể tải danh sách nhà phân phối");
      setDistributors([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDistributors();
  }, [fetchDistributors]);

  // =========================
  // SEARCH
  // =========================

  const [keyword, setKeyword] = useState("");

  const filteredDistributors = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    if (!search) {
      return distributors;
    }

    return distributors.filter((item) =>
      [item.code, item.name, item.description].some((value) =>
        value.toLowerCase().includes(search),
      ),
    );
  }, [distributors, keyword]);

  // =========================
  // PAGINATION
  // =========================

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // =========================
  // ROW SELECTION
  // =========================

  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  const handleSelectionChange = (keys: Key[]) => {
    setSelectedRowKeys(keys);
  };

  // =========================
  // CREATE / EDIT MODAL
  // =========================

  const [modalOpen, setModalOpen] = useState(false);

  const [modalMode, setModalMode] = useState<"create" | "edit">("create");

  const [editingDistributor, setEditingDistributor] =
    useState<DeviceDistributor | null>(null);

  const openCreateModal = useCallback(() => {
    setEditingDistributor(null);
    setModalMode("create");
    setModalOpen(true);
  }, []);

  const openEditModal = useCallback((distributor: DeviceDistributor) => {
    setEditingDistributor(distributor);
    setModalMode("edit");
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingDistributor(null);
  }, []);

  const handleSaveDistributor = async (values: DeviceDistributorFormValues) => {
    try {
      if (modalMode === "create") {
        await deviceVendorApi.create({
          vendorCode: values.code,
          vendorName: values.name,
          address: values.description,
        });

        message.success("Thêm nhà phân phối thành công");
      } else if (modalMode === "edit" && editingDistributor) {
        await deviceVendorApi.update(String(editingDistributor.id), {
          vendorCode: values.code,
          vendorName: values.name,
          address: values.description,
        });

        message.success("Cập nhật nhà phân phối thành công");
      }

      closeModal();
      fetchDistributors();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Thao tác nhà phân phối thất bại";
      message.error(msg);
    }
  };

  // =========================
  // DELETE
  // =========================

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const openDeleteModal = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn nhà phân phối cần xóa");
      return;
    }

    setDeleteModalOpen(true);
  }, [selectedRowKeys.length]);

  const handleConfirmDelete = async () => {
    try {
      for (const id of selectedRowKeys) {
        await deviceVendorApi.delete(String(id));
      }

      message.success("Xóa nhà phân phối thành công");
      setSelectedRowKeys([]);
      setCurrentPage(1);
      setDeleteModalOpen(false);
      fetchDistributors();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Xóa nhà phân phối thất bại";
      message.error(msg);
    }
  };

  // =========================
  // ACTION PANEL
  // =========================

  const actions = useMemo<AppActionPanelItem[]>(
    () => [
      {
        key: "add-distributor",
        icon: <Plus size={24} />,
        tooltip: "Thêm nhà phân phối",
        onClick: openCreateModal,
      },
      {
        key: "delete-distributor",
        icon: <Trash2 size={24} color="#F26D21" />,
        tooltip: "Xóa nhà phân phối",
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

  // =========================
  // TABLE COLUMNS
  // =========================

  const columns = useMemo<ColumnsType<DeviceDistributor>>(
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
        title: "Mã nhà phân phối",
        dataIndex: "code",
        key: "code",
        width: 170,
      },
      {
        title: "Tên nhà phân phối",
        dataIndex: "name",
        key: "name",
        width: 250,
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
    [currentPage, pageSize, openEditModal],
  );

  // =========================
  // RENDER
  // =========================

  return (
    <div className="device-distributors-settings">
      <h2 className="device-distributors-settings__title">
        Nhà phân phối thiết bị
      </h2>

      {/* Tìm kiếm */}
      <div className="device-distributors-settings__search">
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

      {/* Bảng dữ liệu */}
      <div className="device-distributors-settings__table">
        <AppTable<DeviceDistributor>
          columns={columns}
          dataSource={filteredDistributors}
          rowKey="id"
          loading={loading}
          selectable
          rowSelection={{
            selectedRowKeys,
            onChange: handleSelectionChange,
          }}
          pagination={{
            current: currentPage,
            pageSize,
            total: filteredDistributors.length,
            onChange: (page, size) => {
              setCurrentPage(page);
              setPageSize(size);
            },
          }}
        />
      </div>

      {/* Modal Thêm / Sửa */}
      <DeviceDistributorModal
        open={modalOpen}
        mode={modalMode}
        distributor={editingDistributor}
        distributors={distributors}
        onSave={handleSaveDistributor}
        onCancel={closeModal}
      />

      {/* Modal Xác nhận Xóa */}
      <AppConfirmModal
        open={deleteModalOpen}
        title="Xác nhận xóa"
        description={`Bạn có chắc chắn muốn xóa ${selectedRowKeys.length} nhà phân phối đã chọn không?`}
        confirmText="Xóa"
        cancelText="Hủy"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}

export default DeviceDistributorsSettings;
