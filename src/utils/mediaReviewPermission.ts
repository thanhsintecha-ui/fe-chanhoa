import { authStorage } from "./authStorage";

interface TokenClaims {
  sub?: string;
  role?: string | string[];
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"?: string;
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"?:
    | string
    | string[];
}

interface ReviewableMedia {
  status: string;
  createdById?: string | null;
}

function getCurrentUser() {
  const token = authStorage.getAccessToken();

  if (!token) return null;

  try {
    const payload = token.split(".")[1];

    if (!payload) return null;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");

    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");

    const bytes = Uint8Array.from(atob(padded), (character) =>
      character.charCodeAt(0),
    );

    const claims: TokenClaims = JSON.parse(new TextDecoder().decode(bytes));

    const userId =
      claims[
        "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"
      ] ?? claims.sub;

    const rawRoles =
      claims["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ??
      claims.role;

    const roles = Array.isArray(rawRoles)
      ? rawRoles
      : rawRoles
        ? [rawRoles]
        : [];

    return {
      userId,
      roles,
    };
  } catch {
    return null;
  }
}

export function getMediaReviewError(media: ReviewableMedia): string | null {
  const user = getCurrentUser();

  if (!user?.userId) {
    return "Không xác định được người dùng hiện tại.";
  }

  const hasPermission = user.roles.some((role) =>
    ["ADMINISTRATOR", "APPROVER"].includes(role),
  );

  if (!hasPermission) {
    return "Bạn không có quyền duyệt hoặc từ chối Media.";
  }

  if (media.status !== "pending") {
    return "Chỉ Media đang chờ duyệt mới được xử lý.";
  }

  if (!media.createdById) {
    return "Không xác định được người tạo Media.";
  }

  if (media.createdById.toLowerCase() === user.userId.toLowerCase()) {
    return "Bạn không được tự duyệt hoặc từ chối Media do mình tạo.";
  }

  return null;
}
