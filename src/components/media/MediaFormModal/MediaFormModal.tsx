import { useEffect, useState } from "react";
import { Form, Input, Upload, message } from "antd";
import type { UploadProps } from "antd";
import { ArrowRight, Trash2, UploadCloud } from "lucide-react";

import AppModal from "../../common/AppModal";
import AppButton from "../../common/AppButton";
import AppSelect from "../../common/AppSelect";

import "./MediaFormModal.css";

export type MediaContentType = "file" | "url" | "live" | "frequency";

export type MediaFileType = "Image" | "Audio" | "Video";

export interface MediaFormInitialValues {
  title: string;
  category: string;
  contentType?: MediaContentType;
  contentValue?: string;
  fileType?: string;
  frequencyHz?: number | null;
  sourceUrl?: string | null;
  url?: string;
  thumbnail?: string;
  mimeType?: string;
  type?: "image" | "audio" | "video";
  fileName?: string;
  sizeMB?: number;
}

export interface MediaFormValues {
  title: string;
  category: string;
  contentType: MediaContentType;
  contentValue?: string;
  file?: File | null;
  fileType?: MediaFileType;
}

interface MediaFormModalProps {
  open: boolean;
  mode?: "create" | "edit";
  initialValues?: MediaFormInitialValues | null;
  categories: string[];
  loading?: boolean;
  onCancel: () => void;
  onSubmit: (values: MediaFormValues) => void | Promise<void>;
}

interface Fields {
  title: string;
  category: string;
  contentType: MediaContentType;
  contentValue?: string;
  fileType?: MediaFileType;
  description?: string;
}

const MAX_MB = 1024;

const ALLOWED_EXTENSIONS = [".mp4", ".mp3", ".wav", ".png", ".jpg", ".jpeg"];

function getFileTypeFromUrl(value: string): MediaFileType | undefined {
  try {
    const url = new URL(value);
    const pathname = url.pathname.toLowerCase();

    if (/\.(png|jpg|jpeg|gif|webp|svg)$/.test(pathname)) {
      return "Image";
    }

    if (/\.(mp3|wav|aac|ogg|m4a)$/.test(pathname)) {
      return "Audio";
    }

    if (/\.(mp4|webm|mov)$/.test(pathname)) {
      return "Video";
    }

    return undefined;
  } catch {
    return undefined;
  }
}

