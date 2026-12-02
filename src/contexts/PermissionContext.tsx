import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { authStorage, AUTH_SESSION_CHANGED_EVENT } from "../utils/authStorage";

import { getCurrentUserPermissions } from "../utils/permission";

interface PermissionContextType {
  permissions: string[];
  loading: boolean;
  error: string | null;
  hasPermission: (permission: string) => boolean;
  refreshPermissions: () => Promise<void>;
  clearPermissions: () => void;
}

const PermissionContext = createContext<PermissionContextType | undefined>(
  undefined,
);

interface PermissionProviderProps {
  children: ReactNode;
}

export function PermissionProvider({ children }: PermissionProviderProps) {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const requestIdRef = useRef(0);

  const clearPermissions = useCallback(() => {
    requestIdRef.current += 1;

    setPermissions([]);
    setError(null);
    setLoading(false);
  }, []);

  const refreshPermissions = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const sessionVersion = authStorage.getSessionVersion();

    if (!authStorage.isAuthenticated()) {
      setPermissions([]);
      setError(null);
      setLoading(false);
      return;
    }

    setPermissions([]);
    setLoading(true);
    setError(null);

    const isCurrentRequest = () =>
      requestId === requestIdRef.current &&
      sessionVersion === authStorage.getSessionVersion();

    try {
      const result = await getCurrentUserPermissions();

      if (!isCurrentRequest()) return;

      setPermissions(result);
    } catch (err) {
      if (!isCurrentRequest()) return;

      setPermissions([]);

      setError(
        err instanceof Error ? err.message : "Không thể tải quyền truy cập.",
      );
    } finally {
      if (isCurrentRequest()) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const handleSessionChanged = () => {
      clearPermissions();
      void refreshPermissions();
    };

    window.addEventListener(AUTH_SESSION_CHANGED_EVENT, handleSessionChanged);

    void refreshPermissions();

    return () => {
      requestIdRef.current += 1;

      window.removeEventListener(
        AUTH_SESSION_CHANGED_EVENT,
        handleSessionChanged,
      );
    };
  }, [clearPermissions, refreshPermissions]);

  const hasPermission = useCallback(
    (permission: string): boolean => {
      return !loading && !error && permissions.includes(permission);
    },
    [permissions, loading, error],
  );

  return (
    <PermissionContext.Provider
      value={{
        permissions,
        loading,
        error,
        hasPermission,
        refreshPermissions,
        clearPermissions,
      }}>
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermission(): PermissionContextType {
  const context = useContext(PermissionContext);

  if (!context) {
    throw new Error(
      "usePermission phải được sử dụng trong PermissionProvider.",
    );
  }

  return context;
}
