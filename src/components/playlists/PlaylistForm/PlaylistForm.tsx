import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Key } from "react";
import type { TableColumnsType } from "antd";

import { Form, Input, Radio, message } from "antd";

import { ChevronDown, ChevronUp, Minus, Play, Plus } from "lucide-react";

import AppButton from "../../common/AppButton";
import AppSelect from "../../common/AppSelect";
import AppTable from "../../common/AppTable";

import { useActionPanel } from "../../../contexts/ActionPanelContext";

import "./PlaylistForm.css";

export type PlaylistFormMode = "create" | "edit";

export type PlaylistPlayMode = "random" | "sequential";

export type PlaylistSourceType = "media" | "template";

export interface PlaylistFormSource {
  id: string;
  sourceId: string;
  sourceType: PlaylistSourceType;
  name: string;
  duration: string;
  thumbnail?: string;
  mediaType?: string;
}

export interface PlaylistFormData {
  name: string;
  category: string;
  playMode: PlaylistPlayMode;
  duration: string;
  description: string;
  sources: PlaylistFormSource[];
}

export interface PlaylistFormProps {
  mode: PlaylistFormMode;
  initialData?: PlaylistFormData;

  categoryOptions: {
    label: string;
    value: string;
  }[];

  saving?: boolean;
  categorySupported?: boolean;

  onSave: (data: PlaylistFormData) => void | Promise<void>;

  onCancel: () => void;

  onOpenSourcePicker: (
    selectedSources: PlaylistFormSource[],
    onConfirm: (sources: PlaylistFormSource[]) => void,
  ) => void;

  onPreviewSource?: (source: PlaylistFormSource) => void;
}

const MAX_INTEGER = 2147483647;

const DEFAULT_DATA: PlaylistFormData = {
  name: "",
  category: "",
  playMode: "random",
  duration: "00:00:00",
  description: "",
  sources: [],
};

function durationToSeconds(value: string): number {
  const match = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(value.trim());

  if (!match) {
    return 0;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);

  return hours * 3600 + minutes * 60 + seconds;
}

