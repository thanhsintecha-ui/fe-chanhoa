import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Empty, Spin } from "antd";

import PlaylistDetail from "../../../../components/playlists/PlaylistDetail/PlaylistDetail";
import type {
  PlaylistDetailInfo,
  PlaylistSource,
} from "../../../../components/playlists/PlaylistDetail/PlaylistDetail";

import { playlistApi } from "../../../../api/playlistApi";
import { mapPlaylistResponseToItem } from "../utils/playlistMapper";
import type { SourcePlaylistItem } from "../types/sourcePlaylist.types";

import SourcePlaylistUsedNews from "../SourcePlaylistUsedNews";

function SourcePlaylistDetail() {
  const navigate = useNavigate();

  const { playlistId } = useParams<{
    playlistId: string;
  }>();

  const [playlist, setPlaylist] = useState<SourcePlaylistItem | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!playlistId) {
      setPlaylist(null);
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchDetail = async () => {
      try {
        setLoading(true);
        const res = await playlistApi.getById(playlistId);
        if (isMounted && res) {
          setPlaylist(mapPlaylistResponseToItem(res));
        }
      } catch (error) {
        console.error("Lỗi khi tải chi tiết danh sách phát:", error);
        if (isMounted) {
          setPlaylist(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchDetail();

    return () => {
      isMounted = false;
    };
  }, [playlistId]);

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

        <button type="button" onClick={() => navigate("/sources/playlists")}>
          Quay lại danh sách phát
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

  const sources: PlaylistSource[] = playlist.entries.map((entry, index) => ({
    id: index + 1,
    order: index + 1,
    name: entry.name,
    duration: entry.duration,
    source: entry.sourceType === "media" ? "Media" : "Bản mẫu",
  }));

  return (
    <PlaylistDetail
      key={playlistId}
      playlist={playlistInfo}
      sources={sources}
      usedNewsContent={<SourcePlaylistUsedNews playlistId={playlistId} />}
    />
  );
}

export default SourcePlaylistDetail;
