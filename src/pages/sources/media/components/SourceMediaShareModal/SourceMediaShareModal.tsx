import { useEffect, useMemo, useState } from "react";
import { Checkbox } from "antd";
import { ChevronDown, ChevronUp } from "lucide-react";

import AppButton from "../../../../../components/common/AppButton";
import AppModal from "../../../../../components/common/AppModal";
import { useFacility } from "../../../../../contexts/FacilityContext";
import type { SourceMediaItem } from "../../types/sourceMedia.types";
import { findFacilityById } from "../../../../facilities/utils/facility.utils";
import AppHlsPlayer from "../../../../../components/common/AppHlsPlayer";
import useMediaStream from "../../../../../hook/useMediaStream";
import type { ShareMediaResult } from "../../../../../api/mediaApi";

import "./SourceMediaShareModal.css";

interface ShareFacilityOption {
  id: string;
  name: string;
}

interface SourceMediaShareModalProps {
  media: SourceMediaItem | null;
  onCancel: () => void;
  loading?: boolean;
  onShare: (
    media: SourceMediaItem,
    facilityIds: string[],
  ) => Promise<ShareMediaResult | undefined>;
}
function getFormatLabel(media: SourceMediaItem): string {
  if (media.sourceType === 2) {
    return "Live Stream";
  }

  if (media.sourceType === 3) {
    return "Tần số";
  }

  const typeLabel =
    media.type === "audio"
      ? "Âm thanh"
      : media.type === "image"
        ? "Hình ảnh"
        : "Video";

  const fileName = media.fileName || "";

  const extension = fileName.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toUpperCase();

  return extension ? `${typeLabel} - ${extension}` : typeLabel;
}

