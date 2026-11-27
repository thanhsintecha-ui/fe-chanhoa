import type {
  PlaylistResponse,
  PlaylistUpsertRequest,
} from "../api/playlistApi";
import dayjs from "dayjs";

import type {
  PlaylistEntry,
  PlaylistNewsType,
  SourcePlaylistItem,
} from "../pages/sources/playlists/types/sourcePlaylist.types";
import type { MediaApiItem } from "../api/mediaApi";

import type { PlaylistPickableSource } from "../components/playlists/PlaylistSourcePickerModal/PlaylistSourcePickerModal";
import type { PlaylistFormData } from "../components/playlists/PlaylistForm/PlaylistForm";

import type {
  FacilityPlaylist,
  FacilityPlaylistSource,
} from "../pages/facilities/types/facilityPlaylist.types";

import {
  durationToSeconds,
  secondsToDuration,
  isValidDuration,
  sumDurations,
} from "../pages/sources/utils/duration";

const GUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

const MAX_INTEGER = 2147483647;

function isValidGuid(value: unknown): value is string {
  return (
    typeof value === "string" && GUID_REGEX.test(value) && value !== EMPTY_GUID
  );
}

function normalizeMediaType(fileType: string): string {
  const type = fileType.trim().toLowerCase();

  if (type.includes("video")) return "video";
  if (type.includes("audio")) return "audio";
  if (type.includes("image")) return "image";

  return type || "unknown";
}

export function mapPlaylistResponseToFacilityPlaylist(
  response: PlaylistResponse,
): FacilityPlaylist {
  const sources: FacilityPlaylistSource[] = [...(response.items || [])]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((item) => ({
      id: item.id,
      sourceId: item.mediaId,
      sourceType: "media",
      name: item.mediaName || "Không xác định",
      duration: secondsToDuration(
        item.durationSeconds > 0
          ? item.durationSeconds
          : item.mediaDurationSeconds || 0,
      ),
      mediaType: normalizeMediaType(item.fileType || ""),
    }));

  return {
    id: response.id,
    facilityId: response.facilityId,
    name: response.playlistName,
    duration: secondsToDuration(response.totalDurationSeconds || 0),
    category: "—",
    createdBy: "—",
    createdAt: response.createdAt,
    newsType: "—",
    playMode: response.playMode === "Ngẫu nhiên" ? "random" : "sequential",
    description: response.description || "",
    sources,
  };
}

export function mapFormDataToPlaylistUpsertRequest(
  data: PlaylistFormData,
  facilityId: string,
  organizationId: string,
): PlaylistUpsertRequest {
  const name = data.name.trim();
  const description = data.description?.trim() || "";

  if (!isValidGuid(facilityId)) {
    throw new Error("Cơ sở không hợp lệ.");
  }

  if (!isValidGuid(organizationId)) {
    throw new Error("Tổ chức không hợp lệ.");
  }

  if (!name || name.length > 255) {
    throw new Error("Tên danh sách phát bắt buộc và không vượt quá 255 ký tự.");
  }

  if (description.length > 1000) {
    throw new Error("Mô tả không được vượt quá 1000 ký tự.");
  }

  const seenMediaIds = new Set<string>();

  const items = (data.sources || []).map((source) => {
    if (source.sourceType !== "media") {
      throw new Error("Backend hiện chưa hỗ trợ bản mẫu trong danh sách phát.");
    }

    if (!isValidGuid(source.sourceId)) {
      throw new Error("Nguồn Media không hợp lệ.");
    }

    const mediaId = source.sourceId.toLowerCase();

    if (seenMediaIds.has(mediaId)) {
      throw new Error(
        "Một Media không được xuất hiện nhiều lần trong danh sách phát.",
      );
    }

    seenMediaIds.add(mediaId);
    if (!isValidDuration(source.duration)) {
      throw new Error(`Thời lượng của "${source.name}" không hợp lệ.`);
    }

    const durationSeconds = durationToSeconds(source.duration);

    if (
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 0 ||
      durationSeconds > MAX_INTEGER
    ) {
      throw new Error(`Thời lượng của "${source.name}" không hợp lệ.`);
    }

    return {
      mediaId: source.sourceId,
      durationSeconds,
    };
  });

  return {
    organizationId,
    facilityId,
    playlistName: name,
    description: description || null,
    playMode: data.playMode === "random" ? "Ngẫu nhiên" : "Theo thứ tự",
    items,
  };
}
export function determineNewsType(entries: PlaylistEntry[]): PlaylistNewsType {
  const isAllAudio =
    entries.length > 0 && entries.every((entry) => entry.mediaType === "audio");

  return isAllAudio ? "radio" : "electronic";
}

export function mapPlaylistResponseToItem(
  response: PlaylistResponse,
): SourcePlaylistItem {
  const playlist = mapPlaylistResponseToFacilityPlaylist(response);

  const entries: PlaylistEntry[] = (playlist.sources ?? []).map((source) => {
    const mediaType = normalizeMediaType(source.mediaType || "");

    return {
      id: source.id,
      sourceId: source.sourceId,
      sourceType: "media",
      name: source.name,
      duration: source.duration,
      mediaType:
        mediaType === "video" || mediaType === "audio" || mediaType === "image"
          ? mediaType
          : undefined,
      thumbnail: undefined,
    };
  });

  return {
    id: playlist.id,
    facilityId: response.facilityId,
    organizationId: response.organizationId,
    name: playlist.name,

    category: playlist.category,
    newsType: determineNewsType(entries),
    playMode: playlist.playMode === "random" ? "random" : "sequential",
    description: playlist.description || "",
    createdBy: playlist.createdBy,
    createdAt: dayjs(playlist.createdAt).isValid()
      ? dayjs(playlist.createdAt).format("DD/MM/YYYY HH:mm:ss")
      : playlist.createdAt,
    usageStatus: "unused",
    entries,
  };
}
export function mapMediaListToPlaylistSources(
  items: MediaApiItem[],
  facilityId: string,
  organizationId: string,
): PlaylistPickableSource[] {
  const sources: PlaylistPickableSource[] = [];

  for (const item of items) {
    if (
      item.facilityId !== facilityId ||
      item.organizationId !== organizationId
    ) {
      continue;
    }

    const approvalStatus = String(item.approvalStatus || "")
      .trim()
      .toLowerCase();

    if (approvalStatus !== "đã duyệt" && approvalStatus !== "approved") {
      continue;
    }

    const mediaType = normalizeMediaType(item.fileType || "");

    if (
      mediaType !== "video" &&
      mediaType !== "audio" &&
      mediaType !== "image"
    ) {
      continue;
    }

    // Hiện tại bộ chọn hỗ trợ File và URL Download.
    if (item.sourceType !== 0 && item.sourceType !== 1) {
      continue;
    }

    sources.push({
      sourceId: item.id,
      sourceType: "media",
      name: item.mediaName,
      duration: secondsToDuration(item.durationSeconds || 0),
      category: "—",
      mediaType,
      mediaSourceType: item.sourceType,
      thumbnail:
        mediaType === "image" && item.sourceType === 1
          ? item.sourceUrl || item.url || undefined
          : undefined,
      createdBy: item.createdByName || "—",
      createdAt: item.createdAt,
    });
  }

  return sources;
}
/**
 * Tính tổng thời lượng các nguồn phát trong playlist.
 */
export function getPlaylistDuration(entries: PlaylistEntry[]): string {
  return sumDurations(entries.map((entry) => entry.duration));
}
