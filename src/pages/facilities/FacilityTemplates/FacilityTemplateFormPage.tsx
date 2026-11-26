import { useCallback, useEffect, useState } from "react";
import { Alert, Empty, Spin, message } from "antd";
import { Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";

import AppTabs from "../../../components/common/AppTabs";
import AppButton from "../../../components/common/AppButton";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import TemplateForm from "../../../components/templates/TemplateForm";
import TemplateUsedNews from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";

import type { TemplateUsedNewsItem } from "../../../components/templates/TemplateUsedNews/TemplateUsedNews";

import { useActionPanel } from "../../../contexts/ActionPanelContext";

import { templateApi } from "../../../api/templateApi";
import { mediaApi } from "../../../api/mediaApi";
import { facilityApi } from "../../../api/facilityApi";

// TODO: Tích hợp khi Backend hỗ trợ bản tin sử dụng bản mẫu.
// import { broadcastApi } from "../../../api/broadcastApi";

import {
  mapFormDataToTemplateUpsertRequest,
  mapTemplateResponseToFormData,
} from "../utils/templateMapper";

import {
  facilityNewsTypeOptions,
  facilityNewsApprovalOptions,
  facilityNewsBroadcastOptions,
  facilityNewsRepeatOptions,
} from "../data/facilitiesPlaylistNews.mock";

// Dữ liệu mock cũ đã được loại bỏ.
// import {
//   createFacilityTemplateUsedNewsMock,
//   deleteFacilityTemplateUsedNews,
// } from "../data/facilitiesTemplateUsedNews.mock";

import type {
  TemplateFormData,
  TemplateFormMode,
  TemplateSource,
  TemplateSourceType,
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

  const { facilityId, templateId } = useParams<{
    facilityId: string;
    templateId: string;
  }>();

  const [activeTab, setActiveTab] = useState<DetailTab>("information");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [template, setTemplate] = useState<TemplateFormData | undefined>(
    undefined,
  );

  const [sources, setSources] = useState<TemplateSource[]>([]);

  // TODO: Khôi phục khi Backend hỗ trợ API bản tin sử dụng.
  // const [usedNewsList, setUsedNewsList] =
  //   useState<TemplateUsedNewsItem[]>([]);

  const isCreate = mode === "create";
  const isEdit = mode === "edit";
  const isView = mode === "view";

  // Đặt lại tab khi chuyển bản mẫu hoặc chế độ.
  useEffect(() => {
    setActiveTab("information");
  }, [facilityId, templateId, mode]);

  // Nạp danh sách nguồn Media từ Backend.
  useEffect(() => {
    let isMounted = true;

    setSources([]);

    if (!facilityId) return;

    const fetchSources = async () => {
      try {
        const mediaItems = await mediaApi.getAll();

        if (!isMounted) return;

        const mappedSources: TemplateSource[] = [];

        for (const item of mediaItems) {
          // Chỉ lấy Media thuộc cơ sở hiện tại.
          if (item.facilityId !== facilityId) {
            continue;
          }

          // Chỉ sử dụng Media đã được phê duyệt.
          if (item.approvalStatus !== "Đã duyệt") {
            continue;
          }

          // Chỉ sử dụng nguồn File và URL.
          if (item.sourceType !== 0 && item.sourceType !== 1) {
            continue;
          }

          const fileType = (item.fileType || "").trim().toLowerCase();

          let type: TemplateSourceType;

          switch (fileType) {
            case "video":
              type = "video";
              break;

            case "audio":
              type = "audio";
              break;

            case "image":
              type = "image";
              break;

            default:
              continue;
          }

          const sourceUrl =
            item.sourceType === 1 ? item.sourceUrl || item.url || "" : "";

          mappedSources.push({
            id: item.id,
            name: item.mediaName,
            type,
            sourceType: item.sourceType,

            thumbnail: type === "image" ? sourceUrl : "",

            url: sourceUrl,

            hlsPlaybackUrl: item.hlsPlaybackUrl || undefined,

            hlsProcessingStatus: item.hlsProcessingStatus || undefined,

            createdBy: item.createdByName || undefined,

            createdAt: dayjs(item.createdAt).isValid()
              ? dayjs(item.createdAt).format("DD/MM/YYYY")
              : undefined,
          });
        }

        setSources(mappedSources);
      } catch (error) {
        if (!isMounted) return;

        setSources([]);

        message.error(
          error instanceof Error
            ? error.message
            : "Không thể tải danh sách nguồn Media",
        );
      }
    };

    void fetchSources();

    return () => {
      isMounted = false;
    };
  }, [facilityId]);

  // Lấy dữ liệu chi tiết bản mẫu từ API.
  useEffect(() => {
    let isMounted = true;

    setTemplate(undefined);

    if (isCreate || !facilityId || !templateId) {
      setLoading(false);
      return;
    }

    const fetchDetail = async () => {
      try {
        setLoading(true);

        const res = await templateApi.getById(templateId);

        if (!isMounted) return;

        if (!res || res.facilityId !== facilityId) {
          throw new Error("Không tìm thấy bản mẫu tại cơ sở này");
        }

        const mapped = mapTemplateResponseToFormData(res);

        setTemplate(mapped);
      } catch (error) {
        if (!isMounted) return;

        setTemplate(undefined);

        message.error(
          error instanceof Error
            ? error.message
            : "Không thể tải thông tin bản mẫu",
        );
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void fetchDetail();

    return () => {
      isMounted = false;
    };
  }, [isCreate, facilityId, templateId]);

  // =====================================================
  // BẢN TIN SỬ DỤNG - CHỜ TÍCH HỢP API
  //
  // Giữ nguyên giao diện tab, bộ lọc và bảng dữ liệu.
  // Tạm thời không gọi API Broadcast.
  //
  // Logic cũ chỉ lấy bản tin theo facilityId,
  // chưa xác định được bản tin sử dụng templateId.
  // Không khôi phục nguyên trạng khi có API mới.
  // =====================================================

  // useEffect(() => {
  //   let isMounted = true;
  //
  //   if (!facilityId || !templateId) return;
  //
  //   const fetchBroadcasts = async () => {
  //     try {
  //       const res = await broadcastApi.getList({
  //         facilityId,
  //         pageIndex: 1,
  //         pageSize: 100,
  //       });
  //
  //       if (isMounted && res?.items) {
  //         const mapped: TemplateUsedNewsItem[] =
  //           res.items.map((b) => ({
  //             id: b.id,
  //             templateId: templateId || "",
  //             code: b.broadcastCode || "BT-001",
  //             title: b.broadcastName || "Bản tin",
  //             newsType: b.isPriority
  //               ? "Tin ưu tiên"
  //               : "Tin thường",
  //             approvalStatus:
  //               b.status === "Đã duyệt"
  //                 ? "Đã duyệt"
  //                 : "Chờ duyệt",
  //             broadcastStatus:
  //               b.status || "Chưa phát",
  //             repeatType: "Không lặp",
  //             facilityName:
  //               b.facilityName || "Cơ sở",
  //             createdBy:
  //               b.approvedBy || "Quản trị viên",
  //           }));
  //
  //         setUsedNewsList(mapped);
  //       }
  //     } catch (error) {
  //       console.warn(
  //         "Không thể nạp bản tin sử dụng từ API:",
  //         error,
  //       );
  //     }
  //   };
  //
  //   void fetchBroadcasts();
  //
  //   return () => {
  //     isMounted = false;
  //   };
  // }, [facilityId, templateId]);

  // Quay lại.
  // Quay về danh sách bản mẫu.
  const handleCancel = () => {
    if (!facilityId || saving || deleting) return;

    navigate(`/facilities?facilityId=${facilityId}&tab=templates`);
  };
  // Chuyển sang chỉnh sửa.
  const handleEdit = () => {
    if (!facilityId || !templateId) return;

    navigate(`/facilities/${facilityId}/templates/${templateId}/edit`);
  };

  // Thêm hoặc cập nhật bản mẫu.
  const handleSave = async (data: TemplateFormData) => {
    if (!facilityId || saving || isView) return;

    if (isEdit && !templateId) return;

    try {
      setSaving(true);

      const facilityResult = await facilityApi.getById(facilityId);

      const organizationId = facilityResult.data?.organizationId;

      if (!facilityResult.success || !organizationId) {
        throw new Error("Không xác định được tổ chức của cơ sở");
      }

      const requestPayload = mapFormDataToTemplateUpsertRequest(
        data,
        facilityId,
        organizationId,
      );

      // Thêm mới bản mẫu.
      if (isCreate) {
        await templateApi.create(requestPayload);

        message.success("Thêm bản mẫu thành công");

        navigate(`/facilities?facilityId=${facilityId}&tab=templates`);

        return;
      }

      // Cập nhật bản mẫu.
      if (isEdit && templateId) {
        await templateApi.update(templateId, requestPayload);

        message.success("Cập nhật bản mẫu thành công");

        navigate(`/facilities?facilityId=${facilityId}&tab=templates`);
      }
    } catch (error) {
      const errorMessage = isAxiosError(error)
        ? error.response?.data?.detail ||
          error.response?.data?.message ||
          error.message
        : error instanceof Error
          ? error.message
          : "Không thể lưu bản mẫu";

      message.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };
  // Xóa bản mẫu.
  const handleDelete = async () => {
    if (!facilityId || !templateId || deleting || saving) {
      return;
    }

    try {
      setDeleting(true);

      await templateApi.delete(templateId);

      setDeleteOpen(false);

      message.success("Xóa bản mẫu thành công");

      navigate(`/facilities?facilityId=${facilityId}&tab=templates`);
    } catch (error) {
      const errorMessage = isAxiosError(error)
        ? error.response?.data?.detail ||
          error.response?.data?.message ||
          error.message
        : error instanceof Error
          ? error.message
          : "Không thể xóa bản mẫu";

      message.error(errorMessage);
    } finally {
      setDeleting(false);
    }
  };

  // ActionPanel cho màn hình xem và sửa.
  useEffect(() => {
    if (!template || isCreate || (isView && activeTab === "news")) {
      return;
    }

    setActions([
      {
        key: "delete",
        icon: <Trash2 />,
        tooltip: "Xóa bản mẫu",
        danger: true,
        onClick: () => {
          if (!saving && !deleting) {
            setDeleteOpen(true);
          }
        },
      },
    ]);

    return () => {
      setActions([]);
    };
  }, [setActions, template, isCreate, isView, activeTab, saving, deleting]);

  // =====================================================
  // CALLBACK BẢN TIN SỬ DỤNG
  // Tạm thời trả về danh sách rỗng.
  // Không sử dụng dữ liệu mock.
  // =====================================================

  const loadNewsCallback = useCallback(
    (_templateId: string): TemplateUsedNewsItem[] => {
      return [];
    },
    [],
  );

  const handleDeleteUsedNews = useCallback(() => {
    throw new Error("Chức năng gỡ bản tin khỏi bản mẫu chưa được hỗ trợ");
  }, []);

  // Callback cũ sử dụng dữ liệu mock.
  // const loadNewsCallback = useCallback(
  //   (tId: string): TemplateUsedNewsItem[] => {
  //     if (usedNewsList.length > 0) {
  //       return usedNewsList;
  //     }
  //
  //     return createFacilityTemplateUsedNewsMock(tId);
  //   },
  //   [usedNewsList],
  // );

  // Trạng thái tải dữ liệu.
  if (loading) {
    return (
      <div
        style={{
          textAlign: "center",
          padding: "100px 0",
        }}>
        <Spin size="large" tip="Đang tải dữ liệu bản mẫu..." />
      </div>
    );
  }

  // Không tìm thấy dữ liệu.
  if (!isCreate && !template) {
    return (
      <div className="facility-template-detail__not-found">
        <Empty description="Không tìm thấy bản mẫu">
          <AppButton variant="outline" onClick={handleCancel}>
            Quay lại
          </AppButton>
        </Empty>
      </div>
    );
  }

  return (
    <div className="facility-template-detail">
      {/* TAB CHI TIẾT BẢN MẪU */}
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

      {/* THÔNG TIN BẢN MẪU */}
      {(!isView || activeTab === "information") && (
        <TemplateForm
          mode={mode}
          sources={sources}
          initialData={template}
          saving={saving}
          onCancel={handleCancel}
          onSave={handleSave}
          onEdit={handleEdit}
        />
      )}

      {/* BẢN TIN SỬ DỤNG */}
      {isView && activeTab === "news" && template && (
        <>
          {/* TODO: Xóa thông báo khi tích hợp API thật. */}
          <Alert
            type="info"
            showIcon
            message="Chức năng đang chờ tích hợp API"
            style={{ marginBottom: 16 }}
          />

          <TemplateUsedNews
            templateId={templateId || ""}
            loadNews={loadNewsCallback}
            deleteNews={handleDeleteUsedNews}
            filterOptions={filterOptions}
          />
        </>
      )}

      {/* MODAL XÁC NHẬN XÓA BẢN MẪU */}
      <AppConfirmModal
        open={deleteOpen}
        type="delete"
        title="Xóa bản mẫu"
        description={`Bạn có chắc chắn muốn xóa bản mẫu "${template?.name ?? ""}" không?`}
        confirmText={deleting ? "Đang xóa..." : "Xóa"}
        cancelText="Hủy"
        onConfirm={handleDelete}
        onCancel={() => {
          if (!deleting) {
            setDeleteOpen(false);
          }
        }}
      />
    </div>
  );
}

export default FacilityTemplateFormPage;
