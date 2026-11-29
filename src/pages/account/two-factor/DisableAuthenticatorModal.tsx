import { useEffect, useState } from "react";
import { Form, Input } from "antd";
import { LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";

import AppModal from "../../../components/common/AppModal";
import AppButton from "../../../components/common/AppButton";
import AppInput from "../../../components/common/AppInput";
import AppForm from "../../../components/common/AppForm";

import { ROUTES } from "../../../constants/route.constants";

import "../components/VerifyPasswordModal.css";
import "./TwoFactorDetails.css";

interface DisableAuthenticatorFormValues {
  password: string;
  code: string;
}

interface DisableAuthenticatorModalProps {
  open: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: (values: DisableAuthenticatorFormValues) => void;
}

function DisableAuthenticatorModal({
  open,
  loading = false,
  onCancel,
  onConfirm,
}: DisableAuthenticatorModalProps) {
  const [form] = Form.useForm<DisableAuthenticatorFormValues>();

  const [useBackupCode, setUseBackupCode] = useState(false);

  // Xóa thông tin xác thực khi popup đóng.
  useEffect(() => {
    if (!open) {
      form.resetFields();
      setUseBackupCode(false);
    }
  }, [open, form]);

  // Đóng popup, giữ nguyên trạng thái 2FA.
  const handleCancel = () => {
    if (loading) return;

    form.resetFields();
    setUseBackupCode(false);

    onCancel();
  };

  // Chuyển đổi giữa OTP và mã dự phòng.
  const handleSwitchMethod = () => {
    if (loading) return;

    form.resetFields(["code"]);

    setUseBackupCode((previous) => !previous);
  };

  // Gửi thông tin xác thực cho component cha.
  const handleConfirm = (values: DisableAuthenticatorFormValues) => {
    if (!open || loading || !values.password || !values.code?.trim()) {
      return;
    }

    onConfirm({
      password: values.password,
      code: values.code.trim(),
    });

    // Không lưu lại mật khẩu sau khi gửi yêu cầu.
    form.resetFields(["password", "code"]);
  };

  return (
    <AppModal
      open={open}
      onCancel={handleCancel}
      footer={null}
      width={710}
      centered
      closable={!loading}
      keyboard={!loading}
      maskClosable={false}
      className="verify-password-modal disable-authenticator-modal">
      <h2 className="verify-password-modal__title">Xác minh tài khoản</h2>

      <p className="verify-password-modal__description">
        Để tiếp tục, hãy xác minh tài khoản bằng cách nhập mật khẩu và{" "}
        {useBackupCode
          ? "mã dự phòng"
          : "mã xác thực từ ứng dụng Authenticator"}{" "}
        của bạn.
      </p>

      <AppForm<DisableAuthenticatorFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={loading}
        onFinish={handleConfirm}
        className="verify-password-modal__form">
        {/* Mật khẩu hiện tại */}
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
            disabled={loading}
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

        {/* Quên mật khẩu */}
        <div className="verify-password-modal__forgot">
          {loading ? (
            <span>Quên mật khẩu?</span>
          ) : (
            <Link to={ROUTES.FORGOT_PASSWORD} onClick={handleCancel}>
              Quên mật khẩu?
            </Link>
          )}
        </div>

        {/* OTP hoặc mã dự phòng */}
        <Form.Item
          label={useBackupCode ? "Mã dự phòng" : "Mã xác thực"}
          name="code"
          rules={
            useBackupCode
              ? [
                  {
                    required: true,
                    whitespace: true,
                    message: "Vui lòng nhập mã dự phòng.",
                  },
                ]
              : [
                  {
                    required: true,
                    message: "Vui lòng nhập mã xác thực.",
                  },
                  {
                    pattern: /^\d{6}$/,
                    message: "Mã xác thực phải gồm 6 chữ số.",
                  },
                ]
          }>
          {useBackupCode ? (
            <AppInput
              key="backup"
              type="text"
              width="100%"
              height={44}
              placeholder="Nhập mã dự phòng"
              autoComplete="off"
              disabled={loading}
            />
          ) : (
            <Input.OTP
              key="otp"
              length={6}
              size="large"
              formatter={(value) => value.replace(/\D/g, "")}
              disabled={loading}
            />
          )}
        </Form.Item>

        {/* Chuyển phương thức xác thực */}
        <button
          type="button"
          className="tf-details__link"
          disabled={loading}
          onClick={handleSwitchMethod}>
          {useBackupCode ? "Sử dụng ứng dụng xác thực" : "Sử dụng mã dự phòng"}
        </button>

        {/* Các nút thao tác */}
        <div
          className="verify-password-modal__actions"
          style={{ marginTop: 24 }}>
          <AppButton
            variant="outline"
            width="100%"
            height={44}
            disabled={loading}
            onClick={handleCancel}>
            Quay lại
          </AppButton>

          <AppButton
            variant="primary"
            width="100%"
            height={44}
            htmlType="submit"
            loading={loading}
            disabled={loading}>
            Xác nhận
          </AppButton>
        </div>
      </AppForm>
    </AppModal>
  );
}

export default DisableAuthenticatorModal;
