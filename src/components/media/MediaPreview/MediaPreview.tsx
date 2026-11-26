import { useState } from "react";
import { Play, X } from "lucide-react";

import type { MediaItem } from "../../../types/media.types";
import useMediaStream from "../../../hook/useMediaStream";
import AppHlsPlayer from "../../common/AppHlsPlayer";

import "./MediaPreview.css";

export interface MediaPreviewItem extends MediaItem {
  durationSeconds?: number | null;
  contentValue?: string | null;
  fileName?: string | null;

  sourceType?: number;
  contentType?: "file" | "url" | "live" | "frequency";

  approvedBy?: string | null;
  approvedByName?: string | null;

  hlsProcessingStatus?: string | null;
  hlsPlaybackUrl?: string | null;

  sharedLocations?: string | null;
  sharedFacilityNames?: string[] | null;
}
interface MediaPreviewProps<T extends MediaPreviewItem> {
  media: T;
  onClose: () => void;
}

const statusConfig = {
  approved: {
    label: "Đã duyệt",
    className: "approved",
  },
  pending: {
    label: "Chờ duyệt",
    className: "pending",
  },
  rejected: {
    label: "Từ chối duyệt",
    className: "rejected",
  },
  processing: {
    label: "Đang xử lý",
    className: "processing",
  },
} as const;

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function formatDuration(seconds?: number | null) {
  if (seconds == null || seconds < 0) return "—";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  const parts = [minutes, remainingSeconds];

  if (hours > 0) {
    parts.unshift(hours);
  }

  return parts.map((part) => String(part).padStart(2, "0")).join(":");
}

