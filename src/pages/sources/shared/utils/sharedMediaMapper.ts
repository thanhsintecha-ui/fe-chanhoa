import dayjs from "dayjs";
import type { MediaApiItem } from "../../../../api/mediaApi";
import type { SharedMediaItem } from "../types/sourceShared.types";
import { secondsToDuration } from "../../utils/duration";

const DEFAULT_MEDIA_THUMBNAIL =
  "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=640&q=80";

export function mapMediaApiToSharedItem(
  item: MediaApiItem,
  categoriesMap: Map<string, string>,
  facilityNameMap?: Map<string, string>,
): SharedMediaItem {
  const fileTypeLower = (item.fileType || "").toLowerCase();
  let type: "audio" | "video" | "image" = "image";
  let formatLabel = "Hình ảnh - png";

  if (fileTypeLower.includes("video") || item.sourceType === 1) {
    type = "video";
    formatLabel = "Video - mp4";
  } else if (fileTypeLower.includes("audio") || item.sourceType === 2) {
    type = "audio";
    formatLabel = "Audio - mp3";
  } else if (fileTypeLower.includes("image") || item.sourceType === 3) {
    type = "image";
    formatLabel = "Hình ảnh - png";
  }

  const categoryName = item.categoryId
    ? categoriesMap.get(item.categoryId) || "Tin tức"
    : "Tin tức";

  const durationStr = secondsToDuration(item.durationSeconds || 30);
  const totalSec = item.durationSeconds || 30;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const previewTotalTime = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

  const createdDate = dayjs(item.createdAt);
  const updatedDate = dayjs(item.updatedAt || item.createdAt);

  const sharedFacilityName = item.facilityId && facilityNameMap
    ? facilityNameMap.get(item.facilityId) || "Cơ sở cấp trên"
    : "Cơ sở cấp trên";

  return {
    id: item.id,
    title: item.mediaName,
    detailTitle: item.fileName || item.mediaName,
    category: categoryName,
    detailCategory: categoryName,
    type,
    formatLabel,
    attachmentOrLink: item.url || item.sourceUrl || item.fileName || "Nội dung số",
    duration: durationStr,
    previewCurrentTime: "00:00",
    previewTotalTime,
    approvedBy: "Quản trị viên",
    createdBy: item.createdBy || "Quản trị viên",
    detailCreatedBy: item.createdBy || "Quản trị viên",
    createdAt: item.createdAt,
    createdAtDisplay: createdDate.isValid()
      ? createdDate.format("DD/MM/YYYY")
      : item.createdAt,
    detailCreatedAtDisplay: createdDate.isValid()
      ? createdDate.format("DD/MM/YYYY HH:mm:ss")
      : item.createdAt,
    sharedFacility: sharedFacilityName,
    sharedAt: item.updatedAt || item.createdAt,
    sharedAtDisplay: updatedDate.isValid()
      ? updatedDate.format("DD/MM/YYYY")
      : item.createdAt,
    detailSharedAtDisplay: updatedDate.isValid()
      ? updatedDate.format("DD/MM/YYYY HH:mm:ss")
      : item.createdAt,
    thumbnail: item.url || DEFAULT_MEDIA_THUMBNAIL,
  };
}

