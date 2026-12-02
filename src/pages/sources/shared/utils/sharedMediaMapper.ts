import dayjs from "dayjs";
import type { SharedMediaApiItem } from "../../../../api/sharedMediaApi";
import type { SharedMediaItem } from "../types/sourceShared.types";
import { secondsToDuration } from "../../utils/duration";

export function mapMediaApiToSharedItem(
  item: SharedMediaApiItem,
): SharedMediaItem {
  const fileType = (item.fileType || "").trim().toLowerCase();

  let type: SharedMediaItem["type"] = "video";
  let formatLabel = item.fileType || "—";

  if (fileType.includes("audio")) {
    type = "audio";
    formatLabel = "Âm thanh";
  } else if (fileType.includes("image")) {
    type = "image";
    formatLabel = "Hình ảnh";
  } else if (fileType.includes("video")) {
    type = "video";
    formatLabel = "Video";
  } else if (fileType === "livestream") {
    formatLabel = "Live Stream";
  } else if (fileType === "frequency") {
    type = "audio";
    formatLabel = "Tần số";
  }

  const extension = (item.fileName || "")
    .match(/\.([a-zA-Z0-9]+)$/)?.[1]
    ?.toUpperCase();

  if (
    extension &&
    ["image", "audio", "video"].some((value) => fileType.includes(value))
  ) {
    formatLabel = `${formatLabel} - ${extension}`;
  }

  const categoryName = item.categoryName || "—";

  const totalSeconds = Math.max(0, Math.floor(item.durationSeconds || 0));

  const duration = secondsToDuration(totalSeconds);

  const createdDate = dayjs(item.createdAt);
  const sharedDate = dayjs(item.sharedAt);

  return {
    // ID bản ghi chia sẻ
    id: item.id,

    // ID Media gốc
    mediaId: item.mediaId,

    // Thông tin Media
    title: item.mediaName,
    detailTitle: item.mediaName,
    fileName: item.fileName,
    fileType: item.fileType,
    fileSize: item.fileSize,

    category: categoryName,
    detailCategory: categoryName,

    type,
    formatLabel,

    attachmentOrLink: item.fileName || "—",

    duration,
    durationSeconds: totalSeconds,

    previewCurrentTime: "00:00",
    previewTotalTime: duration,

    // Thông tin người tạo và phê duyệt
    approvedBy: item.approvedByName || "—",
    createdBy: item.createdByName || "—",
    detailCreatedBy: item.createdByName || "—",

    approvalStatus: item.approvalStatus,

    // Ngày tạo Media
    createdAt: item.createdAt,

    createdAtDisplay: createdDate.isValid()
      ? createdDate.format("DD/MM/YYYY")
      : "—",

    detailCreatedAtDisplay: createdDate.isValid()
      ? createdDate.format("DD/MM/YYYY HH:mm:ss")
      : "—",

    // Thông tin chia sẻ
    sharedFacility: item.sourceFacilityName || "—",
    receivingFacilityName: item.receivingFacilityName,

    sharedAt: item.sharedAt,

    sharedAtDisplay: sharedDate.isValid()
      ? sharedDate.format("DD/MM/YYYY")
      : "—",

    detailSharedAtDisplay: sharedDate.isValid()
      ? sharedDate.format("DD/MM/YYYY HH:mm:ss")
      : "—",

    status: item.status,
    respondedAt: item.respondedAt,

    // Thông tin trình phát
    hlsStatus: item.hlsStatus,
    hlsPlaybackUrl: item.hlsPlaybackUrl,

    thumbnail: "",
  };
}
