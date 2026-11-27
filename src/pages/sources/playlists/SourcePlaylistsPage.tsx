import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import type { Key } from "react";
import type { TableColumnsType } from "antd";
import { Form, message } from "antd";
import { Info, Plus, SquarePen, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";

import AppFilter, {
  AppFilterField,
} from "../../../components/common/AppFilter";
import AppSelect from "../../../components/common/AppSelect";
import AppTable from "../../../components/common/AppTable";
import AppTableActions from "../../../components/common/AppTableActions";
import AppDateRangePicker from "../../../components/common/AppDateRangePicker";
import type { DateRangeValue } from "../../../components/common/AppDateRangePicker";
import AppConfirmModal from "../../../components/common/AppConfirmModal";
import AppStatusTag from "../../../components/common/AppStatusTag";
import AppSearch from "../../../components/common/AppSearch";
import PlaylistForm from "../../../components/playlists/PlaylistForm/PlaylistForm";
import type {
  PlaylistFormData,
  PlaylistFormSource,
} from "../../../components/playlists/PlaylistForm/PlaylistForm";
import PlaylistSourcePickerModal from "../../../components/playlists/PlaylistSourcePickerModal/PlaylistSourcePickerModal";
import SourceNavigationTabs from "../components/SourceNavigationTabs";
import type { PlaylistPickableSource } from "../../../components/playlists/PlaylistSourcePickerModal/PlaylistSourcePickerModal";

import { useActionPanel } from "../../../contexts/ActionPanelContext";
import { useFacility } from "../../../contexts/FacilityContext";
import type { AppActionPanelItem } from "../../../components/common/AppActionPanel";

import { playlistApi } from "../../../api/playlistApi";
import { mediaApi } from "../../../api/mediaApi";
import { authApi } from "../../../api/authApi";
import PlaylistPreviewModal from "../../../components/playlists/PlaylistPreviewModal";

import {
  flattenFacilities,
  getFacilityDescendantIds,
} from "../../facilities/utils/facility.utils";
import {
  mapPlaylistResponseToItem,
  mapFormDataToPlaylistUpsertRequest,
  mapMediaListToPlaylistSources,
  getPlaylistDuration,
} from "../../../utils/playlistMapper";

import { PLAYLIST_CATEGORY_OPTIONS } from "./data/sourcePlaylists.mock";
import type { SourcePlaylistItem } from "./types/sourcePlaylist.types";

import "./SourcePlaylistsPage.css";

type FormMode = "create" | "edit";

const categoryOptions = [
  { label: "Tất cả", value: "all" },
  ...PLAYLIST_CATEGORY_OPTIONS,
];

const newsTypeOptions = [
  { label: "Tất cả", value: "all" },
  { label: "Bản tin phát thanh", value: "radio" },
  { label: "Bản tin điện tử", value: "electronic" },
];

const parseCreatedAt = (value: string) => dayjs(value, "DD/MM/YYYY HH:mm:ss");

function SourcePlaylistsPage() {
  const navigate = useNavigate();
  const { setActions } = useActionPanel();
  const {
    facilities,
    organizationId,
    loading: facilitiesLoading,
    error: facilitiesError,
  } = useFacility();
  const [playlists, setPlaylists] = useState<SourcePlaylistItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);

  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [category, setCategory] = useState("all");
  const [newsType, setNewsType] = useState("all");
  const [keyword, setKeyword] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeValue>([null, null]);

  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [editingPlaylist, setEditingPlaylist] =
    useState<SourcePlaylistItem | null>(null);

  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const [pickerSelectedSources, setPickerSelectedSources] = useState<
    PlaylistFormSource[]
  >([]);
  const [pickerConfirm, setPickerConfirm] = useState<
    ((sources: PlaylistFormSource[]) => void) | null
  >(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [availableSources, setAvailableSources] = useState<
    PlaylistPickableSource[]
  >([]);
  const fetchRequestRef = useRef(0);
  const [loadingSources, setLoadingSources] = useState(false);

  const [accountScope, setAccountScope] = useState<{
    facilityId: string;
    organizationId: string;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);

  const previewFacilityId =
    formMode === "create"
      ? accountScope?.facilityId
      : editingPlaylist?.facilityId;

  const sourceRequestRef = useRef(0);
  const savingRef = useRef(false);
  const detailRequestRef = useRef(0);
  const loadingDetailRef = useRef(false);

  // Tải danh sách playlist từ API
  // Lấy danh sách phát theo phạm vi quản lý của tài khoản.
  const fetchPlaylists = useCallback(async () => {
    const requestId = ++fetchRequestRef.current;

    setAccountScope(null);

    if (facilitiesLoading) {
      setPlaylists([]);
      setLoading(true);
      return;
    }

    if (facilitiesError || !organizationId) {
      setPlaylists([]);
      setSelectedRowKeys([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const currentUser = await authApi.getMe();

      if (requestId !== fetchRequestRef.current) {
        return;
      }

      if (currentUser.organizationId !== organizationId) {
        setPlaylists([]);
        setSelectedRowKeys([]);
        return;
      }

      // Xác định phạm vi cơ sở được phép quản lý.
      const allowedFacilityIds = currentUser.facilityId
        ? getFacilityDescendantIds(facilities, currentUser.facilityId)
        : currentUser.isSuperAdmin
          ? flattenFacilities(facilities).map((facility) => facility.id)
          : [];

      if (allowedFacilityIds.length === 0) {
        setPlaylists([]);
        setSelectedRowKeys([]);
        return;
      }

      const allowedFacilitySet = new Set(allowedFacilityIds);

      setAccountScope(
        currentUser.facilityId &&
          currentUser.organizationId &&
          allowedFacilitySet.has(currentUser.facilityId)
          ? {
              facilityId: currentUser.facilityId,
              organizationId: currentUser.organizationId,
            }
          : null,
      );

      const response = await playlistApi.getAll({
        organizationId,
      });

      if (requestId !== fetchRequestRef.current) {
        return;
      }

      if (!Array.isArray(response)) {
        throw new Error("Dữ liệu danh sách phát không hợp lệ.");
      }

      const mapped = response
        .filter(
          (item) =>
            item.organizationId === organizationId &&
            allowedFacilitySet.has(item.facilityId),
        )
        .sort(
          (a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
        )
        .map(mapPlaylistResponseToItem);

      setPlaylists(mapped);

      // Chỉ giữ các lựa chọn còn tồn tại trong danh sách.
      const validIds = new Set(mapped.map((item) => item.id));

      setSelectedRowKeys((previous) =>
        previous.filter((key) => validIds.has(String(key))),
      );
    } catch (error) {
      if (requestId !== fetchRequestRef.current) {
        return;
      }

      setPlaylists([]);
      setSelectedRowKeys([]);

      message.error(
        error instanceof Error
          ? error.message
          : "Không thể tải danh sách phát từ máy chủ.",
      );
    } finally {
      if (requestId === fetchRequestRef.current) {
        setLoading(false);
      }
    }
  }, [organizationId, facilities, facilitiesLoading, facilitiesError]);

  // Nạp dữ liệu khi đổi cơ sở hoặc lần đầu mount
  useEffect(() => {
    void fetchPlaylists();

    return () => {
      fetchRequestRef.current += 1;
    };
  }, [fetchPlaylists]);

  // Nạp danh sách media thực tế của hệ thống làm nguồn chọn
  const fetchPickableMedia = useCallback(
    async (facilityId: string, organizationId: string) => {
      const requestId = ++sourceRequestRef.current;

      setAvailableSources([]);
      setLoadingSources(true);

      try {
        const response = await mediaApi.getAll();

        if (requestId !== sourceRequestRef.current) {
          return;
        }

        if (!Array.isArray(response)) {
          throw new Error("Dữ liệu Media không hợp lệ.");
        }

        setAvailableSources(
          mapMediaListToPlaylistSources(response, facilityId, organizationId),
        );
      } catch (error) {
        if (requestId !== sourceRequestRef.current) {
          return;
        }

        setAvailableSources([]);

        message.error(
          error instanceof Error ? error.message : "Không thể tải nguồn phát.",
        );
      } finally {
        if (requestId === sourceRequestRef.current) {
          setLoadingSources(false);
        }
      }
    },
    [],
  );
  // Vô hiệu hóa các request khi rời khỏi màn hình.
  useEffect(() => {
    return () => {
      sourceRequestRef.current += 1;
      detailRequestRef.current += 1;
      loadingDetailRef.current = false;
    };
  }, []);

  // Vô hiệu hóa request chi tiết khi phạm vi quản lý thay đổi.
  useEffect(() => {
    detailRequestRef.current += 1;
    loadingDetailRef.current = false;
    setLoadingDetail(false);
  }, [organizationId, facilities, facilitiesLoading, facilitiesError]);
  const filteredPlaylists = useMemo(() => {
    const search = keyword.trim().toLowerCase();
    const [startDate, endDate] = dateRange;

    return playlists.filter((playlist) => {
      if (category !== "all" && playlist.category !== category) {
        return false;
      }

      if (newsType !== "all" && playlist.newsType !== newsType) {
        return false;
      }

      if (search && !playlist.name.toLowerCase().includes(search)) {
        return false;
      }

      const createdDate = parseCreatedAt(playlist.createdAt);

      if (!createdDate.isValid()) return false;

      if (startDate && createdDate.isBefore(startDate, "day")) {
        return false;
      }

      if (endDate && createdDate.isAfter(endDate, "day")) {
        return false;
      }

      return true;
    });
  }, [playlists, category, newsType, keyword, dateRange]);

  const handleCreate = useCallback(() => {
    if (
      savingRef.current ||
      loadingDetailRef.current ||
      deleting ||
      loading ||
      deleteModalOpen
    ) {
      return;
    }

    if (!accountScope) {
      message.error("Không xác định được cơ sở của tài khoản.");
      return;
    }

    setAvailableSources([]);
    setEditingPlaylist(null);
    setFormMode("create");
  }, [accountScope, deleting, loading, deleteModalOpen]);
  const handleEdit = async (playlist: SourcePlaylistItem) => {
    if (
      savingRef.current ||
      loadingDetailRef.current ||
      deleting ||
      loading ||
      formMode ||
      deleteModalOpen
    ) {
      return;
    }

    if (playlist.usageStatus === "in_use") {
      message.warning("Danh sách phát đang được sử dụng, không thể sửa.");
      return;
    }

    if (facilitiesLoading || facilitiesError || !organizationId) {
      message.error("Không xác định được phạm vi quản lý của tài khoản.");
      return;
    }

    const requestId = ++detailRequestRef.current;

    loadingDetailRef.current = true;
    setLoadingDetail(true);

    try {
      // Kiểm tra phạm vi quản lý hiện tại của tài khoản.
      const currentUser = await authApi.getMe();

      if (requestId !== detailRequestRef.current) {
        return;
      }

      if (currentUser.organizationId !== organizationId) {
        throw new Error("Bạn không có quyền chỉnh sửa danh sách phát này.");
      }

      const allowedFacilityIds = currentUser.facilityId
        ? getFacilityDescendantIds(facilities, currentUser.facilityId)
        : currentUser.isSuperAdmin
          ? flattenFacilities(facilities).map((facility) => facility.id)
          : [];

      const allowedFacilitySet = new Set(allowedFacilityIds);

      if (
        playlist.organizationId !== organizationId ||
        !allowedFacilitySet.has(playlist.facilityId)
      ) {
        throw new Error("Danh sách phát không thuộc phạm vi quản lý.");
      }

      // Lấy chi tiết mới nhất từ Backend.
      const response = await playlistApi.getById(playlist.id);

      if (requestId !== detailRequestRef.current) {
        return;
      }

      if (!response || response.id !== playlist.id) {
        throw new Error("Không tìm thấy danh sách phát cần chỉnh sửa.");
      }

      // Kiểm tra lại tổ chức và cơ sở sở hữu.
      if (
        response.organizationId !== organizationId ||
        response.organizationId !== playlist.organizationId ||
        response.facilityId !== playlist.facilityId ||
        !allowedFacilitySet.has(response.facilityId)
      ) {
        throw new Error("Thông tin cơ sở sở hữu danh sách phát không hợp lệ.");
      }

      // Sử dụng mapper hiện có.
      const latestPlaylist = mapPlaylistResponseToItem(response);

      setAvailableSources([]);
      setPreviewMediaId(null);
      setEditingPlaylist(latestPlaylist);
      setFormMode("edit");
    } catch (error) {
      if (requestId !== detailRequestRef.current) {
        return;
      }

      message.error(
        error instanceof Error
          ? error.message
          : "Không thể tải thông tin danh sách phát.",
      );
    } finally {
      if (requestId === detailRequestRef.current) {
        loadingDetailRef.current = false;
        setLoadingDetail(false);
      }
    }
  };

  const handleCancelForm = () => {
    sourceRequestRef.current += 1;

    setFormMode(null);
    setEditingPlaylist(null);

    setSourcePickerOpen(false);
    setPickerConfirm(null);
    setPickerSelectedSources([]);

    setAvailableSources([]);
    setLoadingSources(false);
    setPreviewMediaId(null);
  };

  const handleDelete = useCallback(() => {
    if (savingRef.current || loadingDetailRef.current || deleting || loading) {
      return;
    }
    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn danh sách phát cần xóa");
      return;
    }

    const selectedIds = new Set(selectedRowKeys.map(String));

    const hasInUse = playlists.some(
      (item) => selectedIds.has(item.id) && item.usageStatus === "in_use",
    );

    if (hasInUse) {
      message.warning("Không thể xóa danh sách phát đang được sử dụng");
      return;
    }

    setDeleteModalOpen(true);
  }, [selectedRowKeys, playlists, deleting, loading]);

  const handleConfirmDelete = async () => {
    try {
      setDeleting(true);
      await Promise.all(
        selectedRowKeys.map((key) => playlistApi.delete(String(key))),
      );

      message.success(`Đã xóa ${selectedRowKeys.length} danh sách phát`);
      setDeleteModalOpen(false);
      setSelectedRowKeys([]);
      await fetchPlaylists();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Không thể xóa danh sách phát",
      );
    } finally {
      setDeleting(false);
    }
  };
  const handlePreviewSource = (source: PlaylistFormSource) => {
    if (savingRef.current) return;

    if (source.sourceType !== "media" || !source.sourceId) {
      message.warning("Nguồn phát không hỗ trợ xem thử.");
      return;
    }

    if (!previewFacilityId) {
      message.error("Không xác định được cơ sở của nguồn phát.");
      return;
    }

    setPreviewMediaId(source.sourceId);
  };

  const handleClosePreview = () => {
    setPreviewMediaId(null);
  };

  const handleOpenSourcePicker = (
    selectedSources: PlaylistFormSource[],
    onConfirm: (sources: PlaylistFormSource[]) => void,
  ) => {
    if (savingRef.current) return;

    const targetScope =
      formMode === "create"
        ? accountScope
        : formMode === "edit"
          ? editingPlaylist
          : null;

    if (!targetScope?.facilityId || !targetScope.organizationId) {
      message.error("Không xác định được cơ sở của danh sách phát.");
      return;
    }

    setPickerSelectedSources(selectedSources);
    setPickerConfirm(() => onConfirm);
    setSourcePickerOpen(true);

    void fetchPickableMedia(targetScope.facilityId, targetScope.organizationId);
  };
  const handleConfirmSources = (sources: PlaylistFormSource[]) => {
    if (savingRef.current || loadingSources) return;

    if (sources.some((source) => source.sourceType !== "media")) {
      message.warning("Backend hiện chưa hỗ trợ bản mẫu trong danh sách phát.");
      return;
    }

    pickerConfirm?.(sources);

    setSourcePickerOpen(false);
    setPickerConfirm(null);
    setPickerSelectedSources([]);
  };
  const handleSave = async (data: PlaylistFormData) => {
    if (savingRef.current || deleting || !formMode) {
      return;
    }

    const targetScope = formMode === "create" ? accountScope : editingPlaylist;

    if (!targetScope?.facilityId || !targetScope.organizationId) {
      message.error("Không xác định được cơ sở và tổ chức của danh sách phát.");
      return;
    }

    if (formMode === "edit" && !editingPlaylist) {
      message.error("Không tìm thấy danh sách phát cần cập nhật.");
      return;
    }

    savingRef.current = true;
    setSaving(true);

    try {
      const requestPayload = mapFormDataToPlaylistUpsertRequest(
        data,
        targetScope.facilityId,
        targetScope.organizationId,
      );

      if (formMode === "create") {
        await playlistApi.create(requestPayload);

        message.success("Thêm danh sách phát thành công");
      } else if (editingPlaylist) {
        await playlistApi.update(editingPlaylist.id, requestPayload);

        message.success("Cập nhật danh sách phát thành công");
      }

      setSelectedRowKeys([]);
      handleCancelForm();

      await fetchPlaylists();
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : "Không thể lưu danh sách phát.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const initialFormData = useMemo<PlaylistFormData | undefined>(() => {
    if (!editingPlaylist) return undefined;

    return {
      name: editingPlaylist.name,
      category: editingPlaylist.category,
      playMode: editingPlaylist.playMode,
      description: editingPlaylist.description,
      duration: getPlaylistDuration(editingPlaylist.entries),
      sources: editingPlaylist.entries.map((entry) => ({
        id: entry.id,
        sourceId: entry.sourceId,
        sourceType: entry.sourceType,
        name: entry.name,
        duration: entry.duration,
        mediaType: entry.mediaType,
        thumbnail: entry.thumbnail,
      })),
    };
  }, [editingPlaylist]);

  useEffect(() => {
    if (formMode) {
      setActions([]);
      return;
    }

    const actions: AppActionPanelItem[] = [
      {
        key: "create-playlist",
        icon: <Plus />,
        tooltip: "Thêm danh sách phát",
        disabled: loading || loadingDetail || deleting || deleteModalOpen,
        onClick: handleCreate,
      },
      {
        key: "delete-playlist",
        icon: <Trash2 />,
        tooltip: "Xóa danh sách phát",
        danger: true,
        disabled:
          selectedRowKeys.length === 0 ||
          deleting ||
          loading ||
          loadingDetail ||
          deleteModalOpen,
        onClick: handleDelete,
      },
    ];

    setActions(actions);

    return () => {
      setActions([]);
    };
  }, [
    formMode,
    selectedRowKeys.length,
    deleting,
    loading,
    loadingDetail,
    deleteModalOpen,
    handleCreate,
    handleDelete,
    setActions,
  ]);
  const columns: TableColumnsType<SourcePlaylistItem> = [
    {
      title: "Tên danh sách phát",
      dataIndex: "name",
      key: "name",
      width: 250,
      ellipsis: true,
    },
    {
      title: "Thời lượng",
      key: "duration",
      width: 130,
      render: (_, record) => getPlaylistDuration(record.entries),
    },
    {
      title: "Số lượng nguồn",
      key: "sourceCount",
      width: 140,
      render: (_, record) => record.entries.length,
    },
    {
      title: "Loại bản tin",
      dataIndex: "newsType",
      key: "newsType",
      width: 170,
      render: (value: SourcePlaylistItem["newsType"]) => (
        <span>
          {value === "radio" ? "Bản tin phát thanh" : "Bản tin điện tử"}
        </span>
      ),
    },
    {
      title: "Lĩnh vực",
      dataIndex: "category",
      key: "category",
      width: 170,
      ellipsis: true,
    },
    {
      title: "Người tạo",
      dataIndex: "createdBy",
      key: "createdBy",
      width: 150,
      ellipsis: true,
    },
    {
      title: "Ngày tạo",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 180,
    },
    {
      title: "Trạng thái",
      dataIndex: "usageStatus",
      key: "usageStatus",
      width: 150,
      render: (value: SourcePlaylistItem["usageStatus"]) => (
        <AppStatusTag
          label={value === "in_use" ? "Đang sử dụng" : "Chưa sử dụng"}
          variant={value === "in_use" ? "green" : "blue"}
        />
      ),
    },
    {
      title: "Hành động",
      key: "actions",
      width: 110,
      align: "center",
      render: (_, record) => (
        <AppTableActions
          actions={[
            {
              key: "edit",
              icon: <SquarePen />,
              tooltip: "Chỉnh sửa danh sách phát",
              disabled:
                record.usageStatus === "in_use" ||
                loading ||
                loadingDetail ||
                deleting ||
                deleteModalOpen,
              onClick: () => {
                void handleEdit(record);
              },
            },
            {
              key: "detail",
              icon: <Info />,
              tooltip: "Xem chi tiết danh sách phát",
              disabled: loadingDetail || deleting || deleteModalOpen,
              onClick: () => navigate(`/sources/playlists/${record.id}`),
            },
          ]}
        />
      ),
    },
  ];
  if (formMode) {
    return (
      <>
        <PlaylistForm
          key={formMode === "edit" ? `edit-${editingPlaylist?.id}` : "create"}
          mode={formMode}
          initialData={initialFormData}
          categoryOptions={PLAYLIST_CATEGORY_OPTIONS}
          saving={saving}
          categorySupported={false}
          onSave={handleSave}
          onCancel={() => {
            if (!savingRef.current) {
              handleCancelForm();
            }
          }}
          onOpenSourcePicker={handleOpenSourcePicker}
          onPreviewSource={handlePreviewSource}
        />

        <PlaylistSourcePickerModal
          open={sourcePickerOpen}
          sources={availableSources}
          selectedSources={pickerSelectedSources}
          loading={loadingSources}
          allowTemplates={false}
          categorySupported={false}
          onConfirm={handleConfirmSources}
          onPreviewSource={handlePreviewSource}
          onCancel={() => {
            sourceRequestRef.current += 1;

            setSourcePickerOpen(false);
            setPickerConfirm(null);
            setPickerSelectedSources([]);
            setAvailableSources([]);
            setLoadingSources(false);
            setPreviewMediaId(null);
          }}
        />

        <PlaylistPreviewModal
          open={Boolean(previewMediaId)}
          mediaId={previewMediaId}
          facilityId={previewFacilityId}
          onClose={handleClosePreview}
        />
      </>
    );
  }
  return (
    <div className="source-playlists">
      <SourceNavigationTabs />
      <div className="source-playlists__panel">
        <h2 className="source-playlists__title">Danh sách phát</h2>

        <AppFilter
          showActions={false}
          gap={10}
          className="source-playlists__filters">
          {/* Lĩnh vực */}
          <AppFilterField width={180}>
            <Form.Item label="Lĩnh vực">
              <AppSelect
                width="100%"
                value={category}
                onChange={setCategory}
                options={categoryOptions}
              />
            </Form.Item>
          </AppFilterField>

          {/* Loại bản tin */}
          <AppFilterField width={180}>
            <Form.Item label="Loại bản tin">
              <AppSelect
                width="100%"
                value={newsType}
                onChange={setNewsType}
                options={newsTypeOptions}
              />
            </Form.Item>
          </AppFilterField>

          {/* Ngày tạo */}
          <AppFilterField width={344}>
            <Form.Item label="Ngày tạo">
              <AppDateRangePicker
                width="100%"
                value={dateRange}
                onChange={setDateRange}
                startPlaceholder="Từ ngày"
                endPlaceholder="Đến ngày"
              />
            </Form.Item>
          </AppFilterField>

          {/* Từ khóa */}
          <AppFilterField
            width={223}
            className="source-playlists__search-field">
            <Form.Item label="Từ khóa">
              <AppSearch
                width="100%"
                placeholder="Nhập tên danh sách phát"
                value={keyword}
                onChange={(value) => setKeyword(value)}
              />
            </Form.Item>
          </AppFilterField>
        </AppFilter>

        <AppTable<SourcePlaylistItem>
          rowKey="id"
          columns={columns}
          loading={loading || loadingDetail}
          dataSource={filteredPlaylists}
          selectable
          selectedLabel="danh sách phát"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys([...keys]),
          }}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      </div>

      <AppConfirmModal
        open={deleteModalOpen}
        type="delete"
        title="Xóa danh sách phát?"
        description={`Bạn có chắc chắn muốn xóa ${selectedRowKeys.length} danh sách phát đã chọn?`}
        confirmText="Xóa"
        cancelText="Hủy"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />
    </div>
  );
}

export default SourcePlaylistsPage;
