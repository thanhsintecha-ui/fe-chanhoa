import { useCallback, useEffect, useMemo, useState } from "react";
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
import {
  mapPlaylistResponseToItem,
  mapFormDataToPlaylistUpsertRequest,
} from "./utils/playlistMapper";
import { secondsToDuration } from "../utils/duration";
import { PLAYLIST_CATEGORY_OPTIONS } from "./data/sourcePlaylists.mock";
import { getPlaylistDuration } from "./data/sourcePlaylists.store";
import type {
  SourcePlaylistItem,
} from "./types/sourcePlaylist.types";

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
  const { selectedFacilityId, selectedFacility, facilities } = useFacility();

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

  // Tải danh sách playlist từ API
  const fetchPlaylists = useCallback(async () => {
    try {
      setLoading(true);
      const res = await playlistApi.getAll({
        facilityId: selectedFacilityId || undefined,
        organizationId: selectedFacility?.organizationId || undefined,
      });

      const mapped = (res || []).map(mapPlaylistResponseToItem);
      setPlaylists(mapped);
    } catch (error) {
      console.error("Lỗi khi tải danh sách phát:", error);
      message.error(
        error instanceof Error
          ? error.message
          : "Không thể tải danh sách phát từ máy chủ",
      );
      setPlaylists([]);
    } finally {
      setLoading(false);
    }
  }, [selectedFacilityId, selectedFacility?.organizationId]);

  // Nạp dữ liệu khi đổi cơ sở hoặc lần đầu mount
  useEffect(() => {
    fetchPlaylists();
  }, [fetchPlaylists]);

  // Nạp danh sách media thực tế của hệ thống làm nguồn chọn
  const fetchPickableMedia = useCallback(async () => {
    try {
      const mediaList = await mediaApi.getAll();
      const pickable: PlaylistPickableSource[] = (mediaList || []).map((m) => {
        const lowerType = (m.fileType || "").toLowerCase();
        let mediaType: "video" | "audio" | "image" = "image";
        if (lowerType.includes("video") || m.sourceType === 1) {
          mediaType = "video";
        } else if (lowerType.includes("audio") || m.sourceType === 2) {
          mediaType = "audio";
        }

        return {
          sourceId: m.id,
          sourceType: "media",
          name: m.mediaName,
          duration: secondsToDuration(m.durationSeconds || 30),
          category: "Tin tức",
          mediaType,
          thumbnail: m.url || undefined,
          createdBy: m.createdBy || "Quản trị viên",
          createdAt: dayjs(m.createdAt).isValid()
            ? dayjs(m.createdAt).format("DD/MM/YYYY")
            : m.createdAt,
        };
      });

      setAvailableSources(pickable);
    } catch (err) {
      console.warn("Không thể tải danh sách media cho bộ chọn:", err);
      setAvailableSources([]);
    }
  }, []);

  useEffect(() => {
    fetchPickableMedia();
  }, [fetchPickableMedia]);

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
    setEditingPlaylist(null);
    setFormMode("create");
    fetchPickableMedia();
  }, [fetchPickableMedia]);

  const handleEdit = (playlist: SourcePlaylistItem) => {
    if (playlist.usageStatus === "in_use") {
      message.warning("Danh sách phát đang được sử dụng, không thể sửa");
      return;
    }

    setEditingPlaylist(playlist);
    setFormMode("edit");
    fetchPickableMedia();
  };

  const handleCancelForm = () => {
    setFormMode(null);
    setEditingPlaylist(null);
    setSourcePickerOpen(false);
    setPickerConfirm(null);
  };

  const handleDelete = useCallback(() => {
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
  }, [selectedRowKeys, playlists]);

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

  const handleOpenSourcePicker = (
    selectedSources: PlaylistFormSource[],
    onConfirm: (sources: PlaylistFormSource[]) => void,
  ) => {
    setPickerSelectedSources(selectedSources);
    setPickerConfirm(() => onConfirm);
    setSourcePickerOpen(true);
  };

  const handleConfirmSources = (sources: PlaylistFormSource[]) => {
    pickerConfirm?.(sources);
    setSourcePickerOpen(false);
    setPickerConfirm(null);
  };

  const handleSave = async (data: PlaylistFormData) => {
    const facilityId =
      selectedFacilityId ||
      selectedFacility?.id ||
      (facilities && facilities[0]?.id);

    if (!facilityId) {
      message.error("Vui lòng chọn cơ sở hợp lệ trước khi lưu danh sách phát");
      return;
    }

    const orgId = selectedFacility?.organizationId || null;
    const requestPayload = mapFormDataToPlaylistUpsertRequest(
      data,
      facilityId,
      orgId,
    );

    try {
      if (formMode === "create") {
        await playlistApi.create(requestPayload);
        message.success("Thêm danh sách phát thành công");
      } else if (formMode === "edit" && editingPlaylist) {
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
          : "Không thể lưu danh sách phát",
      );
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
        onClick: handleCreate,
      },
      {
        key: "delete-playlist",
        icon: <Trash2 />,
        tooltip: "Xóa danh sách phát",
        danger: true,
        disabled: selectedRowKeys.length === 0 || deleting,
        onClick: handleDelete,
      },
    ];

    setActions(actions);

    return () => {
      setActions([]);
    };
  }, [formMode, selectedRowKeys.length, deleting, handleCreate, handleDelete, setActions]);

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
              disabled: record.usageStatus === "in_use",
              onClick: () => handleEdit(record),
            },
            {
              key: "detail",
              icon: <Info />,
              tooltip: "Xem chi tiết danh sách phát",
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
          onSave={handleSave}
          onCancel={handleCancelForm}
          onOpenSourcePicker={handleOpenSourcePicker}
        />

        <PlaylistSourcePickerModal
          open={sourcePickerOpen}
          sources={availableSources}
          selectedSources={pickerSelectedSources}
          onConfirm={handleConfirmSources}
          onCancel={() => {
            setSourcePickerOpen(false);
            setPickerConfirm(null);
          }}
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
          loading={loading}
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
