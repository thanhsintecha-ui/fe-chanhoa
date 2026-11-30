import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dropdown, message } from "antd";
import type { MenuProps } from "antd";
import { DownOutlined, UpOutlined } from "@ant-design/icons";
import { LogOut, Settings } from "lucide-react";

import { ROUTES, SYSTEM_ROUTES } from "../../../constants/route.constants";
import { authApi } from "../../../api/authApi";
import type { AuthUser } from "../../../api/authApi";
import { authStorage } from "../../../utils/authStorage";
import avatarImage from "../../../assets/images/avatar.png";

import "./AppAccount.css";

interface AppAccountProps {
  showDetails?: boolean;
}

function AppAccount({ showDetails = false }: AppAccountProps) {
  const navigate = useNavigate();

  const [accountOpen, setAccountOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const loggingOutRef = useRef(false);

  // Lấy thông tin tài khoản từ Backend
  useEffect(() => {
    let active = true;

    const fetchUser = async () => {
      try {
        const userData = await authApi.getMe();

        if (active) {
          setUser(userData);
        }
      } catch (error) {
        console.error("Không thể lấy thông tin tài khoản:", error);

        if (active) {
          message.error("Không thể tải thông tin tài khoản.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchUser();

    return () => {
      active = false;
    };
  }, []);

  // Đăng xuất

  const handleLogout = async () => {
    if (loggingOutRef.current) return;

    loggingOutRef.current = true;
    setLoggingOut(true);

    try {
      const revoked = await authApi.logoutCurrentSession();

      if (authStorage.isAuthenticated()) return;

      if (revoked) {
        message.success("Đăng xuất thành công.");
      } else {
        message.warning(
          "Đã đăng xuất trên thiết bị. Chưa xác nhận thu hồi phiên trên máy chủ.",
        );
      }
    } catch {
      if (authStorage.isAuthenticated()) return;

      message.warning(
        "Đã đăng xuất trên thiết bị. Không thể xác nhận đăng xuất trên máy chủ.",
      );
    } finally {
      loggingOutRef.current = false;
      setLoggingOut(false);

      if (!authStorage.isAuthenticated()) {
        setUser(null);
        setAccountOpen(false);

        navigate(ROUTES.LOGIN, {
          replace: true,
        });
      }
    }
  };

  // Xử lý thao tác trong menu
  const handleAccountClick: MenuProps["onClick"] = ({ key }) => {
    setAccountOpen(false);

    switch (key) {
      case "profile":
        navigate(ROUTES.PROFILE);
        break;

      case "management":
        if (!user) break;

        navigate(
          user.isSuperAdmin ? SYSTEM_ROUTES.DASHBOARD : ROUTES.DASHBOARD,
        );
        break;

      case "logout":
        void handleLogout();
        break;

      default:
        break;
    }
  };

  // Hiển thị thông tin từ API
  const displayName = loading
    ? "Đang tải..."
    : user?.fullName || user?.username || "Người dùng";

  const displayLocation = user?.facilityName || user?.organizationName || "";

  const displayRole = user?.role || "";

  const accountMenuItems: MenuProps["items"] = [
    {
      key: "profile",
      label: (
        <div className="account-profile">
          <img
            src={avatarImage}
            alt="Avatar"
            className="account-profile-avatar"
          />

          <div className="account-profile-info">
            <strong className="account-profile-name">{displayName}</strong>

            {displayLocation && (
              <span className="account-profile-location">
                {displayLocation}
              </span>
            )}

            <span className="account-profile-role">{displayRole}</span>
          </div>
        </div>
      ),
    },
    {
      type: "divider",
    },

    {
      key: "management",
      disabled: loading || !user || loggingOut,
      icon: (
        <span className="account-menu-icon-box">
          <Settings size={20} strokeWidth={2} />
        </span>
      ),
      label: <span className="account-menu-label">Quay lại trang quản lý</span>,
    },
    {
      key: "logout",
      disabled: loggingOut,
      icon: (
        <span className="account-menu-icon-box">
          <LogOut size={20} strokeWidth={2} />
        </span>
      ),
      label: (
        <span className="account-menu-label">
          {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
        </span>
      ),
    },
  ];

  return (
    <Dropdown
      trigger={["click"]}
      placement="bottomRight"
      open={accountOpen}
      onOpenChange={setAccountOpen}
      menu={{
        items: accountMenuItems,
        onClick: handleAccountClick,
      }}
      popupRender={(menu) => (
        <div className="account-dropdown-panel">{menu}</div>
      )}>
      <button
        type="button"
        className={`header-account ${showDetails ? "header-account--with-details" : ""}`}
        aria-label="Tài khoản"
        aria-expanded={accountOpen}>
        <img src={avatarImage} alt="" className="image-avatar" />

        {!showDetails && (
          <span className="icon-down">
            {accountOpen ? <UpOutlined /> : <DownOutlined />}
          </span>
        )}

        {showDetails && (
          <div className="header-account-text">
            <span className="header-account-name">{user?.username ? "Chinh.Nguyen" : displayName}</span>
            <span className="header-account-meta">
              {displayLocation || "Tp. Hồ Chí Minh"}
            </span>
            <span className="header-account-role-label">
              {displayRole || "Admin"}
            </span>
          </div>
        )}
      </button>
    </Dropdown>
  );
}

export default AppAccount;
