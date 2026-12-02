import { authApi } from "../api/authApi";
import { rolesApi } from "../api/rolesApi";
import { authStorage } from "./authStorage";

export async function getCurrentUserPermissions(): Promise<string[]> {
  const sessionVersion = authStorage.getSessionVersion();

  const ensureCurrentSession = () => {
    if (
      !authStorage.isAuthenticated() ||
      authStorage.getSessionVersion() !== sessionVersion
    ) {
      throw new Error("Phiên đăng nhập đã thay đổi.");
    }
  };

  ensureCurrentSession();

  // Lấy thông tin người dùng hiện tại
  const user = await authApi.getMe();

  ensureCurrentSession();

  // Lấy danh sách vai trò theo tổ chức
  const roles = await rolesApi.getRoles(user.organizationId);

  ensureCurrentSession();

  // Tìm vai trò khớp với tài khoản
  const role = roles.find((item) => item.roleCode === user.role);

  if (!role) {
    throw new Error("Không tìm thấy vai trò của tài khoản.");
  }

  // Lấy quyền được gán cho vai trò
  const roleDetail = await rolesApi.getRoleById(role.id);

  ensureCurrentSession();

  return roleDetail.permissions
    .filter((permission) => permission.isAssigned)
    .map((permission) => permission.permissionCode);
}
