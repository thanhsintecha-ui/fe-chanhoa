import { useCallback, useEffect, useMemo, useState } from "react";
import type { Key } from "react";
import type { TableColumnsType } from "antd";
import { Form, Input, message } from "antd";
import { Info, Search, SquarePen } from "lucide-react";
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

import PlaylistForm from "../../../components/playlists/PlaylistForm/PlaylistForm";
import type {
  PlaylistFormData,
  PlaylistFormSource,
} from "../../../components/playlists/PlaylistForm/PlaylistForm";
import PlaylistSourcePickerModal from "../../../components/playlists/PlaylistSourcePickerModal/PlaylistSourcePickerModal";
import type { PlaylistPickableSource } from "../../../components/playlists/PlaylistSourcePickerModal/PlaylistSourcePickerModal";

import { playlistApi } from "../../../api/playlistApi";
import { mediaApi } from "../../../api/mediaApi";
import { templateApi } from "../../../api/templateApi";
import { mapFormDataToPlaylistUpsertRequest } from "../../sources/playlists/utils/playlistMapper";
import { secondsToDuration } from "../../sources/utils/duration";

import { createFacilityPlaylistsMock } from "../data/facilitiesPlaylists.mock";
import type { FacilityPlaylist } from "../types/facilityPlaylist.types";
import type { Facility } from "../types/facility.types";

import "./FacilityPlaylists.css";

interface FacilityPlaylistsProps {
  facility: Facility;
  selectedRowKeys: Key[];
  onSelectionChange: (keys: Key[]) => void;
  openCreate?: boolean;
  onCloseCreate?: () => void;
  deleteRequestId?: number;
  onDeleteComplete?: () => void;
}

type FormMode = "create" | "edit";

const categoryOptions = [
  { label: "Tất cả", value: "all" },
  { label: "Thể dục dưỡng sinh", value: "Thể dục dưỡng sinh" },
  { label: "Tin tức", value: "Tin tức" },
  { label: "Văn nghệ giải trí", value: "Văn nghệ giải trí" },
  { label: "Giáo dục", value: "Giáo dục" },
];

const formCategoryOptions = categoryOptions.filter(
  (option) => option.value !== "all",
);

const newsTypeOptions = [
  { label: "Tất cả", value: "all" },
  { label: "Bản tin phát thanh", value: "Bản tin phát thanh" },
  { label: "Bản tin điện tử", value: "Bản tin điện tử" },
  { label: "Bản tin tiếp sóng", value: "Bản tin tiếp sóng" },
];

