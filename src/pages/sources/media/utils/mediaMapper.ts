import type { MediaApiItem } from "../../../../api/mediaApi";
import type {
  SourceMediaItem,
  SourceMediaType,
} from "../types/sourceMedia.types";
import type { MediaStatus } from "../../../../types/media.types";
import { DEFAULT_MEDIA_THUMBNAIL } from "../data/sourceMedia.mock";

const formatDuration = (totalSeconds: number | null): string => {
  if (!totalSeconds || totalSeconds <= 0) return "00:00:00";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
};

const mapStatus = (statusStr: string): MediaStatus => {
  const s = (statusStr || "").toLowerCase();
  if (s === "approved" || s === "đã duyệt") return "approved";
  if (s === "rejected" || s === "từ chối duyệt") return "rejected";
  if (s === "processing" || s === "đang xử lý") return "processing";
  return "pending";
};

const mapMediaType = (
  fileType: string | null,
  fileName: string | null,
): SourceMediaType => {
  const ft = (fileType || "").toLowerCase();
  const fn = (fileName || "").toLowerCase();
  if (
    ft.includes("audio") ||
    ft.includes("âm thanh") ||
    /\.(mp3|wav|ogg|aac|m4a)$/.test(fn)
  ) {
    return "audio";
  }
  if (
    ft.includes("image") ||
    ft.includes("hình ảnh") ||
    /\.(jpg|jpeg|png|gif|webp|svg)$/.test(fn)
  ) {
    return "image";
  }
  return "video";
};

export const mapMediaApiItemToSourceMediaItem = (
  item: MediaApiItem,
  categoryMap: Record<string, string> = {},
): SourceMediaItem => {
  const type = mapMediaType(item.fileType, item.fileName);
  const status = mapStatus(item.approvalStatus);
  const sizeMB = item.fileSize
    ? Math.max(1, Math.round(item.fileSize / (1024 * 1024)))
    : 0;
  const categoryName =
    (item.categoryId && categoryMap[item.categoryId]) ||
    item.fileType ||
    "Tin tức";

  return {
    id: item.id,
    title: item.mediaName,
    fileName: item.fileName || item.mediaName,
    category: categoryName,
    type,
    status,
    createdAt: item.createdAt || new Date().toISOString(),
    createdBy: item.createdBy || "Hệ thống",
    sizeMB,
    detailSizeLabel: `${sizeMB}MB`,
    thumbnail: item.url || DEFAULT_MEDIA_THUMBNAIL,
    url: item.url || undefined,
    sourceUrl: item.sourceUrl || undefined,
    duration: formatDuration(item.durationSeconds),
    attachmentOrLink: item.fileName || item.sourceUrl || item.url || "-",
    approvedBy:
      item.approvedByName ||
      (status === "approved" ? "Quản trị viên" : "-"),
    sharedArea:
      item.sharedFacilityNames && item.sharedFacilityNames.length > 0
        ? item.sharedFacilityNames.join(", ")
        : "Chưa chia sẻ",
    rejectionReason: item.rejectionReason || undefined,
    resolutions: [
      { label: "4K", state: "disabled" },
      { label: "2K", state: "disabled" },
      { label: "FHD", state: "ready-blue" },
      { label: "HD", state: "ready-green" },
    ],
  };
};