function MediaPreview<T extends MediaPreviewItem>({
  media,
  onClose,
}: MediaPreviewProps<T>) {
  const [failedThumbnail, setFailedThumbnail] = useState("");

  const status = statusConfig[media.status];

  const isFrequency =
    media.sourceType === 3 || media.contentType === "frequency";

  const isLive = media.sourceType === 2 || media.contentType === "live";

  const isVideo = !isFrequency && (media.type === "video" || isLive);

  const isAudio = !isFrequency && !isLive && media.type === "audio";

  const isImage = !isFrequency && !isLive && media.type === "image";

  const isFile = media.sourceType === 0 || media.contentType === "file";

  const {
    url: streamUrl,
    loading: streamLoading,
    error: streamError,
  } = useMediaStream(media.id, isFile && isImage);

  const thumbnail =
    isFile && isImage
      ? streamUrl
      : media.thumbnail || (isImage ? media.sourceUrl || media.url || "" : "");

  const showThumbnail = Boolean(thumbnail) && failedThumbnail !== thumbnail;

  const source = isFile ? streamUrl : media.sourceUrl || media.url || "";
  const hlsStatus = media.hlsProcessingStatus;
  const hlsPlaybackUrl = media.hlsPlaybackUrl || "";

  const isHlsMedia = isFile && (isVideo || isAudio);

  const canPlayHls =
    isHlsMedia &&
    media.status === "approved" &&
    hlsStatus === "Ready" &&
    Boolean(hlsPlaybackUrl);

  let previewMessage = "Không có ảnh xem trước";

  if (isFrequency) {
    previewMessage = "Nguồn phát theo tần số";
  } else if (streamLoading) {
    previewMessage = "Đang tải ảnh xem trước...";
  } else if (streamError) {
    previewMessage = streamError;
  } else if (isHlsMedia) {
    if (hlsStatus === "Failed") {
      previewMessage = "Chuyển đổi nội dung thất bại.";
    } else if (hlsStatus === "Pending") {
      previewMessage = "Đang chờ chuyển đổi nội dung...";
    } else if (hlsStatus === "Processing") {
      previewMessage = "Đang chuyển đổi nội dung...";
    } else if (media.status !== "approved") {
      previewMessage = "Media chưa được phê duyệt.";
    } else {
      previewMessage = "Nội dung HLS chưa sẵn sàng.";
    }
  }

  const typeLabel = isFrequency
    ? "FREQUENCY"
    : isLive
      ? "LIVE STREAM"
      : isVideo
        ? "VIDEO"
        : isAudio
          ? "AUDIO"
          : isImage
            ? "IMAGE"
            : "MEDIA";

  const contentDisplay =
    media.contentValue || media.fileName || media.sourceUrl || media.url || "—";

  return (
    <aside className="media-preview">
      <button
        type="button"
        className="media-preview__close"
        onClick={onClose}
        aria-label="Đóng xem nhanh Media">
        <X size={24} />
      </button>

      <div className="media-preview__top">
        <div className="media-preview__main">
          <div className="media-preview__thumbnail">
            {canPlayHls ? (
              <AppHlsPlayer
                key={`${media.id}-${hlsPlaybackUrl}`}
                src={hlsPlaybackUrl}
                type={isAudio ? "audio" : "video"}
              />
            ) : (
              <>
                {showThumbnail ? (
                  <img
                    key={thumbnail}
                    src={thumbnail}
                    alt={media.title}
                    onError={() => setFailedThumbnail(thumbnail)}
                  />
                ) : (
                  <div className="media-preview__placeholder">
                    {previewMessage}
                  </div>
                )}

                {!isFile &&
                  !isFrequency &&
                  Boolean(source) &&
                  (isVideo || isAudio) && (
                    <button
                      type="button"
                      className="media-preview__play"
                      aria-label={`Phát ${media.title}`}
                      disabled={!source}
                      onClick={() => {
                        if (source) {
                          window.open(source, "_blank", "noopener,noreferrer");
                        }
                      }}>
                      <Play size={18} fill="currentColor" />
                    </button>
                  )}

                <div className="media-preview__badges">
                  <span>{typeLabel}</span>

                  {media.durationSeconds != null && (
                    <span>{formatDuration(media.durationSeconds)}</span>
                  )}

                  <span>{media.sizeMB}MB</span>
                </div>
              </>
            )}
          </div>

          <h3 className="media-preview__title">{media.title}</h3>

          <div className="media-preview__quality">
            <div className="media-preview__quality-list">
              {media.hlsProcessingStatus === "Ready" && (
                <span className="media-preview__quality-tag">HLS</span>
              )}
            </div>
            <span
              className={[
                "media-preview__status",
                `media-preview__status--${status.className}`,
              ].join(" ")}>
              <span className="media-preview__status-dot" />
              {status.label}
            </span>
          </div>

          {media.hlsProcessingStatus === "Pending" && (
            <p className="media-preview__processing">
              Đang chờ xử lý nội dung Media
            </p>
          )}
        </div>
      </div>

      <div className="media-preview__divider" />

      <div className="media-preview__details">
        <div className="media-preview__field">
          <span className="media-preview__label">Lĩnh vực:</span>
          <span className="media-preview__value">{media.category || "—"}</span>
        </div>

        <div className="media-preview__field">
          <span className="media-preview__label">
            File đính kèm hoặc link nội dung:
          </span>
          <span className="media-preview__value media-preview__link">
            {contentDisplay}
          </span>
        </div>

        <div className="media-preview__field">
          <span className="media-preview__label">Người phê duyệt:</span>
          <span className="media-preview__value">
            {media.approvedByName || "—"}
          </span>
        </div>

        <div className="media-preview__field">
          <span className="media-preview__label">Người tạo:</span>
          <span className="media-preview__value">{media.createdBy || "—"}</span>
        </div>

        <div className="media-preview__field">
          <span className="media-preview__label">Ngày tạo:</span>
          <span className="media-preview__value">
            {formatDate(media.createdAt)}
          </span>
        </div>

        <div className="media-preview__field">
          <span className="media-preview__label">Địa bàn chia sẻ:</span>
          <span className="media-preview__value">
            {media.sharedFacilityNames?.join(", ") ||
              media.sharedLocations ||
              "—"}
          </span>
        </div>
      </div>
    </aside>
  );
}

export default MediaPreview;
