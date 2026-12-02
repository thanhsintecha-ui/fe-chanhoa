import { useCallback, useEffect, useRef, useState } from "react";
import { message } from "antd";
import axios from "axios";
import { Download, RefreshCw, Trash2 } from "lucide-react";

import AppButton from "../../../components/common/AppButton";
import AppConfirmModal from "../../../components/common/AppConfirmModal";

import VerifyPasswordModal from "../components/VerifyPasswordModal";

import { authApi } from "../../../api/authApi";
import { authStorage } from "../../../utils/authStorage";

import "./TwoFactorDetails.css";

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const backendMessage = error.response?.data?.message;

    return typeof backendMessage === "string" && backendMessage.trim()
      ? backendMessage
      : fallback;
  }

  return error instanceof Error ? error.message : fallback;
}

function RecoveryCodesPage() {
  const [messageApi, contextHolder] = message.useMessage();

  const [username, setUsername] = useState("");

  const [remainingCount, setRemainingCount] = useState<number | null>(null);

  const [codes, setCodes] = useState<string[]>([]);

  const [enabled, setEnabled] = useState<boolean | null>(null);

  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  const [openRegenerateModal, setOpenRegenerateModal] = useState(false);

  const [openVerifyModal, setOpenVerifyModal] = useState(false);

  const [openDeleteModal, setOpenDeleteModal] = useState(false);

  const mountedRef = useRef(false);
  const countRequestIdRef = useRef(0);
  const regenerateRequestRef = useRef(false);

  const isBusy =
    loading ||
    regenerating ||
    openRegenerateModal ||
    openVerifyModal ||
    openDeleteModal;

  // Lấy trạng thái và số lượng mã dự phòng.
  const loadCount = useCallback(async () => {
    const requestId = ++countRequestIdRef.current;
    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      mountedRef.current &&
      requestId === countRequestIdRef.current &&
      authStorage.isAuthenticated() &&
      authStorage.getSessionVersion() === sessionVersion;

    setLoading(true);

    try {
      const status = await authApi.getTwoFactorStatus();

      if (!isCurrentRequest()) return;

      setEnabled(status);

      if (!status) {
        setRemainingCount(null);
        setCodes([]);
        return;
      }

      const count = await authApi.getBackupCodesCount();

      if (!isCurrentRequest()) return;

      if (!Number.isInteger(count) || count < 0 || count > 10) {
        throw new Error("Số lượng mã dự phòng không hợp lệ.");
      }

      setRemainingCount(count);

      // Backend chỉ trả về số lượng, không xác định
      // được cụ thể mã nào đã sử dụng.
      setCodes((previous) =>
        previous.length > 0 && previous.length !== count ? [] : previous,
      );
    } catch (error) {
      if (!isCurrentRequest()) return;

      setEnabled(null);
      setRemainingCount(null);
      setCodes([]);

      messageApi.error(
        getErrorMessage(error, "Không thể lấy thông tin mã dự phòng."),
      );
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, [messageApi]);

  // Khởi tạo dữ liệu.
  useEffect(() => {
    mountedRef.current = true;

    void loadCount();

    return () => {
      mountedRef.current = false;
      countRequestIdRef.current += 1;
    };
  }, [loadCount]);

  // Lấy tên tài khoản để hiển thị trong popup xác minh.
  useEffect(() => {
    let active = true;

    const sessionVersion = authStorage.getSessionVersion();

    const loadUsername = async () => {
      try {
        const user = await authApi.getMe();

        if (
          !active ||
          !authStorage.isAuthenticated() ||
          authStorage.getSessionVersion() !== sessionVersion
        ) {
          return;
        }

        setUsername(user.username || "");
      } catch {
        // Không chặn nghiệp vụ tạo mã nếu chỉ lỗi
        // lấy tên tài khoản hiển thị.
      }
    };

    void loadUsername();

    return () => {
      active = false;
    };
  }, []);

  // Mở popup xác nhận nhận bộ mã mới.
  const handleOpenRegenerate = () => {
    if (
      isBusy ||
      regenerateRequestRef.current ||
      enabled !== true ||
      remainingCount === null
    ) {
      return;
    }

    setOpenRegenerateModal(true);
  };

  // Hủy popup xác nhận.
  const handleCloseRegenerate = () => {
    if (regenerateRequestRef.current) return;

    setOpenRegenerateModal(false);
  };

  // Xác nhận tạo bộ mã mới.
  const handleConfirmRegenerate = () => {
    if (
      !openRegenerateModal ||
      loading ||
      regenerating ||
      enabled !== true ||
      remainingCount === null ||
      regenerateRequestRef.current
    ) {
      return;
    }

    setOpenRegenerateModal(false);
    setOpenVerifyModal(true);
  };

  // Đóng popup xác minh tài khoản.
  const handleCloseVerify = () => {
    if (regenerateRequestRef.current) return;

    setOpenVerifyModal(false);
  };

  // Xác minh mật khẩu và tạo lại mã dự phòng.
  //
  // Backend chưa hỗ trợ API xác minh mật khẩu độc lập
  // và session bảo mật 15 phút.
  //
  // API regenerateBackupCodes hiện tại sẽ kiểm tra
  // mật khẩu và tạo bộ mã mới trong cùng một request.
  const handleRegenerate = async (password: string) => {
    if (
      regenerateRequestRef.current ||
      loading ||
      enabled !== true ||
      !openVerifyModal
    ) {
      return;
    }

    if (!password) {
      messageApi.warning("Vui lòng nhập mật khẩu hiện tại.");

      return;
    }

    const sessionVersion = authStorage.getSessionVersion();

    const isCurrentRequest = () =>
      mountedRef.current &&
      authStorage.isAuthenticated() &&
      authStorage.getSessionVersion() === sessionVersion;

    if (!isCurrentRequest()) return;

    regenerateRequestRef.current = true;
    setRegenerating(true);

    // Vô hiệu hóa request lấy số lượng trước đó.
    countRequestIdRef.current += 1;

    try {
      const newCodes = await authApi.regenerateBackupCodes(password);

      if (!isCurrentRequest()) return;

      // Không tiếp tục hiển thị bộ mã cũ.
      setCodes([]);

      const validCodes = Array.isArray(newCodes)
        ? newCodes.filter(
            (code) => typeof code === "string" && code.trim().length > 0,
          )
        : [];

      // API đã trả về kết quả tạo mã.
      // Đóng popup để tránh vô tình tạo lại lần nữa.
      setOpenVerifyModal(false);

      if (validCodes.length !== 10 || new Set(validCodes).size !== 10) {
        setRemainingCount(null);

        messageApi.warning(
          "Không nhận được đầy đủ mã dự phòng mới. Vui lòng kiểm tra lại.",
        );

        await loadCount();
        return;
      }

      setCodes(validCodes);
      setRemainingCount(validCodes.length);

      messageApi.success("Đã tạo mã dự phòng mới thành công.");

      // Đồng bộ số lượng thực tế từ Backend.
      await loadCount();
    } catch (error) {
      if (!isCurrentRequest()) return;

      // Không giữ mã cũ nếu chưa chắc Backend
      // đã thay thế chúng hay chưa.
      setCodes([]);

      messageApi.error(
        getErrorMessage(error, "Không thể tạo lại mã dự phòng."),
      );

      await loadCount();

      if (!isCurrentRequest()) return;

      // Báo cho VerifyPasswordModal biết thao tác
      // thất bại để giữ popup xác minh.
      throw error;
    } finally {
      regenerateRequestRef.current = false;

      if (isCurrentRequest()) {
        setRegenerating(false);
      }
    }
  };

  // Tải bộ mã dự phòng vừa nhận từ Backend.
  const handleDownload = () => {
    if (isBusy || enabled !== true || !authStorage.isAuthenticated()) {
      return;
    }

    if (codes.length === 0) {
      messageApi.warning("Backend chưa hỗ trợ xem lại bộ mã dự phòng đã tạo.");

      return;
    }

    const blob = new Blob([codes.join("\n")], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "mtc-recovery-codes.txt";

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    messageApi.success("Đã yêu cầu tải mã dự phòng.");
  };

  // Mở popup xác nhận xóa mã dự phòng.
  const handleOpenDelete = () => {
    if (isBusy || enabled !== true || remainingCount === null) {
      return;
    }

    setOpenDeleteModal(true);
  };

  // Đóng popup xác nhận xóa.
  const handleCloseDelete = () => {
    setOpenDeleteModal(false);
  };

  // TODO: Backend chưa hỗ trợ API xóa bộ mã dự phòng.
  // Không xóa dữ liệu trên Frontend để giả lập thành công.
  const handleDelete = () => {
    if (!openDeleteModal) return;

    setOpenDeleteModal(false);

    messageApi.warning("Backend chưa hỗ trợ chức năng xóa mã dự phòng.");
  };

  return (
    <div className="account-detail-page">
      {contextHolder}

      <div className="account-detail-page__card">
        <div className="tf-details">
          <p className="tf-details__description">
            Tải xuống mã dự phòng để nhập vào khi cần đăng nhập, giữ các mã dự
            phòng này ở nơi an toàn nhưng có thể lấy được.
          </p>

          {loading ? (
            <p>Đang tải thông tin mã dự phòng...</p>
          ) : enabled === false ? (
            <p>
              Vui lòng bật xác thực hai bước trước khi thiết lập mã dự phòng.
            </p>
          ) : enabled === null || remainingCount === null ? (
            <AppButton
              variant="outline"
              width={165}
              height={42}
              disabled={isBusy}
              onClick={() => void loadCount()}>
              Thử lại
            </AppButton>
          ) : (
            <section className="tf-details__recovery">
              <h2 className="tf-details__recovery-title">
                Mã dự phòng của bạn
              </h2>

              <div className="tf-details__recovery-header">
                <div className="tf-details__recovery-info">
                  <h3>Còn {remainingCount} mã dự phòng</h3>

                  <p>
                    {remainingCount === 0
                      ? "Bạn không còn mã dự phòng khả dụng. Hãy nhận bộ mã mới."
                      : codes.length > 0
                        ? "Mã dự phòng vừa được tạo. Hãy tải xuống và lưu giữ an toàn."
                        : "Backend chưa hỗ trợ xem lại các mã dự phòng đã tạo trước đó."}
                  </p>
                </div>

                <div className="tf-details__recovery-actions">
                  {/* Nút nhận bộ mã mới */}
                  <button
                    type="button"
                    aria-label="Nhận bộ mã dự phòng mới"
                    title="Nhận bộ mã dự phòng mới"
                    onClick={handleOpenRegenerate}
                    disabled={isBusy}>
                    <RefreshCw size={20} />
                  </button>

                  {/* Nút xóa mã dự phòng */}
                  <button
                    type="button"
                    aria-label="Xóa mã dự phòng"
                    title="Xóa mã dự phòng"
                    onClick={handleOpenDelete}
                    disabled={isBusy}>
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>

              {/* Chỉ hiển thị mã thực tế từ Backend */}
              {codes.length > 0 && (
                <div className="tf-details__codes">
                  {codes.map((code) => (
                    <div className="tf-details__code" key={code}>
                      {code}
                    </div>
                  ))}
                </div>
              )}

              <div className="tf-details__recovery-footer">
                {remainingCount === 0 ? (
                  <AppButton
                    variant="primary"
                    width={368}
                    height={38}
                    className="tf-details__generate-button"
                    onClick={handleOpenRegenerate}
                    disabled={isBusy}>
                    Nhận mã dự phòng
                  </AppButton>
                ) : (
                  <AppButton
                    variant="outline"
                    width={165}
                    height={42}
                    icon={<Download size={18} />}
                    onClick={handleDownload}
                    disabled={isBusy}>
                    Tải mã xuống
                  </AppButton>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Popup xác nhận nhận bộ mã dự phòng mới */}
      <AppConfirmModal
        open={openRegenerateModal}
        type="security"
        title="Nhận bộ mã dự phòng mới"
        description="Nếu bạn nhận được mã dự phòng mới, những mã cũ còn lại sẽ không sử dụng."
        confirmText="Xác nhận"
        cancelText="Quay lại"
        confirmLoading={regenerating}
        onCancel={handleCloseRegenerate}
        onConfirm={handleConfirmRegenerate}
      />

      {/* Popup xác minh mật khẩu tài khoản */}
      <VerifyPasswordModal
        open={openVerifyModal}
        username={username}
        loading={regenerating}
        onClose={handleCloseVerify}
        onVerify={handleRegenerate}
      />

      {/* Popup xác nhận xóa mã dự phòng */}
      <AppConfirmModal
        open={openDeleteModal}
        type="security"
        title="Xóa mã dự phòng"
        description="Bạn sẽ không thể sử dụng những mã dự phòng này để đăng nhập."
        confirmText="Xác nhận"
        cancelText="Quay lại"
        onCancel={handleCloseDelete}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default RecoveryCodesPage;
