import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Key } from "react";
import { Form, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { Check, Info, Play, Trash2 } from "lucide-react";

import AppConfirmModal from "../../../components/common/AppConfirmModal";
import AppDateRangePicker from "../../../components/common/AppDateRangePicker";
import type { DateRangeValue } from "../../../components/common/AppDateRangePicker";
import AppFilter, {
  AppFilterField,
} from "../../../components/common/AppFilter";
import AppSearch from "../../../components/common/AppSearch";
import AppSelect from "../../../components/common/AppSelect";
import AppTable from "../../../components/common/AppTable";
import AppTableActions from "../../../components/common/AppTableActions";
import { useActionPanel } from "../../../contexts/ActionPanelContext";

import SourceNavigationTabs from "../components/SourceNavigationTabs";
import SharedMediaDetailModal from "./components/SharedMediaDetailModal";
import SharedMediaPreviewModal from "./components/SharedMediaPreviewModal";
import { sharedMediaApi } from "../../../api/sharedMediaApi";
import { mapMediaApiToSharedItem } from "./utils/sharedMediaMapper";
import type { SharedMediaItem } from "./types/sourceShared.types";

import "./SourceSharedPage.css";

function SourceSharedPage() {
  const [messageApi, contextHolder] = message.useMessage();
  const { setActions } = useActionPanel();
  const [sharedItems, setSharedItems] = useState<SharedMediaItem[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<
    { label: string; value: string }[]
  >([{ label: "Tất cả", value: "all" }]);

  const [loading, setLoading] = useState<boolean>(false);
  const actionLoadingRef = useRef(false);
  const mountedRef = useRef(false);
  const fetchRequestRef = useRef(0);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  // Bộ lọc
  const [category, setCategory] = useState("all");
  const [dateRange, setDateRange] = useState<DateRangeValue>([null, null]);
  const [keyword, setKeyword] = useState("");

  // Lựa chọn dòng trong bảng
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  // Trạng thái các Popup (Modal)
  const [acceptModalOpen, setAcceptModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<SharedMediaItem | null>(null);
  const [previewItem, setPreviewItem] = useState<SharedMediaItem | null>(null);
  const detailRequestRef = useRef(0);

  // Nạp danh sách media được chia sẻ từ API
  const fetchSharedMedia = useCallback(async () => {
    const requestId = ++fetchRequestRef.current;

    setLoading(true);

    const isCurrentRequest = () =>
      mountedRef.current && requestId === fetchRequestRef.current;

    try {
      const items = await sharedMediaApi.getSharedMedia();

      if (!isCurrentRequest()) return;

      if (!Array.isArray(items)) {
        throw new Error("Dữ liệu nguồn tin được chia sẻ không hợp lệ.");
      }

      const mapped = items.map(mapMediaApiToSharedItem);

      const categories = [
        ...new Set(
          items
            .map((item) => item.categoryName)
            .filter(
              (name): name is string =>
                typeof name === "string" && name.trim() !== "",
            ),
        ),
      ];

      setCategoryOptions([
        { label: "Tất cả", value: "all" },
        ...categories.map((name) => ({
          label: name,
          value: name,
        })),
      ]);

      setSharedItems(mapped);

      setSelectedRowKeys((prev) =>
        prev.filter((key) => mapped.some((item) => item.id === String(key))),
      );
    } catch (error) {
      if (!isCurrentRequest()) return;

      console.error("Lỗi khi tải nguồn tin được chia sẻ:", error);

      setSharedItems([]);
      setSelectedRowKeys([]);
      setCategoryOptions([{ label: "Tất cả", value: "all" }]);

      messageApi.error(
        error instanceof Error
          ? error.message
          : "Không thể tải danh sách nguồn tin được chia sẻ.",
      );
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, [messageApi]);

  useEffect(() => {
    mountedRef.current = true;

    void fetchSharedMedia();

    return () => {
      mountedRef.current = false;
      fetchRequestRef.current += 1;
    };
  }, [fetchSharedMedia]);

  // Lọc danh sách media được chia sẻ
  const filteredItems = useMemo(() => {
    const search = keyword.trim().toLowerCase();
    const [startDate, endDate] = dateRange;

    return sharedItems.filter((item) => {
      const matchCategory = category === "all" || item.category === category;

      const sharedDate = dayjs(item.sharedAt);
      const matchDate =
        (!startDate || !sharedDate.isBefore(startDate, "day")) &&
        (!endDate || !sharedDate.isAfter(endDate, "day"));

      const matchKeyword =
        !search ||
        item.title.toLowerCase().includes(search) ||
        item.createdBy.toLowerCase().includes(search) ||
        item.sharedFacility.toLowerCase().includes(search);

      return matchCategory && matchDate && matchKeyword;
    });
  }, [sharedItems, category, dateRange, keyword]);
  const selectedPendingItems = useMemo(
    () =>
      sharedItems.filter(
        (item) =>
          selectedRowKeys.includes(item.id) && item.status === "Chờ tiếp nhận",
      ),
    [sharedItems, selectedRowKeys],
  );
  const handleOpenAcceptModal = useCallback(() => {
    if (actionLoadingRef.current) return;

    if (selectedRowKeys.length === 0) {
      messageApi.warning("Vui lòng chọn nguồn tin cần tiếp nhận.");
      return;
    }

    if (selectedPendingItems.length === 0) {
      messageApi.warning("Không có nguồn tin đang chờ tiếp nhận.");
      return;
    }

    setAcceptModalOpen(true);
  }, [selectedRowKeys.length, selectedPendingItems.length, messageApi]);
  const handleOpenDeleteModal = useCallback(() => {
    if (selectedRowKeys.length === 0) {
      messageApi.warning("Vui lòng chọn media được chia sẻ cần xóa");
      return;
    }
    setDeleteModalOpen(true);
  }, [selectedRowKeys.length, messageApi]);
  const handleOpenSharedDetail = useCallback(
    async (record: SharedMediaItem, mode: "detail" | "preview") => {
      const requestId = ++detailRequestRef.current;

      try {
        const result = await sharedMediaApi.getById(record.id);

        if (!mountedRef.current || requestId !== detailRequestRef.current) {
          return;
        }

        const item = mapMediaApiToSharedItem(result);

        if (mode === "detail") {
          setDetailItem(item);
        } else {
          setPreviewItem(item);
        }
      } catch (error) {
        if (!mountedRef.current || requestId !== detailRequestRef.current) {
          return;
        }

        messageApi.error(
          error instanceof Error
            ? error.message
            : "Không thể tải chi tiết nguồn tin được chia sẻ.",
        );
      }
    },
    [messageApi],
  );

  // Cấu hình thanh công cụ nổi bên phải (AppActionPanel)
  useEffect(() => {
    setActions([
      {
        key: "accept-shared-media",
        icon: <Check color="#18B000" strokeWidth={2.5} />,
        tooltip: "Tiếp nhận nguồn tin",
        disabled: selectedPendingItems.length === 0 || actionLoading || loading,
        onClick: handleOpenAcceptModal,
      },
      {
        key: "delete-shared-media",
        icon: <Trash2 />,
        tooltip: "Xóa media được chia sẻ",
        danger: true,
        disabled: selectedRowKeys.length === 0 || actionLoading,
        onClick: handleOpenDeleteModal,
      },
    ]);

    return () => {
      setActions([]);
    };
  }, [
    setActions,
    selectedRowKeys.length,
    selectedPendingItems.length,
    actionLoading,
    loading,
    handleOpenAcceptModal,
    handleOpenDeleteModal,
  ]);
  const handleConfirmAccept = async () => {
    if (actionLoadingRef.current) return;

    const ids = [...new Set(selectedRowKeys.map(String))];

    const pendingItems = sharedItems.filter(
      (item) => ids.includes(item.id) && item.status === "Chờ tiếp nhận",
    );

    if (pendingItems.length === 0) {
      messageApi.warning("Không có nguồn tin đang chờ tiếp nhận.");
      setAcceptModalOpen(false);
      return;
    }

    actionLoadingRef.current = true;
    setActionLoading(true);

    try {
      const results = await Promise.allSettled(
        pendingItems.map((item) => sharedMediaApi.accept(item.id)),
      );

      if (!mountedRef.current) return;

      const successIds: string[] = [];
      let failedCount = 0;

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          successIds.push(pendingItems[index].id);
        } else {
          failedCount += 1;
          console.error("Lỗi tiếp nhận nguồn tin:", result.reason);
        }
      });

      if (successIds.length > 0) {
        messageApi.success(
          `Đã tiếp nhận ${successIds.length} nguồn tin thành công.`,
        );
      }

      if (failedCount > 0) {
        messageApi.error(`Không thể tiếp nhận ${failedCount} nguồn tin.`);
      }

      setSelectedRowKeys((prev) =>
        prev.filter((key) => !successIds.includes(String(key))),
      );

      setAcceptModalOpen(false);

      await fetchSharedMedia();
    } catch (error) {
      if (mountedRef.current) {
        messageApi.error(
          error instanceof Error
            ? error.message
            : "Không thể tiếp nhận nguồn tin.",
        );
      }
    } finally {
      actionLoadingRef.current = false;

      if (mountedRef.current) {
        setActionLoading(false);
      }
    }
  };
  const handleConfirmDelete = async () => {
    if (actionLoadingRef.current) return;

    const ids = [...new Set(selectedRowKeys.map(String))].filter((id) =>
      sharedItems.some((item) => item.id === id),
    );

    if (ids.length === 0) {
      setDeleteModalOpen(false);
      return;
    }

    actionLoadingRef.current = true;
    setActionLoading(true);

    try {
      const results = await Promise.allSettled(
        ids.map((id) => sharedMediaApi.delete(id)),
      );

      if (!mountedRef.current) return;

      const successIds: string[] = [];
      let failedCount = 0;

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          successIds.push(ids[index]);
        } else {
          failedCount += 1;
          console.error("Lỗi xóa nguồn tin được chia sẻ:", result.reason);
        }
      });

      if (successIds.length > 0) {
        messageApi.success(
          `Đã xóa ${successIds.length} nguồn tin được chia sẻ.`,
        );
      }

      if (failedCount > 0) {
        messageApi.error(`Không thể xóa ${failedCount} nguồn tin.`);
      }

      setSelectedRowKeys((prev) =>
        prev.filter((key) => !successIds.includes(String(key))),
      );

      setDeleteModalOpen(false);

      await fetchSharedMedia();
    } catch (error) {
      if (mountedRef.current) {
        messageApi.error(
          error instanceof Error
            ? error.message
            : "Không thể xóa nguồn tin được chia sẻ.",
        );
      }
    } finally {
      actionLoadingRef.current = false;

      if (mountedRef.current) {
        setActionLoading(false);
      }
    }
  };

  const columns: ColumnsType<SharedMediaItem> = useMemo(
    () => [
      {
        title: "Tên file media",
        dataIndex: "title",
        key: "title",
        ellipsis: true,
      },
      {
        title: "Lĩnh vực",
        dataIndex: "category",
        key: "category",
        width: 140,
      },
      {
        title: "Ngày tạo",
        dataIndex: "createdAtDisplay",
        key: "createdAtDisplay",
        width: 155,
      },
      {
        title: "Người tạo",
        dataIndex: "createdBy",
        key: "createdBy",
        width: 155,
      },
      {
        title: "Cơ sở chia sẻ",
        dataIndex: "sharedFacility",
        key: "sharedFacility",
        width: 155,
      },
      {
        title: "Ngày chia sẻ",
        dataIndex: "sharedAtDisplay",
        key: "sharedAtDisplay",
        width: 155,
      },
      {
        title: "Hành động",
        key: "actions",
        width: 115,
        align: "center",
        render: (_: unknown, record: SharedMediaItem) => (
          <AppTableActions
            actions={[
              {
                key: "preview",
                icon: <Play />,
                tooltip: "Nghe thử",
                onClick: () => {
                  void handleOpenSharedDetail(record, "preview");
                },
              },
              {
                key: "detail",
                icon: <Info />,
                tooltip: "Chi tiết media được chia sẻ",
                onClick: () => {
                  void handleOpenSharedDetail(record, "detail");
                },
              },
            ]}
          />
        ),
      },
    ],
    [handleOpenSharedDetail],
  );

  return (
    <div className="source-shared-page">
      {contextHolder}

      <SourceNavigationTabs />

      <section className="source-shared-panel">
        <h2 className="source-shared-panel__title">
          Danh sách media được chia sẻ
        </h2>

        <AppFilter
          showActions={false}
          gap={20}
          className="source-shared-panel__filters">
          <AppFilterField width={180}>
            <Form.Item label="Lĩnh vực">
              <AppSelect
                width="100%"
                value={category}
                options={categoryOptions}
                onChange={(value) => setCategory(String(value))}
              />
            </Form.Item>
          </AppFilterField>

          <AppFilterField width={330}>
            <Form.Item label="Thời gian chia sẻ">
              <AppDateRangePicker
                width="100%"
                value={dateRange}
                startPlaceholder="Từ ngày"
                endPlaceholder="Đến ngày"
                onChange={(dates) => setDateRange(dates)}
              />
            </Form.Item>
          </AppFilterField>

          <AppFilterField
            width={310}
            className="source-shared-panel__search-field">
            <Form.Item label="Từ khóa">
              <AppSearch
                width="100%"
                placeholder="Tên kênh nguồn tin"
                value={keyword}
                onChange={(value) => setKeyword(value)}
              />
            </Form.Item>
          </AppFilterField>
        </AppFilter>

        <div className="source-shared-panel__table">
          <AppTable<SharedMediaItem>
            rowKey="id"
            columns={columns}
            loading={loading}
            dataSource={filteredItems}
            selectable
            showSelectedCount={false}
            rowSelection={{
              selectedRowKeys,
              onChange: (keys) => setSelectedRowKeys([...keys]),
            }}
            pagination={{
              defaultPageSize: 10,
              pageSize: 10,
            }}
          />
        </div>
      </section>

      {/* Popup xác nhận tiếp nhận nguồn tin */}
      <AppConfirmModal
        open={acceptModalOpen}
        type="success"
        title="Xác nhận tiếp nhận nguồn tin"
        description={`Bạn có muốn tiếp nhận ${selectedPendingItems.length} nguồn tin đang chờ tiếp nhận không?`}
        cancelText="Hủy"
        confirmText={actionLoading ? "Đang xử lý..." : "Xác nhận"}
        onCancel={() => {
          if (!actionLoadingRef.current) {
            setAcceptModalOpen(false);
          }
        }}
        onConfirm={handleConfirmAccept}
        className="source-shared-confirm-modal"
      />

      {/* Popup xác nhận xóa media được chia sẻ */}
      <AppConfirmModal
        open={deleteModalOpen}
        type="delete"
        title="Xác nhận xóa media được chia sẻ"
        description="Các nguồn tin được chọn sẽ bị xóa khỏi cơ sở của bạn và không thể khôi phục."
        cancelText="Hủy"
        confirmText="Tiếp tục"
        onCancel={() => {
          if (!actionLoadingRef.current) {
            setDeleteModalOpen(false);
          }
        }}
        onConfirm={handleConfirmDelete}
        className="source-shared-confirm-modal"
      />

      {/* Popup chi tiết media được chia sẻ */}
      <SharedMediaDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
      />

      {/* Popup nghe thử / xem trước media */}
      <SharedMediaPreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
}

export default SourceSharedPage;
