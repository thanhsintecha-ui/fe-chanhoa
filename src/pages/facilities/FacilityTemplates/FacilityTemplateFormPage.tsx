import { useCallback, useEffect, useState } from "react";
import { Empty, Spin, message } from "antd";
import { Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import AppTabs from "../../../components/common/AppTabs";
import AppButton from "../../../components/common/AppButton";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import TemplateForm from "../../../components/templates/TemplateForm";
import TemplateUsedNews from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";
import type { TemplateUsedNewsItem } from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";

import { useActionPanel } from "../../../contexts/ActionPanelContext";
import { useFacility } from "../../../contexts/FacilityContext";
import { templateApi } from "../../../api/templateApi";
import { mediaApi } from "../../../api/mediaApi";
import { broadcastApi } from "../../../api/broadcastApi";

import {
  mapFormDataToTemplateUpsertRequest,
  mapTemplateResponseToStoredSourceTemplate,
} from "../../sources/templates/utils/templateMapper";

import { facilityTemplateSourcesMock } from "../data/facilitiesTemplateSources.mock";
import {
  createFacilityTemplateUsedNewsMock,
  deleteFacilityTemplateUsedNews,
} from "../data/facilitiesTemplateUsedNews.mock";

import {
  facilityNewsTypeOptions,
  facilityNewsApprovalOptions,
  facilityNewsBroadcastOptions,
  facilityNewsRepeatOptions,
} from "../data/facilitiesPlaylistNews.mock";

import {
  findFacilityTemplate,
  saveStoredTemplate,
  deleteStoredTemplates,
} from "../data/facilityTemplateStorage";

import type {
  TemplateFormData,
  TemplateFormMode,
  TemplateSource,
} from "../../../types/template.types";

import "./FacilityTemplateFormPage.css";

interface FacilityTemplateFormPageProps {
  mode: TemplateFormMode;
}

type DetailTab = "information" | "news";

const filterOptions = {
  newsTypes: facilityNewsTypeOptions,
  approvals: facilityNewsApprovalOptions,
  broadcasts: facilityNewsBroadcastOptions,
  repeats: facilityNewsRepeatOptions,
};

function FacilityTemplateFormPage({ mode }: FacilityTemplateFormPageProps) {
  const navigate = useNavigate();
  const { setActions } = useActionPanel();
  const { selectedFacility } = useFacility();

  const { facilityId, templateId } = useParams<{
    facilityId: string;
    templateId: string;
  }>();

  const [activeTab, setActiveTab] = useState<DetailTab>("information");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);

  const [template, setTemplate] = useState<TemplateFormData | undefined>(undefined);
  const [sources, setSources] = useState<TemplateSource[]>(facilityTemplateSourcesMock);
  const [usedNewsList, setUsedNewsList] = useState<TemplateUsedNewsItem[]>([]);

  const isCreate = mode === "create";
  const isEdit = mode === "edit";
  const isView = mode === "view";

  // Nạp danh sách nguồn media thực tế từ backend
  useEffect(() => {
    let isMounted = true;
    const fetchSources = async () => {
      try {
        const mediaItems = await mediaApi.getAll();
        if (isMounted && mediaItems && mediaItems.length > 0) {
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
              thumbnail: item.url || "",
              url: item.url || "",
            };
          });
          setSources(mappedSources);
        }
      } catch (err) {
        console.warn("Không thể tải nguồn media từ API, sử dụng fallback:", err);
      }
    };

    fetchSources();
    return () => {
      isMounted = false;
    };
  }, []);

  // Lấy dữ liệu chi tiết bản mẫu từ API
  useEffect(() => {
    let isMounted = true;
    if (isCreate || !facilityId || !templateId) {
      setTemplate(undefined);
      return;
    }

    const fetchDetail = async () => {
      try {
        setLoading(true);
        const res = await templateApi.getById(templateId);
        if (isMounted && res) {
          const mapped = mapTemplateResponseToStoredSourceTemplate(res);
          setTemplate(mapped);
          return;
        }
      } catch (err) {
        console.warn("Không thể lấy bản mẫu từ API, sử dụng fallback:", err);
      }

      // Fallback từ local storage / mock
      if (isMounted) {
        const local = findFacilityTemplate(facilityId, templateId);
        setTemplate(local);
        setLoading(false);
      }
    };

    fetchDetail().finally(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [isCreate, facilityId, templateId]);

  // Nạp danh sách bản tin sử dụng từ broadcastApi
  useEffect(() => {
    let isMounted = true;
    if (!facilityId) return;

    const fetchBroadcasts = async () => {
      try {
        const res = await broadcastApi.getList({
          facilityId,
          pageIndex: 1,
          pageSize: 100,
        });

        if (isMounted && res?.items && res.items.length > 0) {
          const mapped: TemplateUsedNewsItem[] = res.items.map((b) => ({
            id: b.id,
            templateId: templateId || "",
            code: b.broadcastCode || "BT-001",
            title: b.broadcastName || "Bản tin",
            newsType: b.isPriority ? "Tin ưu tiên" : "Tin thường",
            approvalStatus: b.status === "Đã duyệt" ? "Đã duyệt" : "Chờ duyệt",
            broadcastStatus: b.status || "Chưa phát",
            repeatType: "Không lặp",
            facilityName: b.facilityName || "Cơ sở",
            createdBy: b.approvedBy || "Quản trị viên",
          }));
          setUsedNewsList(mapped);
        }
      } catch (err) {
        console.warn("Không thể nạp bản tin sử dụng từ API:", err);
      }
    };

    fetchBroadcasts();
    return () => {
      isMounted = false;
    };
  }, [facilityId, templateId]);

  // Quay lại
  const handleCancel = () => {
    if (isEdit && facilityId && templateId) {
      navigate(`/facilities/${facilityId}/templates/${templateId}`);
      return;
    }

    navigate(`/facilities/${facilityId}`);
  };

  // Chuyển sang chỉnh sửa
  const handleEdit = () => {
    if (!facilityId || !templateId) return;

    navigate(`/facilities/${facilityId}/templates/${templateId}/edit`);
  };

  // Thêm hoặc cập nhật bản mẫu
  const handleSave = async (data: TemplateFormData) => {
    if (!facilityId) return;

    const orgId = selectedFacility?.organizationId || null;
    const requestPayload = mapFormDataToTemplateUpsertRequest(
      data,
      facilityId,
      orgId,
    );

    try {
      if (isCreate) {
        try {
          const created = await templateApi.create(requestPayload);
          message.success("Thêm bản mẫu thành công");
          navigate(`/facilities/${facilityId}/templates/${created.id}`);
          return;
        } catch {
          // Fallback lưu local storage nếu API chưa bật
          saveStoredTemplate(facilityId, data);
          message.success("Thêm bản mẫu thành công");
          navigate(`/facilities/${facilityId}`);
          return;
        }
      }

      if (isEdit && templateId) {
        try {
          await templateApi.update(templateId, requestPayload);
          message.success("Cập nhật bản mẫu thành công");
          navigate(`/facilities/${facilityId}/templates/${templateId}`);
          return;
        } catch {
          saveStoredTemplate(facilityId, data, templateId);
          message.success("Cập nhật bản mẫu thành công");
          navigate(`/facilities/${facilityId}/templates/${templateId}`);
        }
      }
    } catch {
      message.error(
        isCreate ? "Không thể lưu bản mẫu" : "Không thể cập nhật bản mẫu",
      );
    }
  };

  // Xóa bản mẫu
  const handleDelete = async () => {
    if (!facilityId || !templateId) return;

    try {
      try {
        await templateApi.delete(templateId);
      } catch {
        // Fallback local storage
        deleteStoredTemplates(facilityId, [templateId]);
      }

      setDeleteOpen(false);
      message.success("Xóa bản mẫu thành công");
      navigate(`/facilities/${facilityId}`);
    } catch {
      message.error("Không thể xóa bản mẫu");
    }
  };

  // ActionPanel cho màn hình xem và sửa
  useEffect(() => {
    if (!template || (isView && activeTab === "news")) {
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
  }, [setActions, template, isView, activeTab]);

  const loadNewsCallback = useCallback(
    (tId: string): TemplateUsedNewsItem[] => {
      if (usedNewsList.length > 0) {
        return usedNewsList;
      }
      return createFacilityTemplateUsedNewsMock(tId);
    },
    [usedNewsList],
  );

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "100px 0" }}>
        <Spin size="large" tip="Đang tải dữ liệu bản mẫu..." />
      </div>
    );
  }

  // Không tìm thấy dữ liệu
  if (!isCreate && !template) {
    return (
      <div className="facility-template-detail__not-found">
        <Empty description="Không tìm thấy bản mẫu">
          <AppButton
            variant="outline"
            onClick={() => navigate(`/facilities/${facilityId}`)}>
            Quay lại
          </AppButton>
        </Empty>
      </div>
    );
  }

  return (
    <div className="facility-template-detail">
      {/* TAB CHỈ HIỂN THỊ TRONG CHẾ ĐỘ XEM */}
      {isView && (
        <AppTabs
          className="facility-template-detail__tabs"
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

      {/* FORM THÊM / SỬA / CHI TIẾT */}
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

      {/* TAB BẢN TIN SỬ DỤNG */}
      {isView && activeTab === "news" && template && (
        <TemplateUsedNews
          templateId={templateId || ""}
          loadNews={loadNewsCallback}
          deleteNews={deleteFacilityTemplateUsedNews}
          filterOptions={filterOptions}
        />
      )}

      {/* MODAL XÓA BẢN MẪU */}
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

export default FacilityTemplateFormPage;
