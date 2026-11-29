import { useEffect, useRef, useState } from "react";
import { message } from "antd";
import { QrCode, Trash2 } from "lucide-react";
import axios from "axios";

import AppButton from "../../../components/common/AppButton";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import { authApi } from "../../../api/authApi";
import type { TwoFactorSetupResponse } from "../../../api/authApi";
import { authStorage } from "../../../utils/authStorage";

import SetupAuthenticatorModal from "./SetupAuthenticatorModal";
import VerifyAuthenticatorModal from "./VerifyAuthenticatorModal";
import BackupCodesModal from "../components/BackupCodesModal";

import "./TwoFactorDetails.css";

function AuthenticatorAppPage() {
  const [messageApi, contextHolder] = message.useMessage();

  const [connected, setConnected] = useState<boolean | null>(null);

  const [statusLoading, setStatusLoading] = useState(true);

  const [statusError, setStatusError] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  const [setupLoading, setSetupLoading] = useState(false);

  const [verifyLoading, setVerifyLoading] = useState(false);

  const [openSetupModal, setOpenSetupModal] = useState(false);

  const [openVerifyModal, setOpenVerifyModal] = useState(false);

  const [openBackupCodesModal, setOpenBackupCodesModal] = useState(false);

  const [openDeleteModal, setOpenDeleteModal] = useState(false);

  const [setupData, setSetupData] = useState<TwoFactorSetupResponse | null>(
    null,
  );

  const [backupCodes, setBackupCodes] = useState<string[]>([]);

  const setupRequestRef = useRef(false);
  const verifyRequestRef = useRef(false);
  const mountedRef = useRef(false);

  const isBusy =
    statusLoading ||
    setupLoading ||
    verifyLoading ||
    openSetupModal ||
    openVerifyModal ||
    openBackupCodesModal ||
    openDeleteModal;

  // Theo dõi vòng đời component.
  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Lấy trạng thái xác thực hai bước từ Backend.
  useEffect(() => {
    let active = true;

    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      active &&
      authStorage.isAuthenticated() &&
      authStorage.getSessionVersion() === sessionVersion;

    const fetchStatus = async () => {
      setStatusLoading(true);
      setConnected(null);
      setStatusError(null);

      try {
        const enabled = await authApi.getTwoFactorStatus();

        if (!isCurrentRequest()) return;

        setConnected(enabled);
      } catch (error) {
        if (!isCurrentRequest()) return;

        setStatusError(
          error instanceof Error
            ? error.message
            : "Không thể tải trạng thái ứng dụng xác thực.",
        );
      } finally {
        if (isCurrentRequest()) {
          setStatusLoading(false);
        }
      }
    };

    void fetchStatus();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  // Thiết lập ứng dụng xác thực.
  const handleSetup = async () => {
    if (
      isBusy ||
      setupRequestRef.current ||
      verifyRequestRef.current ||
      connected !== false
    ) {
      return;
    }

    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      mountedRef.current &&
      authStorage.isAuthenticated() &&
      authStorage.getSessionVersion() === sessionVersion;

    if (!isCurrentRequest()) return;

    setupRequestRef.current = true;

    setSetupLoading(true);
    setSetupData(null);

    try {
      const data = await authApi.setup2FA();

      if (!isCurrentRequest()) return;

      if (
        !data.secretKey ||
        !data.manualEntryKey ||
        !data.qrCodeDataUrl ||
        !data.qrCodeDataUrl.startsWith("data:image/png;base64,")
      ) {
        messageApi.error("Thông tin thiết lập xác thực không hợp lệ.");

        return;
      }

      setSetupData(data);
      setOpenSetupModal(true);
    } catch (error) {
      if (!isCurrentRequest()) return;

      const errorMessage = axios.isAxiosError(error)
        ? error.response?.data?.message ||
          "Không thể thiết lập ứng dụng xác thực."
        : error instanceof Error
          ? error.message
          : "Không thể thiết lập ứng dụng xác thực.";

      messageApi.error(errorMessage);
    } finally {
      setupRequestRef.current = false;

      if (isCurrentRequest()) {
        setSetupLoading(false);
      }
    }
  };

  // Chuyển từ popup QR sang popup nhập OTP.
  const handleNext = () => {
    if (
      !openSetupModal ||
      setupRequestRef.current ||
      verifyRequestRef.current
    ) {
      return;
    }

    if (!setupData) {
      messageApi.error("Chưa có thông tin thiết lập xác thực.");

      return;
    }

    setOpenSetupModal(false);
    setOpenVerifyModal(true);
  };

  // Quay lại popup thiết lập QR.
  const handleBack = () => {
    if (!openVerifyModal || verifyRequestRef.current || !setupData) {
      return;
    }

    setOpenVerifyModal(false);
    setOpenSetupModal(true);
  };

  // Xác minh OTP và kích hoạt xác thực hai bước.
  const handleVerify = async (code: string) => {
    if (
      verifyRequestRef.current ||
      setupRequestRef.current ||
      statusLoading ||
      connected !== false ||
      !openVerifyModal ||
      !setupData
    ) {
      return;
    }

    const normalizedCode = code.trim();

    if (!/^\d{6}$/.test(normalizedCode)) {
      messageApi.error("Vui lòng nhập mã xác thực gồm 6 chữ số.");

      return;
    }

    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      mountedRef.current &&
      authStorage.isAuthenticated() &&
      authStorage.getSessionVersion() === sessionVersion;

    if (!isCurrentRequest()) return;

    verifyRequestRef.current = true;
    setVerifyLoading(true);

    try {
      const result = await authApi.enable2FA({
        code: normalizedCode,
      });

      if (!isCurrentRequest()) return;

      if (!result.isSuccess) {
        messageApi.error(result.message || "Kích hoạt 2FA thất bại.");

        return;
      }

      setConnected(true);
      setOpenVerifyModal(false);
      setOpenSetupModal(false);
      setSetupData(null);

      const codes = Array.isArray(result.backupCodes)
        ? result.backupCodes.filter(
            (item) => typeof item === "string" && item.trim().length > 0,
          )
        : [];

      setBackupCodes(codes);
      setOpenBackupCodesModal(codes.length > 0);

      if (codes.length !== 10 || new Set(codes).size !== 10) {
        messageApi.warning(
          "2FA đã được kích hoạt nhưng dữ liệu mã dự phòng chưa đầy đủ. Vui lòng kiểm tra phần quản lý mã dự phòng.",
        );

        return;
      }

      messageApi.success("Kích hoạt xác thực hai bước thành công.");
    } catch (error) {
      if (!isCurrentRequest()) return;

      const errorMessage = axios.isAxiosError(error)
        ? error.response?.data?.message ||
          "Không thể xác nhận kết quả kích hoạt 2FA."
        : error instanceof Error
          ? error.message
          : "Không thể kích hoạt xác thực hai bước.";

      messageApi.error(errorMessage);

      // Kiểm tra lại nếu Backend đã xử lý nhưng
      // Frontend không nhận được phản hồi.
      try {
        const enabled = await authApi.getTwoFactorStatus();

        if (!isCurrentRequest()) return;

        if (enabled) {
          setConnected(true);
          setOpenVerifyModal(false);
          setOpenSetupModal(false);
          setSetupData(null);

          messageApi.warning(
            "2FA đã được bật. Vui lòng kiểm tra và tạo lại mã dự phòng nếu chưa nhận được mã.",
          );
        }
      } catch {
        // Chưa xác định được trạng thái thực tế.
        // Đóng popup và tải lại trạng thái.
        if (!isCurrentRequest()) return;

        setConnected(null);
        setOpenVerifyModal(false);
        setOpenSetupModal(false);
        setSetupData(null);

        setStatusError(
          "Không thể xác định trạng thái xác thực. Vui lòng thử lại.",
        );
      }
    } finally {
      verifyRequestRef.current = false;

      if (isCurrentRequest()) {
        setVerifyLoading(false);
      }
    }
  };

  // Hủy thiết lập ứng dụng.
  const handleCancelSetup = () => {
    if (setupRequestRef.current || verifyRequestRef.current) {
      return;
    }

    setOpenSetupModal(false);
    setSetupData(null);
  };

  // Hủy xác minh OTP.
  const handleCancelVerify = () => {
    if (verifyRequestRef.current) return;

    setOpenVerifyModal(false);
    setSetupData(null);
  };

  // Đóng popup mã dự phòng.
  const handleCloseBackupCodes = () => {
    setOpenBackupCodesModal(false);
    setBackupCodes([]);
  };

  // TODO: Backend chưa hỗ trợ thay đổi riêng
  // ứng dụng xác thực.
  const handleChangeAuthenticator = () => {
    if (isBusy || connected !== true) return;

    messageApi.warning(
      "Backend chưa hỗ trợ chức năng thay đổi ứng dụng xác thực.",
    );
  };

  // Mở popup xác nhận xóa ứng dụng.
  const handleOpenDelete = () => {
    if (
      isBusy ||
      connected !== true ||
      setupRequestRef.current ||
      verifyRequestRef.current
    ) {
      return;
    }

    setOpenDeleteModal(true);
  };

  // Đóng popup, giữ nguyên trạng thái ứng dụng.
  const handleCancelDelete = () => {
    setOpenDeleteModal(false);
  };

  // TODO: Backend chưa hỗ trợ API xóa riêng
  // ứng dụng xác thực.
  // Không sử dụng disable2FA để thay thế.
  const handleConfirmDelete = () => {
    if (!openDeleteModal || connected !== true) {
      return;
    }

    setOpenDeleteModal(false);

    messageApi.warning("Backend chưa hỗ trợ chức năng xóa ứng dụng xác thực.");
  };

  return (
    <div className="account-detail-page">
      {contextHolder}

      <div className="account-detail-page__card">
        <div className="tf-details">
          <p className="tf-details__description">
            Xác thực bằng cách lấy mã xác minh từ một ứng dụng xác thực. Ứng
            dụng này hoạt động ngay cả khi điện thoại của bạn không có kết nối
            mạng.
            <br />
            Trước tiên, hãy tải ứng dụng Google Authenticator xuống từ{" "}
            <a
              href="https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"
              target="_blank"
              rel="noopener noreferrer">
              cửa hàng Google Play
            </a>{" "}
            hoặc{" "}
            <a
              href="https://apps.apple.com/app/google-authenticator/id388497605"
              target="_blank"
              rel="noopener noreferrer">
              App Store trên thiết bị iOS
            </a>
            .
          </p>

          {statusLoading ? (
            <p>Đang tải trạng thái xác thực...</p>
          ) : connected === null ? (
            <div>
              <p role="alert">
                {statusError || "Không xác định được trạng thái xác thực."}
              </p>

              <AppButton
                variant="outline"
                disabled={verifyLoading || setupLoading}
                onClick={() => setReloadKey((previous) => previous + 1)}>
                Thử lại
              </AppButton>
            </div>
          ) : connected ? (
            <section className="tf-details__section">
              <div className="tf-details__authenticator-card">
                <h2>Ứng dụng Authenticator của bạn</h2>

                <div className="tf-details__item">
                  <div className="tf-details__item-icon">
                    <QrCode size={32} strokeWidth={1.8} />
                  </div>

                  <div className="tf-details__item-info">
                    <h3>Authenticator</h3>

                    <p>Đã kết nối</p>

                    <button
                      type="button"
                      className="tf-details__link"
                      disabled={isBusy}
                      onClick={handleChangeAuthenticator}>
                      Thay đổi ứng dụng xác thực
                    </button>
                  </div>

                  <button
                    type="button"
                    className="tf-details__delete"
                    disabled={isBusy}
                    title="Xóa ứng dụng xác thực"
                    aria-label="Xóa ứng dụng xác thực"
                    onClick={handleOpenDelete}>
                    <Trash2 size={20} strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <AppButton
              variant="primary"
              width={368}
              height={38}
              className="tf-details__setup-button"
              loading={setupLoading}
              disabled={isBusy}
              onClick={handleSetup}>
              {setupLoading
                ? "Đang thiết lập..."
                : "Thiết lập ứng dụng xác thực"}
            </AppButton>
          )}
        </div>
      </div>

      {/* Popup thiết lập QR */}
      <SetupAuthenticatorModal
        open={openSetupModal}
        setupData={setupData}
        onCancel={handleCancelSetup}
        onConfirm={handleNext}
      />

      {/* Popup xác minh OTP */}
      <VerifyAuthenticatorModal
        open={openVerifyModal}
        loading={verifyLoading}
        onCancel={handleCancelVerify}
        onBack={handleBack}
        onConfirm={handleVerify}
      />

      {/* Popup hiển thị mã dự phòng từ Backend */}
      <BackupCodesModal
        open={openBackupCodesModal}
        codes={backupCodes}
        onClose={handleCloseBackupCodes}
      />

      {/* Popup xác nhận xóa ứng dụng xác thực */}
      <AppConfirmModal
        open={openDeleteModal}
        type="security"
        title="Xóa ứng dụng"
        description="Bạn sẽ không thể sử dụng ứng dụng xác thực này để đăng nhập."
        confirmText="Xác nhận"
        cancelText="Quay lại"
        onCancel={handleCancelDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default AuthenticatorAppPage;
