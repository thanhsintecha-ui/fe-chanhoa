import React from "react";
import { ArrowLeftRight } from "lucide-react";
import "./SwitchModeConfirmModal.css";

export interface SwitchModeConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  targetModeName?: string;
}

export const SwitchModeConfirmModal: React.FC<SwitchModeConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  targetModeName = "Tiêu chuẩn",
}) => {
  if (!isOpen) return null;

  return (
    <div className="switch-mode-overlay" onClick={onClose}>
      <div
        className="switch-mode-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="switch-mode-top-bar" />
        <div className="switch-mode-badge-wrap">
          <ArrowLeftRight size={36} color="#ffffff" strokeWidth={2.5} />
        </div>

        <div className="switch-mode-body">
          <h3 className="switch-mode-title">Xác nhận thay đổi chế độ</h3>
          <p className="switch-mode-desc">
            Bạn có chắc chắn muốn thay đổi hình thức tạo bản tin sang{" "}
            {targetModeName}? Các thông tin đã thiết lập sẽ bị xóa và không được
            chuyển sang hình thức bản tin mới.
          </p>

          <div className="switch-mode-actions">
            <button
              type="button"
              className="switch-mode-btn switch-mode-btn--cancel"
              onClick={onClose}
            >
              Hủy
            </button>
            <button
              type="button"
              className="switch-mode-btn switch-mode-btn--confirm"
              onClick={onConfirm}
            >
              Xác nhận
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SwitchModeConfirmModal;

