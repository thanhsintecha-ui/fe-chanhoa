import { useEffect, useMemo, useState } from "react";
import { Form, Input, InputNumber, message } from "antd";

import AppButton from "../../common/AppButton";
import AppModal from "../../common/AppModal";

import TemplateSourcePicker from "./TemplateSourcePicker";
import TemplatePreview from "./TemplatePreview";
import TemplateLayerList from "./TemplateLayerList";

import type {
  TemplateSource,
  TemplateFormData,
  TemplateFormMode,
  TemplateLayer,
} from "../../../types/template.types";

import "./TemplateForm.css";

interface TemplateFormProps {
  mode: TemplateFormMode;
  sources: TemplateSource[];
  initialData?: TemplateFormData;
  onCancel: () => void;
  onSave?: (data: TemplateFormData) => void;
  onEdit?: () => void;
  canEdit?: boolean;
  saving?: boolean;
}

const MAX_INTEGER = 2147483647;

const emptyData: TemplateFormData = {
  name: "",
  screenHeight: null,
  screenWidth: null,
  duration: "00:00:00",
  layers: [],
};

// Giới hạn kích thước và vị trí layer trong màn hình.
function normalizeLayer(
  layer: TemplateLayer,
  screenWidth: number,
  screenHeight: number,
): TemplateLayer {
  const width = Math.min(100, Math.max(0.01, Number(layer.width.toFixed(2))));

  const height = Math.min(100, Math.max(0.01, Number(layer.height.toFixed(2))));

  const maxX = Math.max(0, Math.floor(screenWidth * (1 - width / 100) + 1e-8));

  const maxY = Math.max(
    0,
    Math.floor(screenHeight * (1 - height / 100) + 1e-8),
  );

  return {
    ...layer,

    width,
    height,

    x: Math.min(maxX, Math.max(0, Math.round(layer.x))),

    y: Math.min(maxY, Math.max(0, Math.round(layer.y))),

    zIndex: Math.min(MAX_INTEGER, Math.max(0, Math.round(layer.zIndex))),
  };
}

