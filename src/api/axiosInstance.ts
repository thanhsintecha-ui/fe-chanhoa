import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

import { authStorage } from "../utils/authStorage";
import { authApi } from "./authApi";

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _sessionVersion?: number;
}

interface RefreshTask {
  sessionVersion: number;
  promise: Promise<string>;
}

const axiosInstance = axios.create({
  baseURL: process.env.REACT_APP_API_BASE_URL || "/api",

  timeout: 10000,

  headers: {
    "Content-Type": "application/json",
  },
});

let refreshTask: RefreshTask | null = null;

// Gắn token và phiên đăng nhập vào request
axiosInstance.interceptors.request.use((config) => {
  const request = config as RetryConfig;
  const sessionVersion = authStorage.getSessionVersion();

  if (
    request._sessionVersion !== undefined &&
    request._sessionVersion !== sessionVersion
  ) {
    throw new axios.CanceledError("Phiên đăng nhập đã thay đổi.");
  }

  request._sessionVersion = sessionVersion;

  const accessToken = authStorage.getAccessToken();

  if (accessToken) {
    request.headers.set("Authorization", `Bearer ${accessToken}`);
  } else {
    request.headers.delete("Authorization");
  }

  return request;
});

// Xử lý response và refresh token
axiosInstance.interceptors.response.use(
  (response) => {
    const request = response.config as RetryConfig;

    if (request._sessionVersion !== authStorage.getSessionVersion()) {
      throw new axios.CanceledError("Phiên đăng nhập đã thay đổi.");
    }

    return response;
  },

  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig | undefined;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const sessionVersion = authStorage.getSessionVersion();

    // Không gửi lại request thuộc phiên đăng nhập cũ
    if (originalRequest._sessionVersion !== sessionVersion) {
      return Promise.reject(
        new axios.CanceledError("Phiên đăng nhập đã thay đổi."),
      );
    }

    const isAuthRequest =
      originalRequest.url?.includes("/Auth/login") ||
      originalRequest.url?.includes("/Auth/refresh-token") ||
      originalRequest.url?.includes("/Auth/logout") ||
      originalRequest.url?.includes("/Auth/verify-2fa");

    if (
      error.response?.status !== 401 ||
      originalRequest._retry ||
      isAuthRequest
    ) {
      return Promise.reject(error);
    }

    const accessToken = authStorage.getAccessToken();
    const refreshToken = authStorage.getRefreshToken();

    if (!accessToken || !refreshToken) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const requestToken = originalRequest.headers.get("Authorization");

      const currentAuthorization = `Bearer ${accessToken}`;

      // Token đã được refresh bởi request khác
      if (
        typeof requestToken === "string" &&
        requestToken !== currentAuthorization
      ) {
        originalRequest.headers.set("Authorization", currentAuthorization);

        return axiosInstance(originalRequest);
      }

      // Mỗi phiên đăng nhập chỉ có một refresh task
      if (!refreshTask || refreshTask.sessionVersion !== sessionVersion) {
        const promise = (async () => {
          const result = await authApi.refreshToken({
            accessToken,
            refreshToken,
          });

          if (authStorage.getSessionVersion() !== sessionVersion) {
            throw new axios.CanceledError("Phiên đăng nhập đã thay đổi.");
          }

          if (!result.accessToken || !result.refreshToken) {
            throw new Error("Backend không trả về token mới.");
          }

          authStorage.setTokens(result.accessToken, result.refreshToken, false);

          return result.accessToken;
        })().finally(() => {
          if (refreshTask?.promise === promise) {
            refreshTask = null;
          }
        });

        refreshTask = {
          sessionVersion,
          promise,
        };
      }

      const newAccessToken = await refreshTask.promise;

      if (authStorage.getSessionVersion() !== sessionVersion) {
        throw new axios.CanceledError("Phiên đăng nhập đã thay đổi.");
      }

      originalRequest.headers.set("Authorization", `Bearer ${newAccessToken}`);

      return axiosInstance(originalRequest);
    } catch (refreshError) {
      const isInvalidSession =
        axios.isAxiosError(refreshError) &&
        [400, 401, 403].includes(refreshError.response?.status ?? 0);

      // Chỉ xóa phiên hiện tại khi Backend từ chối refresh
      if (
        isInvalidSession &&
        authStorage.getSessionVersion() === sessionVersion &&
        authStorage.getRefreshToken() === refreshToken
      ) {
        authStorage.clearTokens();

        if (window.location.pathname !== "/login") {
          window.location.replace("/login");
        }
      }

      return Promise.reject(refreshError);
    }
  },
);

export default axiosInstance;
