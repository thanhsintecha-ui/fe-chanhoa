import { useCallback, useEffect, useMemo, useState } from "react";
import { Empty, message, Spin } from "antd";
import { Undo2, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import AppConfirmModal from "../../../components/common/AppConfirmModal";
import AppIconButton from "../../../components/common/AppIconButton";
import AppTabs from "../../../components/common/AppTabs";
import type { AppTabItem } from "../../../components/common/AppTabs";
import MediaOverview from "../../../components/media/MediaOverview/MediaOverview";
import type { MediaOverviewDisplay } from "../../../components/media/MediaOverview/MediaOverview";
import MediaBroadcastList from "../../../components/media/MediaBroadcastList/MediaBroadcastList";
import type { BroadcastItem } from "../../../components/media/MediaBroadcastList/MediaBroadcastList";
import MediaSharedFacilities from "../../../components/media/MediaSharedFacilities/MediaSharedFacilities";
import type { SharedFacility } from "../../../components/media/MediaSharedFacilities/MediaSharedFacilities";
import { ROUTES } from "../../../constants/route.constants";
import { useActionPanel } from "../../../contexts/ActionPanelContext";
import mediaApi from "../../../api/mediaApi";
import mediaCategoryApi from "../../../api/mediaCategoryApi";
import { broadcastApi } from "../../../api/broadcastApi";
import { mapMediaApiItemToSourceMediaItem } from "./utils/mediaMapper";
import type { SourceMediaItem } from "./types/sourceMedia.types";
import "./SourceMediaDetailPage.css";

const TABS: AppTabItem[] = [
  { key: "broadcasts", label: "Danh sách bản tin sử dụng" },
  { key: "shared-facilities", label: "Danh sách cơ sở được chia sẻ" },
];
// TODO: Kết nối API khi Backend hỗ trợ
const EMPTY_BROADCASTS: BroadcastItem[] = [];
const EMPTY_SHARED_FACILITIES: SharedFacility[] = [];

const approvalLabels: Record<string, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối duyệt",
};

function SourceMediaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { setActions } = useActionPanel();
  const [messageApi, contextHolder] = message.useMessage();

  const [loading, setLoading] = useState(true);
  const [media, setMedia] = useState<SourceMediaItem | null>(null);

  const [activeTab, setActiveTab] = useState("broadcasts");

  const [deleteMediaOpen, setDeleteMediaOpen] = useState(false);

  // Nạp chi tiết media từ API
  useEffect(() => {
    if (!id) {
      setMedia(null);
      setLoading(false);
      return;
    }

    let isMounted = true;

    setLoading(true);
    setMedia(null);

    const loadData = async () => {
      try {
        const [item, categories] = await Promise.all([
          mediaApi.getById(id),
          mediaCategoryApi.getAll(),
        ]);

        const categoryMap: Record<string, string> = {};

        categories.forEach((category) => {
          categoryMap[category.id] = category.categoryName;
        });

        if (isMounted) {
          setMedia(mapMediaApiItemToSourceMediaItem(item, categoryMap));
        }
      } catch (error) {
        console.error("Không thể tải chi tiết Media:", error);

        if (isMounted) {
          setMedia(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const overview = useMemo<MediaOverviewDisplay | null>(() => {
    if (!media) return null;

    return {
      name: media.title,
      url: media.url || media.sourceUrl || media.thumbnail,
      fileType: media.type,
      durationLabel: media.duration,
      sizeLabel: media.detailSizeLabel,

      approvalStatus: approvalLabels[media.status] ?? media.status,

      resolutions: media.resolutions.map((item) => item.label),

      category: media.category,
      attachmentOrLink: media.attachmentOrLink,
      approvedBy: media.approvedBy,
      createdBy: media.createdBy,
      createdAt: media.createdAt,
      sharedArea: media.sharedArea,
    };
  }, [media]);

  const openDeleteMedia = useCallback(() => setDeleteMediaOpen(true), []);
  useEffect(() => {
    if (!media) {
      setActions([]);
      return;
    }

    setActions([
      {
        key: "back-media-detail",
        icon: <Undo2 />,
        tooltip: "Quay lại",
        onClick: () => navigate(ROUTES.SOURCE_MEDIA),
      },
      {
        key: "delete-media-detail",
        icon: <Trash2 />,
        tooltip: "Xóa file media",
        danger: true,
        onClick: openDeleteMedia,
      },
    ]);

    return () => setActions([]);
  }, [media, navigate, openDeleteMedia, setActions]);

  useEffect(() => {
    setActiveTab("broadcasts");
  }, [id]);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: 400,
        }}>
        <Spin size="large" tip="Đang tải chi tiết media..." />
      </div>
    );
  }

  if (!media || !overview || !id) {
    return (
      <div className="source-media-detail source-media-detail--empty">
        <Empty description="Không tìm thấy thông tin file media" />
        <button type="button" onClick={() => navigate(ROUTES.SOURCE_MEDIA)}>
          Quay lại danh sách
        </button>
      </div>
    );
  }

  const confirmDeleteMedia = async () => {
    if (!media) return;
    try {
      await mediaApi.delete(media.id);
      messageApi.success("Đã xóa file media thành công");
      navigate(ROUTES.SOURCE_MEDIA);
    } catch (err: any) {
      console.error("Lỗi khi xóa media:", err);
      messageApi.error(
        `Không thể xóa media: ${err?.response?.data?.message || err?.message || "Lỗi máy chủ"}`,
      );
    }
    setDeleteMediaOpen(false);
  };

  return (
    <div className="source-media-detail source-media-detail--shared">
      {contextHolder}

      <section className="source-media-detail__overview">
        <MediaOverview media={overview} />
      </section>

      <section className="source-media-detail__bottom">
        <AppTabs items={TABS} activeKey={activeTab} onChange={setActiveTab} />

        {activeTab === "broadcasts" ? (
          <MediaBroadcastList
            key={`broadcasts-${media.id}`}
            mediaId={media.id}
            data={EMPTY_BROADCASTS}
          />
        ) : (
          <MediaSharedFacilities
            key={`facilities-${media.id}`}
            mediaId={media.id}
            data={EMPTY_SHARED_FACILITIES}
          />
        )}
      </section>

      <AppConfirmModal
        open={deleteMediaOpen}
        type="delete"
        title="Xác nhận xóa nguồn tin"
        description="Bạn có chắc chắn muốn xóa file media này khỏi hệ thống? Thao tác này không thể hoàn tác."
        confirmText="Xác nhận"
        cancelText="Hủy"
        onConfirm={confirmDeleteMedia}
        onCancel={() => setDeleteMediaOpen(false)}
      />
    </div>
  );
}

export default SourceMediaDetailPage;