function secondsToDuration(value: number): string {
  const safeValue = Math.max(0, Math.floor(value));

  const hours = Math.floor(safeValue / 3600);
  const minutes = Math.floor((safeValue % 3600) / 60);
  const seconds = safeValue % 60;

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function isValidDuration(value: string): boolean {
  return /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.test(value.trim());
}

function PlaylistForm({
  mode,
  initialData,
  categoryOptions,
  saving: externalSaving = false,
  categorySupported = true,
  onSave,
  onCancel,
  onOpenSourcePicker,
  onPreviewSource,
}: PlaylistFormProps) {
  const { setActions } = useActionPanel();

  const [form] = Form.useForm();

  const [sources, setSources] = useState<PlaylistFormSource[]>(
    initialData?.sources ?? [],
  );

  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);

  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const mountedRef = useRef(false);

  const addSourcesRef = useRef<() => void>(() => {});
  const removeSourcesRef = useRef<() => void>(() => {});

  const isSaving = submitting || externalSaving;

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Tính tổng thời lượng từ các nguồn phát hiện tại.

  const totalSeconds = useMemo(() => {
    return sources.reduce(
      (total, source) => total + durationToSeconds(source.duration),
      0,
    );
  }, [sources]);

  const totalDuration = useMemo(() => {
    return secondsToDuration(totalSeconds);
  }, [totalSeconds]);

  // Khởi tạo dữ liệu thêm mới hoặc cập nhật.

  useEffect(() => {
    const data = initialData ?? DEFAULT_DATA;

    form.setFieldsValue({
      name: data.name,
      category: categorySupported ? data.category : undefined,
      playMode: data.playMode,
      description: data.description,
    });

    setSources(data.sources.map((source) => ({ ...source })));

    setSelectedRowKeys([]);
  }, [initialData, form, categorySupported, mode]);

  // Mở modal chọn nguồn phát.

  const handleAddSources = useCallback(() => {
    if (isSaving || submittingRef.current) {
      return;
    }

    onOpenSourcePicker(sources, (newSources) => {
      if (!mountedRef.current || submittingRef.current) {
        return;
      }

      setSources(newSources.map((source) => ({ ...source })));

      setSelectedRowKeys([]);
    });
  }, [isSaving, onOpenSourcePicker, sources]);
  const handleDurationChange = (id: string, duration: string) => {
    if (isSaving || submittingRef.current) {
      return;
    }

    setSources((previous) =>
      previous.map((source) =>
        source.id === id ? { ...source, duration } : source,
      ),
    );
  };

  // Gỡ các nguồn phát đang được chọn.
  const handleRemoveSources = useCallback(() => {
    if (isSaving || submittingRef.current) {
      return;
    }

    if (selectedRowKeys.length === 0) {
      message.warning("Vui lòng chọn nguồn phát cần xóa");

      return;
    }

    const selectedIds = new Set(selectedRowKeys);

    setSources((previous) =>
      previous.filter((source) => !selectedIds.has(source.id)),
    );

    setSelectedRowKeys([]);
  }, [isSaving, selectedRowKeys]);

  addSourcesRef.current = handleAddSources;
  removeSourcesRef.current = handleRemoveSources;

  // Cấu hình ActionPanel.

  useEffect(() => {
    setActions([
      {
        key: "add",
        icon: <Plus size={24} />,
        tooltip: "Thêm nguồn phát",
        onClick: () => addSourcesRef.current(),
      },
      {
        key: "remove",
        icon: <Minus size={24} />,
        tooltip: "Xóa nguồn phát",
        onClick: () => removeSourcesRef.current(),
      },
    ]);

    return () => {
      setActions([]);
    };
  }, [setActions]);

  // Thay đổi thứ tự phát.

  const handleMoveSource = (index: number, direction: -1 | 1) => {
    if (isSaving || submittingRef.current) {
      return;
    }

    setSources((previous) => {
      const nextIndex = index + direction;

      if (
        index < 0 ||
        index >= previous.length ||
        nextIndex < 0 ||
        nextIndex >= previous.length
      ) {
        return previous;
      }

      const updated = [...previous];

      [updated[index], updated[nextIndex]] = [
        updated[nextIndex],
        updated[index],
      ];

      return updated;
    });
  };

  // Nghe thử nguồn phát.

  const handlePreview = (source: PlaylistFormSource) => {
    if (isSaving || submittingRef.current) {
      return;
    }

    if (onPreviewSource) {
      onPreviewSource(source);
      return;
    }

    message.info("Chức năng nghe thử nguồn phát chưa được tích hợp.");
  };

  // Hủy thêm mới hoặc cập nhật.

  const handleCancel = () => {
    if (isSaving || submittingRef.current) {
      return;
    }

    onCancel();
  };

  // Kiểm tra và lưu danh sách phát.

  const handleSubmit = async () => {
    if (isSaving || submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const values = await form.validateFields();

      if (sources.length === 0) {
        message.warning("Vui lòng thêm ít nhất một nguồn phát");

        return;
      }

      const name = String(values.name ?? "").trim();

      const description = String(values.description ?? "").trim();

      if (!name || name.length > 255) {
        message.warning("Tên danh sách phát không hợp lệ.");

        return;
      }

      if (description.length > 1000) {
        message.warning("Mô tả không được vượt quá 1000 ký tự.");

        return;
      }

      if (values.playMode !== "random" && values.playMode !== "sequential") {
        message.warning("Vui lòng chọn chế độ phát hợp lệ.");

        return;
      }

      const seenSources = new Set<string>();

      for (const source of sources) {
        if (!source.sourceId?.trim()) {
          message.warning("Danh sách chứa nguồn phát không hợp lệ.");

          return;
        }

        const sourceKey =
          `${source.sourceType}:${source.sourceId}`.toLowerCase();

        if (seenSources.has(sourceKey)) {
          message.warning(`Nguồn "${source.name}" đang bị trùng lặp.`);

          return;
        }

        seenSources.add(sourceKey);

        if (!isValidDuration(source.duration)) {
          message.warning(`Thời lượng của "${source.name}" không hợp lệ.`);

          return;
        }
      }

      if (
        !Number.isSafeInteger(totalSeconds) ||
        totalSeconds < 0 ||
        totalSeconds > MAX_INTEGER
      ) {
        message.warning("Tổng thời lượng danh sách phát không hợp lệ.");

        return;
      }

      const data: PlaylistFormData = {
        name,

        category: categorySupported ? values.category : "",

        playMode: values.playMode,
        description,
        duration: totalDuration,

        sources: sources.map((source) => ({
          ...source,
        })),
      };

      await onSave(data);
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }

      message.error(
        error instanceof Error ? error.message : "Không thể lưu danh sách phát",
      );
    } finally {
      submittingRef.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const columns: TableColumnsType<PlaylistFormSource> = [
    {
      title: "Thứ tự phát",
      key: "order",
      width: 125,
      align: "center",
      render: (_, __, index) => index + 1,
    },
    {
      title: "Tên nguồn phát",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
    },
    {
      title: "Thời lượng",
      dataIndex: "duration",
      key: "duration",
      width: 150,
      render: (_, record) => (
        <Input
          className="playlist-form__duration-input"
          value={record.duration}
          placeholder="00:00:00"
          maxLength={9}
          disabled={isSaving}
          status={isValidDuration(record.duration) ? undefined : "error"}
          onChange={(event) =>
            handleDurationChange(record.id, event.target.value)
          }
        />
      ),
    },
    {
      title: "Nguồn thông tin",
      dataIndex: "sourceType",
      key: "sourceType",
      width: 160,

      render: (value: PlaylistSourceType) =>
        value === "media" ? "Media" : "Bản mẫu",
    },
    {
      title: "Nghe thử",
      key: "actions",
      width: 140,
      align: "center",

      render: (_, record, index) => (
        <div className="playlist-form__row-actions">
          <button
            type="button"
            title="Nghe thử"
            aria-label="Nghe thử"
            disabled={isSaving}
            onClick={() => handlePreview(record)}>
            <Play size={18} />
          </button>

          <button
            type="button"
            title="Di chuyển lên"
            aria-label="Di chuyển lên"
            disabled={isSaving || index === 0}
            onClick={() => handleMoveSource(index, -1)}>
            <ChevronUp size={18} />
          </button>

          <button
            type="button"
            title="Di chuyển xuống"
            aria-label="Di chuyển xuống"
            disabled={isSaving || index === sources.length - 1}
            onClick={() => handleMoveSource(index, 1)}>
            <ChevronDown size={18} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="playlist-form">
      <div className="playlist-form__content">
        <aside className="playlist-form__sidebar">
          <h2>
            {mode === "create"
              ? "Thêm danh sách phát"
              : "Cập nhật danh sách phát"}
          </h2>

          <Form
            form={form}
            layout="vertical"
            initialValues={initialData ?? DEFAULT_DATA}
            requiredMark
            disabled={isSaving}>
            <Form.Item
              label="Tên danh sách phát"
              name="name"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Vui lòng nhập tên danh sách phát",
                },
                {
                  max: 255,
                  message: "Tên danh sách phát không vượt quá 255 ký tự",
                },
              ]}>
              <Input
                maxLength={255}
                placeholder="Nhập tên danh sách phát"
                disabled={isSaving}
              />
            </Form.Item>

            <Form.Item
              label="Lĩnh vực"
              name="category"
              rules={
                categorySupported
                  ? [
                      {
                        required: true,
                        message: "Vui lòng chọn lĩnh vực",
                      },
                    ]
                  : []
              }>
              <AppSelect
                width="100%"
                options={categoryOptions}
                placeholder={
                  categorySupported ? "Chọn lĩnh vực" : "Chưa hỗ trợ"
                }
                disabled={isSaving || !categorySupported}
              />
            </Form.Item>

            <Form.Item
              name="playMode"
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn chế độ phát",
                },
              ]}>
              <Radio.Group disabled={isSaving}>
                <Radio value="random">Phát ngẫu nhiên</Radio>

                <Radio value="sequential">Phát theo thứ tự</Radio>
              </Radio.Group>
            </Form.Item>

            <Form.Item label="Thời lượng danh sách phát" required>
              <Input value={totalDuration} disabled />
            </Form.Item>

            <Form.Item
              label="Mô tả"
              name="description"
              rules={[
                {
                  max: 1000,
                  message: "Mô tả không vượt quá 1000 ký tự",
                },
              ]}>
              <Input.TextArea
                rows={4}
                maxLength={1000}
                placeholder="Nhập mô tả"
                disabled={isSaving}
              />
            </Form.Item>
          </Form>

          <p className="playlist-form__required-note">
            <span>*</span> là những trường thông tin bắt buộc
          </p>
        </aside>

        <section className="playlist-form__main">
          <h2>Danh sách các nguồn thông tin</h2>

          <AppTable<PlaylistFormSource>
            rowKey="id"
            columns={columns}
            dataSource={sources}
            selectable
            selectedLabel="nguồn thông tin"
            rowSelection={{
              selectedRowKeys,

              onChange: (keys) => {
                if (!isSaving) {
                  setSelectedRowKeys([...keys]);
                }
              },

              getCheckboxProps: () => ({
                disabled: isSaving,
              }),
            }}
            pagination={false}
            scroll={{ x: 850 }}
          />
        </section>
      </div>

      <div className="playlist-form__footer">
        <AppButton variant="outline" disabled={isSaving} onClick={handleCancel}>
          Hủy
        </AppButton>

        <AppButton
          onClick={handleSubmit}
          loading={isSaving}
          disabled={isSaving}>
          Lưu
        </AppButton>
      </div>
    </div>
  );
}

export default PlaylistForm;
