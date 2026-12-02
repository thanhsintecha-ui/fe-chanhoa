import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Empty, Spin } from "antd";
import { isAxiosError } from "axios";

import PlaylistDetail from "../../../../components/playlists/PlaylistDetail/PlaylistDetail";

import type {
  PlaylistDetailInfo,
  PlaylistSource,
} from "../../../../components/playlists/PlaylistDetail/PlaylistDetail";

import PlaylistPreviewModal from "../../../../components/playlists/PlaylistPreviewModal";

import AppButton from "../../../../components/common/AppButton";

import { playlistApi } from "../../../../api/playlistApi";

import type { PlaylistResponse } from "../../../../api/playlistApi";

import { secondsToDuration } from "../../../sources/utils/duration";

import FacilityPlaylistUsedNews from "../FacilityPlaylistUsedNews";

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data;

    if (error.response?.status === 403) {
      return "Bạn không có quyền xem danh sách phát này.";
    }

    if (error.response?.status === 404) {
      return "Không tìm thấy danh sách phát.";
    }

    if (typeof data?.detail === "string") {
      return data.detail;
    }

    if (typeof data?.message === "string") {
      return data.message;
    }
  }

  return error instanceof Error
    ? error.message
    : "Không thể tải chi tiết danh sách phát.";
}

function FacilityPlaylistDetail() {
  const navigate = useNavigate();

  const { facilityId, playlistId } = useParams<{
    facilityId: string;
    playlistId: string;
  }>();

  const [playlist, setPlaylist] = useState<PlaylistResponse | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);

  // Lấy thông tin chi tiết danh sách phát từ API.
  useEffect(() => {
    let cancelled = false;

    setPlaylist(null);
    setError("");
    setPreviewMediaId(null);
    setLoading(true);

    if (!facilityId || !playlistId) {
      setError("Thông tin danh sách phát không hợp lệ.");
      setLoading(false);
      return;
    }

    const fetchDetail = async () => {
      try {
        const response = await playlistApi.getById(playlistId);

        if (cancelled) return;

        if (!response || response.id !== playlistId) {
          throw new Error("Không tìm thấy danh sách phát.");
        }

        if (response.facilityId !== facilityId) {
          throw new Error("Danh sách phát không thuộc cơ sở hiện tại.");
        }

        setPlaylist(response);
      } catch (error) {
        if (cancelled) return;

        setPlaylist(null);
        setError(getErrorMessage(error));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchDetail();

    return () => {
      cancelled = true;
    };
  }, [facilityId, playlistId]);

  // Quay lại đúng cơ sở và tab Danh sách phát.
  const handleBack = () => {
    if (!facilityId) {
      navigate("/facilities");
      return;
    }

    const params = new URLSearchParams({
      facilityId,
      tab: "playlists",
    });

    navigate(`/facilities?${params.toString()}`);
  };

  // Mở modal nghe thử nguồn Media.
  const handlePreviewSource = (source: PlaylistSource) => {
    if (!source.mediaId) return;

    setPreviewMediaId(source.mediaId);
  };

  const handleClosePreview = () => {
    setPreviewMediaId(null);
  };

  if (loading) {
    return (
      <div
        style={{
          textAlign: "center",
          padding: "100px 0",
        }}>
        <Spin size="large" />
        <p>Đang tải chi tiết danh sách phát...</p>
      </div>
    );
  }

  if (error || !playlist || !playlistId) {
    return (
      <div className="playlist-detail__not-found">
        {error ? (
          <Alert type="error" message={error} showIcon />
        ) : (
          <Empty description="Không tìm thấy danh sách phát" />
        )}

        <AppButton variant="outline" onClick={handleBack}>
          Quay lại danh sách phát
        </AppButton>
      </div>
    );
  }

  // Thông tin thực tế từ Backend.
  const playlistInfo: PlaylistDetailInfo = {
    id: playlist.id,
    name: playlist.playlistName,
    category: "—",
    createdBy: "—",
    createdAt: playlist.createdAt,
    description: playlist.description || "",
  };

  // Giữ đúng thứ tự và thời lượng đã lưu.
  const sources: PlaylistSource[] = [...(playlist.items || [])]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((item) => ({
      id: item.id,
      mediaId: item.mediaId,
      order: item.displayOrder,
      name: item.mediaName || "Không xác định",
      duration: secondsToDuration(
        item.durationSeconds > 0
          ? item.durationSeconds
          : item.mediaDurationSeconds || 0,
      ),
      source: "Media",
    }));

  return (
    <>
      <PlaylistDetail
        key={playlistId}
        playlist={playlistInfo}
        sources={sources}
        onPreviewSource={handlePreviewSource}
        usedNewsContent={<FacilityPlaylistUsedNews playlistId={playlistId} />}
      />

      <PlaylistPreviewModal
        open={Boolean(previewMediaId)}
        mediaId={previewMediaId}
        facilityId={facilityId}
        onClose={handleClosePreview}
      />
    </>
  );
}

export default FacilityPlaylistDetail;
