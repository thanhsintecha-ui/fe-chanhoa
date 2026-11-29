import { useCallback, useEffect, useRef, useState } from "react";
import { Switch, message } from "antd";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import axios from "axios";

import AppConfirmModal from "../../../components/common/AppConfirmModal";
import DisableAuthenticatorModal from "./DisableAuthenticatorModal";

import { authApi } from "../../../api/authApi";
import { authStorage } from "../../../utils/authStorage";

import "./TwoFactorSettings.css";

interface DisableFormValues {
  password: string;
  code: string;
}

function TwoFactorSettings() {
  const navigate = useNavigate();
  const [messageApi, contextHolder] = message.useMessage();

  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [backupCodesCount, setBackupCodesCount] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [openConfirmModal, setOpenConfirmModal] = useState(false);
  const [openDisableModal, setOpenDisableModal] = useState(false);
  const [disableLoading, setDisableLoading] = useState(false);

  const mountedRef = useRef(false);
  const statusRequestRef = useRef(0);
  const disableRequestRef = useRef(false);

  const isBusy =
    loading || disableLoading || openConfirmModal || openDisableModal;

  // Lấy trạng thái xác thực hai bước từ Backend.
  const loadTwoFactorStatus = useCallback(async () => {
    const requestId = ++statusRequestRef.current;
    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      mountedRef.current &&
      requestId === statusRequestRef.current &&
      authStorage.isAuthenticated() &&
      sessionVersion === authStorage.getSessionVersion();

    setLoading(true);
    setError(null);
    setBackupCodesCount(null);

    try {
      const status = await authApi.getTwoFactorStatus();

      if (!isCurrentRequest()) return;

      setEnabled(status);

      if (!status) {
        setBackupCodesCount(0);
        return;
      }

      try {
        const count = await authApi.getBackupCodesCount();

        if (!isCurrentRequest()) return;

        setBackupCodesCount(
          Number.isInteger(count) && count >= 0 ? count : null,
        );
      } catch {
        if (!isCurrentRequest()) return;

        setBackupCodesCount(null);
      }
    } catch {
      if (!isCurrentRequest()) return;

      setEnabled(null);
      setBackupCodesCount(null);
      setError("Không thể tải trạng thái xác thực hai bước.");
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    void loadTwoFactorStatus();

    return () => {
      mountedRef.current = false;
      statusRequestRef.current += 1;
    };
  }, [loadTwoFactorStatus]);

  // Bật hoặc tắt xác thực hai bước.
  const handleToggle = (checked: boolean) => {
    if (
      isBusy ||
      disableRequestRef.current ||
      enabled === null ||
      checked === enabled
    ) {
      return;
    }

    // Bật 2FA: chuyển đến trang thiết lập ứng dụng.
    if (checked) {
      navigate("/account/two-factor/authenticator");
      return;
    }

    // Tắt 2FA: mở popup xác nhận.
    setOpenConfirmModal(true);
  };

  // Quản lý ứng dụng xác thực.
  const handleAuthenticator = () => {
    if (isBusy || enabled === null) return;

    navigate("/account/two-factor/authenticator");
  };

  // Quản lý mã dự phòng.
  const handleRecoveryCodes = () => {
    if (isBusy || enabled === null) return;

    if (!enabled) {
      messageApi.info(
        "Vui lòng thiết lập ứng dụng xác thực trước khi nhận mã dự phòng.",
      );
      return;
    }

    navigate("/account/two-factor/recovery-codes");
  };

  // Hủy popup xác nhận tắt 2FA.
  const handleCancelConfirm = () => {
    if (disableRequestRef.current) return;

    setOpenConfirmModal(false);
  };

  // Đồng ý tắt 2FA.
  const handleConfirmDisable = () => {
    if (!openConfirmModal || enabled !== true || disableRequestRef.current) {
      return;
    }

    setOpenConfirmModal(false);
    setOpenDisableModal(true);
  };

  // Hủy popup nhập mật khẩu và mã xác thực.
  const handleCancelDisable = () => {
    if (disableRequestRef.current) return;

    setOpenDisableModal(false);
  };

  // Gọi API tắt xác thực hai bước.
  const handleDisable = async (values: DisableFormValues) => {
    if (
      disableRequestRef.current ||
      loading ||
      enabled !== true ||
      !openDisableModal
    ) {
      return;
    }

    const password = values.password;
    const code = values.code.trim();

    if (!password || !code) {
      messageApi.warning("Vui lòng nhập mật khẩu và mã xác thực.");
      return;
    }

    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      mountedRef.current &&
      authStorage.isAuthenticated() &&
      sessionVersion === authStorage.getSessionVersion();

    if (!isCurrentRequest()) return;

    disableRequestRef.current = true;
    statusRequestRef.current += 1;
    setDisableLoading(true);

    try {
      const result = await authApi.disable2FA({
        password,
        code,
      });

      if (!isCurrentRequest()) return;

      if (result !== true) {
        throw new Error("Không thể tắt xác thực hai bước.");
      }

      setEnabled(false);
      setBackupCodesCount(0);
      setOpenConfirmModal(false);
      setOpenDisableModal(false);

      messageApi.success("Đã tắt xác thực hai bước thành công.");

      // Đồng bộ lại trạng thái từ Backend.
      await loadTwoFactorStatus();
    } catch (err: unknown) {
      if (!isCurrentRequest()) return;

      let errorMessage = "Không thể tắt xác thực hai bước. Vui lòng thử lại.";

      if (axios.isAxiosError(err)) {
        if (!err.response) {
          errorMessage = "Không thể kết nối đến máy chủ.";
        } else {
          const backendMessage = err.response.data?.message;

          if (typeof backendMessage === "string" && backendMessage.trim()) {
            errorMessage = backendMessage;
          }
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      messageApi.error(errorMessage);

      // Kiểm tra lại nếu API đã xử lý nhưng phản hồi bị gián đoạn.
      try {
        const actualStatus = await authApi.getTwoFactorStatus();

        if (!isCurrentRequest()) return;

        setEnabled(actualStatus);

        if (!actualStatus) {
          setBackupCodesCount(0);
          setOpenConfirmModal(false);
          setOpenDisableModal(false);

          messageApi.info("Xác thực hai bước hiện đã được tắt.");
        }
      } catch {
        // Không xác định được trạng thái thực tế.
        // Yêu cầu tải lại trước khi thao tác tiếp.
        if (!isCurrentRequest()) return;

        setEnabled(null);
        setBackupCodesCount(null);
        setOpenDisableModal(false);
        setError(
          "Không thể xác định trạng thái xác thực hai bước. Vui lòng thử lại.",
        );
      }
    } finally {
      disableRequestRef.current = false;

      if (isCurrentRequest()) {
        setDisableLoading(false);
      }
    }
  };

  const statusText = loading
    ? "Đang tải trạng thái xác thực hai bước..."
    : enabled === null
      ? "Không thể xác định trạng thái xác thực hai bước"
      : `Tính năng xác thực hai bước của bạn đang ${enabled ? "bật" : "tắt"}`;

  const authenticatorStatus = loading
    ? "Đang tải..."
    : enabled === null
      ? "Chưa xác định"
      : enabled
        ? "Đã kết nối"
        : "Không kết nối";

  const recoveryCodesStatus = loading
    ? "Đang tải..."
    : enabled === null
      ? "Chưa xác định"
      : !enabled
        ? "Không kết nối"
        : backupCodesCount === null
          ? "Không thể tải số lượng mã"
          : `Còn ${backupCodesCount} mã dự phòng`;

  return (
    <div className="two-factor-settings">
      {contextHolder}

      <div className="two-factor-settings__card">
        {/* Trạng thái xác thực */}
        <div className="two-factor-settings__status">
          <div className="two-factor-settings__status-content">
            <h2>{statusText}</h2>

            <p>
              Hãy ngăn chặn người lạ truy cập vào tài khoản của bạn bằng một lớp
              bảo mật nữa.
            </p>

            {error && (
              <div className="two-factor-settings__error">
                <span>{error}</span>

                <button
                  type="button"
                  onClick={() => void loadTwoFactorStatus()}
                  disabled={isBusy}>
                  Thử lại
                </button>
              </div>
            )}
          </div>

          <Switch
            checked={enabled === true}
            loading={loading || disableLoading}
            disabled={isBusy || enabled === null}
            onChange={handleToggle}
            className="two-factor-settings__switch"
            aria-label="Bật hoặc tắt xác thực hai bước"
          />
        </div>

        {/* Các hình thức xác thực */}
        <section className="two-factor-settings__methods">
          <h3>Các hình thức xác thực</h3>

          <div className="two-factor-settings__list">
            {/* Ứng dụng xác thực */}
            <button
              type="button"
              className="two-factor-settings__method"
              disabled={isBusy || enabled === null}
              onClick={handleAuthenticator}>
              <div className="two-factor-settings__method-info">
                <h4>Ứng dụng xác thực</h4>

                <span
                  className={
                    enabled === true
                      ? "two-factor-settings__method-status--connected"
                      : ""
                  }>
                  {authenticatorStatus}
                </span>
              </div>

              <div className="two-factor-settings__method-action">
                <strong>
                  {enabled === true ? "Xem chi tiết" : "Thêm ứng dụng xác thực"}
                </strong>

                <span className="two-factor-settings__arrow">
                  <ChevronRight size={30} />
                </span>
              </div>
            </button>

            {/* Mã dự phòng */}
            <button
              type="button"
              className="two-factor-settings__method"
              disabled={isBusy || enabled === null}
              onClick={handleRecoveryCodes}>
              <div className="two-factor-settings__method-info">
                <h4>Mã dự phòng:</h4>

                <span
                  className={
                    enabled === true &&
                    backupCodesCount !== null &&
                    backupCodesCount > 0
                      ? "two-factor-settings__method-status--connected"
                      : ""
                  }>
                  {recoveryCodesStatus}
                </span>
              </div>

              <div className="two-factor-settings__method-action">
                <strong>
                  {enabled === true ? "Xem chi tiết" : "Nhận mã dự phòng"}
                </strong>

                <span className="two-factor-settings__arrow">
                  <ChevronRight size={30} />
                </span>
              </div>
            </button>
          </div>
        </section>
      </div>

      {/* Popup xác nhận tắt 2FA */}
      <AppConfirmModal
        open={openConfirmModal}
        type="security"
        title="Tắt Xác minh 2 bước"
        description="Khi tắt tính năng xác minh 2 bước, bạn cũng sẽ xóa lớp bảo mật bổ sung trong tài khoản của mình."
        confirmText="Xác nhận"
        cancelText="Quay lại"
        confirmLoading={disableLoading}
        onCancel={handleCancelConfirm}
        onConfirm={handleConfirmDisable}
      />

      {/* Popup nhập mật khẩu và mã xác thực */}
      <DisableAuthenticatorModal
        open={openDisableModal}
        loading={disableLoading}
        onCancel={handleCancelDisable}
        onConfirm={handleDisable}
      />
    </div>
  );
}

export default TwoFactorSettings;
