import axiosInstance from "./axiosInstance";

// Request khởi tạo phiên upload
export interface InitializeMediaUploadRequest {
  fileName: string;
  mediaName: string;
  fileSize: number;
  organizationId: string;
  facilityId: string;
  categoryId?: string | null;
}

export interface InitializeMediaUploadResponse {
  uploadIdentifier: string;
  chunkSize: number;
  totalChunks: number;
  expiresAt: string;
}

export interface MediaUploadStatusResponse {
  uploadIdentifier: string;
  status: string;
  receivedChunks: number;
  totalChunks: number;
  progressPercentage: number;
  expiresAt: string | null;
  failureReason: string | null;
  mediaId: string | null;
}

export interface CompleteMediaUploadResponse {
  mediaId: string;
  status: string;
  fileSize: number;
  checksumMd5: string;
  checksumSha256: string;
}
export interface UploadMediaOptions {
  file: File;
  mediaName: string;
  organizationId: string;
  facilityId: string;
  categoryId?: string | null;
  onProgress?: (progress: number) => void;
}
const mediaUploadApi = {
  // Khởi tạo phiên upload
  initialize: async (
    data: InitializeMediaUploadRequest,
  ): Promise<InitializeMediaUploadResponse> => {
    const response = await axiosInstance.post<InitializeMediaUploadResponse>(
      "/media-uploads",
      data,
    );

    return response.data;
  },

  // Upload từng chunk
  uploadChunk: async (
    uploadIdentifier: string,
    chunkIndex: number,
    chunk: Blob,
  ): Promise<MediaUploadStatusResponse> => {
    const formData = new FormData();

    formData.append("Chunk", chunk, `chunk-${chunkIndex}`);

    const response = await axiosInstance.put<MediaUploadStatusResponse>(
      `/media-uploads/${encodeURIComponent(
        uploadIdentifier,
      )}/chunks/${chunkIndex}`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 120000,
      },
    );

    return response.data;
  },

  // Lấy trạng thái phiên upload
  getStatus: async (
    uploadIdentifier: string,
  ): Promise<MediaUploadStatusResponse> => {
    const response = await axiosInstance.get<MediaUploadStatusResponse>(
      `/media-uploads/${encodeURIComponent(uploadIdentifier)}`,
    );

    return response.data;
  },

  // Hoàn tất upload
  complete: async (
    uploadIdentifier: string,
  ): Promise<CompleteMediaUploadResponse> => {
    const response = await axiosInstance.post<CompleteMediaUploadResponse>(
      `/media-uploads/${encodeURIComponent(uploadIdentifier)}/complete`,
      undefined,
      {
        timeout: 120000,
      },
    );

    return response.data;
  },
};

export async function uploadMediaFile({
  file,
  mediaName,
  organizationId,
  facilityId,
  categoryId,
  onProgress,
}: UploadMediaOptions): Promise<CompleteMediaUploadResponse> {
  // Khởi tạo phiên upload
  const session = await mediaUploadApi.initialize({
    fileName: file.name,
    mediaName,
    fileSize: file.size,
    organizationId,
    facilityId,
    categoryId,
  });

  const { uploadIdentifier, chunkSize, totalChunks } = session;

  if (
    !uploadIdentifier ||
    !Number.isInteger(chunkSize) ||
    chunkSize <= 0 ||
    totalChunks !== Math.ceil(file.size / chunkSize)
  ) {
    throw new Error("Thông tin phiên upload không hợp lệ.");
  }

  onProgress?.(0);

  // Upload lần lượt từng chunk, bắt đầu từ index 0
  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    const start = chunkIndex * chunkSize;

    const end = Math.min(start + chunkSize, file.size);

    const chunk = file.slice(start, end);

    const status = await mediaUploadApi.uploadChunk(
      uploadIdentifier,
      chunkIndex,
      chunk,
    );

    onProgress?.(Math.min(99, status.progressPercentage));
  }

  // Kiểm tra Backend đã nhận đủ chunk
  const status = await mediaUploadApi.getStatus(uploadIdentifier);

  if (status.receivedChunks !== totalChunks) {
    throw new Error("Backend chưa nhận đủ các phần của tệp.");
  }

  // Hoàn tất và tạo bản ghi Media
  const result = await mediaUploadApi.complete(uploadIdentifier);

  if (
    result.status !== "Completed" ||
    !result.mediaId ||
    result.mediaId === "00000000-0000-0000-0000-000000000000"
  ) {
    throw new Error("Không thể hoàn tất upload Media.");
  }

  onProgress?.(100);

  return result;
}

export { mediaUploadApi };
export default mediaUploadApi;
