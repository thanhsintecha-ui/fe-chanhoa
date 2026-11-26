import dayjs from "dayjs";
import { Play } from "lucide-react";

import type { MediaApiItem } from "../../../api/mediaApi";
import useMediaStream from "../../../hook/useMediaStream";
import AppStatusTag from "../../common/AppStatusTag";
import type { AppStatusVariant } from "../../common/AppStatusTag";
import AppHlsPlayer from "../../common/AppHlsPlayer";

import "./MediaOverview.css";

/**
 * Dữ liệu hiển thị đã chuẩn hóa cho Source Media.
 * Trang Source chuyển dữ liệu từ store sang kiểu này trước khi truyền vào.
 */
export interface MediaOverviewDisplay {
  name: string;
  url?: string | null;
  fileType?: string | null;
  durationLabel?: string | null;
  sizeLabel?: string | null;
  approvalStatus?: string | null;
  rejectionReason?: string | null;
  resolutions?: string[];
  category?: string | null;
  attachmentOrLink?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  approvedBy?: string | null;
  sharedArea?: string | null;
}

interface MediaOverviewProps {
  media: MediaApiItem | MediaOverviewDisplay;
  categoryName?: string | null;
}
function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return "-";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = Math.floor(seconds % 60);
  return [hours, minutes, remaining]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function formatSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "-";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getApprovalVariant(status: string): AppStatusVariant {
  const normalized = status.toLowerCase();
  if (normalized.includes("reject") || normalized.includes("từ chối"))
    return "red";
  if (normalized.includes("approved") || normalized.includes("đã duyệt"))
    return "green";
  return "orange";
}

function isApiMedia(
  media: MediaApiItem | MediaOverviewDisplay,
): media is MediaApiItem {
  return "mediaName" in media;
}

