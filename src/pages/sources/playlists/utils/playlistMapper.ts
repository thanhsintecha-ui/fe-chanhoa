import dayjs from "dayjs";
import type {
  PlaylistResponse,
  PlaylistUpsertRequest,
  PlaylistItemUpsertRequest,
} from "../../../../api/playlistApi";
import type { PlaylistFormData } from "../../../../components/playlists/PlaylistForm/PlaylistForm";
import type {
  PlaylistEntry,
  PlaylistNewsType,
  PlaylistPlayMode,
  SourcePlaylistItem,
} from "../types/sourcePlaylist.types";
import { durationToSeconds, secondsToDuration } from "../../utils/duration";

const GUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isGuid(value: unknown): value is string {
  return typeof value === "string" && GUID_REGEX.test(value);
}

/**
 * Xác định loại bản tin (bản tin phát thanh hoặc bản tin điện tử)
 * Dựa vào loại file của các media trong playlist
 */
export function determineNewsType(entries: PlaylistEntry[]): PlaylistNewsType {
  if (entries.length === 0) return "electronic";
  const isAllAudio = entries.every((e) => e.mediaType === "audio");
  return isAllAudio ? "radio" : "electronic";
}

/**
 * Chuyển đổi PlaylistResponse từ API thành SourcePlaylistItem dùng cho giao diện
 */
export function mapPlaylistResponseToItem(
  res: PlaylistResponse,
): SourcePlaylistItem {
  const entries: PlaylistEntry[] = (res.items || []).map((item) => {
    const lowerType = (item.fileType || "").toLowerCase();
    let mediaType: "video" | "audio" | "image" = "image";
    if (lowerType.includes("video")) {
      mediaType = "video";
    } else if (lowerType.includes("audio")) {
      mediaType = "audio";
    }

    const durationSec = item.durationSeconds || item.mediaDurationSeconds || 30;

    return {
      id: item.id,
      sourceId: item.mediaId,
      sourceType: "media",
      name: item.mediaName || "Nguồn media",
      duration: secondsToDuration(durationSec),
      mediaType,
      thumbnail: undefined,
    };
  });

  const playMode: PlaylistPlayMode =
    res.playMode === "Ngẫu nhiên" ? "random" : "sequential";

  return {
    id: res.id,
    name: res.playlistName,
    category: "Tin tức",
    newsType: determineNewsType(entries),
    playMode,
    description: res.description || "",
    createdBy: "Quản trị viên",
    createdAt: dayjs(res.createdAt).isValid()
      ? dayjs(res.createdAt).format("DD/MM/YYYY HH:mm:ss")
      : res.createdAt,
    usageStatus: "unused",
    entries,
  };
}

/**
 * Chuyển đổi PlaylistFormData từ Form thành PlaylistUpsertRequest gửi lên API backend
 */
export function mapFormDataToPlaylistUpsertRequest(
  data: PlaylistFormData,
  facilityId: string,
  organizationId?: string | null,
): PlaylistUpsertRequest {
  // Loại bỏ các media trùng lặp theo yêu cầu backend
  const seenMediaIds = new Set<string>();
  const items: PlaylistItemUpsertRequest[] = [];

  for (const s of data.sources || []) {
    if (!s.sourceId || seenMediaIds.has(s.sourceId)) continue;
    seenMediaIds.add(s.sourceId);

    items.push({
      mediaId: s.sourceId,
      durationSeconds: durationToSeconds(s.duration) || 30,
    });
  }

  return {
    organizationId: isGuid(organizationId) ? organizationId : null,
    facilityId,
    playlistName: data.name.trim(),
    description: data.description?.trim() || null,
    playMode: data.playMode === "random" ? "Ngẫu nhiên" : "Theo thứ tự",
    items,
  };
}

