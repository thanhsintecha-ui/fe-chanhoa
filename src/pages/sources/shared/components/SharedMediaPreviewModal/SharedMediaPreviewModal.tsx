import { useEffect, useState } from "react";
import { X } from "lucide-react";

import AppModal from "../../../../../components/common/AppModal";
import AppHlsPlayer from "../../../../../components/common/AppHlsPlayer";
import useMediaStream from "../../../../../hook/useMediaStream";

import type { SharedMediaItem } from "../../types/sourceShared.types";

import "./SharedMediaPreviewModal.css";

interface SharedMediaPreviewModalProps {
  item: SharedMediaItem | null;
  onClose: () => void;
}

function SharedMediaPreviewModal({
  item,
  onClose,
}: SharedMediaPreviewModalProps) {
  const fileType = (item?.fileType || "").trim().toLowerCase();

  const isFrequency = fileType === "frequency";
  const isLive = fileType === "livestream";

  const isImage = !isFrequency && !isLive && item?.type === "image";

  const isAudio = !isFrequency && !isLive && item?.type === "audio";

  const isVideo = !isFrequency && !isLive && item?.type === "video";

  const hlsPlaybackUrl = item?.hlsPlaybackUrl || "";

  const canPlayHls =
    (isAudio || isVideo) &&
    item?.hlsStatus === "Ready" &&
    Boolean(hlsPlaybackUrl);

  const {
    url: streamUrl,
    loading: streamLoading,
    error: streamError,
  } = useMediaStream(item?.mediaId, Boolean(item?.mediaId && isImage));

  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    setPreviewError(false);
  }, [item]);

  let previewMessage = "Không có nội dung xem trước.";

  if (isFrequency) {
    previewMessage = "Nguồn phát theo tần số.";
  } else if (isLive) {
    previewMessage = "Chưa có đường dẫn Live Stream để xem trước.";
  } else if (streamLoading) {
    previewMessage = "Đang tải nội dung Media...";
  } else if (streamError) {
    previewMessage = streamError;
  } else if (previewError) {
    previewMessage = "Không thể hiển thị nội dung Media.";
  } else if (isAudio || isVideo) {
    switch (item?.hlsStatus) {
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
        previewMessage = "Nội dung phát Media chưa sẵn sàng.";
    }
  }

  return (
    <AppModal
      open={Boolean(item)}
      title={null}
      width={720}
      footer={null}
      closable={false}
      onCancel={onClose}
      className="shared-media-preview-modal">
      {item && (
        <div className="shared-media-preview__stage">
          <button
            type="button"
            className="shared-media-preview__close"
            aria-label="Đóng trình phát"
            onClick={onClose}>
            <X size={20} />
          </button>

          {canPlayHls ? (
            <AppHlsPlayer
              key={`${item.mediaId}-${hlsPlaybackUrl}`}
              src={hlsPlaybackUrl}
              type={isAudio ? "audio" : "video"}
            />
          ) : isImage && streamUrl && !previewError ? (
            <img
              src={streamUrl}
              alt={item.title}
              className="shared-media-preview__image"
              onError={() => setPreviewError(true)}
            />
          ) : (
            <div className="shared-media-preview__placeholder">
              {previewMessage}
            </div>
          )}
        </div>
      )}
    </AppModal>
  );
}

export default SharedMediaPreviewModal;
