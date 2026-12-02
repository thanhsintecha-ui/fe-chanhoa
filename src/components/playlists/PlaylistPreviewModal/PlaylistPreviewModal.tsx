import { useEffect, useState } from "react";
import { Alert, Modal, Spin } from "antd";
import { isAxiosError } from "axios";

import { mediaApi } from "../../../api/mediaApi";
import type { MediaApiItem } from "../../../api/mediaApi";

import AppHlsPlayer from "../../common/AppHlsPlayer";
import useMediaStream from "../../../hook/useMediaStream";

import "./PlaylistPreviewModal.css";

export interface PlaylistPreviewModalProps {
  open: boolean;
  mediaId: string | null;
  facilityId?: string;
  title?: string;
  onClose: () => void;
}

interface PlaylistPreviewContentProps {
  media: MediaApiItem;
}

function getSafeUrl(value?: string | null): string {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "";
    }

    return url.href;
  } catch {
    return "";
  }
}

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const status = error.response?.status;

    switch (status) {
      case 401:
        return "Phiên đăng nhập đã hết hạn.";

      case 403:
        return "Bạn không có quyền xem nguồn phát này.";

      case 404:
        return "Không tìm thấy nguồn phát.";

      default:
        return (
          error.response?.data?.message || "Không thể tải thông tin nguồn phát."
        );
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Không thể tải thông tin nguồn phát.";
}

function PlaylistPreviewLoading({
  text = "Đang tải nguồn phát...",
}: {
  text?: string;
}) {
  return (
    <div className="playlist-preview__loading">
      <Spin size="large" />
      <span>{text}</span>
    </div>
  );
}

function PlaylistPreviewContent({ media }: PlaylistPreviewContentProps) {
  const [playbackError, setPlaybackError] = useState("");

  const mediaType = media.fileType?.trim().toLowerCase();

  const isImage = mediaType === "image";
  const isVideo = mediaType === "video";
  const isAudio = mediaType === "audio";

  const isFile = media.sourceType === 0;
  const isUrl = media.sourceType === 1;

  const approvalStatus = media.approvalStatus?.trim().toLowerCase();

  const isApproved =
    approvalStatus === "approved" || approvalStatus === "đã duyệt";

  const {
    url: streamUrl,
    loading: streamLoading,
    error: streamError,
  } = useMediaStream(media.id, isApproved && isFile && isImage);

  if (!isApproved) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Nguồn phát chưa được phê duyệt."
      />
    );
  }

  if (!isFile && !isUrl) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Loại nguồn phát này chưa được hỗ trợ."
      />
    );
  }

  if (playbackError) {
    return <Alert type="error" showIcon message={playbackError} />;
  }

  // Xem trước hình ảnh.
  if (isImage) {
    if (streamLoading) {
      return <PlaylistPreviewLoading text="Đang tải hình ảnh..." />;
    }

    if (streamError) {
      return <Alert type="error" showIcon message={streamError} />;
    }

    const imageUrl = isFile
      ? streamUrl
      : getSafeUrl(media.sourceUrl || media.url);

    if (!imageUrl) {
      return (
        <Alert
          type="warning"
          showIcon
          message="Không tìm thấy đường dẫn hình ảnh."
        />
      );
    }

    return (
      <div className="playlist-preview__image-wrapper">
        <img
          className="playlist-preview__image"
          src={imageUrl}
          alt={media.mediaName}
          onError={() => setPlaybackError("Không thể hiển thị hình ảnh.")}
        />
      </div>
    );
  }

  // Nghe thử video và âm thanh.
  if (isVideo || isAudio) {
    // Media tải lên Backend sử dụng HLS.
    if (isFile) {
      const hlsStatus = media.hlsProcessingStatus?.trim().toLowerCase();

      const hlsUrl = media.hlsPlaybackUrl;

      if (hlsStatus === "failed") {
        return (
          <Alert
            type="error"
            showIcon
            message="Chuyển đổi nội dung HLS thất bại."
          />
        );
      }

      if (hlsStatus === "pending" || hlsStatus === "processing") {
        return (
          <Alert
            type="info"
            showIcon
            message="Nội dung đang được chuyển đổi."
            description="Vui lòng thử lại sau khi xử lý hoàn tất."
          />
        );
      }

      if (hlsStatus !== "ready" || !hlsUrl) {
        return (
          <Alert
            type="warning"
            showIcon
            message="Nội dung HLS chưa sẵn sàng."
          />
        );
      }

      return (
        <div
          className={
            isAudio
              ? "playlist-preview__audio-wrapper"
              : "playlist-preview__video-wrapper"
          }>
          <AppHlsPlayer
            key={`${media.id}-${hlsUrl}`}
            src={hlsUrl}
            type={isAudio ? "audio" : "video"}
          />
        </div>
      );
    }

    // Media được cung cấp bằng URL trực tiếp.
    const sourceUrl = getSafeUrl(media.sourceUrl || media.url);

    if (!sourceUrl) {
      return (
        <Alert
          type="warning"
          showIcon
          message="Không tìm thấy đường dẫn phát."
        />
      );
    }

    if (isAudio) {
      return (
        <div className="playlist-preview__audio-wrapper">
          <audio
            className="playlist-preview__audio"
            src={sourceUrl}
            controls
            preload="metadata"
            onError={() => setPlaybackError("Không thể phát nguồn âm thanh.")}
          />
        </div>
      );
    }

    return (
      <div className="playlist-preview__video-wrapper">
        <video
          className="playlist-preview__video"
          src={sourceUrl}
          controls
          playsInline
          preload="metadata"
          onError={() => setPlaybackError("Không thể phát nguồn video.")}
        />
      </div>
    );
  }

  return (
    <Alert
      type="warning"
      showIcon
      message="Định dạng nguồn phát chưa được hỗ trợ."
    />
  );
}

