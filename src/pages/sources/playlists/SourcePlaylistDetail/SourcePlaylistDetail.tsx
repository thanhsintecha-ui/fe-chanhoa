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

import { authApi } from "../../../../api/authApi";

import { useFacility } from "../../../../contexts/FacilityContext";

import {
  flattenFacilities,
  getFacilityDescendantIds,
} from "../../../facilities/utils/facility.utils";

import { secondsToDuration } from "../../utils/duration";

import SourcePlaylistUsedNews from "../SourcePlaylistUsedNews";

function getErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 401) {
      return "Phiên đăng nhập đã hết hạn.";
    }

    if (status === 403) {
      return "Bạn không có quyền xem danh sách phát này.";
    }

    if (status === 404) {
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

function SourcePlaylistDetail() {
  const navigate = useNavigate();

  const { playlistId } = useParams<{
    playlistId: string;
  }>();

  const {
    facilities,
    organizationId,
    loading: facilitiesLoading,
    error: facilitiesError,
  } = useFacility();

  const [playlist, setPlaylist] = useState<PlaylistResponse | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [previewMediaId, setPreviewMediaId] = useState<string | null>(null);

  // Lấy chi tiết danh sách phát theo phạm vi tài khoản.
  useEffect(() => {
    let cancelled = false;

    setPlaylist(null);
    setError("");
    setPreviewMediaId(null);
    setLoading(true);

    if (facilitiesLoading) {
      return;
    }

    if (facilitiesError || !organizationId) {
      setError("Không xác định được phạm vi quản lý của tài khoản.");
      setLoading(false);
      return;
    }

    if (!playlistId) {
      setError("Thông tin danh sách phát không hợp lệ.");
      setLoading(false);
      return;
    }

    const fetchDetail = async () => {
      try {
        const currentUser = await authApi.getMe();

        if (cancelled) return;

        // Kiểm tra tổ chức của tài khoản.
        if (currentUser.organizationId !== organizationId) {
          throw new Error("Bạn không có quyền xem danh sách phát này.");
        }

        // Xác định các cơ sở được phép quản lý.
        const allowedFacilityIds = currentUser.facilityId
          ? getFacilityDescendantIds(facilities, currentUser.facilityId)
          : currentUser.isSuperAdmin
            ? flattenFacilities(facilities).map((facility) => facility.id)
            : [];

        if (allowedFacilityIds.length === 0) {
          throw new Error("Không xác định được phạm vi cơ sở của tài khoản.");
        }

        const allowedFacilitySet = new Set(allowedFacilityIds);

        // Lấy dữ liệu thực tế từ Backend.
        const response = await playlistApi.getById(playlistId);

        if (cancelled) return;

        if (!response || response.id !== playlistId) {
          throw new Error("Không tìm thấy danh sách phát.");
        }

        // Kiểm tra tổ chức và cơ sở sở hữu Playlist.
        if (
          response.organizationId !== organizationId ||
          !allowedFacilitySet.has(response.facilityId)
        ) {
          throw new Error("Bạn không có quyền xem danh sách phát này.");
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
  }, [
    playlistId,
    organizationId,
    facilities,
    facilitiesLoading,
    facilitiesError,
  ]);

  // Quay lại danh sách phát.
  const handleBack = () => {
    navigate("/sources/playlists");
  };

  // Mở modal xem thử Media.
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

  // Giữ đúng thứ tự và thời lượng nguồn phát.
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
        usedNewsContent={<SourcePlaylistUsedNews playlistId={playlistId} />}
      />

      <PlaylistPreviewModal
        open={Boolean(previewMediaId)}
        mediaId={previewMediaId}
        facilityId={playlist.facilityId}
        onClose={handleClosePreview}
      />
    </>
  );
}

export default SourcePlaylistDetail;