function SourceMediaShareModal({
  media,
  loading = false,
  onCancel,
  onShare,
}: SourceMediaShareModalProps) {
  const {
    facilities,
    loading: facilitiesLoading,
    error: facilitiesError,
  } = useFacility();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [successfulIds, setSuccessfulIds] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(true);
  const isFrequency = media?.sourceType === 3;
  const isLive = media?.sourceType === 2;
  const isFile = media?.sourceType === 0;

  const isImage = !isFrequency && !isLive && media?.type === "image";

  const isAudio = !isFrequency && !isLive && media?.type === "audio";

  const isVideo = !isFrequency && (isLive || media?.type === "video");

  const {
    url: streamUrl,
    loading: streamLoading,
    error: streamError,
  } = useMediaStream(media?.id, Boolean(media && isFile && isImage));

  const hlsPlaybackUrl = media?.hlsPlaybackUrl || "";

  const isHlsMedia = isFile && (isAudio || isVideo);

  const canPlayHls =
    isHlsMedia &&
    media?.status === "approved" &&
    media?.hlsProcessingStatus === "Ready" &&
    Boolean(hlsPlaybackUrl);

  const previewUrl = isFile ? streamUrl : media?.sourceUrl || media?.url || "";

  const [previewError, setPreviewError] = useState(false);
  const facilityOptions = useMemo<ShareFacilityOption[]>(() => {
    if (!media?.facilityId) return [];

    const ownerFacility = findFacilityById(facilities, media.facilityId);

    if (!ownerFacility || !ownerFacility.isActive) {
      return [];
    }

    return (ownerFacility.children ?? [])
      .filter(
        (facility) =>
          facility.isActive &&
          facility.parentId === ownerFacility.id &&
          facility.organizationId === ownerFacility.organizationId,
      )
      .map((facility) => ({
        id: facility.id,
        name: facility.facilityName,
      }));
  }, [facilities, media?.facilityId]);
  useEffect(() => {
    setSelectedIds([]);
    setSuccessfulIds([]);
    setExpanded(true);
    setPreviewError(false);
  }, [media]);
  let previewMessage = "Không có nội dung xem trước.";

  if (isFrequency) {
    previewMessage = "Nguồn phát theo tần số.";
  } else if (streamLoading) {
    previewMessage = "Đang tải nội dung Media...";
  } else if (streamError) {
    previewMessage = streamError;
  } else if (previewError) {
    previewMessage = "Không thể phát nội dung Media.";
  } else if (isHlsMedia) {
    switch (media?.hlsProcessingStatus) {
      case "Pending":
        previewMessage = "Đang chờ chuyển đổi nội dung...";
        break;

      case "Processing":
        previewMessage = "Đang chuyển đổi nội dung...";
        break;

      case "Failed":
        previewMessage = "Chuyển đổi nội dung thất bại.";
        break;

      default:
        previewMessage = "Nội dung HLS chưa sẵn sàng.";
    }
  }
  const handleToggleFacility = (id: string, checked: boolean) => {
    if (loading || successfulIds.includes(id)) return;

    if (!facilityOptions.some((facility) => facility.id === id)) {
      return;
    }

    setSelectedIds((prev) =>
      checked
        ? [...new Set([...prev, id])]
        : prev.filter((item) => item !== id),
    );
  };
  const handleConfirmShare = async () => {
    if (!media || loading || facilitiesLoading || facilitiesError) {
      return;
    }

    const validIds = selectedIds.filter(
      (id) =>
        !successfulIds.includes(id) &&
        facilityOptions.some((facility) => facility.id === id),
    );

    if (validIds.length === 0) return;

    const result = await onShare(media, validIds);

    if (!result) return;

    const { successIds } = result;

    setSuccessfulIds((prev) => [...new Set([...prev, ...successIds])]);

    setSelectedIds((prev) => prev.filter((id) => !successIds.includes(id)));
  };

  return (
    <AppModal
      open={Boolean(media)}
      onCancel={() => {
        if (!loading) onCancel();
      }}
      closable={!loading}
      keyboard={!loading}
      maskClosable={false}
      title="Chia sẻ nguồn thông tin"
      width={780}
      footer={null}
      destroyOnHidden
      className="source-media-share-modal">
      {media && (
        <>
          <div className="source-media-share-modal__layout">
            <section className="source-media-share-modal__left">
              <h3 className="source-media-share-modal__section-title">
                Chọn cơ sở để chia sẻ
              </h3>

              <div className="source-media-share-modal__tree">
                <button
                  type="button"
                  className="source-media-share-modal__tree-header"
                  aria-expanded={expanded}
                  disabled={loading}
                  onClick={() => setExpanded((prev) => !prev)}>
                  <span className="source-media-share-modal__tree-root">
                    <span className="source-media-share-modal__root-badge">
                      {expanded ? "−" : "+"}
                    </span>
                    <span>Hệ thống cơ sở</span>
                  </span>

                  {expanded ? (
                    <ChevronUp size={18} />
                  ) : (
                    <ChevronDown size={18} />
                  )}
                </button>

                {expanded && (
                  <div className="source-media-share-modal__tree-list">
                    {(facilitiesLoading ||
                      facilitiesError ||
                      facilityOptions.length === 0) && (
                      <div
                        style={{
                          padding: "16px",
                          color: "#7a7a7a",
                          fontSize: 13,
                          textAlign: "center",
                        }}>
                        {facilitiesLoading
                          ? "Đang tải danh sách cơ sở..."
                          : facilitiesError
                            ? "Không thể tải danh sách cơ sở."
                            : "Không có cơ sở con phù hợp để chia sẻ."}
                      </div>
                    )}
                    {facilityOptions.map((facility) => {
                      const checked = selectedIds.includes(facility.id);
                      const isShared = successfulIds.includes(facility.id);
                      return (
                        <label
                          key={facility.id}
                          className={[
                            "source-media-share-modal__tree-item",
                            checked ? "is-selected" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}>
                          <Checkbox
                            checked={checked}
                            disabled={
                              loading ||
                              facilitiesLoading ||
                              Boolean(facilitiesError) ||
                              isShared
                            }
                            onChange={(event) =>
                              handleToggleFacility(
                                facility.id,
                                event.target.checked,
                              )
                            }
                          />
                          <span>
                            {facility.name}
                            {isShared && " (Đã chia sẻ)"}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <section className="source-media-share-modal__right">
              <h3 className="source-media-share-modal__section-title">
                Thông tin file media:
              </h3>

              <div className="source-media-share-modal__info-grid">
                <div className="source-media-share-modal__info-field">
                  <span className="source-media-share-modal__info-label">
                    Tên file media:
                  </span>
                  <span className="source-media-share-modal__info-value">
                    {media.title}
                  </span>
                </div>

                <div className="source-media-share-modal__info-field">
                  <span className="source-media-share-modal__info-label">
                    Định dạng file - Loại file:
                  </span>
                  <span className="source-media-share-modal__info-value">
                    {getFormatLabel(media)}
                  </span>
                </div>

                <div className="source-media-share-modal__info-field">
                  <span className="source-media-share-modal__info-label">
                    Lĩnh vực:
                  </span>
                  <span className="source-media-share-modal__info-value">
                    {media.category}
                  </span>
                </div>

                <div className="source-media-share-modal__info-field">
                  <span className="source-media-share-modal__info-label">
                    Thời lượng phát:
                  </span>
                  <span className="source-media-share-modal__info-value">
                    {media.duration}
                  </span>
                </div>
              </div>
              <div className="source-media-share-modal__player">
                {canPlayHls ? (
                  <AppHlsPlayer
                    key={`${media.id}-${hlsPlaybackUrl}`}
                    src={hlsPlaybackUrl}
                    type={isAudio ? "audio" : "video"}
                  />
                ) : !previewError && isImage && previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={media.title}
                    className="source-media-share-modal__preview-image"
                    onError={() => setPreviewError(true)}
                  />
                ) : !previewError && !isFile && isVideo && previewUrl ? (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="source-media-share-modal__preview-video"
                    onError={() => setPreviewError(true)}
                  />
                ) : !previewError && !isFile && isAudio && previewUrl ? (
                  <audio
                    src={previewUrl}
                    controls
                    preload="metadata"
                    className="source-media-share-modal__preview-audio"
                    onError={() => setPreviewError(true)}
                  />
                ) : (
                  <div className="source-media-share-modal__preview-placeholder">
                    {previewMessage}
                  </div>
                )}
              </div>

              <div className="source-media-share-modal__actions">
                <AppButton
                  variant="outline"
                  width={120}
                  height={40}
                  disabled={loading}
                  onClick={onCancel}>
                  Hủy
                </AppButton>

                <AppButton
                  variant="primary"
                  width={120}
                  height={40}
                  loading={loading}
                  disabled={
                    loading ||
                    facilitiesLoading ||
                    Boolean(facilitiesError) ||
                    !selectedIds.some((id) =>
                      facilityOptions.some((facility) => facility.id === id),
                    )
                  }
                  onClick={handleConfirmShare}>
                  Chia sẻ
                </AppButton>
              </div>
            </section>
          </div>
        </>
      )}
    </AppModal>
  );
}

export default SourceMediaShareModal;
