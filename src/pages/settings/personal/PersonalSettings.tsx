import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, SquarePen, X } from "lucide-react";
import { message } from "antd";

import AppSelect from "../../../components/common/AppSelect";
import AppButton from "../../../components/common/AppButton";
import type { AppActionPanelItem } from "../../../components/common/AppActionPanel";
import { useActionPanel } from "../../../contexts/ActionPanelContext";
import { authApi } from "../../../api/authApi";
import { systemSettingApi } from "../../../api/systemSettingApi";

import "./PersonalSettings.css";

type NewsViewMode = "table" | "grid";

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

const newsViewOptions = [
  {
    label: "Dạng bảng",
    value: "table",
  },
  {
    label: "Dạng lưới",
    value: "grid",
  },
];

function PersonalSettings() {
  const { setActions } = useActionPanel();

  const [savedSettings, setSavedSettings] = useState({
    timezone: "Asia/Ho_Chi_Minh",
    newsViewMode: "table" as NewsViewMode,
  });

  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [newsViewMode, setNewsViewMode] = useState<NewsViewMode>("table");
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  // Nạp cấu hình cá nhân từ Backend
  useEffect(() => {
    let isMounted = true;
    const fetchPersonalSetting = async () => {
      try {
        const user = await authApi.getMe().catch(() => null);
        if (!user?.userId) return;

        const res = await systemSettingApi.getUserPersonalSetting(user.userId);
        if (isMounted && res) {
          const loadedTz = res.timezone || "Asia/Ho_Chi_Minh";
          const loadedMode = (
            res.broadcastViewMode?.toLowerCase() === "grid" ? "grid" : "table"
          ) as NewsViewMode;

          setSavedSettings({
            timezone: loadedTz,
            newsViewMode: loadedMode,
          });
          setTimezone(loadedTz);
          setNewsViewMode(loadedMode);
        }
      } catch (err) {
        console.warn("Chưa có cấu hình cá nhân trên Backend, sử dụng mặc định:", err);
      }
    };

    fetchPersonalSetting();

    return () => {
      isMounted = false;
    };
  }, []);

  // Bật chế độ chỉnh sửa
  const handleEdit = useCallback(() => {
    setIsEditing(true);
  }, []);

  // Lưu cấu hình cá nhân
  const handleSave = useCallback(async () => {
    try {
      setLoading(true);
      const user = await authApi.getMe().catch(() => null);
      if (!user?.userId) {
        message.warning("Vui lòng đăng nhập để lưu cấu hình cá nhân");
        return;
      }

      await systemSettingApi.updateUserPersonalSetting({
        userId: user.userId,
        timezone,
        broadcastViewMode: newsViewMode,
      });

      setSavedSettings({ timezone, newsViewMode });
      setIsEditing(false);
      message.success("Lưu cấu hình cá nhân thành công!");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Lỗi khi lưu cấu hình cá nhân";
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, [timezone, newsViewMode]);

  // Khôi phục dữ liệu đã lưu
  const handleCancel = useCallback(() => {
    setTimezone(savedSettings.timezone);
    setNewsViewMode(savedSettings.newsViewMode);
    setIsEditing(false);
    message.info("Đã khôi phục cấu hình cá nhân ban đầu");
  }, [savedSettings]);

  // Danh sách action của trang
  const actions = useMemo<AppActionPanelItem[]>(() => {
    if (isEditing) {
      return [
        {
          key: "save-personal-settings",
          icon: <Check size={24} color="#52C41A" />,
          tooltip: "Lưu thay đổi",
          onClick: handleSave,
        },
        {
          key: "cancel-personal-settings",
          icon: <X size={24} color="#FF4D4F" />,
          tooltip: "Hủy",
          onClick: handleCancel,
        },
      ];
    }

    return [
      {
        key: "edit-personal-settings",
        icon: <SquarePen size={24} />,
        tooltip: "Chỉnh sửa cấu hình cá nhân",
        onClick: handleEdit,
      },
    ];
  }, [isEditing, handleEdit, handleSave, handleCancel]);

  // Đăng ký ActionPanel
  useEffect(() => {
    setActions(actions);
  }, [actions, setActions]);

  // Dọn dẹp khi rời trang
  useEffect(() => {
    return () => {
      setActions([]);
    };
  }, [setActions]);

  return (
    <div className="personal-settings">
      <h2 className="personal-settings__title">Cấu hình cá nhân</h2>

      <div className="personal-settings__form">
        {/* Múi giờ */}
        <div className="personal-settings__row">
          <label className="personal-settings__label">Múi giờ</label>

          <AppSelect
            width={325}
            value={timezone}
            disabled={!isEditing || loading}
            options={timezoneOptions}
            onChange={(value) => setTimezone(value)}
          />
        </div>

        {/* Chế độ xem bản tin */}
        <div className="personal-settings__row">
          <label className="personal-settings__label">Chế độ xem bản tin</label>

          <AppSelect
            width={325}
            value={newsViewMode}
            disabled={!isEditing || loading}
            options={newsViewOptions}
            onChange={(value) => setNewsViewMode(value as NewsViewMode)}
          />
        </div>

        {/* Nút hành động trực quan khi chỉnh sửa */}
        {isEditing && (
          <div
            style={{
              marginTop: 24,
              display: "flex",
              gap: 12,
              paddingLeft: 173,
            }}>
            <AppButton
              variant="outline"
              disabled={loading}
              onClick={handleCancel}>
              Hủy
            </AppButton>
            <AppButton
              variant="primary"
              disabled={loading}
              onClick={handleSave}>
              {loading ? "Đang lưu..." : "Lưu thay đổi"}
            </AppButton>
          </div>
        )}
      </div>
    </div>
  );
}

export default PersonalSettings;
