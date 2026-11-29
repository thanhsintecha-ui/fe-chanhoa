import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Form, message } from "antd";
import { Camera, LogOut } from "lucide-react";

import AppHeader from "../../layouts/components/AppHeader";
import AppInput from "../../components/common/AppInput";
import AppSelect from "../../components/common/AppSelect";

import Logo from "../../assets/images/Logo.png";
import { mockAvatar } from "./profile.mock";
import { authApi } from "../../api/authApi";
import { systemSettingApi } from "../../api/systemSettingApi";

import "./ProfilePage.css";

interface ProfileFormData {
  lastName: string;
  firstName: string;
  birthday: string;
  phone: string;
  email: string;
  role: string;
  timezone: string;
}

const timezoneOptions = [
  {
    label: "Hà Nội (GMT+07:00)",
    value: "Asia/Ho_Chi_Minh",
  },
  {
    label: "Bangkok (GMT+07:00)",
    value: "Asia/Bangkok",
  },
  {
    label: "Singapore (GMT+08:00)",
    value: "Asia/Singapore",
  },
  {
    label: "Tokyo (GMT+09:00)",
    value: "Asia/Tokyo",
  },
];

const ROLE_DISPLAY_MAP: Record<string, string> = {
  ADMINISTRATOR: "Quản trị viên tổ chức",
  CREATOR: "Người tạo nội dung",
  APPROVER: "Người kiểm duyệt",
  SYSTEM_ADMIN: "Quản trị viên hệ thống",
  "organization-admin": "Quản trị viên tổ chức",
};

