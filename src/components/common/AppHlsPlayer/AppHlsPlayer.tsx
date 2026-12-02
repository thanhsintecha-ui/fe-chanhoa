import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

import { authStorage } from "../../../utils/authStorage";

import "./AppHlsPlayer.css";

interface AppHlsPlayerProps {
  src: string;
  type?: "video" | "audio";
  className?: string;
  muted?: boolean;
}
function AppHlsPlayer({
  src,
  type = "video",
  className = "",
  muted = false,
}: AppHlsPlayerProps) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const mediaElement = mediaRef.current;

    if (!mediaElement) return;

    setLoading(true);
    setError("");

    if (!src) {
      setLoading(false);
      setError("Không tìm thấy đường dẫn phát Media.");
      return;
    }

    const apiBase = new URL(
      process.env.REACT_APP_API_BASE_URL || "/api",
      window.location.origin,
    );

    const apiPath = apiBase.pathname.replace(/\/+$/, "");

    const sourceUrl = new URL(src, `${apiBase.origin}${apiPath}/`);

    const isTrustedMediaUrl = (url: string) => {
      const target = new URL(url, sourceUrl);

      return (
        target.origin === apiBase.origin &&
        target.pathname.startsWith(`${apiPath}/media/`)
      );
    };

    if (!isTrustedMediaUrl(sourceUrl.href)) {
      setLoading(false);
      setError("Đường dẫn phát Media không hợp lệ.");
      return;
    }

    if (!authStorage.getAccessToken()) {
      setLoading(false);
      setError("Không tìm thấy phiên đăng nhập.");
      return;
    }

    if (!Hls.isSupported()) {
      setLoading(false);
      setError("Trình duyệt chưa hỗ trợ phát HLS có xác thực.");
      return;
    }

    const hls = new Hls({
      enableWorker: true,

      xhrSetup: (xhr, url) => {
        if (!isTrustedMediaUrl(url)) {
          throw new Error("Nguồn phát không hợp lệ.");
        }

        const token = authStorage.getAccessToken();

        if (token) {
          xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        }
      },
    });

    hls.on(Hls.Events.MEDIA_ATTACHED, () => {
      hls.loadSource(sourceUrl.href);
    });

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      setLoading(false);
    });

    hls.on(Hls.Events.ERROR, (_, data) => {
      if (!data.fatal) return;

      setLoading(false);

      const statusCode = data.response?.code;

      if (statusCode === 401) {
        setError("Phiên đăng nhập đã hết hạn.");
      } else if (statusCode === 403) {
        setError("Bạn không có quyền phát Media này.");
      } else if (statusCode === 404) {
        setError("Nội dung HLS chưa sẵn sàng.");
      } else {
        setError("Không thể phát nội dung Media.");
      }

      hls.stopLoad();
    });

    hls.attachMedia(mediaElement);

    return () => {
      hls.destroy();

      mediaElement.pause();
      mediaElement.removeAttribute("src");
      mediaElement.load();
    };
  }, [src, type]);

  return (
    <div
      className={["app-hls-player", `app-hls-player--${type}`, className]
        .filter(Boolean)
        .join(" ")}>
      {type === "audio" ? (
        <audio
          ref={(element) => {
            mediaRef.current = element;
          }}
          controls
          muted={muted}
          preload="metadata"
          className="app-hls-player__audio"
        />
      ) : (
        <video
          ref={(element) => {
            mediaRef.current = element;
          }}
          controls
          muted={muted}
          playsInline
          preload="metadata"
          className="app-hls-player__video"
        />
      )}

      {loading && !error && (
        <div className="app-hls-player__loading">
          Đang tải nội dung Media...
        </div>
      )}

      {error && (
        <div className="app-hls-player__error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export default AppHlsPlayer;
