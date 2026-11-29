import { useEffect, useState } from "react";
import { message } from "antd";

import AppModal from "../../../components/common/AppModal";
import AppButton from "../../../components/common/AppButton";

import type { TwoFactorSetupResponse } from "../../../api/authApi";

import "./SetupAuthenticatorModal.css";

interface SetupAuthenticatorModalProps {
  open: boolean;
  setupData: TwoFactorSetupResponse | null;
  onCancel: () => void;
  onConfirm: () => void;
}

function SetupAuthenticatorModal({
  open,
  setupData,
  onCancel,
  onConfirm,
}: SetupAuthenticatorModalProps) {
  const [messageApi, contextHolder] = message.useMessage();

  const [qrError, setQrError] = useState(false);

  const manualKey = setupData?.manualEntryKey?.trim() || "";

  const qrCodeDataUrl = setupData?.qrCodeDataUrl || "";

  const hasValidQrCode = qrCodeDataUrl.startsWith("data:image/png;base64,");

  const canConfirm = Boolean(setupData?.secretKey) && Boolean(manualKey);

  // Đặt lại trạng thái ảnh QR khi mở popup
  // hoặc khi nhận thông tin thiết lập mới.
  useEffect(() => {
    setQrError(false);
  }, [open, qrCodeDataUrl]);

  // Sao chép đúng khóa đang hiển thị.
  const handleCopy = async () => {
    if (!open || !manualKey) return;

    try {
      if (!navigator.clipboard?.writeText) {
        messageApi.warning(
          "Trình duyệt chưa hỗ trợ sao chép tự động. Vui lòng sao chép khóa thủ công.",
        );

        return;
      }

      await navigator.clipboard.writeText(manualKey);

      messageApi.success("Đã sao chép khóa xác thực.");
    } catch {
      messageApi.error(
        "Không thể sao chép khóa xác thực. Vui lòng sao chép thủ công.",
      );
    }
  };

  // Xử lý khi ảnh QR không hiển thị được.
  const handleQrError = () => {
    setQrError(true);
  };

  // Chuyển sang bước nhập mã OTP.
  const handleConfirm = () => {
    if (!open) return;

    if (!canConfirm) {
      messageApi.error("Thông tin thiết lập xác thực chưa đầy đủ.");

      return;
    }

    onConfirm();
  };

  return (
    <AppModal
      open={open}
      onCancel={onCancel}
      footer={null}
      width={760}
      centered
      closable
      maskClosable={false}
      destroyOnHidden
      className="setup-authenticator-modal">
      {contextHolder}

      <h2>Thiết lập xác thực hai bước qua ứng dụng</h2>

      <div className="setup-authenticator-modal__content">
        {/* Bước 1: Tải ứng dụng xác thực */}
        <h3>1. Tải xuống ứng dụng xác thực</h3>

        <p>Tải xuống Google Authenticator nếu bạn chưa cài đặt.</p>

        {/* Bước 2: Quét QR hoặc nhập khóa */}
        <h3>2. Quét mã QR hoặc sao chép khóa</h3>

        <p>
          Quét mã QR này trong ứng dụng xác thực hoặc sao chép mã khóa phía dưới
          QR và dán vào trong ứng dụng xác thực.
        </p>

        <div className="setup-authenticator-modal__qr">
          {hasValidQrCode && !qrError ? (
            <img
              src={qrCodeDataUrl}
              alt="Mã QR thiết lập xác thực hai bước"
              className="setup-authenticator-modal__qr-image"
              onError={handleQrError}
              draggable={false}
            />
          ) : (
            <p
              role="alert"
              style={{
                margin: 0,
                padding: 0,
                fontSize: 14,
                lineHeight: "22px",
              }}>
              {manualKey
                ? "Không thể hiển thị mã QR. Vui lòng sử dụng khóa thiết lập thủ công."
                : "Không có mã QR để hiển thị."}
            </p>
          )}
        </div>

        {/* Khóa thiết lập thủ công */}
        {manualKey && (
          <div className="setup-authenticator-modal__manual-key">
            <span>{manualKey}</span>

            <AppButton
              variant="outline"
              width={100}
              height={36}
              onClick={handleCopy}>
              Sao chép
            </AppButton>
          </div>
        )}

        {/* Bước 3: Lấy mã OTP */}
        <h3>3. Sao chép và nhập mã 6 chữ số</h3>

        <p>
          Sau khi quét mã QR hoặc nhập khóa, ứng dụng xác thực sẽ tạo ra một mã
          6 chữ số. Sao chép mã này và quay lại đây chọn “Xác nhận” để nhập vào
          ở bước tiếp theo.
        </p>
      </div>

      {/* Các nút thao tác */}
      <div className="setup-authenticator-modal__actions">
        <AppButton variant="outline" width={150} height={52} onClick={onCancel}>
          Quay lại
        </AppButton>

        <AppButton
          variant="primary"
          width="100%"
          height={52}
          disabled={!canConfirm}
          onClick={handleConfirm}>
          Xác nhận
        </AppButton>
      </div>
    </AppModal>
  );
}

export default SetupAuthenticatorModal;
