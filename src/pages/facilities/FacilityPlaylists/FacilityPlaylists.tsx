import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Key } from "react";
import type { TableColumnsType } from "antd";
import { Form, Input, message } from "antd";
import { Info, Search, SquarePen } from "lucide-react";
import { isAxiosError } from "axios";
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
import PlaylistPreviewModal from "../../../components/playlists/PlaylistPreviewModal";

import { playlistApi } from "../../../api/playlistApi";
import { mediaApi } from "../../../api/mediaApi";

import {
  mapPlaylistResponseToFacilityPlaylist,
  mapFormDataToPlaylistUpsertRequest,
} from "../utils/playlistMapper";

import { secondsToDuration } from "../../sources/utils/duration";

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
  {
    label: "Thể dục dưỡng sinh",
    value: "Thể dục dưỡng sinh",
  },
  { label: "Tin tức", value: "Tin tức" },
  {
    label: "Văn nghệ giải trí",
    value: "Văn nghệ giải trí",
  },
  { label: "Giáo dục", value: "Giáo dục" },
];

const formCategoryOptions = categoryOptions.filter(
  (option) => option.value !== "all",
);

const newsTypeOptions = [
  { label: "Tất cả", value: "all" },
  {
    label: "Bản tin phát thanh",
    value: "Bản tin phát thanh",
  },
  {
    label: "Bản tin điện tử",
    value: "Bản tin điện tử",
  },
  {
    label: "Bản tin tiếp sóng",
    value: "Bản tin tiếp sóng",
  },
];

