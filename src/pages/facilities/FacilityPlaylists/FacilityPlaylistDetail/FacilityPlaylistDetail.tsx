import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Empty, Spin } from "antd";
import dayjs from "dayjs";

import PlaylistDetail from "../../../../components/playlists/PlaylistDetail/PlaylistDetail";
import type {
  PlaylistDetailInfo,
  PlaylistSource,
} from "../../../../components/playlists/PlaylistDetail/PlaylistDetail";

import { playlistApi } from "../../../../api/playlistApi";
import { secondsToDuration } from "../../../sources/utils/duration";
import { createFacilityPlaylistsMock } from "../../data/facilitiesPlaylists.mock";
import type { FacilityPlaylist } from "../../types/facilityPlaylist.types";

import FacilityPlaylistUsedNews from "../FacilityPlaylistUsedNews";

function FacilityPlaylistDetail() {
  const navigate = useNavigate();

  const { facilityId, playlistId } = useParams<{
    facilityId: string;
    playlistId: string;
  }>();

  const [playlist, setPlaylist] = useState<FacilityPlaylist | null>(null);
  const [sources, setSources] = useState<PlaylistSource[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    if (!facilityId || !playlistId) {
      setLoading(false);
      return;
    }

    const fetchDetail = async () => {
      try {
        setLoading(true);
        const res = await playlistApi.getById(playlistId);
        if (isMounted && res) {
          setPlaylist({
            id: res.id,
            facilityId: res.facilityId,
            name: res.playlistName,
            category: "Tin tức",
            newsType: "Bản tin điện tử",
            playMode: res.playMode === "Ngẫu nhiên" ? "random" : "sequential",
            duration: secondsToDuration(res.totalDurationSeconds || 0),
            description: res.description || "",
            createdBy: "Quản trị viên",
            createdAt: dayjs(res.createdAt).isValid()
              ? dayjs(res.createdAt).format("DD/MM/YYYY HH:mm:ss")
              : res.createdAt,
          });

          const mappedSources: PlaylistSource[] = (res.items || []).map(
            (item, index) => ({
              id: item.id || String(index + 1),
              order: item.displayOrder || index + 1,
              name: item.mediaName || "Nguồn media",
              duration: secondsToDuration(
                item.durationSeconds || item.mediaDurationSeconds || 30,
              ),
              source: "Media",
            }),
          );

          setSources(mappedSources);
          return;
        }
      } catch (err) {
        console.warn("Không thể tải chi tiết danh sách phát từ API:", err);
      }

      // Fallback từ mock
      if (isMounted) {
        const mock = createFacilityPlaylistsMock(facilityId).find(
          (item) => String(item.id) === playlistId,
        );
        if (mock) {
          setPlaylist(mock);
          const mockSources: PlaylistSource[] = (mock.sources || []).map(
            (s, idx) => ({
              id: s.id || idx + 1,
              order: idx + 1,
              name: s.name,
              duration: s.duration || "00:05:30",
              source: s.sourceType === "template" ? "Bản mẫu" : "Media",
            }),
          );
          setSources(mockSources);
        }
      }
    };

    fetchDetail().finally(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [facilityId, playlistId]);

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "100px 0" }}>
        <Spin size="large" tip="Đang tải chi tiết danh sách phát..." />
      </div>
    );
  }

  if (!playlist || !playlistId) {
    return (
      <div className="playlist-detail__not-found">
        <Empty description="Không tìm thấy danh sách phát" />

        <button type="button" onClick={() => navigate("/facilities")}>
          Quay lại quản lý cơ sở
        </button>
      </div>
    );
  }

  const playlistInfo: PlaylistDetailInfo = {
    id: playlist.id,
    name: playlist.name,
    category: playlist.category,
    createdBy: playlist.createdBy,
    createdAt: playlist.createdAt,
    description: playlist.description,
  };

  return (
    <PlaylistDetail
      key={playlistId}
      playlist={playlistInfo}
      sources={sources}
      usedNewsContent={<FacilityPlaylistUsedNews playlistId={playlistId} />}
    />
  );
}

export default FacilityPlaylistDetail;
