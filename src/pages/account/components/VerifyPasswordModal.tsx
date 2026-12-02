import { useEffect, useRef, useState } from "react";
import { Form } from "antd";
import { LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";

import AppModal from "../../../components/common/AppModal/AppModal";
import AppForm from "../../../components/common/AppForm";
import AppInput from "../../../components/common/AppInput";
import AppButton from "../../../components/common/AppButton/AppButton";

import { ROUTES } from "../../../constants/route.constants";

import "./VerifyPasswordModal.css";

interface VerifyPasswordModalProps {
  open: boolean;
  username?: string;
  loading?: boolean;
  onClose: () => void;
  onVerify: (password: string) => Promise<void>;
}

interface VerifyPasswordValues {
  password: string;
}

function VerifyPasswordModal({
  open,
  username,
  loading = false,
  onClose,
  onVerify,
}: VerifyPasswordModalProps) {
  const [form] = Form.useForm<VerifyPasswordValues>();

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const isLoading = loading || submitting;

  useEffect(() => {
    if (!open) {
      form.resetFields();
    }
  }, [open, form]);

  const handleClose = () => {
    if (isLoading || submittingRef.current) return;

    form.resetFields();
    onClose();
  };

  const handleVerify = async (values: VerifyPasswordValues) => {
    if (!open || isLoading || submittingRef.current || !values.password) {
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      await onVerify(values.password);
    } catch {
      // Component cha xử lý lỗi từ Backend.
      // Giữ popup mở nếu xác minh thất bại.
    } finally {
      form.resetFields();

      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <AppModal
      open={open}
      onCancel={handleClose}
      footer={null}
      width={710}
      closable={!isLoading}
      keyboard={!isLoading}
      maskClosable={false}
      className="verify-password-modal">
      <h2 className="verify-password-modal__title">Xác minh tài khoản</h2>

      <p className="verify-password-modal__description">
        Để tiếp tục, hãy xác minh tài khoản{" "}
        {username && (
          <strong className="verify-password-modal__username">
            {username}{" "}
          </strong>
        )}
        bằng cách nhập mật khẩu của bạn
      </p>

      <AppForm<VerifyPasswordValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleVerify}
        className="verify-password-modal__form">
        <Form.Item
          name="password"
          rules={[
            {
              required: true,
              message: "Vui lòng nhập mật khẩu.",
            },
          ]}>
          <AppInput
            type="password"
            width="100%"
            height={72}
            placeholder="Mật khẩu"
            autoComplete="current-password"
            disabled={isLoading}
            prefix={
              <LockKeyhole
                size={26}
                strokeWidth={1.6}
                className="verify-password-modal__lock"
              />
            }
            className="verify-password-modal__input"
          />
        </Form.Item>

        <div className="verify-password-modal__forgot">
          {isLoading ? (
            <span>Quên mật khẩu?</span>
          ) : (
            <Link to={ROUTES.FORGOT_PASSWORD} onClick={handleClose}>
              Quên mật khẩu?
            </Link>
          )}
        </div>

        <div className="verify-password-modal__actions">
          <AppButton
            variant="outline"
            width="100%"
            height={44}
            disabled={isLoading}
            onClick={handleClose}>
            Quay lại
          </AppButton>

          <AppButton
            variant="primary"
            width="100%"
            height={44}
            loading={isLoading}
            disabled={isLoading}
            htmlType="submit">
            Xác nhận
          </AppButton>
        </div>
      </AppForm>
    </AppModal>
  );
}

export default VerifyPasswordModal;
