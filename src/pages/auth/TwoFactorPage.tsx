import { useRef, useState } from "react";
import { Button, Checkbox, Form, Input, message } from "antd";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";

import { authApi } from "../../api/authApi";
import { authStorage } from "../../utils/authStorage";
import { ROUTES, SYSTEM_ROUTES } from "../../constants/route.constants";

import "./TwoFactorPage.css";

interface TwoFactorLocationState {
  userId: string;
  from?: {
    pathname: string;
    search?: string;
    hash?: string;
  };
}

interface TwoFactorFormValues {
  code: string;
}

function TwoFactorPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const [form] = Form.useForm<TwoFactorFormValues>();

  const state = location.state as TwoFactorLocationState | null;

  const userId = state?.userId;

  const [loading, setLoading] = useState(false);
  const [useBackupCode, setUseBackupCode] = useState(false);

  const submittingRef = useRef(false);

  const handleSwitchMethod = () => {
    if (submittingRef.current) return;

    form.resetFields(["code"]);

    setUseBackupCode((previous) => !previous);
  };

  const handleVerify = async (values: TwoFactorFormValues) => {
    if (submittingRef.current) return;

    if (!userId) {
      navigate(ROUTES.LOGIN, { replace: true });
      return;
    }

    const code = String(values.code ?? "").trim();

    if (!code) {
      message.warning("Vui lòng nhập mã xác thực.");
      return;
    }

    if (!useBackupCode && !/^\d{6}$/.test(code)) {
      message.warning("Mã xác thực phải gồm 6 chữ số.");
      return;
    }

    const sessionVersion = authStorage.getSessionVersion();

    submittingRef.current = true;
    setLoading(true);

    try {
      const result = await authApi.verify2FA({
        userId,
        code,
      });

      if (authStorage.getSessionVersion() !== sessionVersion) {
        return;
      }

      if (
        result.requires2FA ||
        !result.user?.userId ||
        result.user.userId !== userId ||
        !result.accessToken ||
        !result.refreshToken
      ) {
        message.error("Thông tin xác thực không hợp lệ.");
        return;
      }

      const isSuperAdmin = result.user.isSuperAdmin === true;

      const defaultPath = isSuperAdmin
        ? SYSTEM_ROUTES.DASHBOARD
        : ROUTES.DASHBOARD;

      const from = state?.from;
      const pathname = from?.pathname;

      const authPaths: string[] = [
        ROUTES.LOGIN,
        ROUTES.VERIFY_2FA,
        ROUTES.FORGOT_PASSWORD,
        ROUTES.RESET_PASSWORD,
      ];

      const isValidPath =
        typeof pathname === "string" &&
        pathname.startsWith("/") &&
        !pathname.startsWith("//") &&
        !pathname.includes("\\") &&
        !authPaths.includes(pathname);

      const isSystemPath =
        typeof pathname === "string" &&
        (pathname === SYSTEM_ROUTES.ROOT ||
          pathname.startsWith(`${SYSTEM_ROUTES.ROOT}/`));

      const isSharedPath =
        typeof pathname === "string" &&
        (pathname === "/account" ||
          pathname.startsWith("/account/") ||
          pathname === ROUTES.PROFILE ||
          pathname.startsWith(`${ROUTES.PROFILE}/`));

      const canRedirect =
        isValidPath && (isSharedPath || isSystemPath === isSuperAdmin);

      const redirectPath = canRedirect
        ? `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`
        : defaultPath;

      authStorage.setTokens(result.accessToken, result.refreshToken);

      message.success("Xác thực thành công!");

      navigate(redirectPath, { replace: true });
    } catch (error) {
      if (authStorage.getSessionVersion() !== sessionVersion) {
        return;
      }

      if (axios.isAxiosError(error)) {
        message.error(
          error.response?.data?.message ||
            (!error.response
              ? "Không thể kết nối đến máy chủ."
              : "Mã xác thực không hợp lệ hoặc đã hết hạn."),
        );
      } else {
        message.error(
          error instanceof Error ? error.message : "Xác thực thất bại.",
        );
      }
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (!userId) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  return (
    <div className="two-factor-page">
      <div className="two-factor-heading">
        <h1>Xác thực hai bước</h1>

        <p>
          {useBackupCode
            ? "Vui lòng nhập mã dự phòng của bạn"
            : "Vui lòng nhập mã xác thực 6 chữ số của bạn"}
        </p>
      </div>

      <Form<TwoFactorFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleVerify}
        disabled={loading}
        className="two-factor-form">
        <Form.Item
          name="code"
          rules={
            useBackupCode
              ? [
                  {
                    required: true,
                    whitespace: true,
                    message: "Vui lòng nhập mã dự phòng!",
                  },
                ]
              : [
                  {
                    required: true,
                    message: "Vui lòng nhập mã xác thực!",
                  },
                  {
                    pattern: /^\d{6}$/,
                    message: "Mã xác thực phải gồm 6 chữ số!",
                  },
                ]
          }>
          {useBackupCode ? (
            <Input
              key="backup"
              placeholder="Nhập mã dự phòng"
              size="large"
              autoComplete="one-time-code"
              disabled={loading}
            />
          ) : (
            <Input.OTP
              key="otp"
              length={6}
              size="large"
              inputMode="numeric"
              formatter={(value) => value.replace(/\D/g, "")}
              disabled={loading}
            />
          )}
        </Form.Item>

        <div className="two-factor-remember">
          <Checkbox disabled>Không hỏi lại trên thiết bị này</Checkbox>
        </div>

        <Form.Item className="two-factor-submit">
          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            disabled={loading}
            block>
            Xác nhận
          </Button>
        </Form.Item>

        <div className="two-factor-alternative">
          <Button
            type="link"
            htmlType="button"
            onClick={handleSwitchMethod}
            disabled={loading}>
            {useBackupCode ? "Sử dụng ứng dụng xác thực" : "Thử cách khác"}
          </Button>
        </div>
      </Form>

      {loading ? (
        <span className="two-factor-back">Quay lại trang đăng nhập</span>
      ) : (
        <Link to={ROUTES.LOGIN} className="two-factor-back">
          Quay lại trang đăng nhập
        </Link>
      )}
    </div>
  );
}

export default TwoFactorPage;
