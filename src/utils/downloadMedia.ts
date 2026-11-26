import mediaApi from "../api/mediaApi";

interface DownloadableMedia {
  id: string;
  name: string;
  fileName?: string | null;
  sourceType?: number | null;
  sourceUrl?: string | null;
  url?: string | null;
}

const activeDownloads = new Set<string>();

export async function downloadMedia(media: DownloadableMedia): Promise<void> {
  if (activeDownloads.has(media.id)) {
    throw new Error("Media đang được tải xuống.");
  }

  // Nguồn tần số
  if (media.sourceType === 3) {
    throw new Error("Media tần số không có tệp để tải xuống.");
  }

  // Nguồn livestream
  if (media.sourceType === 2) {
    throw new Error("Không hỗ trợ tải xuống nguồn livestream.");
  }

  // Nguồn URL
  if (media.sourceType === 1) {
    const sourceUrl = media.sourceUrl || media.url;

    if (!sourceUrl) {
      throw new Error("Media chưa có đường dẫn nguồn.");
    }

    const parsedUrl = new URL(sourceUrl);

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("Đường dẫn Media không hợp lệ.");
    }

    const link = document.createElement("a");

    link.href = parsedUrl.href;
    link.download = media.fileName || media.name;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    document.body.appendChild(link);
    link.click();
    link.remove();

    return;
  }

  if (media.sourceType !== 0) {
    throw new Error("Không xác định được phương thức nguồn Media.");
  }

  // Tệp đã upload lên Backend
  activeDownloads.add(media.id);

  let objectUrl: string | null = null;

  try {
    const blob = await mediaApi.getStream(media.id);

    if (blob.size === 0) {
      throw new Error("Tệp Media không có nội dung.");
    }

    objectUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = media.fileName || media.name;

    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    activeDownloads.delete(media.id);

    if (objectUrl) {
      const urlToRevoke = objectUrl;

      window.setTimeout(() => {
        URL.revokeObjectURL(urlToRevoke);
      }, 1000);
    }
  }
}
