import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Empty, message, Spin } from "antd";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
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
import { broadcastApi } from "../../../api/broadcastApi";
import { mapMediaApiItemToSourceMediaItem } from "./utils/mediaMapper";
import type { SourceMediaItem } from "./types/sourceMedia.types";
import "./SourceMediaDetailPage.css";

const TABS: AppTabItem[] = [
  { key: "broadcasts", label: "Danh sách bản tin sử dụng" },
  { key: "shared-facilities", label: "Danh sách cơ sở được chia sẻ" },
];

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
  const [broadcastData, setBroadcastData] = useState<BroadcastItem[]>([]);

  const [activeTab, setActiveTab] = useState("broadcasts");
  const [compact, setCompact] = useState(false);
  const [deleteMediaOpen, setDeleteMediaOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    type: "cancel" | "delete";
    ids: string[];
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Nạp chi tiết media từ API
  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);

    const loadData = async () => {
      let currentMediaName = "";
      try {
        const item = await mediaApi.getById(id);
        if (isMounted && item) {
          currentMediaName = item.mediaName;
          setMedia(mapMediaApiItemToSourceMediaItem(item));
        }
      } catch (err) {
        console.warn("Không thể tải chi tiết media từ API:", err);
        if (isMounted) {
          setMedia(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }

      // Nạp danh sách bản tin liên quan
      try {
        const broadcastRes = await broadcastApi.getList({ pageIndex: 1, pageSize: 100 });
        if (isMounted && broadcastRes?.items) {
          const matched = broadcastRes.items
            .filter((b) => b.description?.includes(id) || (currentMediaName && b.broadcastName?.includes(currentMediaName)))
            .map((b) => ({
              id: b.id,
              name: b.broadcastName,
              type: (b.isPriority ? "Tin ưu tiên" : "Tin thường") as
                | "Tin ưu tiên"
                | "Tin thường",
              approvalStatus: b.status,
              playStatus: b.status,
              startDate: b.createdAt ? b.createdAt.substring(0, 10) : null,
              endDate: null,
              broadcastTime: "-",
              location: b.facilityName || "-",
            }));
          setBroadcastData(matched);
        }
      } catch (err) {
        console.warn("Không thể tải bản tin liên quan:", err);
        if (isMounted) {
          setBroadcastData([]);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const sharedData = useMemo<SharedFacility[]>(() => {
    if (!media || !media.sharedArea || media.sharedArea === "Chưa chia sẻ" || media.sharedArea === "Toàn hệ thống") {
      return [];
    }
    const names = media.sharedArea.split(",").map((s) => s.trim()).filter(Boolean);
    return names.map((name, index) => ({
      id: `shared-${index}`,
      facilityName: name,
      sharedAt: media.createdAt ? media.createdAt.substring(0, 10) : "-",
      status: "Đã tiếp nhận",
    }));
  }, [media]);

  const overview = useMemo<MediaOverviewDisplay | null>(() => {
    if (!media) return null;

    return {
      name: media.fileName,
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
        key: "delete-media-detail",
        icon: <Trash2 />,
        tooltip: "Xóa file media",
        danger: true,
        onClick: openDeleteMedia,
      },
    ]);
    return () => setActions([]);
  }, [media, openDeleteMedia, setActions]);

  useEffect(() => {
    setActiveTab("broadcasts");
    setCompact(false);
    setPendingAction(null);
  }, [id]);

  useEffect(() => {
    const scrollParent = rootRef.current?.closest(
      ".app-content",
    ) as HTMLElement | null;
    if (!scrollParent) return;
    const onScroll = () => setCompact(scrollParent.scrollTop > 100);
    scrollParent.addEventListener("scroll", onScroll, { passive: true });
    return () => scrollParent.removeEventListener("scroll", onScroll);
  }, [id]);

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: 400 }}>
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
      messageApi.error(`Không thể xóa media: ${err?.response?.data?.message || err?.message || "Lỗi máy chủ"}`);
    }
    setDeleteMediaOpen(false);
  };

  const confirmBroadcastAction = async () => {
    if (!pendingAction) return;
    const { ids, type } = pendingAction;
    try {
      if (type === "cancel") {
        await Promise.all(ids.map((bid) => broadcastApi.cancel(bid, {})));
        messageApi.success(`Đã hủy ${ids.length} bản tin thành công`);
      } else {
        await Promise.all(ids.map((bid) => broadcastApi.delete(bid)));
        messageApi.success(`Đã xóa ${ids.length} bản tin thành công`);
      }
      setBroadcastData((prev) => prev.filter((item) => !ids.includes(item.id)));
    } catch (err: any) {
      console.error("Lỗi thao tác bản tin:", err);
      messageApi.error(`Không thể thao tác bản tin: ${err?.response?.data?.message || err?.message || "Lỗi máy chủ"}`);
    }
    setPendingAction(null);
  };

  return (
    <div
      ref={rootRef}
      className="source-media-detail source-media-detail--shared">
      {contextHolder}
      <section
        className={`source-media-detail__overview ${compact ? "source-media-detail__overview--compact" : ""}`}>
        <MediaOverview media={overview} />
        <AppIconButton
          icon={compact ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          onClick={() => setCompact((value) => !value)}
          tooltip={compact ? "Mở rộng thông tin" : "Thu gọn thông tin"}
        />
      </section>

      <section className="source-media-detail__bottom">
        <AppTabs items={TABS} activeKey={activeTab} onChange={setActiveTab} />
        {activeTab === "broadcasts" ? (
          <MediaBroadcastList
            key={`broadcasts-${media.id}`}
            mediaId={media.id}
            data={broadcastData}
            onCancelSelected={(ids) =>
              setPendingAction({ type: "cancel", ids })
            }
            onDeleteSelected={(ids) =>
              setPendingAction({ type: "delete", ids })
            }
            onEdit={(item) =>
              messageApi.info(`Chỉnh sửa bản tin: ${item.name}`)
            }
            onView={(item) => messageApi.info(`Chi tiết bản tin: ${item.name}`)}
          />
        ) : (
          <MediaSharedFacilities
            key={`facilities-${media.id}`}
            mediaId={media.id}
            data={sharedData}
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
      <AppConfirmModal
        open={pendingAction !== null}
        type={pendingAction?.type === "cancel" ? "restart" : "delete"}
        title={
          pendingAction?.type === "cancel"
            ? "Xác nhận hủy bản tin"
            : "Xác nhận xóa bản tin"
        }
        description={`Bạn có chắc chắn muốn ${pendingAction?.type === "cancel" ? "hủy" : "xóa"} ${pendingAction?.ids.length ?? 0} bản tin đã chọn?`}
        confirmText="Xác nhận"
        cancelText="Hủy"
        onConfirm={confirmBroadcastAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}

export default SourceMediaDetailPage;
