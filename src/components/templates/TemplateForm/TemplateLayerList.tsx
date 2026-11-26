import { useState } from "react";
import { Spin } from "antd";

import {
  Maximize,
  Minus,
  Volume2,
  VolumeX,
  ImageIcon,
  Video,
  Music,
  Layout,
} from "lucide-react";

import useMediaStream from "../../../hook/useMediaStream";

import type {
  TemplateSource,
  TemplateLayer,
} from "../../../types/template.types";

import "./TemplateLayerList.css";

interface TemplateLayerListProps {
  layers: TemplateLayer[];
  sources: TemplateSource[];
  activeLayerId: string | null;
  onSelect: (layerId: string) => void;
  onUpdateLayer?: (layerId: string, changes: Partial<TemplateLayer>) => void;
  disabled?: boolean;
}

// Hiển thị thumbnail của layer.
function LayerThumbnail({ source }: { source?: TemplateSource }) {
  const isImage = source?.type === "image";
  const isFile = source?.sourceType === 0;

  const { url: streamUrl, loading } = useMediaStream(
    source?.id,
    isImage && isFile,
  );

  const thumbnail =
    isImage && isFile
      ? streamUrl
      : source?.thumbnail || (isImage ? source?.url : "");

  const [failedUrl, setFailedUrl] = useState("");

  if (loading) {
    return (
      <div className="template-layer-list__placeholder">
        <Spin size="small" />
      </div>
    );
  }

  if (thumbnail && failedUrl !== thumbnail) {
    return (
      <img
        src={thumbnail}
        alt={source?.name || "Nguồn thông tin"}
        loading="lazy"
        draggable={false}
        onError={() => setFailedUrl(thumbnail)}
      />
    );
  }

  return (
    <div className="template-layer-list__placeholder">
      {!source ? (
        <Layout size={24} />
      ) : source.type === "video" ? (
        <Video size={24} />
      ) : source.type === "audio" ? (
        <Music size={24} />
      ) : (
        <ImageIcon size={24} />
      )}
    </div>
  );
}

function TemplateLayerList({
  layers,
  sources,
  activeLayerId,
  onSelect,
  onUpdateLayer,
  disabled = false,
}: TemplateLayerListProps) {
  // Thay đổi kích thước layer.
  const resizeLayer = (layer: TemplateLayer, amount: number) => {
    if (disabled || !onUpdateLayer) return;

    const width = Math.min(100, Math.max(10, layer.width + amount));

    const height = Math.min(100, Math.max(10, layer.height + amount));

    onUpdateLayer(layer.id, { width, height });
  };

  // Bật hoặc tắt âm thanh.
  const toggleAudio = (layer: TemplateLayer) => {
    if (disabled || !onUpdateLayer) return;

    onUpdateLayer(layer.id, {
      hasAudio: !(layer.hasAudio ?? true),
    });
  };

  return (
    <div className="template-layer-list">
      {layers.map((layer) => {
        const source = sources.find((item) => item.id === layer.sourceId);

        const isActive = activeLayerId === layer.id;
        const hasAudio = layer.hasAudio ?? true;

        const layerName = source?.name || layer.zoneName || "Vùng nội dung";

        const supportsAudio =
          source?.type === "video" || source?.type === "audio";

        return (
          <div
            key={layer.id}
            className={[
              "template-layer-list__item",
              isActive ? "is-active" : "",
            ]
              .filter(Boolean)
              .join(" ")}>
            {/* Thumbnail của layer */}
            <button
              type="button"
              className="template-layer-list__select"
              onClick={() => onSelect(layer.id)}
              title={layerName}
              aria-label={`Chọn layer ${layerName}`}
              aria-pressed={isActive}>
              <LayerThumbnail source={source} />
            </button>

            {/* Các công cụ điều chỉnh */}
            <div className="template-layer-list__controls">
              <button
                type="button"
                title="Phóng to layer"
                aria-label="Phóng to layer"
                disabled={disabled}
                onClick={() => resizeLayer(layer, 10)}>
                <Maximize size={16} />
              </button>

              <button
                type="button"
                title="Thu nhỏ layer"
                aria-label="Thu nhỏ layer"
                disabled={disabled}
                onClick={() => resizeLayer(layer, -10)}>
                <Minus size={16} />
              </button>

              <button
                type="button"
                title={hasAudio ? "Tắt âm thanh" : "Bật âm thanh"}
                aria-label={hasAudio ? "Tắt âm thanh" : "Bật âm thanh"}
                aria-pressed={supportsAudio && hasAudio}
                disabled={disabled || !supportsAudio}
                onClick={() => toggleAudio(layer)}>
                {supportsAudio && hasAudio ? (
                  <Volume2 size={16} />
                ) : (
                  <VolumeX size={16} />
                )}
              </button>
            </div>

            {/* Chỉ hiển thị độ phân giải thực tế */}
            {Boolean(source?.resolution?.length) && (
              <div className="template-layer-list__badges">
                {source?.resolution?.map((resolution, index) => (
                  <span
                    key={`${resolution}-${index}`}
                    className={[
                      "template-layer-list__badge",
                      `template-layer-list__badge--${resolution.toLowerCase()}`,
                    ].join(" ")}>
                    {resolution}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {layers.length === 0 && (
        <p className="template-layer-list__empty">Chưa có nguồn thông tin</p>
      )}
    </div>
  );
}

export default TemplateLayerList;