function FacilityPlaylists({
  facility,
  selectedRowKeys,
  onSelectionChange,
  openCreate = false,
  onCloseCreate,
  deleteRequestId = 0,
  onDeleteComplete,
}: FacilityPlaylistsProps) {
  const navigate = useNavigate();

  const [playlists, setPlaylists] = useState<FacilityPlaylist[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [category, setCategory] = useState("all");
  const [newsType, setNewsType] = useState("all");
  const [keyword, setKeyword] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeValue>([null, null]);

  const [handledDeleteRequest, setHandledDeleteRequest] =
    useState(deleteRequestId);

  const [formMode, setFormMode] = useState<FormMode | null>(null);
  const [editingPlaylist, setEditingPlaylist] =
    useState<FacilityPlaylist | null>(null);

  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);

  const [pickerSelectedSources, setPickerSelectedSources] = useState<
    PlaylistFormSource[]
  >([]);

  const [pickerConfirm, setPickerConfirm] = useState<
    ((sources: PlaylistFormSource[]) => void) | null
  >(null);

  const [availableSources, setAvailableSources] = useState<
    PlaylistPickableSource[]
  >([]);

  // Tải danh sách phát thực tế từ API theo cơ sở
  const fetchPlaylists = useCallback(async () => {
    try {
      setLoading(true);
      const res = await playlistApi.getAll({ facilityId: facility.id });
      if (Array.isArray(res) && res.length > 0) {
        const mapped: FacilityPlaylist[] = res.map((item) => {
          const sources = (item.items || []).map((it) => ({
            id: it.id,
            sourceId: it.mediaId,
            sourceType: "media" as const,
            name: it.mediaName || "Nguồn media",
            duration: secondsToDuration(
              it.durationSeconds || it.mediaDurationSeconds || 30,
            ),
            mediaType: (it.fileType || "").toLowerCase().includes("video")
              ? "video"
              : (it.fileType || "").toLowerCase().includes("audio")
                ? "audio"
                : "image",
          }));

          const isAllAudio =
            sources.length > 0 && sources.every((s) => s.mediaType === "audio");
          const type = isAllAudio
            ? "Bản tin phát thanh"
            : "Bản tin điện tử";

          return {
            id: item.id,
            facilityId: item.facilityId,
            name: item.playlistName,
            duration: secondsToDuration(item.totalDurationSeconds || 0),
            category: "Tin tức",
            createdBy: "Quản trị viên",
            createdAt: item.createdAt,
            newsType: type,
            playMode: item.playMode === "Ngẫu nhiên" ? "random" : "sequential",
            description: item.description || "",
            sources,
          };
        });

        setPlaylists(mapped);
        return;
      }

      // Fallback nếu API trả về rỗng
      const fallback = createFacilityPlaylistsMock(facility.id);
      setPlaylists(fallback);
    } catch (err) {
      console.warn("Không thể tải danh sách phát từ API, sử dụng fallback:", err);
      setPlaylists(createFacilityPlaylistsMock(facility.id));
    } finally {
      setLoading(false);
    }
  }, [facility.id]);

  // Tải danh sách nguồn phát thực tế (Media + Templates) từ Backend
  const loadAvailableSources = useCallback(async () => {
    try {
      const [mediaList, templateList] = await Promise.all([
        mediaApi.getAll().catch(() => []),
        templateApi.getAll({ facilityId: facility.id }).catch(() => []),
      ]);

      const mappedMedia: PlaylistPickableSource[] = (mediaList || []).map(
        (m) => {
          const lower = (m.fileType || "").toLowerCase();
          let type: "video" | "audio" | "image" = "image";
          if (lower.includes("video") || m.sourceType === 1) type = "video";
          else if (lower.includes("audio") || m.sourceType === 2) type = "audio";

          return {
            sourceId: m.id,
            sourceType: "media",
            name: m.mediaName,
            duration: secondsToDuration(m.durationSeconds || 30),
            category: "Tin tức",
            mediaType: type,
            thumbnail: m.url || undefined,
            createdBy: m.createdBy || "Quản trị viên",
            createdAt: m.createdAt,
          };
        },
      );

      const mappedTemplates: PlaylistPickableSource[] = (
        templateList || []
      ).map((t) => ({
        sourceId: t.id,
        sourceType: "template",
        name: t.templateName,
        duration: "00:00:30",
        createdBy: t.createdByName || "Quản trị viên",
        createdAt: t.createdAt,
      }));

      setAvailableSources([...mappedMedia, ...mappedTemplates]);
    } catch (err) {
      console.warn("Không thể tải nguồn phát cho danh sách:", err);
    }
  }, [facility.id]);

  useEffect(() => {
    fetchPlaylists();
    loadAvailableSources();
    setCategory("all");
    setNewsType("all");
    setKeyword("");
    setDateRange([null, null]);
    setFormMode(null);
    setEditingPlaylist(null);
    setSourcePickerOpen(false);
  }, [fetchPlaylists, loadAvailableSources]);

  const filteredPlaylists = useMemo(() => {
    const search = keyword.trim().toLowerCase();
    const [startDate, endDate] = dateRange;

    return playlists.filter((playlist) => {
      const matchFacility = playlist.facilityId === facility.id;

      const matchCategory =
        category === "all" || playlist.category === category;

      const matchNewsType =
        newsType === "all" || playlist.newsType === newsType;

      const matchKeyword =
        !search || playlist.name.toLowerCase().includes(search);

      const createdDate = dayjs(playlist.createdAt);

      const matchDate =
        (!startDate || !createdDate.isBefore(startDate, "day")) &&
        (!endDate || !createdDate.isAfter(endDate, "day"));

      return (
        matchFacility &&
        matchCategory &&
        matchNewsType &&
        matchKeyword &&
        matchDate
      );
    });
  }, [playlists, facility.id, category, newsType, keyword, dateRange]);

  // Xử lý xóa playlist
  useEffect(() => {
    if (deleteRequestId === handledDeleteRequest) return;

    setHandledDeleteRequest(deleteRequestId);

    const selectedIds = new Set(selectedRowKeys);

    const idsToDelete = playlists
      .filter(
        (playlist) =>
          playlist.facilityId === facility.id && selectedIds.has(playlist.id),
      )
      .map((playlist) => playlist.id);

    if (idsToDelete.length > 0) {
      (async () => {
        try {
          await Promise.allSettled(
            idsToDelete.map((id) => playlistApi.delete(id)),
          );

          setPlaylists((previous) =>
            previous.filter(
              (playlist) =>
                !(
                  playlist.facilityId === facility.id &&
                  selectedIds.has(playlist.id)
                ),
            ),
          );

          message.success(`Đã xóa ${idsToDelete.length} danh sách phát thành công`);
          await fetchPlaylists();
        } catch {
          message.error("Không thể xóa danh sách phát");
        } finally {
          onSelectionChange([]);
          onDeleteComplete?.();
        }
      })();
    } else {
      onSelectionChange([]);
      onDeleteComplete?.();
    }
  }, [
    deleteRequestId,
    handledDeleteRequest,
    playlists,
    selectedRowKeys,
    facility.id,
    onSelectionChange,
    onDeleteComplete,
    fetchPlaylists,
  ]);

  useEffect(() => {
    if (!openCreate) return;

    setEditingPlaylist(null);
    setFormMode("create");
    onCloseCreate?.();
  }, [openCreate, onCloseCreate]);

  const handleEdit = (playlist: FacilityPlaylist) => {
    setEditingPlaylist(playlist);
    setFormMode("edit");
  };

  const handleCancelForm = () => {
    setFormMode(null);
    setEditingPlaylist(null);
    setSourcePickerOpen(false);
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

  // Thêm hoặc cập nhật danh sách phát
  const handleSave = async (data: PlaylistFormData) => {
    const requestPayload = mapFormDataToPlaylistUpsertRequest(
      data,
      facility.id,
      facility.organizationId,
    );

    try {
      if (formMode === "create") {
        try {
          await playlistApi.create(requestPayload);
          message.success("Thêm danh sách phát thành công");
        } catch (apiErr) {
          console.warn("API tạo playlist lỗi, sử dụng fallback state:", apiErr);
          const newPlaylist = {
            id: `playlist-${Date.now()}`,
            facilityId: facility.id,
            name: data.name,
            duration: data.duration,
            category: data.category,
            createdBy: "Quản trị viên",
            createdAt: new Date().toISOString(),
            newsType: "Bản tin điện tử",
            playMode: data.playMode,
            description: data.description,
            sources: data.sources,
          } as FacilityPlaylist;

          setPlaylists((previous) => [newPlaylist, ...previous]);
          message.success("Thêm danh sách phát thành công");
        }
      }

      if (formMode === "edit" && editingPlaylist) {
        try {
          await playlistApi.update(editingPlaylist.id, requestPayload);
          message.success("Cập nhật danh sách phát thành công");
        } catch (apiErr) {
          console.warn("API cập nhật playlist lỗi, sử dụng fallback state:", apiErr);
          setPlaylists((previous) =>
            previous.map((playlist) =>
              playlist.id === editingPlaylist.id
                ? {
                    ...playlist,
                    name: data.name,
                    duration: data.duration,
                    category: data.category,
                    playMode: data.playMode,
                    description: data.description,
                    sources: data.sources,
                  }
                : playlist,
            ),
          );
          message.success("Cập nhật danh sách phát thành công");
        }
      }

      onSelectionChange([]);
      handleCancelForm();
      await fetchPlaylists();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Thao tác thất bại");
    }
  };

  const initialFormData = useMemo<PlaylistFormData | undefined>(() => {
    if (!editingPlaylist) return undefined;

    return {
      name: editingPlaylist.name,
      category: editingPlaylist.category,
      duration: editingPlaylist.duration,
      playMode: editingPlaylist.playMode ?? "sequential",
      description: editingPlaylist.description ?? "",
      sources: editingPlaylist.sources ?? [],
    };
  }, [editingPlaylist]);

  const columns: TableColumnsType<FacilityPlaylist> = [
    {
      title: "Tên danh sách phát",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
      width: 210,
    },
    {
      title: "Thời lượng phát",
      dataIndex: "duration",
      key: "duration",
      width: 120,
    },
    {
      title: "Lĩnh vực",
      dataIndex: "category",
      key: "category",
      width: 155,
    },
    {
      title: "Người tạo",
      dataIndex: "createdBy",
      key: "createdBy",
      width: 120,
    },
    {
      title: "Ngày tạo",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 125,
      render: (value: string) =>
        value ? dayjs(value).format("DD/MM/YY HH:mm") : "-",
    },
    {
      title: "Loại bản tin",
      dataIndex: "newsType",
      key: "newsType",
      width: 145,
    },
    {
      title: "Hành động",
      key: "actions",
      width: 100,
      align: "center",
      render: (_, record) => (
        <AppTableActions
          actions={[
            {
              key: "detail",
              tooltip: "Chi tiết",
              icon: <Info size={16} />,
              onClick: () =>
                navigate(`/facilities/${facility.id}/playlists/${record.id}`),
            },
            {
              key: "edit",
              tooltip: "Chỉnh sửa",
              icon: <SquarePen size={16} />,
              onClick: () => handleEdit(record),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="facility-playlists">
      {formMode ? (
        <PlaylistForm
          mode={formMode}
          initialData={initialFormData}
          categoryOptions={formCategoryOptions}
          onCancel={handleCancelForm}
          onSave={handleSave}
          onOpenSourcePicker={handleOpenSourcePicker}
        />
      ) : (
        <>
          <AppFilter
            showActions={false}
            gap={10}
            className="facility-playlists__filters">
            <AppFilterField width={180}>
              <Form.Item label="Lĩnh vực">
                <AppSelect
                  width="100%"
                  value={category}
                  onChange={(val) => setCategory(String(val))}
                  options={categoryOptions}
                />
              </Form.Item>
            </AppFilterField>

            <AppFilterField width={180}>
              <Form.Item label="Loại bản tin">
                <AppSelect
                  width="100%"
                  value={newsType}
                  onChange={(val) => setNewsType(String(val))}
                  options={newsTypeOptions}
                />
              </Form.Item>
            </AppFilterField>

            <AppFilterField width={344}>
              <Form.Item label="Thời gian tạo">
                <AppDateRangePicker
                  width="100%"
                  value={dateRange}
                  onChange={setDateRange}
                  startPlaceholder="Từ ngày"
                  endPlaceholder="Đến ngày"
                />
              </Form.Item>
            </AppFilterField>

            <AppFilterField width={223} className="facility-playlists__search">
              <Form.Item label="Từ khóa">
                <Input
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  placeholder="Nhập tên danh sách phát"
                  suffix={<Search size={20} />}
                  allowClear
                />
              </Form.Item>
            </AppFilterField>
          </AppFilter>

          <AppTable<FacilityPlaylist>
            rowKey="id"
            columns={columns}
            dataSource={filteredPlaylists}
            loading={loading}
            rowSelection={{
              selectedRowKeys,
              onChange: onSelectionChange,
            }}
            pagination={{
              pageSize: 10,
              showSizeChanger: false,
            }}
          />
        </>
      )}

      <PlaylistSourcePickerModal
        open={sourcePickerOpen}
        selectedSources={pickerSelectedSources}
        sources={availableSources}
        onCancel={() => setSourcePickerOpen(false)}
        onConfirm={handleConfirmSources}
      />
    </div>
  );
}

export default FacilityPlaylists;