function ProfilePage() {
  const navigate = useNavigate();
  const [form] = Form.useForm<ProfileFormData>();
  const [messageApi, contextHolder] = message.useMessage();

  const [avatar, setAvatar] = useState<string>(mockAvatar);
  const [fullName, setFullName] = useState<string>("Chinh Nguyễn");
  const [userId, setUserId] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Nạp thông tin tài khoản và cấu hình cá nhân
  useEffect(() => {
    let isMounted = true;
    const fetchProfile = async () => {
      try {
        const user = await authApi.getMe().catch(() => null);

        if (isMounted && user) {
          setUserId(user.userId);
          const full = user.fullName || "Chinh Nguyễn";
          setFullName(full);

          // Tách Họ và Tên
          const parts = full.trim().split(" ");
          const firstName =
            parts.length > 1 ? parts[parts.length - 1] : full;
          const lastName =
            parts.length > 1 ? parts.slice(0, parts.length - 1).join(" ") : "Nguyễn";

          // Khôi phục avatar đã lưu cục bộ nếu có
          const savedAvatar = localStorage.getItem(`user_avatar_${user.userId}`);
          if (savedAvatar) {
            setAvatar(savedAvatar);
          }

          // Phân quyền
          const roleLabel =
            ROLE_DISPLAY_MAP[user.role] || user.role || "Quản trị viên tổ chức";

          // Lấy cấu hình múi giờ cá nhân
          let tz = "Asia/Ho_Chi_Minh";
          try {
            const userSetting = await systemSettingApi.getUserPersonalSetting(
              user.userId,
            );
            if (userSetting?.timezone) {
              tz = userSetting.timezone;
            }
          } catch {
            // Sử dụng mặc định nếu chưa có
          }

          form.setFieldsValue({
            lastName: lastName || "Nguyễn",
            firstName: firstName || "Chinh",
            birthday: "02/02/1998",
            phone: user.phoneNumber || "+84 250 137 008",
            email: user.email || "chinhnguyen889@gmail.com",
            role: roleLabel,
            timezone: tz,
          });
        } else if (isMounted) {
          // Fallback mặc định chuẩn thiết kế
          form.setFieldsValue({
            lastName: "Nguyễn",
            firstName: "Chinh",
            birthday: "02/02/1998",
            phone: "+84 250 137 008",
            email: "chinhnguyen889@gmail.com",
            role: "Quản trị viên tổ chức",
            timezone: "Asia/Ho_Chi_Minh",
          });
        }
      } catch (err) {
        console.warn("Lỗi khi tải thông tin tài khoản:", err);
      }
    };

    fetchProfile();

    return () => {
      isMounted = false;
    };
  }, [form]);

  // Xử lý đổi ảnh đại diện
  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      messageApi.error("Vui lòng chọn tệp hình ảnh");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      messageApi.error("Ảnh đại diện không được vượt quá 2MB");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAvatar(reader.result);
        if (userId) {
          localStorage.setItem(`user_avatar_${userId}`, reader.result);
        }
        messageApi.success("Cập nhật ảnh đại diện thành công");
      }
    };

    reader.onerror = () => {
      messageApi.error("Không thể đọc ảnh đã chọn");
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  };

  // Cập nhật múi giờ
  const handleTimezoneChange = async (newTz: string) => {
    form.setFieldsValue({ timezone: newTz });
    if (userId) {
      try {
        await systemSettingApi.updateUserPersonalSetting({
          userId,
          timezone: newTz,
          broadcastViewMode: "table",
        });
        messageApi.success("Đã cập nhật múi giờ");
      } catch {
        // Ignore
      }
    }
  };

  return (
    <div className="profile-page">
      {contextHolder}

      {/* Header */}
      <header className="profile-page-header">
        <AppHeader variant="profile" />
      </header>

      {/* Logo và tiêu đề */}
      <div className="profile-heading">
        <img src={Logo} alt="MTC" className="profile-logo" />
        <h1>Thông tin cơ bản</h1>
      </div>

      {/* Nội dung chính */}
      <main className="profile-content">
        <div className="profile-card">
          {/* Cột trái: Avatar + Nút Camera + Tên người dùng */}
          <section className="profile-user">
            <div className="profile-avatar-wrapper">
              <Avatar src={avatar} className="profile-avatar" />

              <button
                type="button"
                className="profile-camera-btn"
                onClick={handleAvatarClick}
                title="Thay đổi ảnh đại diện">
                <Camera size={20} color="#ffffff" />
              </button>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleAvatarChange}
              />
            </div>

            <h2 className="profile-user-name">{fullName}</h2>
          </section>

          {/* Cột phải: Form thông tin cá nhân */}
          <section className="profile-form-section">
            <Form<ProfileFormData>
              form={form}
              layout="vertical"
              className="profile-form">
              <div className="profile-form-grid">
                {/* Hàng 1: Họ & Tên */}
                <Form.Item label="Họ" name="lastName">
                  <AppInput width="100%" height={44} disabled />
                </Form.Item>

                <Form.Item label="Tên" name="firstName">
                  <AppInput width="100%" height={44} disabled />
                </Form.Item>

                {/* Hàng 2: Ngày sinh & Số điện thoại */}
                <Form.Item label="Ngày sinh" name="birthday">
                  <AppInput width="100%" height={44} disabled />
                </Form.Item>

                <Form.Item label="Số điện thoại" name="phone">
                  <AppInput width="100%" height={44} disabled />
                </Form.Item>

                {/* Hàng 3: Email (Chiếm full 2 cột) */}
                <Form.Item
                  label="Email"
                  name="email"
                  className="profile-form-full">
                  <AppInput width="100%" height={44} disabled />
                </Form.Item>

                {/* Hàng 4: Phân quyền & Múi giờ */}
                <Form.Item label="Phân quyền" name="role">
                  <AppInput width="100%" height={44} disabled />
                </Form.Item>

                <Form.Item label="Múi giờ" name="timezone">
                  <AppSelect
                    width="100%"
                    options={timezoneOptions}
                    onChange={(val) => handleTimezoneChange(String(val))}
                  />
                </Form.Item>
              </div>
            </Form>
          </section>
        </div>
      </main>

      {/* Nút quay lại mép phải màn hình */}
      <div
        className="profile-back-panel"
        onClick={() => navigate(-1)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") navigate(-1);
        }}>
        <LogOut
          size={24}
          color="#F26D21"
          style={{ transform: "rotate(180deg)" }}
        />
        <div className="profile-back-text">
          <span>nút</span>
          <span>quay lại</span>
        </div>
      </div>

      {/* Footer */}
      <footer className="profile-footer">
        Powered by <em>AltaSoftware</em>
      </footer>
    </div>
  );
}

export default ProfilePage;
