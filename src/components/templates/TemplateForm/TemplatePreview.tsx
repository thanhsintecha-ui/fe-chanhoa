import { useState } from "react";
import { Spin } from "antd";
import { ImageIcon, Video, Music } from "lucide-react";

import useMediaStream from "../../../hook/useMediaStream";
import AppHlsPlayer from "../../common/AppHlsPlayer";

import type {
  TemplateSource,
  TemplateLayer,
} from "../../../types/template.types";

import "./TemplatePreview.css";

interface TemplatePreviewProps {
  layers: TemplateLayer[];
  sources: TemplateSource[];
  activeLayerId: string | null;
  screenWidth: number;
  screenHeight: number;
  onSelect: (layerId: string) => void;
  presentation?: boolean;
}

interface LayerContentProps {
  layer: TemplateLayer;
  source?: TemplateSource;
  presentation: boolean;
}

// Hiển thị nội dung Media của từng layer.
function LayerContent({ layer, source, presentation }: LayerContentProps) {
  const isImage = source?.type === "image";
  const isFile = source?.sourceType === 0;

  const { url: streamUrl, loading } = useMediaStream(
    source?.id,
    isImage && isFile,
  );

  const [failedUrl, setFailedUrl] = useState("");

  // Vùng nội dung chưa được gán Media.
  if (!source) {
    return (
      <div className="template-preview__placeholder">
        <span>{layer.zoneName || "Vùng nội dung"}</span>
      </div>
    );
  }

  // Hiển thị hình ảnh.
  if (isImage) {
    const imageUrl = isFile ? streamUrl : source.url || source.thumbnail;

    if (loading) {
      return (
        <div className="template-preview__placeholder">
          <Spin size="small" />
        </div>
      );
    }

    if (imageUrl && failedUrl !== imageUrl) {
      return (
        <img
          src={imageUrl}
          alt={source.name}
          draggable={false}
          onError={() => setFailedUrl(imageUrl)}
        />
      );
    }

    return (
      <div className="template-preview__placeholder">
        <ImageIcon size={28} />
        <span>{source.name}</span>
      </div>
    );
  }

  // Phát nội dung trong chế độ trình chiếu.
  if (presentation) {
    if (isFile) {
      const isHlsReady = source.hlsProcessingStatus?.toLowerCase() === "ready";

      if (isHlsReady && source.hlsPlaybackUrl) {
        return (
          <AppHlsPlayer
            src={source.hlsPlaybackUrl}
            type={source.type === "audio" ? "audio" : "video"}
            muted={layer.hasAudio === false}
          />
        );
      }
    } else if (source.url) {
      if (source.type === "video") {
        return (
          <video
            className="template-preview__video"
            src={source.url}
            controls
            playsInline
            preload="metadata"
            muted={layer.hasAudio === false}
          />
        );
      }

      if (source.type === "audio") {
        return (
          <div className="template-preview__media">
            <Music size={28} />

            <span>{source.name}</span>

            <audio
              className="template-preview__audio"
              src={source.url}
              controls
              preload="metadata"
              muted={layer.hasAudio === false}
            />
          </div>
        );
      }
    }
  }

  // Hiển thị thumbnail video trong chế độ thiết kế
  // nếu Backend cung cấp.
  if (
    source.type === "video" &&
    source.thumbnail &&
    failedUrl !== source.thumbnail
  ) {
    return (
      <img
        src={source.thumbnail}
        alt={source.name}
        draggable={false}
        onError={() => setFailedUrl(source.thumbnail)}
      />
    );
  }

  // Hiển thị đại diện khi chưa có thumbnail.
  return (
    <div className="template-preview__media">
      {source.type === "video" ? <Video size={28} /> : <Music size={28} />}

      <span>{source.name}</span>
    </div>
  );
}

function TemplatePreview({
  layers,
  sources,
  activeLayerId,
  screenWidth,
  screenHeight,
  onSelect,
  presentation = false,
}: TemplatePreviewProps) {
  const safeWidth = screenWidth > 0 ? screenWidth : 1920;

  const safeHeight = screenHeight > 0 ? screenHeight : 1080;

  return (
    <div
      className={[
        "template-preview",
        presentation ? "template-preview--presentation" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        aspectRatio: `${safeWidth} / ${safeHeight}`,
      }}>
      {layers.map((layer) => {
        const source = sources.find((item) => item.id === layer.sourceId);

        // Giữ nguyên công thức tính vị trí và kích thước.
        const style = {
          left: `${(layer.x / safeWidth) * 100}%`,
          top: `${(layer.y / safeHeight) * 100}%`,
          width: `${layer.width}%`,
          height: `${layer.height}%`,
          zIndex: layer.zIndex,
        };

        const content = (
          <LayerContent
            layer={layer}
            source={source}
            presentation={presentation}
          />
        );

        // Chế độ trình chiếu.
        if (presentation) {
          return (
            <div
              key={layer.id}
              className="template-preview__layer"
              style={style}>
              {content}
            </div>
          );
        }

        // Chế độ thiết kế.
        return (
          <button
            key={layer.id}
            type="button"
            className={[
              "template-preview__layer",
              activeLayerId === layer.id ? "is-active" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={style}
            onClick={() => onSelect(layer.id)}
            title={source?.name || layer.zoneName || "Vùng nội dung"}
            aria-pressed={activeLayerId === layer.id}>
            {content}
          </button>
        );
      })}

      {layers.length === 0 && (
        <div className="template-preview__empty">
          Chọn nguồn thông tin để thiết kế bản mẫu
        </div>
      )}
    </div>
  );
}

export default TemplatePreview;
