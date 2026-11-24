import { useCallback, useEffect, useState } from "react";
import { Empty, Spin, message } from "antd";
import { Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import AppTabs from "../../../components/common/AppTabs";
import AppButton from "../../../components/common/AppButton";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import TemplateForm from "../../../components/templates/TemplateForm";
import TemplateUsedNews from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";

import { useActionPanel } from "../../../contexts/ActionPanelContext";
import { useFacility } from "../../../contexts/FacilityContext";
import { templateApi } from "../../../api/templateApi";
import { mediaApi } from "../../../api/mediaApi";
import { broadcastApi } from "../../../api/broadcastApi";
import type { TemplateUsedNewsItem } from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";
import {
  mapFormDataToTemplateUpsertRequest,
  mapTemplateResponseToStoredSourceTemplate,
} from "./utils/templateMapper";

import {
  facilityNewsTypeOptions,
  facilityNewsApprovalOptions,
  facilityNewsBroadcastOptions,
  facilityNewsRepeatOptions,
} from "../../facilities/data/facilitiesPlaylistNews.mock";

import type {
  TemplateFormData,
  TemplateFormMode,
  TemplateSource,
} from "../../../types/template.types";
import type { StoredSourceTemplate } from "./types/sourceTemplate.types";

import "./SourceTemplateFormPage.css";

interface SourceTemplateFormPageProps {
  mode: TemplateFormMode;
}

type DetailTab = "information" | "news";

const filterOptions = {
  newsTypes: facilityNewsTypeOptions,
  approvals: facilityNewsApprovalOptions,
  broadcasts: facilityNewsBroadcastOptions,
  repeats: facilityNewsRepeatOptions,
};

function SourceTemplateFormPage({ mode }: SourceTemplateFormPageProps) {
  const navigate = useNavigate();
  const { setActions } = useActionPanel();
  const { selectedFacilityId, selectedFacility, facilities } = useFacility();

  const { templateId } = useParams<{
    templateId: string;
  }>();

  const [activeTab, setActiveTab] = useState<DetailTab>("information");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [template, setTemplate] = useState<StoredSourceTemplate | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [sources, setSources] = useState<TemplateSource[]>([]);

  const isCreate = mode === "create";
  const isEdit = mode === "edit";
  const isView = mode === "view";

  // Nạp danh sách media từ API làm sources cho template
  useEffect(() => {
    let isMounted = true;
    const fetchSources = async () => {
      try {
        const mediaItems = await mediaApi.getAll();
        if (isMounted && mediaItems) {
          const mappedSources: TemplateSource[] = mediaItems.map((item) => {
            let type: "video" | "audio" | "image" = "image";
            const lowerType = (item.fileType || "").toLowerCase();
            if (lowerType.includes("video") || item.sourceType === 1) {
              type = "video";
            } else if (lowerType.includes("audio") || item.sourceType === 2) {
              type = "audio";
            }

            return {
              id: item.id,
              name: item.mediaName,
              type,
              thumbnail:
                item.url ||
                "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=640&q=80",
              url: item.url || "",
              resolution: ["1920 x 1080"],
              createdBy: item.createdBy || undefined,
              createdAt: item.createdAt,
            };
          });

          setSources(mappedSources);
        }
      } catch (err) {
        console.warn("Không thể nạp media làm nguồn template:", err);
        if (isMounted) setSources([]);
      }
    };

    fetchSources();
    return () => {
      isMounted = false;
    };
  }, []);

  // Nạp dữ liệu bản mẫu từ API
  useEffect(() => {
    if (isCreate || !templateId) {
      setTemplate(undefined);
      return;
    }

    let isMounted = true;
    const fetchTemplateDetail = async () => {
      try {
        setLoading(true);
        const res = await templateApi.getById(templateId);
        if (isMounted && res) {
          setTemplate(mapTemplateResponseToStoredSourceTemplate(res));
        }
      } catch (error) {
        console.error("Lỗi khi tải chi tiết bản mẫu:", error);
        message.error("Không tìm thấy hoặc không thể tải chi tiết bản mẫu");
        if (isMounted) {
          setTemplate(undefined);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchTemplateDetail();
    return () => {
      isMounted = false;
    };
  }, [isCreate, templateId]);

  const isInUse = template?.usageStatus === "in_use";

  // Quay lại danh sách hoặc trang chi tiết
  const handleCancel = () => {
    if (isEdit && templateId) {
      navigate(`/sources/templates/${templateId}`);
      return;
    }

    navigate("/sources/templates");
  };

  // Chuyển sang trang chỉnh sửa
  const handleEdit = () => {
    if (!templateId) return;

    if (isInUse) {
      message.warning("Không thể chỉnh sửa bản mẫu đang sử dụng");
      return;
    }

    navigate(`/sources/templates/${templateId}/edit`);
  };

  // Thêm hoặc cập nhật bản mẫu
  const handleSave = async (data: TemplateFormData) => {
    try {
      // Xác định facilityId hợp lệ
      const facilityId =
        selectedFacilityId ||
        selectedFacility?.id ||
        (facilities && facilities[0]?.id);

      if (!facilityId) {
        message.error("Vui lòng chọn cơ sở hợp lệ trước khi tạo bản mẫu");
        return;
      }

      const orgId = selectedFacility?.organizationId || null;
      const requestPayload = mapFormDataToTemplateUpsertRequest(
        data,
        facilityId,
        orgId,
      );

      if (isCreate) {
        const created = await templateApi.create(requestPayload);
        message.success("Thêm bản mẫu thành công");
        navigate(`/sources/templates/${created.id}`);
        return;
      }

      if (isEdit && templateId) {
        await templateApi.update(templateId, requestPayload);
        message.success("Cập nhật bản mẫu thành công");
        navigate(`/sources/templates/${templateId}`);
      }
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : isCreate
            ? "Không thể lưu bản mẫu"
            : "Không thể cập nhật bản mẫu",
      );
    }
  };

  // Xóa bản mẫu
  const handleDelete = async () => {
    if (!templateId) return;

    try {
      await templateApi.delete(templateId);
      setDeleteOpen(false);
      message.success("Xóa bản mẫu thành công");
      navigate("/sources/templates");
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Không thể xóa bản mẫu",
      );
    }
  };

  const handleLoadNews = useCallback(
    async (id: string): Promise<TemplateUsedNewsItem[]> => {
      try {
        const res = await broadcastApi.getList({
          pageIndex: 1,
          pageSize: 100,
        });
        if (!res?.items) return [];
        return res.items
          .filter(
            (b) =>
              b.description?.includes(id) ||
              (template && b.broadcastName?.includes(template.name)),
          )
          .map((b) => ({
            id: b.id,
            templateId: id,
            code: b.broadcastCode || b.id.substring(0, 8),
            title: b.broadcastName,
            newsType: b.isPriority ? "urgent" : "normal",
            approvalStatus: b.status,
            broadcastStatus: b.status,
            repeatType: "none",
            startDate: b.createdAt ? b.createdAt.substring(0, 10) : null,
            endDate: null,
            broadcastTime: "-",
            facilityName: b.facilityName || "-",
            createdBy: "Hệ thống",
          }));
      } catch (err) {
        console.warn("Lỗi khi tải bản tin sử dụng bản mẫu:", err);
        return [];
      }
    },
    [template],
  );

  const handleDeleteNews = useCallback(async (_tid: string, ids: string[]) => {
    try {
      await Promise.all(ids.map((id) => broadcastApi.delete(id)));
      message.success(`Đã xóa ${ids.length} bản tin thành công`);
    } catch (err: any) {
      console.error("Lỗi xóa bản tin:", err);
      message.error(`Không thể xóa bản tin: ${err?.message || "Lỗi máy chủ"}`);
    }
  }, []);

  // ActionPanel:
  // - Không hiển thị khi thêm mới
  // - Không cho xóa bản mẫu đang sử dụng
  // - Tab Bản tin sử dụng tự quản lý ActionPanel
  useEffect(() => {
    if (!template || isInUse || (isView && activeTab === "news")) {
      setActions([]);
      return;
    }

    setActions([
      {
        key: "delete",
        icon: <Trash2 />,
        tooltip: "Xóa bản mẫu",
        danger: true,
        onClick: () => setDeleteOpen(true),
      },
    ]);

    return () => {
      setActions([]);
    };
  }, [setActions, template, isInUse, isView, activeTab]);

  if (loading) {
    return (
      <div className="source-template-detail__loading" style={{ textAlign: "center", padding: "100px 0" }}>
        <Spin size="large" tip="Đang tải thông tin bản mẫu..." />
      </div>
    );
  }

  // Không tìm thấy bản mẫu
  if (!isCreate && !template) {
    return (
      <div className="source-template-detail__not-found">
        <Empty description="Không tìm thấy bản mẫu">
          <AppButton
            variant="outline"
            onClick={() => navigate("/sources/templates")}>
            Quay lại
          </AppButton>
        </Empty>
      </div>
    );
  }

  // Không cho chỉnh sửa bản mẫu đang sử dụng
  if (isEdit && isInUse) {
    return (
      <div className="source-template-detail__not-found">
        <Empty description="Không thể chỉnh sửa bản mẫu đang sử dụng">
          <AppButton
            variant="outline"
            onClick={() => navigate(`/sources/templates/${templateId}`)}>
            Quay lại
          </AppButton>
        </Empty>
      </div>
    );
  }

  return (
    <div className="source-template-detail">
      {/* Tab chỉ hiển thị khi xem chi tiết */}
      {isView && (
        <AppTabs
          className="source-template-detail__tabs"
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key as DetailTab)}
          items={[
            {
              key: "information",
              label: "Thông tin bản mẫu",
            },
            {
              key: "news",
              label: "Bản tin sử dụng",
            },
          ]}
        />
      )}

      {/* Form thêm / sửa / xem chi tiết */}
      {(!isView || activeTab === "information") && (
        <TemplateForm
          mode={mode}
          sources={sources}
          initialData={template}
          onCancel={handleCancel}
          onSave={handleSave}
          onEdit={handleEdit}
        />
      )}

      {/* Tab bản tin sử dụng */}
      {isView && activeTab === "news" && template && (
        <TemplateUsedNews
          templateId={template.id}
          loadNews={handleLoadNews}
          deleteNews={handleDeleteNews}
          filterOptions={filterOptions}
        />
      )}

      {/* Modal xác nhận xóa */}
      <AppConfirmModal
        open={deleteOpen}
        type="delete"
        title="Xóa bản mẫu"
        description={`Bạn có chắc chắn muốn xóa bản mẫu "${template?.name ?? ""}" không?`}
        confirmText="Xóa"
        cancelText="Hủy"
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}

export default SourceTemplateFormPage;