function TemplateForm({
  mode,
  sources,
  initialData,
  onCancel,
  onSave,
  onEdit,
  canEdit = true,
  saving = false,
}: TemplateFormProps) {
  const isView = mode === "view";
  const isCreate = mode === "create";
  const isDisabled = isView || saving;

  const [form] = Form.useForm<TemplateFormData>();

  const [layers, setLayers] = useState<TemplateLayer[]>([]);

  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);

  const [isPresenting, setIsPresenting] = useState(false);

  const screenWidth = Form.useWatch("screenWidth", form);
  const screenHeight = Form.useWatch("screenHeight", form);

  const previewWidth = Number(screenWidth) || 1920;
  const previewHeight = Number(screenHeight) || 1080;

  // Khởi tạo dữ liệu form.
  useEffect(() => {
    const data = initialData ?? emptyData;

    form.setFieldsValue({
      name: data.name,
      screenWidth: data.screenWidth,
      screenHeight: data.screenHeight,
    });

    setLayers(
      data.layers.map((layer) => ({
        ...layer,
      })),
    );

    setActiveLayerId(data.layers[0]?.id ?? null);
    setIsPresenting(false);
  }, [initialData, form]);

  // Danh sách Media đã được chọn.
  const selectedIds = useMemo(
    () =>
      Array.from(
        new Set(layers.map((layer) => layer.sourceId).filter(Boolean)),
      ),
    [layers],
  );

  // Layer đang được chọn.
  const activeLayer = layers.find((layer) => layer.id === activeLayerId);

  // Chọn hoặc bỏ chọn nguồn thông tin.
  const toggleSource = (sourceId: string) => {
    if (isDisabled) return;

    const source = sources.find((item) => item.id === sourceId);

    if (!source) return;

    const existing = layers.some((layer) => layer.sourceId === sourceId);

    // Bỏ chọn nguồn.
    if (existing) {
      const nextLayers = layers.filter((layer) => layer.sourceId !== sourceId);

      setLayers(nextLayers);

      if (!nextLayers.some((layer) => layer.id === activeLayerId)) {
        setActiveLayerId(nextLayers[0]?.id ?? null);
      }

      return;
    }

    // Xác định z-index lớn nhất.
    const maxZIndex = layers.reduce(
      (max, layer) => Math.max(max, layer.zIndex),
      0,
    );

    // Tạo layer mới.
    const newLayer: TemplateLayer = {
      id: crypto.randomUUID(),
      sourceId,

      width: 100,
      height: 100,

      x: 0,
      y: 0,

      zIndex: Math.min(MAX_INTEGER, maxZIndex + 1),

      hasAudio: source.type === "video" || source.type === "audio",
    };

    setLayers((previous) => [...previous, newLayer]);

    setActiveLayerId(newLayer.id);
  };

  // Cập nhật thuộc tính layer đang chọn.
  const updateActiveLayer = (
    field: "width" | "height" | "x" | "y" | "zIndex",
    value: number | null,
  ) => {
    if (
      isDisabled ||
      !activeLayer ||
      value === null ||
      !Number.isFinite(value)
    ) {
      return;
    }

    setLayers((previous) =>
      previous.map((layer) =>
        layer.id === activeLayerId
          ? normalizeLayer(
              {
                ...layer,
                [field]: value,
              },
              previewWidth,
              previewHeight,
            )
          : layer,
      ),
    );
  };

  // Cập nhật layer từ danh sách bên phải.
  const updateLayer = (layerId: string, changes: Partial<TemplateLayer>) => {
    if (isDisabled) return;

    setLayers((previous) =>
      previous.map((layer) =>
        layer.id === layerId
          ? normalizeLayer(
              {
                ...layer,
                ...changes,
              },
              previewWidth,
              previewHeight,
            )
          : layer,
      ),
    );

    setActiveLayerId(layerId);
  };

  // Mở chế độ trình chiếu.
  const handlePresent = () => {
    if (saving) return;

    const hasMedia = layers.some((layer) =>
      sources.some((source) => source.id === layer.sourceId),
    );

    if (!hasMedia) {
      message.warning("Vui lòng chọn ít nhất một nguồn thông tin");

      return;
    }

    setIsPresenting(true);
  };

  // Lưu dữ liệu bản mẫu.
  const handleSave = async () => {
    if (isDisabled) return;

    try {
      const values = await form.validateFields();

      const width = Number(values.screenWidth);
      const height = Number(values.screenHeight);

      if (layers.length === 0) {
        message.warning("Vui lòng chọn ít nhất một nguồn thông tin");

        return;
      }

      // Bản mẫu mới phải có ít nhất một Media hợp lệ.
      if (
        isCreate &&
        !layers.some((layer) =>
          sources.some((source) => source.id === layer.sourceId),
        )
      ) {
        message.warning("Vui lòng chọn ít nhất một nguồn thông tin");

        return;
      }

      // Kiểm tra thông số của các layer.
      const invalidLayer = layers.find(
        (layer) =>
          !Number.isFinite(layer.width) ||
          !Number.isFinite(layer.height) ||
          !Number.isFinite(layer.x) ||
          !Number.isFinite(layer.y) ||
          !Number.isFinite(layer.zIndex),
      );

      if (invalidLayer) {
        message.warning("Thông số vùng nội dung không hợp lệ");

        return;
      }

      const normalizedLayers = layers.map((layer) =>
        normalizeLayer(layer, width, height),
      );

      setLayers(normalizedLayers);

      onSave?.({
        ...initialData,

        name: values.name.trim(),

        screenHeight: height,
        screenWidth: width,

        duration: initialData?.duration ?? "00:00:00",

        layers: normalizedLayers,
      });
    } catch {
      // Ant Design hiển thị lỗi validate trên form.
      return;
    }
  };

  return (
    <div className="template-form">
      {/* SIDEBAR */}
      <section className="template-form__sidebar">
        <h2>{isCreate ? "Thêm mới" : isView ? "Chi tiết" : "Cập nhật"}</h2>

        <Form
          form={form}
          layout="vertical"
          className="template-form__fields"
          requiredMark={(label, { required }) => (
            <>
              {label}

              {required && (
                <span className="template-form__required-star">{" *"}</span>
              )}
            </>
          )}>
          {/* Tên bản mẫu */}
          <Form.Item
            label="Tên bản mẫu"
            name="name"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập tên bản mẫu",
              },
            ]}>
            <Input
              placeholder="Nhập tại đây"
              disabled={isDisabled}
              maxLength={200}
            />
          </Form.Item>

          {/* Tỷ lệ màn hình */}
          <div className="template-form__field-group">
            <label>Tỷ lệ màn hình</label>

            <div className="template-form__two-inputs">
              <Form.Item
                name="screenHeight"
                rules={[
                  {
                    required: true,
                    message: "Nhập chiều cao",
                  },
                  {
                    type: "integer",
                    min: 1,
                    max: MAX_INTEGER,
                    message: "Chiều cao không hợp lệ",
                  },
                ]}>
                <InputNumber
                  min={1}
                  max={MAX_INTEGER}
                  placeholder="Chiều cao"
                  disabled={isDisabled}
                  controls={false}
                  precision={0}
                />
              </Form.Item>

              <Form.Item
                name="screenWidth"
                rules={[
                  {
                    required: true,
                    message: "Nhập chiều ngang",
                  },
                  {
                    type: "integer",
                    min: 1,
                    max: MAX_INTEGER,
                    message: "Chiều ngang không hợp lệ",
                  },
                ]}>
                <InputNumber
                  min={1}
                  max={MAX_INTEGER}
                  placeholder="Chiều ngang"
                  disabled={isDisabled}
                  controls={false}
                  precision={0}
                />
              </Form.Item>
            </div>
          </div>
        </Form>

        {/* Ghi chú trường bắt buộc */}
        {!isView && (
          <p className="template-form__required-note">
            <span>*</span> là những trường thông tin bắt buộc
          </p>
        )}

        {/* Danh sách nguồn thông tin */}
        <div className="template-form__sources">
          <h3>Nguồn thông tin</h3>

          <TemplateSourcePicker
            sources={sources}
            selectedIds={selectedIds}
            disabled={isDisabled}
            onToggle={toggleSource}
          />
        </div>
      </section>

      {/* WORKSPACE */}
      <section className="template-form__workspace">
        <div className="template-form__design">
          <div className="template-form__editor">
            {/* Vùng thiết kế bản mẫu */}
            <TemplatePreview
              layers={layers}
              sources={sources}
              activeLayerId={activeLayerId}
              screenWidth={previewWidth}
              screenHeight={previewHeight}
              onSelect={setActiveLayerId}
            />

            {/* Thuộc tính layer */}
            <div className="template-form__properties">
              {/* Kích thước */}
              <div className="template-form__property-group">
                <label>Kích thước (%)</label>

                <div className="template-form__two-inputs">
                  <InputNumber
                    placeholder="Chiều cao"
                    min={0.01}
                    max={100}
                    precision={2}
                    controls={false}
                    disabled={isDisabled || !activeLayer}
                    value={activeLayer?.height}
                    onChange={(value) => updateActiveLayer("height", value)}
                  />

                  <InputNumber
                    placeholder="Chiều ngang"
                    min={0.01}
                    max={100}
                    precision={2}
                    controls={false}
                    disabled={isDisabled || !activeLayer}
                    value={activeLayer?.width}
                    onChange={(value) => updateActiveLayer("width", value)}
                  />
                </div>
              </div>

              {/* Vị trí hiển thị */}
              <div className="template-form__property-group">
                <label>Vị trí hiển thị (pixel)</label>

                <div className="template-form__two-inputs">
                  <InputNumber
                    min={0}
                    max={MAX_INTEGER}
                    precision={0}
                    controls={false}
                    placeholder="0"
                    disabled={isDisabled || !activeLayer}
                    value={activeLayer?.x}
                    onChange={(value) => updateActiveLayer("x", value)}
                  />

                  <InputNumber
                    min={0}
                    max={MAX_INTEGER}
                    precision={0}
                    controls={false}
                    placeholder="0"
                    disabled={isDisabled || !activeLayer}
                    value={activeLayer?.y}
                    onChange={(value) => updateActiveLayer("y", value)}
                  />
                </div>
              </div>

              {/* Z-index */}
              <div className="template-form__property-group">
                <label>z-index</label>

                <InputNumber
                  min={0}
                  max={MAX_INTEGER}
                  precision={0}
                  controls={false}
                  placeholder="0"
                  disabled={isDisabled || !activeLayer}
                  value={activeLayer?.zIndex}
                  onChange={(value) => updateActiveLayer("zIndex", value)}
                />
              </div>

              {/* Nút trình chiếu */}
              {isCreate && (
                <div className="template-form__present-action">
                  <AppButton
                    variant="primary"
                    width="100%"
                    disabled={saving}
                    onClick={handlePresent}>
                    Trình chiếu
                  </AppButton>
                </div>
              )}
            </div>
          </div>

          {/* Danh sách layer */}
          <TemplateLayerList
            layers={layers}
            sources={sources}
            activeLayerId={activeLayerId}
            onSelect={setActiveLayerId}
            onUpdateLayer={updateLayer}
            disabled={isDisabled}
          />
        </div>

        {/* Các nút thao tác */}
        <div className="template-form__actions">
          <AppButton
            variant="outline"
            width={136}
            onClick={onCancel}
            disabled={saving}>
            Hủy
          </AppButton>

          {isView ? (
            canEdit &&
            onEdit && (
              <AppButton variant="primary" width={158} onClick={onEdit}>
                Chỉnh sửa
              </AppButton>
            )
          ) : (
            <AppButton
              variant="primary"
              width={158}
              disabled={saving}
              onClick={handleSave}>
              {saving ? "Đang lưu..." : "Lưu"}
            </AppButton>
          )}
        </div>
      </section>

      {/* MODAL TRÌNH CHIẾU */}
      <AppModal
        open={isPresenting}
        onCancel={() => setIsPresenting(false)}
        footer={null}
        width="90vw"
        centered
        className="template-form__presentation-modal">
        {isPresenting && (
          <div className="template-form__presentation">
            <TemplatePreview
              layers={layers}
              sources={sources}
              activeLayerId={null}
              screenWidth={previewWidth}
              screenHeight={previewHeight}
              onSelect={() => {}}
              presentation
            />
          </div>
        )}
      </AppModal>
    </div>
  );
}

export default TemplateForm;