function normalizeMedia(
  media: MediaApiItem | MediaOverviewDisplay,
  categoryName?: string | null,
): MediaOverviewDisplay {
  if (!isApiMedia(media)) return media;

  const isFrequency = media.sourceType === 3;

  return {
    name: media.mediaName,

    url:
      media.sourceType === 0 || isFrequency
        ? ""
        : media.url || media.sourceUrl || "",

    fileType: media.fileType,

    durationLabel: formatDuration(media.durationSeconds),

    sizeLabel: formatSize(media.fileSize),

    approvalStatus: media.approvalStatus,

    rejectionReason: media.rejectionReason,

    category: categoryName || "Chưa có thông tin",

    attachmentOrLink: isFrequency
      ? media.frequencyHz != null
        ? `${media.frequencyHz} Hz`
        : "Chưa có"
      : media.fileName || media.url || media.sourceUrl || "Chưa có",

    createdBy: media.createdByName || "Chưa có thông tin",

    createdAt: media.createdAt,

    approvedBy: media.approvedByName || null,

    sharedArea: media.sharedFacilityNames?.join(", ") || null,
  };
}
function MediaOverview({ media, categoryName }: MediaOverviewProps) {
  const info = normalizeMedia(media, categoryName);

  const originalUrl = info.url || "";
  const fileType = (info.fileType || "").toLowerCase();

  const apiMedia = isApiMedia(media) ? media : null;

  const isFile = apiMedia?.sourceType === 0;

  const isFrequency = apiMedia?.sourceType === 3 || fileType === "frequency";

  const isLive = apiMedia?.sourceType === 2 || fileType === "livestream";

  const isVideo =
    !isFrequency &&
    (isLive ||
      fileType.includes("video") ||
      /\.(mp4|webm|ogg)(\?|$)/i.test(originalUrl));

  const isImage =
    !isFrequency &&
    (fileType.includes("image") ||
      /\.(png|jpe?g|gif|webp)(\?|$)/i.test(originalUrl));

  const isAudio =
    !isFrequency &&
    (fileType.includes("audio") || /\.(mp3|wav|m4a)(\?|$)/i.test(originalUrl));

  const {
    url: streamUrl,
    loading: streamLoading,
    error: streamError,
  } = useMediaStream(apiMedia?.id, isFile && isImage);

  const mediaUrl = isFile ? streamUrl : originalUrl;
  const hlsStatus = apiMedia?.hlsProcessingStatus;
  const hlsPlaybackUrl = apiMedia?.hlsPlaybackUrl || "";

  const isApproved = apiMedia?.approvalStatus === "Đã duyệt";

  const isHlsMedia = isFile && (isVideo || isAudio);

  const canPlayHls =
    isHlsMedia &&
    isApproved &&
    hlsStatus === "Ready" &&
    Boolean(hlsPlaybackUrl);

  const mediaType = isFrequency
    ? "FREQUENCY"
    : isLive
      ? "LIVE STREAM"
      : isVideo
        ? "VIDEO"
        : isImage
          ? "IMAGE"
          : isAudio
            ? "AUDIO"
            : info.fileType || "MEDIA";

  let previewMessage = "Chưa có bản xem trước";

  if (streamLoading) {
    previewMessage = "Đang tải nội dung Media...";
  } else if (streamError) {
    previewMessage = streamError;
  } else if (isFrequency) {
    previewMessage = "Nguồn phát theo tần số";
  } else if (isHlsMedia) {
    if (hlsStatus === "Failed") {
      previewMessage = "Chuyển đổi nội dung thất bại.";
    } else if (hlsStatus === "Pending") {
      previewMessage = "Đang chờ chuyển đổi nội dung...";
    } else if (hlsStatus === "Processing") {
      previewMessage = "Đang chuyển đổi nội dung...";
    } else if (!isApproved) {
      previewMessage = "Media chưa được phê duyệt.";
    } else if (!hlsPlaybackUrl) {
      previewMessage = "Chưa có đường dẫn phát Media.";
    } else {
      previewMessage = "Nội dung HLS chưa sẵn sàng.";
    }
  }

  return (
    <div className="media-overview">
      <div className="media-overview__main">
        <div className="media-overview__preview">
          {canPlayHls ? (
            <AppHlsPlayer
              key={hlsPlaybackUrl}
              src={hlsPlaybackUrl}
              type={isAudio ? "audio" : "video"}
            />
          ) : mediaUrl && isVideo ? (
            <video src={mediaUrl} controls playsInline preload="metadata" />
          ) : mediaUrl && isImage ? (
            <img src={mediaUrl} alt={info.name} />
          ) : mediaUrl && isAudio ? (
            <audio src={mediaUrl} controls />
          ) : (
            <div className="media-overview__placeholder">
              <Play size={28} />
              <span>{previewMessage}</span>
            </div>
          )}
        </div>

        <div className="media-overview__summary">
          <div className="media-overview__chips">
            <span>{mediaType}</span>
            <span>{info.durationLabel || "-"}</span>
            <span>{info.sizeLabel || "-"}</span>
          </div>

          <h2 className="media-overview__name">{info.name}</h2>

          <div className="media-overview__status-group">
            {Boolean(info.resolutions?.length) && (
              <div className="media-overview__chips">
                {info.resolutions?.map((resolution) => (
                  <span key={resolution}>{resolution}</span>
                ))}
              </div>
            )}
            <div className="media-overview__approval">
              <AppStatusTag
                type="status"
                variant={getApprovalVariant(info.approvalStatus || "")}
                label={info.approvalStatus || "Chưa xác định"}
              />
            </div>
            {info.rejectionReason && (
              <div className="media-overview__reason">
                Lý do từ chối: {info.rejectionReason}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="media-overview__information">
        <div className="media-overview__info-item">
          <strong>Lĩnh vực:</strong>
          <span>{info.category || "Chưa có thông tin"}</span>
        </div>
        <div className="media-overview__info-item">
          <strong>File đính kèm hoặc link nội dung:</strong>
          <span className="media-overview__break">
            {info.attachmentOrLink || "Chưa có"}
          </span>
        </div>
        {info.approvedBy && (
          <div className="media-overview__info-item">
            <strong>Người duyệt:</strong>
            <span>{info.approvedBy}</span>
          </div>
        )}
        <div className="media-overview__info-item">
          <strong>Người tạo:</strong>
          <span>{info.createdBy || "Chưa có thông tin"}</span>
        </div>
        <div className="media-overview__info-item">
          <strong>Ngày tạo:</strong>
          <span>
            {info.createdAt && dayjs(info.createdAt).isValid()
              ? dayjs(info.createdAt).format("DD/MM/YYYY HH:mm:ss")
              : "-"}
          </span>
        </div>
        {info.sharedArea && (
          <div className="media-overview__info-item">
            <strong>Khu vực chia sẻ:</strong>
            <span>{info.sharedArea}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default MediaOverview;
