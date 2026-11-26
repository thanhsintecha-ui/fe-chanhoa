import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Alert, Spin, message } from "antd";
import { Download, Trash2 } from "lucide-react";

import mediaApi from "../../../../api/mediaApi";
import type { MediaApiItem } from "../../../../api/mediaApi";
import mediaCategoryApi from "../../../../api/mediaCategoryApi";

import AppTabs from "../../../../components/common/AppTabs";
import { useActionPanel } from "../../../../contexts/ActionPanelContext";
import type { AppActionPanelItem } from "../../../../components/common/AppActionPanel";

import MediaOverview from "../../../../components/media/MediaOverview/MediaOverview";
import MediaBroadcastList from "../../../../components/media/MediaBroadcastList/MediaBroadcastList";
import MediaSharedFacilities from "../../../../components/media/MediaSharedFacilities/MediaSharedFacilities";

import { downloadMedia } from "../../../../utils/downloadMedia";

import "./FacilityMediaDetail.css";

type DetailTab = "broadcasts" | "shared";

const tabItems = [
  { key: "broadcasts", label: "Danh sách bản tin sử dụng" },
  { key: "shared", label: "Danh sách cơ sở được chia sẻ" },
];

function FacilityMediaDetail() {
  const { mediaId } = useParams<{ mediaId: string }>();
  const { setActions } = useActionPanel();

  const [media, setMedia] = useState<MediaApiItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<DetailTab>("broadcasts");
  const [downloading, setDownloading] = useState(false);
  const [categoryName, setCategoryName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMedia() {
      if (!mediaId) {
        setError("Không tìm thấy mã Media.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setMedia(null);
      setCategoryName(null);
      setActiveTab("broadcasts");

      try {
        const result = await mediaApi.getById(mediaId);

        if (cancelled) return;

        setMedia(result);

        if (result.categoryId) {
          try {
            const category = await mediaCategoryApi.getById(result.categoryId);

            if (!cancelled) {
              setCategoryName(category.categoryName);
            }
          } catch (categoryError) {
            console.error("Lỗi lấy lĩnh vực Media:", categoryError);
          }
        }
      } catch (err) {
        console.error("Lỗi lấy thông tin Media:", err);

        if (!cancelled) {
          setError("Không thể tải thông tin Media.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadMedia();

    return () => {
      cancelled = true;
    };
  }, [mediaId]);

  const handleDownload = useCallback(async () => {
    if (!media || downloading) return;

    const messageKey = `download-media-${media.id}`;

    setDownloading(true);

    try {
      if (media.sourceType === 0) {
        message.loading({
          content: "Đang tải tệp Media...",
          key: messageKey,
          duration: 0,
        });
      }

      await downloadMedia({
        id: media.id,
        name: media.mediaName,
        fileName: media.fileName,
        sourceType: media.sourceType,
        sourceUrl: media.sourceUrl,
        url: media.url,
      });

      if (media.sourceType === 0) {
        message.success({
          content: "Đã chuyển tệp Media đến trình duyệt.",
          key: messageKey,
          duration: 3,
        });
      }
    } catch (error) {
      console.error("Lỗi tải Media:", error);

      message.error({
        content:
          error instanceof Error ? error.message : "Không thể tải xuống Media.",
        key: messageKey,
        duration: 3,
      });
    } finally {
      setDownloading(false);
    }
  }, [media, downloading]);

  const handleDelete = useCallback(() => {
    message.info("Chức năng xóa Media đang chờ API Backend.");
  }, []);

  const actions = useMemo<AppActionPanelItem[]>(() => {
    if (!media || loading || error) {
      return [];
    }

    return [
      {
        key: "delete",
        icon: <Trash2 />,
        tooltip: "Xóa Media",
        danger: true,
        onClick: handleDelete,
      },
      {
        key: "download",
        icon: <Download />,
        tooltip: "Tải xuống Media",
        onClick: handleDownload,
      },
    ];
  }, [media, loading, error, handleDelete, handleDownload]);

  useEffect(() => {
    setActions(actions);

    return () => {
      setActions([]);
    };
  }, [actions, setActions]);

  if (loading) {
    return (
      <div className="facility-media-detail__state">
        <Spin size="large" />
        <span>Đang tải thông tin Media...</span>
      </div>
    );
  }

  if (error || !media) {
    return (
      <Alert type="error" showIcon message={error || "Không tìm thấy Media."} />
    );
  }

  return (
    <div className="facility-media-detail">
      <div className="facility-media-detail__top">
        <MediaOverview media={media} categoryName={categoryName} />
      </div>

      <section className="facility-media-detail__content">
        <AppTabs
          items={tabItems}
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as DetailTab)}
          ariaLabel="Thông tin liên quan đến Media"
        />

        <div className="facility-media-detail__tab-content">
          {activeTab === "broadcasts" ? (
            <>
              <Alert
                type="info"
                showIcon
                message="Chưa tích hợp dữ liệu bản tin sử dụng Media."
              />

              <MediaBroadcastList mediaId={media.id} data={[]} />
            </>
          ) : (
            <>
              <Alert
                type="info"
                showIcon
                message="Chưa tích hợp dữ liệu theo dõi chia sẻ Media."
              />

              <MediaSharedFacilities mediaId={media.id} data={[]} />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export default FacilityMediaDetail;
