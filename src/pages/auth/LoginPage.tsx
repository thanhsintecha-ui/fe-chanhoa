import { Checkbox, Form, message } from "antd";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";

import AuthForm from "../../components/auth/AuthForm";
import type { AuthField, AuthFormValues } from "../../components/auth/AuthForm";

import { authApi } from "../../api/authApi";
import { authStorage } from "../../utils/authStorage";

import { ROUTES, SYSTEM_ROUTES } from "../../constants/route.constants";

import "./LoginPage.css";

const fields: AuthField[] = [
  {
    name: "username",
    placeholder: "Tên đăng nhập",
    type: "text",
    requiredMessage: "Vui lòng nhập tên đăng nhập!",
    icon: <MailOutlined />,
  },
  {
    name: "password",
    placeholder: "Mật khẩu",
    type: "password",
    requiredMessage: "Vui lòng nhập mật khẩu!",
    icon: <LockOutlined />,
  },
];

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogin = async (values: AuthFormValues) => {
    const username = String(values.username ?? "").trim();
    const password = String(values.password ?? "");
    const rememberMe = values.remember === true;

    if (!username || !password) {
      message.warning("Vui lòng nhập tên đăng nhập và mật khẩu.");
      return;
    }

    const sessionVersion = authStorage.getSessionVersion();

    try {
      const result = await authApi.login({
        username,
        password,
        rememberMe,
      });

      if (authStorage.getSessionVersion() !== sessionVersion) {
        return;
      }

      if (!result.user?.userId) {
        message.error("Không nhận được thông tin tài khoản.");
        return;
      }

      // Chưa lưu token nếu tài khoản yêu cầu xác thực 2FA
      if (result.requires2FA) {
        navigate(ROUTES.VERIFY_2FA, {
          replace: true,
          state: {
            userId: result.user.userId,
            from: location.state?.from,
          },
        });

        return;
      }

      if (!result.accessToken || !result.refreshToken) {
        message.error("Không nhận được thông tin xác thực.");
        return;
      }

      const isSuperAdmin = result.user.isSuperAdmin === true;

      const defaultPath = isSuperAdmin
        ? SYSTEM_ROUTES.DASHBOARD
        : ROUTES.DASHBOARD;

      const from = location.state?.from;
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
        ? `${pathname}${from.search ?? ""}${from.hash ?? ""}`
        : defaultPath;

      authStorage.setTokens(result.accessToken, result.refreshToken);

      message.success("Đăng nhập thành công!");

      navigate(redirectPath, { replace: true });
    } catch (error) {
      if (authStorage.getSessionVersion() !== sessionVersion) {
        return;
      }

      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const backendMessage = error.response?.data?.message;

        if (!error.response) {
          message.error(
            error.code === "ECONNABORTED"
              ? "Máy chủ phản hồi quá lâu. Vui lòng thử lại."
              : "Không thể kết nối đến máy chủ.",
          );

          return;
        }

        if (status === 401) {
          message.error(
            backendMessage || "Tên đăng nhập hoặc mật khẩu không chính xác.",
          );

          return;
        }

        if (status === 403) {
          message.error(
            backendMessage || "Tài khoản không được phép đăng nhập.",
          );

          return;
        }

        if (status && status >= 500) {
          message.error("Máy chủ đang gặp sự cố. Vui lòng thử lại sau.");

          return;
        }

        message.error(backendMessage || "Đăng nhập thất bại.");

        return;
      }

      message.error(
        error instanceof Error ? error.message : "Đăng nhập thất bại.",
      );
    }
  };

  return (
    <div className="login-page">
      <AuthForm
        title="Đăng nhập"
        fields={fields}
        buttonText="Đăng nhập"
        onSubmit={handleLogin}
        footer={
          <div className="login-options">
            <Form.Item
              name="remember"
              valuePropName="checked"
              initialValue={false}
              noStyle>
              <Checkbox>Ghi nhớ mật khẩu</Checkbox>
            </Form.Item>

            <Link to={ROUTES.FORGOT_PASSWORD} className="forgot-password">
              Quên mật khẩu?
            </Link>
          </div>
        }
      />
    </div>
  );
}

export default LoginPage;