function MediaFormModal({
  open,
  mode = "create",
  initialValues,
  categories,
  loading = false,
  onCancel,
  onSubmit,
}: MediaFormModalProps) {
  const [form] = Form.useForm<Fields>();

  const isEdit = mode === "edit";

  const [contentType, setContentType] = useState<MediaContentType>("file");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [previewUrl, setPreviewUrl] = useState("");

  const [activeTab, setActiveTab] = useState<"link" | "live">("link");

  const [uploadLink, setUploadLink] = useState("");

  useEffect(() => {
    if (!open) return;

    form.resetFields();
    setSelectedFile(null);

    const type = isEdit ? (initialValues?.contentType ?? "file") : "url";

    setContentType(type);
    setActiveTab(type === "url" ? "link" : "live");
    setUploadLink("");

    const existingType = initialValues?.fileType;

    const fileType: MediaFileType | undefined =
      existingType === "Image" ||
      existingType === "Audio" ||
      existingType === "Video"
        ? existingType
        : undefined;

    form.setFieldsValue({
      title: isEdit ? (initialValues?.title ?? "") : "",
      category: isEdit ? (initialValues?.category ?? "") : "",
      contentType: type,
      fileType,
      contentValue: isEdit
        ? type === "frequency"
          ? String(
              initialValues?.frequencyHz ?? initialValues?.contentValue ?? "",
            )
          : type === "url"
            ? (initialValues?.sourceUrl ?? initialValues?.contentValue ?? "")
            : type === "live"
              ? (initialValues?.url ?? initialValues?.contentValue ?? "")
              : ""
        : "",
    });
  }, [open, isEdit, initialValues, form]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const beforeUpload: UploadProps["beforeUpload"] = (file) => {
    if (loading) {
      return Upload.LIST_IGNORE;
    }

    if (file.size <= 0) {
      message.error("Tệp Media không có nội dung.");
      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_MB * 1024 * 1024) {
      message.error(`Dung lượng file không được vượt quá ${MAX_MB} MB`);
      return Upload.LIST_IGNORE;
    }

    const extensionIndex = file.name.lastIndexOf(".");

    const extension =
      extensionIndex >= 0 ? file.name.slice(extensionIndex).toLowerCase() : "";

    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      message.error("Chỉ hỗ trợ MP4, MP3, WAV, PNG, JPG và JPEG.");

      return Upload.LIST_IGNORE;
    }

    setSelectedFile(file);
    setContentType("file");
    setUploadLink("");

    form.setFieldsValue({
      contentType: "file",
      contentValue: "",
      fileType: undefined,
    });

    return false;
  };

  const handleTabChange = (tab: "link" | "live") => {
    if (isEdit || loading || tab === activeTab) return;

    const type: MediaContentType = tab === "link" ? "url" : "file";

    setActiveTab(tab);
    setContentType(type);
    setSelectedFile(null);
    setUploadLink("");

    form.setFieldsValue({
      contentType: type,
      contentValue: "",
      fileType: undefined,
    });
  };
  const handleApplyUploadLink = () => {
    if (loading || isEdit) return;

    const link = uploadLink.trim();

    if (!link) {
      message.warning("Vui lòng nhập liên kết");
      return;
    }

    try {
      const parsedUrl = new URL(link);

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid URL");
      }
    } catch {
      message.error("Liên kết không hợp lệ");
      return;
    }

    setSelectedFile(null);
    setUploadLink(link);
    setContentType("live");

    form.setFieldsValue({
      contentType: "live",
      contentValue: link,
      fileType: undefined,
    });

    message.success("Đã chọn liên kết phát trực tiếp");
  };
  const handleFinish = async (values: Fields) => {
    if (loading) return;

    const type = isEdit ? (initialValues?.contentType ?? "file") : contentType;

    if (
      !isEdit &&
      activeTab === "live" &&
      type === "file" &&
      !selectedFile &&
      uploadLink.trim()
    ) {
      message.warning("Vui lòng nhấn nút mũi tên để xác nhận liên kết.");
      return;
    }

    if (!isEdit && type === "file" && !selectedFile) {
      message.error("Vui lòng chọn file media");
      return;
    }

    const contentValue =
      !isEdit && type === "live"
        ? uploadLink.trim()
        : (values.contentValue?.trim() ?? "");

    if (type !== "file" && !contentValue) {
      message.error("Vui lòng nhập nội dung media");
      return;
    }

    if (type === "url" || type === "live") {
      try {
        const parsedUrl = new URL(contentValue);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          throw new Error("Invalid URL");
        }
      } catch {
        message.error("Liên kết HTTP hoặc HTTPS không hợp lệ");
        return;
      }
    }

    let resolvedFileType: MediaFileType | undefined;

    if (type === "url") {
      const existingFileType = initialValues?.fileType;
      const detectedFileType = getFileTypeFromUrl(contentValue);

      if (
        isEdit &&
        (existingFileType === "Image" ||
          existingFileType === "Audio" ||
          existingFileType === "Video")
      ) {
        if (detectedFileType && detectedFileType !== existingFileType) {
          message.error("Không được thay đổi loại Media khi cập nhật.");
          return;
        }

        resolvedFileType = existingFileType;
      } else {
        resolvedFileType = detectedFileType;
      }

      if (!resolvedFileType) {
        message.error("Không xác định được loại Media từ liên kết.");
        return;
      }
    }

    if (type === "frequency") {
      const frequency = Number(contentValue);

      if (!Number.isFinite(frequency) || frequency <= 0) {
        message.error("Tần số phải là số hợp lệ lớn hơn 0");
        return;
      }
    }

    try {
      await onSubmit({
        title: values.title.trim(),
        category: values.category,
        contentType: type,
        contentValue: type === "file" ? undefined : contentValue,
        file: selectedFile,
        fileType: resolvedFileType,
      });
    } catch (error) {
      console.error("Lỗi khi lưu Media:", error);
    }
  };
  const existingUrl =
    initialValues?.thumbnail ||
    initialValues?.sourceUrl ||
    initialValues?.url ||
    "";

  const mediaUrl = selectedFile ? previewUrl : isEdit ? existingUrl : "";

  const mime = selectedFile?.type || initialValues?.mimeType || "";

  const isImage =
    mime.startsWith("image/") ||
    (!selectedFile && initialValues?.type === "image");

  const isVideo =
    mime.startsWith("video/") ||
    (!selectedFile && initialValues?.type === "video");

  const isAudio =
    mime.startsWith("audio/") ||
    (!selectedFile && initialValues?.type === "audio");

  const showFile = isEdit ? contentType === "file" : activeTab === "live";

  const showLink = isEdit
    ? contentType === "url" || contentType === "live"
    : activeTab === "link";

  return (
    <AppModal
      open={open}
      title={isEdit ? "Cập nhật file media" : "Thêm file media"}
      width={917}
      className={`media-form-modal ${isEdit ? "media-form-modal--edit" : ""}`}
      onCancel={() => {
        if (!loading) onCancel();
      }}
      footer={null}>
      <Form
        form={form}
        layout="vertical"
        requiredMark
        disabled={loading}
        onFinish={handleFinish}
        className="media-form-modal__form">
        <div className="media-form-modal__columns">
          <section className="media-form-modal__column">
            <Form.Item
              label="Tên media file"
              name="title"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Vui lòng nhập tên media file",
                },
              ]}>
              <Input placeholder="Nhập tên file" maxLength={200} />
            </Form.Item>

            <Form.Item
              label="Lĩnh vực"
              name="category"
              rules={[
                {
                  required: true,
                  message: "Vui lòng chọn lĩnh vực",
                },
              ]}>
              <AppSelect
                width="100%"
                placeholder="Chọn lĩnh vực"
                options={categories.map((category) => ({
                  label: category,
                  value: category,
                }))}
              />
            </Form.Item>

            <Form.Item label="Mô tả" name="description">
              <Input.TextArea rows={6} placeholder="Nhập mô tả" />
            </Form.Item>

            <p className="media-form-modal__required-note">
              <span>*</span> là những trường thông tin bắt buộc
            </p>
          </section>

          <section className="media-form-modal__column">
            <div className="media-form-modal__field-label">
              Nội dung <span>*</span>
            </div>
            {!isEdit ? (
              <div
                className="media-form-modal__content-tabs"
                role="group"
                aria-label="Loại nội dung">
                <button
                  type="button"
                  disabled={loading}
                  className={`media-form-modal__content-tab ${
                    activeTab === "link"
                      ? "media-form-modal__content-tab--active"
                      : ""
                  }`}
                  onClick={() => handleTabChange("link")}>
                  Tệp tin/liên kết
                </button>

                <button
                  type="button"
                  disabled={loading}
                  className={`media-form-modal__content-tab ${
                    activeTab === "live"
                      ? "media-form-modal__content-tab--active"
                      : ""
                  }`}
                  onClick={() => handleTabChange("live")}>
                  Phát trực tiếp
                </button>
              </div>
            ) : (
              <p className="media-form-modal__content-kind">
                {showFile ? "Tệp tin" : showLink ? "Liên kết" : "Tần số"}
              </p>
            )}
            {showFile && (
              <div className="media-form-modal__upload-area">
                {mediaUrl ? (
                  <div className="media-form-modal__file-card">
                    <div className="media-form-modal__preview">
                      {isImage ? (
                        <img
                          src={mediaUrl}
                          alt="Xem trước media"
                          className="media-form-modal__preview-image"
                        />
                      ) : isVideo ? (
                        <video
                          src={mediaUrl}
                          controls
                          preload="metadata"
                          className="media-form-modal__video"
                        />
                      ) : isAudio ? (
                        <div className="media-form-modal__audio">
                          <audio src={mediaUrl} controls />
                        </div>
                      ) : (
                        <div className="media-form-modal__no-preview">
                          Chưa có bản xem trước
                        </div>
                      )}
                    </div>

                    <div className="media-form-modal__file-details">
                      <strong>Tên tệp</strong>

                      <div
                        className="media-form-modal__filename"
                        title={
                          selectedFile?.name ||
                          initialValues?.fileName ||
                          initialValues?.title
                        }>
                        {selectedFile?.name ||
                          initialValues?.fileName ||
                          initialValues?.title ||
                          "—"}
                      </div>

                      <div className="media-form-modal__file-meta">
                        <span>
                          Dung lượng
                          <br />
                          {selectedFile
                            ? `${(selectedFile.size / 1024 / 1024).toFixed(
                                2,
                              )} MB`
                            : `${initialValues?.sizeMB ?? 0} MB`}
                        </span>

                        {!isEdit && (
                          <button
                            type="button"
                            className="media-form-modal__delete-file"
                            disabled={loading}
                            onClick={() => setSelectedFile(null)}
                            aria-label="Xóa tệp">
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : isEdit ? (
                  <div className="media-form-modal__no-file">
                    Chưa có nội dung xem trước
                  </div>
                ) : (
                  <div className="media-form-modal__upload-box">
                    <Upload.Dragger
                      accept={ALLOWED_EXTENSIONS.join(",")}
                      disabled={loading}
                      showUploadList={false}
                      beforeUpload={beforeUpload}
                      multiple={false}
                      className="media-form-modal__dragger">
                      <UploadCloud size={40} color="var(--color-primary)" />

                      <div className="media-form-modal__upload-title">
                        Kéo tệp vào đây hoặc <span>tải tệp lên</span>
                      </div>

                      <p className="media-form-modal__upload-description">
                        Dung lượng tệp lên tới 1GB và đạt hiệu quả cao với tệp
                        dưới 300MB.
                      </p>
                    </Upload.Dragger>

                    <div className="media-form-modal__upload-divider" />

                    <div className="media-form-modal__upload-link">
                      <Input
                        value={uploadLink}
                        disabled={loading}
                        placeholder="Tải tệp lên bằng liên kết"
                        onChange={(event) => {
                          setUploadLink(event.target.value);

                          if (contentType === "live") {
                            setContentType("file");
                            form.setFieldsValue({
                              contentType: "file",
                              contentValue: "",
                            });
                          }
                        }}
                        onPressEnter={(event) => {
                          event.preventDefault();
                          handleApplyUploadLink();
                        }}
                      />

                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleApplyUploadLink}
                        aria-label="Sử dụng liên kết">
                        <ArrowRight size={22} />
                      </button>
                    </div>
                  </div>
                )}

                {isEdit && (
                  <p className="media-form-modal__hint">
                    Chỉ được cập nhật thông tin Media, không được thay đổi tệp
                    gốc.
                  </p>
                )}
              </div>
            )}
            {showLink && (
              <div className="media-form-modal__link-fields">
                <Form.Item
                  name="contentValue"
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: "Vui lòng nhập liên kết",
                    },
                    {
                      type: "url",
                      message: "Liên kết không hợp lệ",
                    },
                  ]}>
                  <Input placeholder="Nhập liên kết" />
                </Form.Item>
              </div>
            )}

            {contentType === "frequency" && (
              <Form.Item
                name="contentValue"
                rules={[
                  {
                    required: true,
                    message: "Vui lòng nhập tần số",
                  },
                ]}>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  placeholder="Nhập tần số Hz"
                />
              </Form.Item>
            )}
          </section>
        </div>

        <div className="media-form-modal__actions">
          <AppButton
            variant="outline"
            width={120}
            height={44}
            disabled={loading}
            onClick={onCancel}>
            Hủy
          </AppButton>

          <AppButton
            width={120}
            height={44}
            htmlType="submit"
            loading={loading}
            disabled={loading}>
            {isEdit ? "Lưu" : "Tiếp tục"}
          </AppButton>
        </div>
      </Form>
    </AppModal>
  );
}

export default MediaFormModal;
