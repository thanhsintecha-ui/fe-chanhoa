import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { isAxiosError } from "axios";
import { Form, message, Spin } from "antd";
import dayjs from "dayjs";
import { FileCheckCorner, FileX2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AppConfirmModal from "../../../components/common/AppConfirmModal";
import AppDateRangePicker from "../../../components/common/AppDateRangePicker";
import type { DateRangeValue } from "../../../components/common/AppDateRangePicker";
import AppFilter, {
  AppFilterField,
} from "../../../components/common/AppFilter";
import AppIconButton from "../../../components/common/AppIconButton";
import AppPagination from "../../../components/common/AppPagination";
import AppSearch from "../../../components/common/AppSearch";
import AppSelect from "../../../components/common/AppSelect";
import { ROUTES } from "../../../constants/route.constants";
import { useActionPanel } from "../../../contexts/ActionPanelContext";

import { authApi } from "../../../api/authApi";
import mediaApi from "../../../api/mediaApi";
import { facilityApi } from "../../../api/facilityApi";
import { uploadMediaFile } from "../../../api/mediaUploadApi";
import mediaCategoryApi from "../../../api/mediaCategoryApi";
import SourceNavigationTabs from "../components/SourceNavigationTabs";
import MediaCard from "../../../components/media/MediaCard/MediaCard";
import MediaFormModal from "../../../components/media/MediaFormModal/MediaFormModal";
import type { MediaFormValues } from "../../../components/media/MediaFormModal/MediaFormModal";
import MediaPreview from "../../../components/media/MediaPreview/MediaPreview";
import MediaRejectModal from "../../../components/media/MediaRejectModal/MediaRejectModal";
import SourceMediaShareModal from "./components/SourceMediaShareModal";
import { mapMediaApiItemToSourceMediaItem } from "./utils/mediaMapper";
import type { SourceMediaItem } from "./types/sourceMedia.types";
import { getMediaReviewError } from "../../../utils/mediaReviewPermission";
import { downloadMedia } from "../../../utils/downloadMedia";
import type {
  CreateMediaRequest,
  ShareMediaResult,
} from "../../../api/mediaApi";

import "./SourceMediaPage.css";
const PAGE_SIZE = 15;
const MEDIA_TYPE_OPTIONS = [
  { label: "Tất cả", value: "all" },
  { label: "Video", value: "video" },
  { label: "Âm thanh", value: "audio" },
  { label: "Hình ảnh", value: "image" },
];
const APPROVAL_STATUS_OPTIONS = [
  { label: "Tất cả", value: "all" },
  { label: "Đã duyệt", value: "approved" },
  { label: "Chờ duyệt", value: "pending" },
  { label: "Đang xử lý", value: "processing" },
  { label: "Từ chối duyệt", value: "rejected" },
];

function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    return (
      error.response?.data?.detail ||
      error.response?.data?.message ||
      error.message ||
      fallback
    );
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}
function SourceMediaPage() {
  const navigate = useNavigate();
  const [messageApi, contextHolder] = message.useMessage();
  const { setActions } = useActionPanel();

  const [currentUser, setCurrentUser] = useState<Awaited<
    ReturnType<typeof authApi.getMe>
  > | null>(null);

  const [loadingCurrentUser, setLoadingCurrentUser] = useState(true);

  // Xác định cơ sở tạo Media.
  const currentUserFacilityId = useMemo(() => {
    const facilityId = currentUser?.facilityId;

    if (!facilityId || facilityId === "00000000-0000-0000-0000-000000000000") {
      return null;
    }

    return facilityId;
  }, [currentUser]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [sharing, setSharing] = useState(false);

  const reviewingRef = useRef(false);
  const savingRef = useRef(false);
  const sharingRef = useRef(false);

  const [apiMediaItems, setApiMediaItems] = useState<SourceMediaItem[]>([]);

  const [apiCategories, setApiCategories] = useState<
    { id: string; categoryName: string }[]
  >([]);

  const fetchRequestRef = useRef(0);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      fetchRequestRef.current += 1;
    };
  }, []);

  const fetchMedia = useCallback(async () => {
    const requestId = ++fetchRequestRef.current;

    setLoading(true);

    const isCurrentRequest = () =>
      mountedRef.current && requestId === fetchRequestRef.current;

    try {
      const [mediaResult, categoryResult] = await Promise.allSettled([
        mediaApi.getAll(),
        mediaCategoryApi.getAll(),
      ]);

      if (!isCurrentRequest()) return;

      const categoryMap: Record<string, string> = {};

      if (
        categoryResult.status === "fulfilled" &&
        Array.isArray(categoryResult.value)
      ) {
        const categories = categoryResult.value.filter(
          (item) => item.id && item.categoryName,
        );

        categories.forEach((item) => {
          categoryMap[item.id] = item.categoryName;
        });

        setApiCategories(categories);
      } else {
        setApiCategories([]);

        messageApi.warning("Không thể tải danh mục Media.");
      }

      if (mediaResult.status === "rejected") {
        throw mediaResult.reason;
      }

      if (!Array.isArray(mediaResult.value)) {
        throw new Error("Dữ liệu danh sách Media không hợp lệ.");
      }

      const mappedMedia = [...mediaResult.value]
        .sort(
          (a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
        )
        .map((item) => mapMediaApiItemToSourceMediaItem(item, categoryMap));

      setApiMediaItems(mappedMedia);
    } catch (error) {
      if (!isCurrentRequest()) return;

      setApiMediaItems([]);

      messageApi.error(
        getErrorMessage(error, "Không thể tải danh sách Media."),
      );
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, [messageApi]);

  useEffect(() => {
    fetchMedia();
  }, [fetchMedia]);
  useEffect(() => {
    let cancelled = false;

    const fetchCurrentUser = async () => {
      setLoadingCurrentUser(true);

      try {
        const user = await authApi.getMe();

        if (cancelled) return;

        setCurrentUser(user);
      } catch (error) {
        if (cancelled) return;

        setCurrentUser(null);

        messageApi.error(
          getErrorMessage(error, "Không thể lấy thông tin tài khoản."),
        );
      } finally {
        if (!cancelled) {
          setLoadingCurrentUser(false);
        }
      }
    };

    void fetchCurrentUser();

    return () => {
      cancelled = true;
    };
  }, [messageApi]);

  const mediaItems = apiMediaItems;

  const [category, setCategory] = useState("all");
  const [mediaType, setMediaType] = useState("all");
  const [approvalStatus, setApprovalStatus] = useState("all");
  const [dateRange, setDateRange] = useState<DateRangeValue>([null, null]);
  const [keyword, setKeyword] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingMedia, setEditingMedia] = useState<SourceMediaItem | null>(
    null,
  );
  const [sharingMedia, setSharingMedia] = useState<SourceMediaItem | null>(
    null,
  );

  const [deleteTargetIds, setDeleteTargetIds] = useState<string[]>([]);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [approvalTargetIds, setApprovalTargetIds] = useState<string[]>([]);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionTargetIds, setRejectionTargetIds] = useState<string[]>([]);

  const categoryList = useMemo(
    () => Array.from(new Set(apiCategories.map((item) => item.categoryName))),
    [apiCategories],
  );

  const categoryOptions = useMemo(
    () => [
      {
        label: "Tất cả",
        value: "all",
      },
      ...categoryList.map((name) => ({
        label: name,
        value: name,
      })),
    ],
    [categoryList],
  );
  const filteredMedia = useMemo(() => {
    const search = keyword.trim().toLowerCase();
    const [startDate, endDate] = dateRange;
    return mediaItems.filter((item) => {
      const matchCategory = category === "all" || item.category === category;
      const matchType = mediaType === "all" || item.type === mediaType;
      const matchStatus =
        approvalStatus === "all" || item.status === approvalStatus;
      const createdDate = dayjs(item.createdAt);
      const matchDate =
        (!startDate || !createdDate.isBefore(startDate, "day")) &&
        (!endDate || !createdDate.isAfter(endDate, "day"));
      const matchKeyword =
        !search ||
        item.title.toLowerCase().includes(search) ||
        item.fileName.toLowerCase().includes(search) ||
        item.attachmentOrLink.toLowerCase().includes(search) ||
        item.createdBy.toLowerCase().includes(search);
      return (
        matchCategory && matchType && matchStatus && matchDate && matchKeyword
      );
    });
  }, [mediaItems, category, mediaType, approvalStatus, dateRange, keyword]);
  const totalPages = Math.max(1, Math.ceil(filteredMedia.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMedia = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredMedia.slice(start, start + PAGE_SIZE);
  }, [filteredMedia, safePage]);
  const previewMedia = useMemo(
    () =>
      previewMediaId
        ? (mediaItems.find((item) => item.id === previewMediaId) ?? null)
        : null,
    [mediaItems, previewMediaId],
  );
  const handleOpenAddMedia = useCallback(() => {
    if (savingRef.current) return;

    if (loadingCurrentUser) {
      messageApi.info("Đang tải thông tin tài khoản.");
      return;
    }

    if (!currentUser?.organizationId) {
      messageApi.warning("Không xác định được tổ chức của tài khoản.");
      return;
    }

    if (!["ADMINISTRATOR", "CREATOR"].includes(currentUser.role)) {
      messageApi.warning("Bạn không có quyền thêm Media.");
      return;
    }

    if (!currentUserFacilityId) {
      messageApi.warning("Tài khoản chưa được gán cơ sở quản lý.");
      return;
    }

    if (apiCategories.length === 0) {
      messageApi.warning("Không có danh mục Media hợp lệ.");
      return;
    }

    setCreateModalOpen(true);
  }, [
    currentUser,
    currentUserFacilityId,
    loadingCurrentUser,
    apiCategories,
    messageApi,
  ]);
  const handleOpenBulkDelete = useCallback(() => {
    if (selectedIds.length === 0) {
      messageApi.warning("Vui lòng chọn media file cần xóa");
      return;
    }
    setDeleteTargetIds(selectedIds);
  }, [selectedIds, messageApi]);
  const handleOpenApprove = useCallback(() => {
    if (reviewingRef.current) return;

    if (selectedIds.length === 0) {
      messageApi.warning("Vui lòng chọn Media cần phê duyệt.");
      return;
    }

    const selectedMedia = mediaItems.filter((item) =>
      selectedIds.includes(item.id),
    );

    if (selectedMedia.length !== selectedIds.length) {
      messageApi.warning("Danh sách Media đã thay đổi. Vui lòng chọn lại.");
      return;
    }

    for (const media of selectedMedia) {
      const reviewError = getMediaReviewError(media);

      if (reviewError) {
        messageApi.warning(`${media.title}: ${reviewError}`);
        return;
      }
    }

    setApprovalTargetIds(selectedMedia.map((item) => item.id));

    setApproveModalOpen(true);
  }, [selectedIds, mediaItems, messageApi]);
  const handleOpenReject = useCallback(() => {
    if (reviewingRef.current) return;

    if (selectedIds.length === 0) {
      messageApi.warning("Vui lòng chọn Media cần từ chối duyệt.");
      return;
    }

    const selectedMedia = mediaItems.filter((item) =>
      selectedIds.includes(item.id),
    );

    if (selectedMedia.length !== selectedIds.length) {
      messageApi.warning("Danh sách Media đã thay đổi. Vui lòng chọn lại.");
      return;
    }

    for (const media of selectedMedia) {
      const reviewError = getMediaReviewError(media);

      if (reviewError) {
        messageApi.warning(`${media.title}: ${reviewError}`);
        return;
      }
    }

    setRejectionTargetIds(selectedMedia.map((item) => item.id));

    setRejectModalOpen(true);
  }, [selectedIds, mediaItems, messageApi]);
  useEffect(() => {
    setActions([
      {
        key: "add-media",
        icon: <Plus />,
        tooltip: "Thêm file media",
        onClick: handleOpenAddMedia,
      },
      {
        key: "delete-media",
        icon: <Trash2 />,
        tooltip: "Xóa nguồn tin",
        danger: true,
        onClick: handleOpenBulkDelete,
      },
      {
        key: "approve-media",
        icon: <FileCheckCorner color="#34CD26" />,
        tooltip: "Duyệt media file",
        onClick: handleOpenApprove,
      },
      {
        key: "reject-media",
        icon: <FileX2 />,
        tooltip: "Từ chối duyệt media",
        danger: true,
        onClick: handleOpenReject,
      },
    ]);
    return () => {
      setActions([]);
    };
  }, [
    setActions,
    handleOpenAddMedia,
    handleOpenBulkDelete,
    handleOpenApprove,
    handleOpenReject,
  ]);
  const handleResetFilters = () => {
    setCategory("all");
    setMediaType("all");
    setApprovalStatus("all");
    setDateRange([null, null]);
    setKeyword("");
    setCurrentPage(1);
    setSelectedIds([]);
    setPreviewMediaId(null);

    void fetchMedia();
  };
  const handleToggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id),
    );
  };
  const handleOpenDetail = (media: SourceMediaItem) => {
    navigate(`${ROUTES.SOURCE_MEDIA}/${media.id}`);
  };
  const handleOpenShareMedia = (media: SourceMediaItem) => {
    if (sharingRef.current) return;

    if (media.status !== "approved") {
      messageApi.warning("Chỉ có thể chia sẻ Media đã được duyệt.");
      return;
    }

    if (
      !media.facilityId ||
      media.facilityId === "00000000-0000-0000-0000-000000000000"
    ) {
      messageApi.warning("Không xác định được cơ sở sở hữu Media.");
      return;
    }

    setSharingMedia(media);
  };
  const handleDownloadMedia = async (media: SourceMediaItem) => {
    const messageKey = `download-media-${media.id}`;

    try {
      messageApi.loading({
        key: messageKey,
        content: "Đang chuẩn bị tải Media...",
        duration: 0,
      });

      await downloadMedia({
        id: media.id,
        name: media.title,
        fileName: media.fileName,
        sourceType: media.sourceType,
        sourceUrl: media.sourceUrl,
        url: media.url,
      });

      messageApi.success({
        key: messageKey,
        content:
          media.sourceType === 1
            ? "Đã mở đường dẫn Media."
            : "Đã gửi tệp đến trình duyệt để tải xuống.",
        duration: 3,
      });
    } catch (error) {
      messageApi.error({
        key: messageKey,
        content: getErrorMessage(error, "Không thể tải xuống Media."),
        duration: 4,
      });
    }
  };
  const handleSaveMedia = async (
    values: MediaFormValues,
    currentMedia: SourceMediaItem | null = null,
  ) => {
    if (savingRef.current) return;

    const isEdit = currentMedia !== null;

    const mediaName = values.title.trim();

    if (!mediaName) {
      messageApi.error("Vui lòng nhập tên Media.");
      return;
    }

    // Kiểm tra trạng thái khi cập nhật
    if (currentMedia && currentMedia.status !== "pending") {
      messageApi.warning("Chỉ có thể chỉnh sửa Media đang chờ duyệt.");
      return;
    }

    // Lấy danh mục thực tế từ API
    const selectedCategory = apiCategories.find(
      (item) => item.categoryName === values.category,
    );

    if (!selectedCategory) {
      messageApi.error("Không tìm thấy lĩnh vực đã chọn.");
      return;
    }

    // Khi cập nhật phải giữ nguyên cơ sở sở hữu Media
    const facilityId = currentMedia
      ? currentMedia.facilityId
      : currentUserFacilityId;
    if (!facilityId || facilityId === "00000000-0000-0000-0000-000000000000") {
      messageApi.error("Không xác định được cơ sở của Media.");
      return;
    }

    // Không thay đổi phương thức nguồn khi cập nhật
    const contentType = currentMedia
      ? currentMedia.contentType
      : values.contentType;

    if (!contentType) {
      messageApi.error("Không xác định được phương thức Media.");
      return;
    }

    if (contentType === "file" && !isEdit && !values.file) {
      messageApi.error("Vui lòng chọn tệp Media.");
      return;
    }

    const uploadMessageKey = `source-media-upload-${facilityId}`;

    const isUploading = contentType === "file" && !isEdit;

    savingRef.current = true;
    setSaving(true);

    try {
      // ==========================================
      // 1. Thêm mới Media từ tệp
      // ==========================================
      if (isUploading) {
        if (!values.file) {
          throw new Error("Vui lòng chọn tệp Media.");
        }

        messageApi.loading({
          key: uploadMessageKey,
          content: "Đang chuẩn bị tải tệp...",
          duration: 0,
        });

        // Lấy tổ chức của cơ sở
        const facilityResult = await facilityApi.getById(facilityId);

        if (!facilityResult.success || !facilityResult.data?.organizationId) {
          throw new Error("Không xác định được tổ chức của cơ sở.");
        }

        await uploadMediaFile({
          file: values.file,
          mediaName,
          organizationId: facilityResult.data.organizationId,
          facilityId,
          categoryId: selectedCategory.id,

          onProgress: (progress) => {
            messageApi.loading({
              key: uploadMessageKey,
              content:
                progress >= 99
                  ? "Đang hoàn tất xử lý tệp..."
                  : `Đang tải tệp: ${Math.floor(progress)}%`,
              duration: 0,
            });
          },
        });

        messageApi.success({
          key: uploadMessageKey,
          content: "Thêm Media thành công!",
          duration: 3,
        });
      } else {
        let fileType: string;
        let sourceType: number;

        const contentValue = values.contentValue?.trim() ?? "";

        const sourceData: {
          sourceUrl: string | null;
          url: string | null;
          frequencyHz: number | null;
        } = {
          sourceUrl: null,
          url: null,
          frequencyHz: null,
        };

        switch (contentType) {
          // Cập nhật thông tin Media dạng tệp
          case "file": {
            if (!currentMedia) {
              throw new Error("Không xác định được Media.");
            }

            fileType = currentMedia.fileType ?? "";

            if (
              !["image", "audio", "video"].includes(
                fileType.trim().toLowerCase(),
              )
            ) {
              throw new Error("Không xác định được loại tệp Media.");
            }

            sourceType = 0;
            break;
          }

          // URL Download
          case "url": {
            fileType = currentMedia
              ? (currentMedia.fileType ?? values.fileType ?? "")
              : (values.fileType ?? "");

            if (!["Image", "Audio", "Video"].includes(fileType)) {
              throw new Error("Vui lòng chọn loại Media hợp lệ.");
            }

            if (!/^https?:\/\//i.test(contentValue)) {
              throw new Error(
                "URL Download phải bắt đầu bằng http:// hoặc https://.",
              );
            }

            sourceType = 1;
            sourceData.sourceUrl = contentValue;

            break;
          }

          // Stream URL
          case "live": {
            if (!/^https?:\/\//i.test(contentValue)) {
              throw new Error(
                "Stream URL phải bắt đầu bằng http:// hoặc https://.",
              );
            }

            fileType = "LiveStream";
            sourceType = 2;
            sourceData.url = contentValue;

            break;
          }

          // Tần số
          case "frequency": {
            const frequency = Number(contentValue);

            if (!Number.isFinite(frequency) || frequency <= 0) {
              throw new Error("Tần số phải lớn hơn 0.");
            }

            fileType = "Frequency";
            sourceType = 3;
            sourceData.frequencyHz = frequency;

            break;
          }

          default:
            throw new Error("Phương thức nguồn Media không hợp lệ.");
        }

        // Kiểm tra phương thức nguồn khi cập nhật
        if (currentMedia && currentMedia.sourceType !== sourceType) {
          throw new Error("Không được thay đổi phương thức nguồn Media.");
        }

        const payload: CreateMediaRequest = {
          mediaName,
          fileType,
          sourceType,
          facilityId,
          categoryId: selectedCategory.id,
          ...sourceData,
        };

        if (currentMedia) {
          await mediaApi.update(currentMedia.id, payload);

          messageApi.success("Cập nhật Media thành công!");
        } else {
          await mediaApi.create(payload);

          messageApi.success("Thêm Media thành công!");
        }
      }

      if (mountedRef.current) {
        setCreateModalOpen(false);
        setEditingMedia(null);
        setCurrentPage(1);

        await fetchMedia();
      }
    } catch (error) {
      console.error("Lỗi khi lưu Media:", error);

      const errorMessage = getErrorMessage(
        error,
        isEdit ? "Không thể cập nhật Media." : "Không thể thêm Media.",
      );

      if (isUploading) {
        messageApi.error({
          key: uploadMessageKey,
          content: errorMessage,
          duration: 5,
        });
      } else {
        messageApi.error(errorMessage);
      }
    } finally {
      savingRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  };

  // Thêm mới Media
  const handleCreateMediaSubmit = async (values: MediaFormValues) => {
    await handleSaveMedia(values);
  };

  // Cập nhật Media
  const handleEditMediaSubmit = async (values: MediaFormValues) => {
    if (!editingMedia) return;

    await handleSaveMedia(values, editingMedia);
  };
  const handleShareMediaSubmit = async (
    media: SourceMediaItem,
    facilityIds: string[],
  ): Promise<ShareMediaResult | undefined> => {
    if (sharingRef.current) return;

    const uniqueFacilityIds = [...new Set(facilityIds)].filter(
      (id) => id.trim() !== "",
    );

    if (uniqueFacilityIds.length === 0) {
      messageApi.warning("Vui lòng chọn cơ sở cần chia sẻ.");
      return;
    }

    // Kiểm tra lại Media từ danh sách hiện tại
    const currentMedia = mediaItems.find((item) => item.id === media.id);

    if (!currentMedia) {
      messageApi.warning(
        "Media không còn tồn tại trong danh sách. Vui lòng tải lại.",
      );
      return;
    }

    if (currentMedia.status !== "approved") {
      messageApi.warning("Chỉ có thể chia sẻ Media đã được duyệt.");
      return;
    }

    if (
      !currentMedia.facilityId ||
      currentMedia.facilityId === "00000000-0000-0000-0000-000000000000"
    ) {
      messageApi.warning("Không xác định được cơ sở sở hữu Media.");
      return;
    }

    if (uniqueFacilityIds.includes(currentMedia.facilityId)) {
      messageApi.warning("Không thể chia sẻ Media đến chính cơ sở sở hữu.");
      return;
    }

    sharingRef.current = true;
    setSharing(true);

    try {
      const { successIds, failures } = await mediaApi.share(
        currentMedia.id,
        uniqueFacilityIds,
      );

      if (!mountedRef.current) return;

      // Thông báo các cơ sở chia sẻ thành công
      if (successIds.length > 0) {
        messageApi.success(
          `Đã chia sẻ "${currentMedia.title}" đến ${successIds.length} cơ sở thành công.`,
        );
      }

      // Thông báo các cơ sở chia sẻ thất bại
      if (failures.length > 0) {
        messageApi.error(
          `${failures.length} cơ sở chia sẻ thất bại. ${failures[0].message}`,
        );
      }

      // Đóng popup nếu tất cả request thành công
      if (successIds.length > 0 && failures.length === 0) {
        setSharingMedia(null);
      }

      // Đồng bộ lại dữ liệu từ Backend
      if (successIds.length > 0) {
        await fetchMedia();
      }
      return { successIds, failures };
    } catch (error) {
      console.error("Lỗi API chia sẻ Media:", error);

      if (mountedRef.current) {
        messageApi.error(getErrorMessage(error, "Không thể chia sẻ Media."));
      }
    } finally {
      sharingRef.current = false;

      if (mountedRef.current) {
        setSharing(false);
      }
    }
  };
  const handleConfirmDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    const count = deleteTargetIds.length;
    try {
      await Promise.all(deleteTargetIds.map((id) => mediaApi.delete(id)));
      messageApi.success(
        count === 1
          ? "Đã xóa file media thành công"
          : `Đã xóa ${count} file media thành công`,
      );
      fetchMedia();
      setSelectedIds((prev) =>
        prev.filter((id) => !deleteTargetIds.includes(id)),
      );
      if (previewMediaId && deleteTargetIds.includes(previewMediaId)) {
        setPreviewMediaId(null);
      }
    } catch (err: any) {
      console.error("Lỗi API xóa media:", err);
      messageApi.error(
        `Không thể xóa file media: ${err?.response?.data?.message || err?.message || "Lỗi máy chủ"}`,
      );
    }
    setDeleteTargetIds([]);
  };
  const handleReviewMedia = async (
    ids: string[],
    action: "approve" | "reject",
    reason?: string,
  ) => {
    if (reviewingRef.current) return;

    if (ids.length === 0) return;

    const selectedMedia = mediaItems.filter((item) => ids.includes(item.id));

    if (selectedMedia.length !== ids.length) {
      messageApi.warning("Danh sách Media đã thay đổi. Vui lòng chọn lại.");
      return;
    }

    // Kiểm tra lại quyền trước khi gửi API
    for (const media of selectedMedia) {
      const reviewError = getMediaReviewError(media);

      if (reviewError) {
        messageApi.warning(`${media.title}: ${reviewError}`);
        return;
      }
    }

    const trimmedReason = reason?.trim() ?? "";

    if (action === "reject" && !trimmedReason) {
      messageApi.warning("Vui lòng nhập lý do từ chối duyệt.");
      return;
    }

    reviewingRef.current = true;
    setReviewing(true);

    const actionLabel = action === "approve" ? "Phê duyệt" : "Từ chối duyệt";

    try {
      const results = await Promise.allSettled(
        selectedMedia.map((media) =>
          action === "approve"
            ? mediaApi.approve(media.id)
            : mediaApi.reject(media.id, {
                rejectionReason: trimmedReason,
              }),
        ),
      );

      const successIds: string[] = [];

      const failedItems: {
        id: string;
        title: string;
        error: string;
      }[] = [];

      results.forEach((result, index) => {
        const media = selectedMedia[index];

        if (result.status === "fulfilled") {
          successIds.push(media.id);
        } else {
          failedItems.push({
            id: media.id,
            title: media.title,
            error: getErrorMessage(result.reason, `${actionLabel} thất bại.`),
          });
        }
      });

      if (!mountedRef.current) return;

      // Thông báo kết quả thành công
      if (successIds.length > 0) {
        messageApi.success(
          `${actionLabel} thành công ${successIds.length} Media.`,
        );
      }

      // Thông báo các Media xử lý thất bại
      if (failedItems.length > 0) {
        messageApi.error(
          `${failedItems.length} Media xử lý thất bại. ${failedItems[0].title}: ${failedItems[0].error}`,
        );
      }

      // Bỏ chọn những Media đã xử lý thành công
      setSelectedIds((prev) => prev.filter((id) => !successIds.includes(id)));

      // Đóng modal
      setApproveModalOpen(false);
      setRejectModalOpen(false);

      setApprovalTargetIds([]);
      setRejectionTargetIds([]);

      // Luôn tải lại danh sách để đồng bộ Backend
      await fetchMedia();
    } catch (error) {
      if (mountedRef.current) {
        messageApi.error(
          getErrorMessage(
            error,
            `Không thể ${actionLabel.toLowerCase()} Media.`,
          ),
        );
      }
    } finally {
      reviewingRef.current = false;

      if (mountedRef.current) {
        setReviewing(false);
      }
    }
  };

  // Xác nhận phê duyệt
  const handleConfirmApprove = async () => {
    await handleReviewMedia(approvalTargetIds, "approve");
  };

  // Xác nhận từ chối duyệt
  const handleConfirmReject = async (reason: string) => {
    await handleReviewMedia(rejectionTargetIds, "reject", reason);
  };

  const handleApproveSingle = (media: SourceMediaItem) => {
    if (reviewingRef.current) return;

    const reviewError = getMediaReviewError(media);

    if (reviewError) {
      messageApi.warning(reviewError);
      return;
    }

    setApprovalTargetIds([media.id]);
    setApproveModalOpen(true);
  };

  const handleRejectSingle = (media: SourceMediaItem) => {
    if (reviewingRef.current) return;

    const reviewError = getMediaReviewError(media);

    if (reviewError) {
      messageApi.warning(reviewError);
      return;
    }

    setRejectionTargetIds([media.id]);
    setRejectModalOpen(true);
  };

  const handleDeleteSingle = (media: SourceMediaItem) => {
    setDeleteTargetIds([media.id]);
  };
  const isSingleDelete = deleteTargetIds.length === 1;
  return (
    <div className="source-media-page">
      {contextHolder}
      <SourceNavigationTabs />
      <div className="source-media-page__body">
        <section className="source-media-panel">
          <div className="source-media-panel__header">
            <h2 className="source-media-panel__title">
              Danh sách Media cơ sở đang quản lý
            </h2>
            <div className="source-media-panel__header-actions">
              <AppIconButton
                icon={<RefreshCw size={20} />}
                tooltip="Làm mới danh sách"
                size={34}
                iconSize={20}
                className="source-media-panel__refresh"
                onClick={handleResetFilters}
              />
            </div>
          </div>

          <div className="source-media-panel__filters">
            <AppFilter showActions={false} gap={12}>
              <AppFilterField width={175}>
                <Form.Item label="Lĩnh vực">
                  <AppSelect
                    width="100%"
                    value={category}
                    options={categoryOptions}
                    onChange={(value) => {
                      setCategory(String(value));
                      setCurrentPage(1);
                    }}
                  />
                </Form.Item>
              </AppFilterField>
              <AppFilterField width={155}>
                <Form.Item label="Loại media">
                  <AppSelect
                    width="100%"
                    value={mediaType}
                    options={MEDIA_TYPE_OPTIONS}
                    onChange={(value) => {
                      setMediaType(String(value));
                      setCurrentPage(1);
                    }}
                  />
                </Form.Item>
              </AppFilterField>
              <AppFilterField width={165}>
                <Form.Item label="Trạng thái">
                  <AppSelect
                    width="100%"
                    value={approvalStatus}
                    options={APPROVAL_STATUS_OPTIONS}
                    onChange={(value) => {
                      setApprovalStatus(String(value));
                      setCurrentPage(1);
                    }}
                  />
                </Form.Item>
              </AppFilterField>
              <AppFilterField width={310}>
                <Form.Item label="Ngày tạo">
                  <AppDateRangePicker
                    width="100%"
                    value={dateRange}
                    startPlaceholder="Từ ngày"
                    endPlaceholder="Đến ngày"
                    onChange={(dates) => {
                      setDateRange(dates);
                      setCurrentPage(1);
                    }}
                  />
                </Form.Item>
              </AppFilterField>
              <AppFilterField
                width={250}
                className="source-media-panel__search-field">
                <Form.Item label="Từ khóa">
                  <AppSearch
                    width="100%"
                    placeholder="Tên kênh/ URL/ Tần số"
                    value={keyword}
                    onChange={(value) => {
                      setKeyword(value);
                      setCurrentPage(1);
                    }}
                  />
                </Form.Item>
              </AppFilterField>
            </AppFilter>
          </div>
          {loading ? (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                minHeight: 320,
                width: "100%",
              }}>
              <Spin size="large" tip="Đang tải danh sách Media..." />
            </div>
          ) : paginatedMedia.length > 0 ? (
            <div
              className={[
                "source-media-grid",
                previewMedia ? "source-media-grid--with-preview" : "",
              ]
                .filter(Boolean)
                .join(" ")}>
              {paginatedMedia.map((media) => (
                <MediaCard
                  key={media.id}
                  media={media}
                  selected={selectedIds.includes(media.id)}
                  menuVariant="detail"
                  onSelect={handleToggleSelect}
                  onPreview={(item) => setPreviewMediaId(item.id)}
                  onView={handleOpenDetail}
                  onEdit={(item) => setEditingMedia(item)}
                  onApprove={handleApproveSingle}
                  onReject={handleRejectSingle}
                  onShare={handleOpenShareMedia}
                  onDownload={handleDownloadMedia}
                  onDelete={handleDeleteSingle}
                />
              ))}
            </div>
          ) : (
            <div className="source-media-panel__empty">
              Không tìm thấy Media phù hợp với điều kiện lọc.
            </div>
          )}
          <div className="source-media-panel__pagination">
            <AppPagination
              current={safePage}
              pageSize={PAGE_SIZE}
              total={filteredMedia.length}
              onChange={(page) => setCurrentPage(page)}
            />
          </div>
        </section>
        {previewMedia && (
          <MediaPreview
            key={previewMedia.id}
            media={previewMedia}
            onClose={() => setPreviewMediaId(null)}
          />
        )}
      </div>
      <MediaFormModal
        open={createModalOpen}
        mode="create"
        categories={categoryList}
        loading={saving}
        onCancel={() => {
          if (!savingRef.current) {
            setCreateModalOpen(false);
          }
        }}
        onSubmit={handleCreateMediaSubmit}
      />

      <MediaFormModal
        open={editingMedia !== null}
        mode="edit"
        initialValues={editingMedia}
        categories={categoryList}
        loading={saving}
        onCancel={() => {
          if (!savingRef.current) {
            setEditingMedia(null);
          }
        }}
        onSubmit={handleEditMediaSubmit}
      />
      <SourceMediaShareModal
        media={sharingMedia}
        loading={sharing}
        onCancel={() => {
          if (!sharingRef.current) {
            setSharingMedia(null);
          }
        }}
        onShare={handleShareMediaSubmit}
      />
      <AppConfirmModal
        open={deleteTargetIds.length > 0}
        type="delete"
        title={
          isSingleDelete ? "Xác nhận xóa nguồn tin" : "Xác nhận xóa file media"
        }
        description={
          isSingleDelete
            ? "Nguồn tin này sẽ bị xóa khỏi hệ thống và không thể khôi phục."
            : "Các media file được chọn sẽ bị xóa khỏi hệ thống và không thể khôi phục."
        }
        confirmText="Tiếp tục"
        cancelText="Hủy"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTargetIds([])}
      />
      <AppConfirmModal
        open={approveModalOpen}
        type="success"
        title="Xác nhận duyệt media file"
        description="Media file bạn chọn sẽ được phê duyệt."
        confirmText={reviewing ? "Đang xử lý..." : "Tiếp tục"}
        cancelText="Hủy"
        onConfirm={handleConfirmApprove}
        onCancel={() => {
          if (!reviewingRef.current) {
            setApproveModalOpen(false);
            setApprovalTargetIds([]);
          }
        }}
      />
      <MediaRejectModal
        open={rejectModalOpen}
        loading={reviewing}
        onCancel={() => {
          if (!reviewingRef.current) {
            setRejectModalOpen(false);
            setRejectionTargetIds([]);
          }
        }}
        onConfirm={handleConfirmReject}
      />
    </div>
  );
}
export default SourceMediaPage;
