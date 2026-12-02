import { useMemo, useState } from "react";
import { Checkbox, Input, Spin } from "antd";

import {
  CalendarDays,
  ImageIcon,
  Music,
  Search,
  UserRound,
  Video,
} from "lucide-react";

import useMediaStream from "../../../hook/useMediaStream";

import type {
  TemplateSource,
  TemplateSourceType,
} from "../../../types/template.types";

import "./TemplateSourcePicker.css";

interface TemplateSourcePickerProps {
  sources: TemplateSource[];
  selectedIds: string[];
  disabled?: boolean;
  onToggle: (sourceId: string) => void;
}

const sourceTypes: {
  label: string;
  value: TemplateSourceType;
}[] = [
  { label: "Video", value: "video" },
  { label: "Âm thanh", value: "audio" },
  { label: "Hình ảnh", value: "image" },
];

// Hiển thị thumbnail từ nguồn Media thật.
function SourceThumbnail({ source }: { source: TemplateSource }) {
  const isImage = source.type === "image";
  const isFile = source.sourceType === 0;

  const { url: streamUrl, loading } = useMediaStream(
    source.id,
    isImage && isFile,
  );

  const thumbnail =
    isImage && isFile
      ? streamUrl
      : source.thumbnail || (isImage ? source.url : "");

  const [failedUrl, setFailedUrl] = useState("");

  return (
    <div className="template-source-picker__thumbnail">
      {loading ? (
        <Spin size="small" />
      ) : thumbnail && failedUrl !== thumbnail ? (
        <img
          src={thumbnail}
          alt={source.name}
          loading="lazy"
          draggable={false}
          onError={() => setFailedUrl(thumbnail)}
        />
      ) : (
        <div className="template-source-picker__placeholder">
          {source.type === "video" ? (
            <Video size={28} />
          ) : source.type === "audio" ? (
            <Music size={28} />
          ) : (
            <ImageIcon size={28} />
          )}
        </div>
      )}
    </div>
  );
}

function TemplateSourcePicker({
  sources,
  selectedIds,
  disabled = false,
  onToggle,
}: TemplateSourcePickerProps) {
  const [keyword, setKeyword] = useState("");

  const [enabledTypes, setEnabledTypes] = useState<TemplateSourceType[]>([
    "video",
    "audio",
    "image",
  ]);

  const filteredSources = useMemo(() => {
    const search = keyword.trim().toLowerCase();

    return sources.filter(
      (source) =>
        enabledTypes.includes(source.type) &&
        source.name.toLowerCase().includes(search),
    );
  }, [sources, keyword, enabledTypes]);

  const toggleType = (type: TemplateSourceType) => {
    setEnabledTypes((previous) =>
      previous.includes(type)
        ? previous.filter((item) => item !== type)
        : [...previous, type],
    );
  };

  return (
    <div className="template-source-picker">
      <Input
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="Nhập từ khóa"
        suffix={<Search size={18} />}
        allowClear
      />

      <div className="template-source-picker__filters">
        {sourceTypes.map((type) => (
          <Checkbox
            key={type.value}
            checked={enabledTypes.includes(type.value)}
            onChange={() => toggleType(type.value)}>
            {type.label}
          </Checkbox>
        ))}
      </div>

      <div className="template-source-picker__grid">
        {filteredSources.map((source) => {
          const selected = selectedIds.includes(source.id);

          return (
            <div
              key={source.id}
              className={[
                "template-source-picker__item",
                selected ? "is-selected" : "",
                disabled ? "is-disabled" : "",
              ]
                .filter(Boolean)
                .join(" ")}>
              <button
                type="button"
                disabled={disabled}
                className="template-source-picker__select"
                onClick={() => onToggle(source.id)}
                aria-label={`${selected ? "Bỏ chọn" : "Chọn"} ${source.name}`}
                aria-pressed={selected}>
                <SourceThumbnail source={source} />

                <div className="template-source-picker__info">
                  <span className="template-source-picker__name">
                    {source.name}
                  </span>

                  {/* Chỉ hiển thị độ phân giải khi có dữ liệu. */}
                  {Boolean(source.resolution?.length) && (
                    <div className="template-source-picker__badges">
                      {source.resolution?.map((resolution, index) => (
                        <span
                          key={`${resolution}-${index}`}
                          className={[
                            "template-source-picker__badge",
                            `template-source-picker__badge--${resolution.toLowerCase()}`,
                          ].join(" ")}>
                          {resolution}
                        </span>
                      ))}
                    </div>
                  )}

                  {(source.createdBy || source.createdAt) && (
                    <div className="template-source-picker__meta">
                      {source.createdBy && (
                        <span>
                          <UserRound size={14} />
                          <span>{source.createdBy}</span>
                        </span>
                      )}

                      {source.createdAt && (
                        <span>
                          <CalendarDays size={14} />
                          <span>{source.createdAt}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </button>

              <span
                className="template-source-picker__checkbox"
                onClick={(event) => event.stopPropagation()}>
                <Checkbox
                  checked={selected}
                  disabled={disabled}
                  onChange={() => onToggle(source.id)}
                  aria-label={`Chọn ${source.name}`}
                />
              </span>
            </div>
          );
        })}

        {filteredSources.length === 0 && (
          <div className="template-source-picker__empty">
            Không tìm thấy nguồn thông tin
          </div>
        )}
      </div>
    </div>
  );
}

export default TemplateSourcePicker;
