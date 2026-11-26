import { useEffect, useState } from "react";

import mediaApi from "../api/mediaApi";

interface MediaStreamState {
  url: string;
  loading: boolean;
  error: string;
}

export default function useMediaStream(
  mediaId?: string,
  enabled = false,
): MediaStreamState {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setUrl("");
    setError("");

    if (!mediaId || !enabled) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    let objectUrl = "";
    let cancelled = false;

    setLoading(true);

    async function loadStream(id: string) {
      try {
        const blob = await mediaApi.getStream(id, controller.signal);

        if (cancelled) return;

        objectUrl = URL.createObjectURL(blob);

        setUrl(objectUrl);
      } catch (err) {
        if (cancelled) return;

        console.error("Lỗi tải Media:", err);

        setError("Không thể tải nội dung Media.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadStream(mediaId);

    return () => {
      cancelled = true;

      controller.abort();

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [mediaId, enabled]);

  return {
    url,
    loading,
    error,
  };
}
