import { useEffect, useRef, useState } from "react";
import { message } from "antd";

import AppModal from "../../../components/common/AppModal";
import AppButton from "../../../components/common/AppButton";

import "./BackupCodesModal.css";

interface BackupCodesModalProps {
  open: boolean;
  codes: string[];
  mode?: "enable" | "regenerate";
  onClose: () => void;
}

function BackupCodesModal({
  open,
  codes,
  mode = "enable",
  onClose,
}: BackupCodesModalProps) {
  const [messageApi, contextHolder] = message.useMessage();

  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);

  const copyingRef = useRef(false);

  // Chỉ sử dụng mã thực tế do Backend trả về.
  const validCodes = Array.from(
    new Set(
      codes.filter(
        (code) => typeof code === "string" && code.trim().length > 0,
      ),
    ),
  );

  const hasCodes = validCodes.length > 0;

  const hasCompleteCodes = validCodes.length === 10;

  // Đặt lại trạng thái sao chép khi mở popup
  // hoặc khi nhận bộ mã mới.
  useEffect(() => {
    setCopied(false);
  }, [open, codes]);

  // Sao chép toàn bộ mã dự phòng.
  const handleCopy = async () => {
    if (!open || !hasCodes || copyingRef.current) {
      return;
    }

    if (!navigator.clipboard?.writeText) {
      messageApi.warning(
        "Trình duyệt chưa hỗ trợ sao chép tự động. Vui lòng tải mã dự phòng xuống.",
      );

      return;
    }

    copyingRef.current = true;
    setCopying(true);

    try {
      await navigator.clipboard.writeText(validCodes.join("\n"));

      setCopied(true);

      messageApi.success("Đã sao chép mã dự phòng.");
    } catch {
      setCopied(false);

      messageApi.error(
        "Không thể sao chép mã dự phòng. Vui lòng thử lại hoặc tải xuống.",
      );
    } finally {
      copyingRef.current = false;
      setCopying(false);
    }
  };

  // Tải bộ mã dự phòng dưới dạng file TXT.
  const handleDownload = () => {
    if (!open || !hasCodes || copyingRef.current) {
      return;
    }

    let url: string | null = null;
    let link: HTMLAnchorElement | null = null;

    try {
      const blob = new Blob([validCodes.join("\n")], {
        type: "text/plain;charset=utf-8",
      });

      url = URL.createObjectURL(blob);

      link = document.createElement("a");

      link.href = url;
      link.download = "mtc-recovery-codes.txt";

      document.body.appendChild(link);

      link.click();

      messageApi.success("Đã yêu cầu tải xuống mã dự phòng.");
    } catch {
      messageApi.error("Không thể tải mã dự phòng xuống. Vui lòng thử lại.");
    } finally {
      link?.remove();

      if (url) {
        const objectUrl = url;

        window.setTimeout(() => {
          URL.revokeObjectURL(objectUrl);
        }, 1000);
      }
    }
  };

  // Đóng popup và để component cha xóa dữ liệu mã.
  const handleClose = () => {
    if (copyingRef.current) return;

    setCopied(false);

    onClose();
  };

  return (
    <>
      {contextHolder}

      <AppModal
        open={open}
        onCancel={handleClose}
        footer={null}
        width={550}
        className="backup-codes-modal"
        maskClosable={false}
        closable={!copying}
        keyboard={!copying}
        destroyOnHidden>
        <h2>Mã dự phòng xác thực hai bước</h2>

        <p>
          {mode === "enable"
            ? "Xác thực hai bước đã được kích hoạt thành công. Hãy lưu các mã dự phòng ở nơi an toàn. Mỗi mã chỉ sử dụng được một lần."
            : "Đã tạo lại mã dự phòng thành công. Các mã cũ không còn hiệu lực. Hãy lưu các mã mới ở nơi an toàn. Mỗi mã chỉ sử dụng được một lần."}
        </p>

        {/* Cảnh báo khi dữ liệu mã không đầy đủ */}
        {!hasCompleteCodes && (
          <p role="alert" className="backup-codes-modal__warning">
            {hasCodes
              ? `Backend chỉ trả về ${validCodes.length} mã dự phòng khác nhau. Vui lòng kiểm tra lại bộ mã.`
              : "Không nhận được mã dự phòng từ Backend. Vui lòng kiểm tra phần quản lý mã dự phòng."}
          </p>
        )}

        {/* Danh sách mã dự phòng */}
        {hasCodes && (
          <div className="backup-codes-modal__list">
            {validCodes.map((code) => (
              <div key={code} className="backup-codes-modal__item">
                {code}
              </div>
            ))}
          </div>
        )}

        {/* Các nút thao tác */}
        <div className="backup-codes-modal__actions">
          <AppButton
            variant="outline"
            width={120}
            height={44}
            loading={copying}
            disabled={!hasCodes || copying}
            onClick={handleCopy}>
            {copied ? "Đã sao chép" : "Sao chép"}
          </AppButton>

          <AppButton
            variant="outline"
            width={120}
            height={44}
            disabled={!hasCodes || copying}
            onClick={handleDownload}>
            Tải xuống
          </AppButton>

          <AppButton
            variant="primary"
            width={120}
            height={44}
            disabled={copying}
            onClick={handleClose}>
            Hoàn tất
          </AppButton>
        </div>
      </AppModal>
    </>
  );
}

export default BackupCodesModal;