interface PlaylistPreviewBodyProps {
  mediaId: string;
  facilityId?: string;
}

function PlaylistPreviewBody({
  mediaId,
  facilityId,
}: PlaylistPreviewBodyProps) {
  const [media, setMedia] = useState<MediaApiItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    setMedia(null);
    setError("");
    setLoading(true);

    const loadMedia = async () => {
      try {
        const result = await mediaApi.getById(mediaId);

        if (cancelled) return;

        if (!result || result.id !== mediaId) {
          throw new Error("Không tìm thấy thông tin nguồn phát.");
        }

        if (facilityId && result.facilityId !== facilityId) {
          throw new Error("Nguồn phát không thuộc cơ sở hiện tại.");
        }

        setMedia(result);
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadMedia();

    return () => {
      cancelled = true;
    };
  }, [mediaId, facilityId]);

  if (loading) {
    return <PlaylistPreviewLoading />;
  }

  if (error) {
    return <Alert type="error" showIcon message={error} />;
  }

  if (!media) {
    return (
      <Alert type="warning" showIcon message="Không tìm thấy nguồn phát." />
    );
  }

  return (
    <div className="playlist-preview">
      <h3 className="playlist-preview__title">{media.mediaName}</h3>

      <PlaylistPreviewContent key={media.id} media={media} />
    </div>
  );
}

function PlaylistPreviewModal({
  open,
  mediaId,
  facilityId,
  title = "Nghe thử nguồn phát",
  onClose,
}: PlaylistPreviewModalProps) {
  return (
    <Modal
      open={open}
      title={title}
      onCancel={onClose}
      footer={null}
      width={800}
      centered
      maskClosable={false}
      className="playlist-preview-modal">
      {open &&
        (mediaId ? (
          <PlaylistPreviewBody
            key={`${mediaId}-${facilityId || ""}`}
            mediaId={mediaId}
            facilityId={facilityId}
          />
        ) : (
          <Alert type="warning" showIcon message="Chưa chọn nguồn phát." />
        ))}
    </Modal>
  );
}

export default PlaylistPreviewModal;
