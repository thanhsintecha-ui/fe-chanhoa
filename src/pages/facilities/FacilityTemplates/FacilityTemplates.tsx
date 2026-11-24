import { useCallback, useEffect, useRef, useState } from "react";
import type { Key } from "react";
import { message } from "antd";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";

import TemplateList from "../../../components/templates/TemplateList";
import { templateApi } from "../../../api/templateApi";

import { createFacilityTemplatesMock } from "../data/facilitiesTemplates.mock";
import {
  getStoredTemplates,
  getDeletedTemplateIds,
  deleteStoredTemplates,
} from "../data/facilityTemplateStorage";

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

function loadFacilityTemplatesFallback(facilityId: string): FacilityTemplate[] {
  const deletedIds = new Set(getDeletedTemplateIds(facilityId));
  const mockTemplates = createFacilityTemplatesMock(facilityId);

  const storedTemplates = getStoredTemplates().filter(
    (template) =>
      template.facilityId === facilityId && !deletedIds.has(template.id),
  );

  const convertedTemplates: FacilityTemplate[] = storedTemplates.map(
    (template) => ({
      id: template.id,
      facilityId: template.facilityId,
      name: template.name,
      aspectRatio:
        template.screenWidth && template.screenHeight
          ? `${template.screenWidth} x ${template.screenHeight}`
          : "-",
      createdAt: template.createdAt,
      createdBy: "Quản trị viên",
    }),
  );

  const storedIds = new Set(convertedTemplates.map((template) => template.id));

  const remainingMockTemplates = mockTemplates.filter(
    (template) => !storedIds.has(template.id) && !deletedIds.has(template.id),
  );

  return [...remainingMockTemplates, ...convertedTemplates];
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
  const [loading, setLoading] = useState<boolean>(true);

  const handledDeleteRequestRef = useRef(deleteRequestId);

  const fetchTemplates = useCallback(async () => {
    try {
      setLoading(true);
      const res = await templateApi.getAll({ facilityId: facility.id });
      if (Array.isArray(res) && res.length > 0) {
        const mapped: FacilityTemplate[] = res.map((item) => ({
          id: item.id,
          facilityId: item.facilityId,
          name: item.templateName,
          aspectRatio:
            item.width && item.height ? `${item.width} x ${item.height}` : "-",
          createdAt: dayjs(item.createdAt).isValid()
            ? dayjs(item.createdAt).format("DD/MM/YYYY HH:mm:ss")
            : item.createdAt,
          createdBy: item.createdByName || "Quản trị viên",
        }));
        setTemplates(mapped);
        return;
      }

      // Nếu API trả về rỗng, kiểm tra fallback
      const fallback = loadFacilityTemplatesFallback(facility.id);
      setTemplates(fallback);
    } catch (err) {
      console.warn("Không thể tải danh sách bản mẫu từ API, sử dụng fallback:", err);
      setTemplates(loadFacilityTemplatesFallback(facility.id));
    } finally {
      setLoading(false);
    }
  }, [facility.id]);

  useEffect(() => {
    fetchTemplates();
    handledDeleteRequestRef.current = deleteRequestId;
  }, [fetchTemplates, deleteRequestId]);

  useEffect(() => {
    const handleTemplatesChanged = () => {
      fetchTemplates();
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

  // Xử lý yêu cầu xóa
  useEffect(() => {
    if (deleteRequestId === handledDeleteRequestRef.current) {
      return;
    }

    handledDeleteRequestRef.current = deleteRequestId;

    const selectedIds = new Set(selectedRowKeys);
    const idsToDelete = templates
      .filter(
        (template) =>
          template.facilityId === facility.id && selectedIds.has(template.id),
      )
      .map((template) => template.id);

    if (idsToDelete.length > 0) {
      (async () => {
        try {
          // Gọi API xóa trên backend song song
          await Promise.allSettled(
            idsToDelete.map((id) => templateApi.delete(id)),
          );

          // Cập nhật local storage nếu có
          deleteStoredTemplates(facility.id, idsToDelete);

          message.success(`Đã xóa ${idsToDelete.length} bản mẫu thành công`);
          await fetchTemplates();
        } catch {
          message.error("Không thể xóa bản mẫu");
        } finally {
          onSelectionChange([]);
          onDeleteComplete?.();
        }
      })();
    } else {
      onSelectionChange([]);
      onDeleteComplete?.();
    }
  }, [
    deleteRequestId,
    templates,
    selectedRowKeys,
    facility.id,
    onSelectionChange,
    onDeleteComplete,
    fetchTemplates,
  ]);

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