function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data;

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (typeof data?.message === "string") {
      return data.message;
    }

    return fallback;
  }

  return error instanceof Error ? error.message : fallback;
}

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

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [category, setCategory] = useState("all");
  const [newsType, setNewsType] = useState("all");
  const [keyword, setKeyword] = useState("");

  const [dateRange, setDateRange] = useState<DateRangeValue>([null, null]);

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
  const [loadingSources, setLoadingSources] = useState(false);

  const fetchRequestRef = useRef(0);
  const sourceRequestRef = useRef(0);
  const detailRequestRef = useRef(0);

  const handledDeleteRequestRef = useRef(deleteRequestId);

  const activeFacilityRef = useRef(facility.id);
  const mountedRef = useRef(false);
  const savingRef = useRef(false);

  activeFacilityRef.current = facility.id;

  const busy = saving || deleting || loadingDetail;
  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Lấy danh sách phát thực tế từ API.
  const fetchPlaylists = useCallback(async () => {
    if (!mountedRef.current || activeFacilityRef.current !== facility.id) {
      return;
    }

    const requestId = ++fetchRequestRef.current;

    setLoading(true);

    try {
      const response = await playlistApi.getAll({
        facilityId: facility.id,
      });

      if (
        requestId !== fetchRequestRef.current ||
        activeFacilityRef.current !== facility.id
      ) {
        return;
      }

      if (!Array.isArray(response)) {
        throw new Error("Dữ liệu danh sách phát không hợp lệ.");
      }

      const mapped = response
        .filter((item) => item.facilityId === facility.id)
        .sort(
          (a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
        )
        .map(mapPlaylistResponseToFacilityPlaylist);

      setPlaylists(mapped);
    } catch (error) {
      if (requestId !== fetchRequestRef.current) {
        return;
      }

      setPlaylists([]);

      message.error(getErrorMessage(error, "Không thể tải danh sách phát."));
    } finally {
      if (requestId === fetchRequestRef.current) {
        setLoading(false);
      }
    }
  }, [facility.id]);

  // Lấy nguồn Media đã được duyệt của cơ sở.
  const loadAvailableSources = useCallback(async () => {
    const requestId = ++sourceRequestRef.current;

    setAvailableSources([]);
    setLoadingSources(true);

    try {
      const response = await mediaApi.getAll();

      if (
        requestId !== sourceRequestRef.current ||
        activeFacilityRef.current !== facility.id
      ) {
        return;
      }

      if (!Array.isArray(response)) {
        throw new Error("Dữ liệu Media không hợp lệ.");
      }

      const mapped: PlaylistPickableSource[] = [];

      for (const item of response) {
        if (item.facilityId !== facility.id) {
          continue;
        }

        const approvalStatus = String(item.approvalStatus || "")
          .trim()
          .toLowerCase();

        if (approvalStatus !== "đã duyệt" && approvalStatus !== "approved") {
          continue;
        }

        const fileType = String(item.fileType || "")
          .trim()
          .toLowerCase();

        let mediaType: "video" | "audio" | "image";

        if (fileType === "video") {
          mediaType = "video";
        } else if (fileType === "audio") {
          mediaType = "audio";
        } else if (fileType === "image") {
          mediaType = "image";
        } else {
          continue;
        }

        // Tạm chỉ hỗ trợ File và URL Download.
        if (item.sourceType !== 0 && item.sourceType !== 1) {
          continue;
        }

        mapped.push({
          sourceId: item.id,
          sourceType: "media",
          name: item.mediaName,
          duration: secondsToDuration(item.durationSeconds || 0),
          category: "—",
          mediaType,
          mediaSourceType: item.sourceType,
          thumbnail:
            mediaType === "image" && item.sourceType === 1
              ? item.sourceUrl || item.url || undefined
              : undefined,
          createdBy: item.createdByName || "—",
          createdAt: item.createdAt,
        });
      }

      setAvailableSources(mapped);
    } catch (error) {
      if (requestId !== sourceRequestRef.current) {
        return;
      }

      setAvailableSources([]);

      message.error(getErrorMessage(error, "Không thể tải nguồn phát."));
    } finally {
      if (
        mountedRef.current &&
        requestId === sourceRequestRef.current &&
        activeFacilityRef.current === facility.id
      ) {
        setLoadingSources(false);
      }
    }
  }, [facility.id]);

  // Reset khi chuyển đổi cơ sở.
  useEffect(() => {
    setPlaylists([]);
    setAvailableSources([]);

    setCategory("all");
    setNewsType("all");
    setKeyword("");
    setDateRange([null, null]);

    setFormMode(null);
    setEditingPlaylist(null);

    setSourcePickerOpen(false);
    setPickerSelectedSources([]);
    setPickerConfirm(null);

    setLoadingDetail(false);
    setLoadingSources(false);
    setPreviewMediaId(null);

    void fetchPlaylists();

    return () => {
      fetchRequestRef.current++;
      sourceRequestRef.current++;
      detailRequestRef.current++;
    };
  }, [fetchPlaylists]);

  // Cập nhật danh sách khi quay lại cửa sổ.
  useEffect(() => {
    const handleFocus = () => {
      void fetchPlaylists();
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchPlaylists]);

  // Tìm kiếm và lọc danh sách.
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

  // Xóa một hoặc nhiều danh sách phát.
  useEffect(() => {
    if (deleteRequestId === handledDeleteRequestRef.current) {
      return;
    }

    handledDeleteRequestRef.current = deleteRequestId;

    if (saving || deleting || loadingDetail) {
      message.warning("Vui lòng chờ thao tác hiện tại.");
      onDeleteComplete?.();
      return;
    }

    const selectedIds = new Set(selectedRowKeys);

    const idsToDelete = playlists
      .filter(
        (playlist) =>
          playlist.facilityId === facility.id && selectedIds.has(playlist.id),
      )
      .map((playlist) => playlist.id);

    if (idsToDelete.length === 0) {
      onSelectionChange([]);
      onDeleteComplete?.();
      return;
    }

    const targetFacilityId = facility.id;

    const deletePlaylists = async () => {
      setDeleting(true);

      try {
        const results = await Promise.allSettled(
          idsToDelete.map((id) => playlistApi.delete(id)),
        );

        const failedIds: string[] = [];
        let successCount = 0;
        let firstError: unknown;

        results.forEach((result, index) => {
          if (result.status === "fulfilled") {
            successCount++;
          } else {
            failedIds.push(idsToDelete[index]);

            if (!firstError) {
              firstError = result.reason;
            }
          }
        });

        if (successCount > 0) {
          message.success(`Đã xóa ${successCount} danh sách phát thành công`);
        }

        if (failedIds.length > 0) {
          message.error(
            getErrorMessage(
              firstError,
              `Không thể xóa ${failedIds.length} danh sách phát.`,
            ),
          );
        }

        if (
          mountedRef.current &&
          activeFacilityRef.current === targetFacilityId
        ) {
          onSelectionChange(failedIds);
          await fetchPlaylists();
        }
      } finally {
        if (mountedRef.current) {
          setDeleting(false);

          if (activeFacilityRef.current === targetFacilityId) {
            onDeleteComplete?.();
          }
        }
      }
    };

    void deletePlaylists();
  }, [
    deleteRequestId,
    playlists,
    selectedRowKeys,
    facility.id,
    onSelectionChange,
    onDeleteComplete,
    fetchPlaylists,
    saving,
    deleting,
    loadingDetail,
  ]);

  // Mở form thêm mới.
  useEffect(() => {
    if (!openCreate) return;

    if (busy) {
      onCloseCreate?.();
      return;
    }

    setEditingPlaylist(null);
    setFormMode("create");

    onCloseCreate?.();
  }, [openCreate, onCloseCreate, busy]);

  // Lấy dữ liệu chi tiết trước khi cập nhật.
  const handleEdit = async (playlist: FacilityPlaylist) => {
    if (busy) return;

    const requestId = ++detailRequestRef.current;

    setLoadingDetail(true);

    try {
      const response = await playlistApi.getById(playlist.id);

      if (
        requestId !== detailRequestRef.current ||
        activeFacilityRef.current !== facility.id
      ) {
        return;
      }

      if (response.facilityId !== facility.id) {
        throw new Error("Danh sách phát không thuộc cơ sở hiện tại.");
      }

      setEditingPlaylist(mapPlaylistResponseToFacilityPlaylist(response));

      setFormMode("edit");
    } catch (error) {
      if (requestId !== detailRequestRef.current) {
        return;
      }

      message.error(
        getErrorMessage(error, "Không thể tải chi tiết danh sách phát."),
      );
    } finally {
      if (requestId === detailRequestRef.current) {
        setLoadingDetail(false);
      }
    }
  };

  const handleCancelForm = () => {
    if (savingRef.current) return;

    setFormMode(null);
    setEditingPlaylist(null);

    setSourcePickerOpen(false);
    setPickerSelectedSources([]);
    setPickerConfirm(null);
    setPreviewMediaId(null);
  };

  // Mở modal chọn nguồn phát.
  const handleOpenSourcePicker = (
    selectedSources: PlaylistFormSource[],
    onConfirm: (sources: PlaylistFormSource[]) => void,
  ) => {
    if (savingRef.current) return;

    setPickerSelectedSources(selectedSources);
    setPickerConfirm(() => onConfirm);
    setSourcePickerOpen(true);

    void loadAvailableSources();
  };

  const handleCancelSources = () => {
    setSourcePickerOpen(false);
    setPickerConfirm(null);
    setPickerSelectedSources([]);
  };
  const handlePreviewSource = (
    source: Pick<PlaylistFormSource, "sourceId" | "sourceType">,
  ) => {
    if (source.sourceType !== "media") {
      message.warning("Hiện tại chỉ hỗ trợ nghe thử nguồn Media.");
      return;
    }

    if (!source.sourceId) {
      message.warning("Không tìm thấy nguồn phát.");
      return;
    }

    setPreviewMediaId(source.sourceId);
  };

  const handleClosePreview = () => {
    setPreviewMediaId(null);
  };

  const handleConfirmSources = (sources: PlaylistFormSource[]) => {
    if (savingRef.current) return;

    if (sources.some((source) => source.sourceType !== "media")) {
      message.warning("Backend hiện chưa hỗ trợ bản mẫu trong danh sách phát.");

      return;
    }

    pickerConfirm?.(sources);

    handleCancelSources();
  };

  // Thêm mới hoặc cập nhật bằng API thật.
  const handleSave = async (data: PlaylistFormData) => {
    if (savingRef.current || deleting || !formMode) {
      return;
    }

    if (formMode === "edit" && !editingPlaylist) {
      message.error("Không tìm thấy danh sách phát cần cập nhật.");

      return;
    }

    const targetFacilityId = facility.id;

    savingRef.current = true;
    setSaving(true);

    try {
      const requestPayload = mapFormDataToPlaylistUpsertRequest(
        data,
        facility.id,
        facility.organizationId,
      );

      if (formMode === "create") {
        await playlistApi.create(requestPayload);

        message.success("Thêm danh sách phát thành công");
      } else if (editingPlaylist) {
        await playlistApi.update(editingPlaylist.id, requestPayload);

        message.success("Cập nhật danh sách phát thành công");
      }

      if (
        !mountedRef.current ||
        activeFacilityRef.current !== targetFacilityId
      ) {
        return;
      }

      onSelectionChange([]);

      setFormMode(null);
      setEditingPlaylist(null);

      setSourcePickerOpen(false);
      setPickerSelectedSources([]);
      setPickerConfirm(null);

      await fetchPlaylists();
    } catch (error) {
      message.error(getErrorMessage(error, "Không thể lưu danh sách phát."));
    } finally {
      savingRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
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
              onClick: () => {
                if (busy) return;

                navigate(`/facilities/${facility.id}/playlists/${record.id}`);
              },
            },
            {
              key: "edit",
              tooltip: "Chỉnh sửa",
              icon: <SquarePen size={16} />,
              onClick: () => {
                void handleEdit(record);
              },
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
          saving={saving}
          categorySupported={false}
          onCancel={handleCancelForm}
          onSave={handleSave}
          onOpenSourcePicker={handleOpenSourcePicker}
          onPreviewSource={handlePreviewSource}
        />
      ) : (
        <div className="facility-playlists__panel">
          <h2 className="facility-playlists__title">
            Danh sách danh sách phát
          </h2>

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
            key={facility.id}
            rowKey="id"
            columns={columns}
            dataSource={filteredPlaylists}
            loading={loading || deleting || loadingDetail}
            rowSelection={{
              selectedRowKeys,
              onChange: onSelectionChange,
              getCheckboxProps: () => ({
                disabled: busy,
              }),
            }}
            pagination={{
              pageSize: 10,
              showSizeChanger: false,
            }}
          />
        </div>
      )}

      <PlaylistSourcePickerModal
        open={sourcePickerOpen}
        selectedSources={pickerSelectedSources}
        sources={availableSources}
        loading={loadingSources}
        allowTemplates={false}
        categorySupported={false}
        onCancel={handleCancelSources}
        onConfirm={handleConfirmSources}
        onPreviewSource={handlePreviewSource}
      />

      <PlaylistPreviewModal
        open={Boolean(previewMediaId)}
        mediaId={previewMediaId}
        facilityId={facility.id}
        onClose={handleClosePreview}
      />
    </div>
  );
}

export default FacilityPlaylists;
