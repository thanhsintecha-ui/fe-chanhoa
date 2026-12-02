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
import { authApi } from "../../../api/authApi";
import { templateApi } from "../../../api/templateApi";
import { mediaApi } from "../../../api/mediaApi";
import { broadcastApi } from "../../../api/broadcastApi";
import type { TemplateUsedNewsItem } from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";
import { mapTemplateResponseToStoredSourceTemplate } from "./utils/templateMapper";

import {
  facilityNewsTypeOptions,
  facilityNewsApprovalOptions,
  facilityNewsBroadcastOptions,
  facilityNewsRepeatOptions,
} from "../../facilities/data/facilitiesPlaylistNews.mock";
import {
  mapFormDataToTemplateUpsertRequest,
  mapMediaListToTemplateSources,
} from "../../../utils/templateMapper";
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
  const [accountScope, setAccountScope] = useState<{
    facilityId: string;
    organizationId: string;
  } | null>(null);

  const [scopeLoading, setScopeLoading] = useState(true);

  const isCreate = mode === "create";
  const isEdit = mode === "edit";
  const isView = mode === "view";
  const targetFacilityId = isCreate
    ? accountScope?.facilityId
    : template?.facilityId;

  const targetOrganizationId = isCreate
    ? accountScope?.organizationId
    : template?.organizationId;

  useEffect(() => {
    if (!isCreate) {
      setScopeLoading(false);
      return;
    }

    let isMounted = true;

    const fetchAccountScope = async () => {
      setScopeLoading(true);
      setAccountScope(null);

      try {
        const user = await authApi.getMe();

        if (!isMounted) return;

        if (!user.facilityId || !user.organizationId) {
          message.error("Tài khoản chưa được gán tổ chức hoặc cơ sở");
          return;
        }

        setAccountScope({
          facilityId: user.facilityId,
          organizationId: user.organizationId,
        });
      } catch {
        if (isMounted) {
          message.error("Không thể tải thông tin tài khoản");
        }
      } finally {
        if (isMounted) {
          setScopeLoading(false);
        }
      }
    };

    void fetchAccountScope();

    return () => {
      isMounted = false;
    };
  }, [isCreate]);

  // Nạp danh sách Media hợp lệ cho bản mẫu
  useEffect(() => {
    let isMounted = true;

    setSources([]);

    if (!targetFacilityId || !targetOrganizationId) {
      return;
    }

    const fetchSources = async () => {
      try {
        const mediaItems = await mediaApi.getAll();

        if (!isMounted) return;

        setSources(
          mapMediaListToTemplateSources(
            mediaItems.filter(
              (item) => item.organizationId === targetOrganizationId,
            ),
            targetFacilityId,
          ),
        );
      } catch {
        if (isMounted) {
          setSources([]);
          message.error("Không thể tải danh sách nguồn Media");
        }
      }
    };

    void fetchSources();

    return () => {
      isMounted = false;
    };
  }, [targetFacilityId, targetOrganizationId]);

  // Nạp dữ liệu bản mẫu từ API
  useEffect(() => {
    if (isCreate || !templateId) {
      setTemplate(undefined);
      setLoading(false);
      return;
    }

    let isMounted = true;

    setTemplate(undefined);
    setLoading(true);

    const fetchTemplateDetail = async () => {
      try {
        const res = await templateApi.getById(templateId);

        if (!isMounted) return;

        if (res) {
          setTemplate(mapTemplateResponseToStoredSourceTemplate(res));
        }
      } catch (error) {
        if (!isMounted) return;

        console.error("Lỗi khi tải chi tiết bản mẫu:", error);

        setTemplate(undefined);

        message.error("Không tìm thấy hoặc không thể tải chi tiết bản mẫu");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void fetchTemplateDetail();

    return () => {
      isMounted = false;
    };
  }, [isCreate, templateId]);

  const isInUse = template?.usageStatus === "in_use";

  // Quay lại danh sách hoặc trang chi tiết
  // Quay về danh sách bản mẫu.
  const handleCancel = () => {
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
    if (!isCreate && !isEdit) return;

    if (isEdit && (!templateId || template?.id !== templateId)) {
      message.error("Thông tin bản mẫu không hợp lệ");
      return;
    }

    if (!targetFacilityId || !targetOrganizationId) {
      message.error("Không xác định được cơ sở sở hữu bản mẫu");
      return;
    }

    try {
      const requestPayload = mapFormDataToTemplateUpsertRequest(
        data,
        targetFacilityId,
        targetOrganizationId,
      );

      if (isCreate) {
        const created = await templateApi.create(requestPayload);

        message.success("Thêm bản mẫu thành công");

        navigate(`/sources/templates`);
        return;
      }

      if (isEdit && templateId) {
        await templateApi.update(templateId, requestPayload);

        message.success("Cập nhật bản mẫu thành công");

        navigate(`/sources/templates`);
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

  useEffect(() => {
    if (isCreate || !template || isInUse || (isView && activeTab === "news")) {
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
  }, [setActions, template, isCreate, isInUse, isView, activeTab]);

  // Hiển thị trạng thái đang tải
  if (loading || (isCreate && scopeLoading)) {
    return (
      <div
        className="source-template-detail__loading"
        style={{ textAlign: "center", padding: "100px 0" }}>
        <Spin size="large" tip="Đang tải thông tin bản mẫu..." />
      </div>
    );
  }

  // Không xác định được cơ sở khi thêm mới
  if (isCreate && !accountScope) {
    return (
      <div className="source-template-detail__not-found">
        <Empty description="Không xác định được cơ sở của tài khoản">
          <AppButton
            variant="outline"
            onClick={() => navigate("/sources/templates")}>
            Quay lại
          </AppButton>
        </Empty>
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
