import { useCallback, useEffect, useRef, useState } from "react";
import type { Key } from "react";
import { message } from "antd";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";

import TemplateList from "../../../components/templates/TemplateList";
import { templateApi } from "../../../api/templateApi";

import type { FacilityTemplate } from "../types/facilityTemplate.types";
import type { Facility } from "../types/facility.types";

interface FacilityTemplatesProps {
  facility: Facility;
  selectedRowKeys: Key[];
  onSelectionChange: (keys: Key[]) => void;
  openCreate?: boolean;
  onCloseCreate?: () => void;
  deleteRequestId?: number;
  onDeleteComplete?: () => void;
}

function FacilityTemplates({
  facility,
  selectedRowKeys,
  onSelectionChange,
  openCreate = false,
  onCloseCreate,
  deleteRequestId = 0,
  onDeleteComplete,
}: FacilityTemplatesProps) {
  const navigate = useNavigate();

  const [templates, setTemplates] = useState<FacilityTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const handledDeleteRequestRef = useRef(deleteRequestId);
  const fetchRequestRef = useRef(0);

  const fetchTemplates = useCallback(async () => {
    const requestId = ++fetchRequestRef.current;

    try {
      setLoading(true);

      const res = await templateApi.getAll({
        organizationId: facility.organizationId,
        facilityId: facility.id,
      });

      if (requestId !== fetchRequestRef.current) return;

      if (!Array.isArray(res)) {
        throw new Error("Dữ liệu bản mẫu không hợp lệ");
      }

      const mapped: FacilityTemplate[] = res
        .filter(
          (item) =>
            item.organizationId === facility.organizationId &&
            item.facilityId === facility.id,
        )
        .sort(
          (a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
        )
        .map((item) => ({
          id: item.id,
          facilityId: item.facilityId,
          name: item.templateName,

          aspectRatio:
            item.width > 0 && item.height > 0
              ? `${item.width} x ${item.height}`
              : "-",

          createdAt: dayjs(item.createdAt).isValid()
            ? dayjs(item.createdAt).format("DD/MM/YYYY HH:mm:ss")
            : item.createdAt,

          createdBy: item.createdByName || "-",
        }));

      setTemplates(mapped);
    } catch (error) {
      if (requestId !== fetchRequestRef.current) return;

      setTemplates([]);

      message.error(
        error instanceof Error
          ? error.message
          : "Không thể tải danh sách bản mẫu",
      );
    } finally {
      if (requestId === fetchRequestRef.current) {
        setLoading(false);
      }
    }
  }, [facility.id, facility.organizationId]);
  // Tải danh sách khi thay đổi cơ sở
  useEffect(() => {
    setTemplates([]);
    void fetchTemplates();

    return () => {
      fetchRequestRef.current += 1;
    };
  }, [fetchTemplates]);

  // Tải lại danh sách khi dữ liệu thay đổi
  useEffect(() => {
    const handleTemplatesChanged = () => {
      void fetchTemplates();
    };

    window.addEventListener("mtc-templates-changed", handleTemplatesChanged);

    window.addEventListener("focus", handleTemplatesChanged);

    return () => {
      window.removeEventListener(
        "mtc-templates-changed",
        handleTemplatesChanged,
      );

      window.removeEventListener("focus", handleTemplatesChanged);
    };
  }, [fetchTemplates]);

  // Xử lý yêu cầu xóa bản mẫu
  useEffect(() => {
    if (deleteRequestId === handledDeleteRequestRef.current) {
      return;
    }

    handledDeleteRequestRef.current = deleteRequestId;

    const selectedIds = new Set(selectedRowKeys.map(String));

    const idsToDelete = templates
      .filter(
        (template) =>
          template.facilityId === facility.id && selectedIds.has(template.id),
      )
      .map((template) => template.id);

    if (idsToDelete.length === 0) {
      onDeleteComplete?.();
      return;
    }

    const handleDelete = async () => {
      try {
        const results = await Promise.allSettled(
          idsToDelete.map((id) => templateApi.delete(id)),
        );

        const successIds = idsToDelete.filter(
          (_, index) => results[index].status === "fulfilled",
        );

        const failedIds = idsToDelete.filter(
          (_, index) => results[index].status === "rejected",
        );

        if (successIds.length > 0) {
          message.success(`Đã xóa ${successIds.length} bản mẫu thành công`);
        }

        if (failedIds.length > 0) {
          message.error(`Không thể xóa ${failedIds.length} bản mẫu`);
        }

        onSelectionChange(failedIds);

        await fetchTemplates();
      } catch {
        message.error("Không thể xóa bản mẫu");
      } finally {
        onDeleteComplete?.();
      }
    };

    void handleDelete();
  }, [
    deleteRequestId,
    templates,
    selectedRowKeys,
    facility.id,
    onSelectionChange,
    onDeleteComplete,
    fetchTemplates,
  ]);

  // Điều hướng đến trang thêm bản mẫu
  useEffect(() => {
    if (!openCreate) return;

    onCloseCreate?.();

    navigate(`/facilities/${facility.id}/templates/create`);
  }, [openCreate, onCloseCreate, facility.id, navigate]);

  return (
    <TemplateList
      key={facility.id}
      templates={templates}
      selectedRowKeys={selectedRowKeys}
      onSelectionChange={onSelectionChange}
      onEdit={(id) =>
        navigate(`/facilities/${facility.id}/templates/${id}/edit`)
      }
      onDetail={(id) => navigate(`/facilities/${facility.id}/templates/${id}`)}
      pageSize={10}
      loading={loading}
    />
  );
}

export default FacilityTemplates;
