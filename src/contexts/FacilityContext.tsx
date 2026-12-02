import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import { facilityApi } from "../api/facilityApi";
import { authApi } from "../api/authApi";

import type { Facility as ApiFacility } from "../types/facility.types";
import type { Facility } from "../pages/facilities/types/facility.types";

import {
  findFacilityById,
  findFacilityPath,
} from "../pages/facilities/utils/facility.utils";
import { authStorage, AUTH_SESSION_CHANGED_EVENT } from "../utils/authStorage";

interface FacilityContextType {
  organizationId: string | null;

  facilities: Facility[];
  setFacilities: React.Dispatch<React.SetStateAction<Facility[]>>;

  selectedFacilityId: string | null;
  setSelectedFacilityId: React.Dispatch<React.SetStateAction<string | null>>;

  selectedFacility: Facility | null;
  selectedFacilityPath: Facility[];

  loading: boolean;
  error: string | null;

  refreshFacilities: () => Promise<void>;
}

const FacilityContext = createContext<FacilityContextType | undefined>(
  undefined,
);

interface FacilityProviderProps {
  children: ReactNode;
}

// Chuyển danh sách phẳng từ API thành cây cơ sở.
function buildFacilityTree(items: ApiFacility[]): Facility[] {
  const facilityMap = new Map<string, Facility>();

  items.forEach((item) => {
    facilityMap.set(item.id, {
      ...item,
      children: [],
    });
  });

  const roots: Facility[] = [];

  items.forEach((item) => {
    const facility = facilityMap.get(item.id);

    if (!facility) return;

    const parent = item.parentId ? facilityMap.get(item.parentId) : null;

    if (parent && parent.id !== facility.id) {
      parent.children?.push(facility);
    } else {
      roots.push(facility);
    }
  });

  return roots;
}

export function FacilityProvider({ children }: FacilityProviderProps) {
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  const [facilities, setFacilities] = useState<Facility[]>([]);

  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(
    null,
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  // Tải danh sách cơ sở theo tổ chức của tài khoản đăng nhập.

  const refreshFacilities = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!authStorage.isAuthenticated()) {
      setOrganizationId(null);
      setFacilities([]);
      setSelectedFacilityId(null);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const currentUser = await authApi.getMe();

      if (requestId !== requestIdRef.current) {
        return;
      }

      const orgId = currentUser?.organizationId ?? null;

      setOrganizationId(orgId);

      if (!orgId) {
        setFacilities([]);
        setSelectedFacilityId(null);
        return;
      }

      const response = await facilityApi.getByOrganization(orgId);

      if (requestId !== requestIdRef.current) {
        return;
      }

      if (!response.success) {
        throw new Error(response.message || "Không thể tải danh sách cơ sở");
      }

      if (!Array.isArray(response.data)) {
        throw new Error("Dữ liệu cơ sở không hợp lệ");
      }

      const facilityTree = buildFacilityTree(response.data);

      setFacilities(facilityTree);

      setSelectedFacilityId((currentId) => {
        if (currentId && findFacilityById(facilityTree, currentId)) {
          return currentId;
        }

        return facilityTree[0]?.id ?? null;
      });
    } catch (err) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      console.error("Lỗi tải danh sách cơ sở:", err);

      const message =
        err instanceof Error ? err.message : "Không thể tải danh sách cơ sở";

      setOrganizationId(null);
      setFacilities([]);
      setSelectedFacilityId(null);
      setError(message);

      throw err;
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const handleSessionChanged = () => {
      setOrganizationId(null);
      setFacilities([]);
      setSelectedFacilityId(null);
      setError(null);

      void refreshFacilities().catch(() => {
        // Lỗi đã được lưu trong state error.
      });
    };

    window.addEventListener(AUTH_SESSION_CHANGED_EVENT, handleSessionChanged);

    void refreshFacilities().catch(() => {
      // Lỗi đã được lưu trong state error.
    });

    return () => {
      requestIdRef.current += 1;

      window.removeEventListener(
        AUTH_SESSION_CHANGED_EVENT,
        handleSessionChanged,
      );
    };
  }, [refreshFacilities]);

  const selectedFacility = useMemo(() => {
    if (!selectedFacilityId) return null;

    return findFacilityById(facilities, selectedFacilityId);
  }, [facilities, selectedFacilityId]);

  const selectedFacilityPath = useMemo(() => {
    if (!selectedFacilityId) return [];

    return findFacilityPath(facilities, selectedFacilityId);
  }, [facilities, selectedFacilityId]);

  return (
    <FacilityContext.Provider
      value={{
        organizationId,
        facilities,
        setFacilities,
        selectedFacilityId,
        setSelectedFacilityId,
        selectedFacility,
        selectedFacilityPath,
        loading,
        error,
        refreshFacilities,
      }}>
      {children}
    </FacilityContext.Provider>
  );
}

export function useFacilityContext() {
  const context = useContext(FacilityContext);

  if (!context) {
    throw new Error(
      "useFacilityContext phải được sử dụng trong FacilityProvider",
    );
  }

  return context;
}

export const useFacility = useFacilityContext;
