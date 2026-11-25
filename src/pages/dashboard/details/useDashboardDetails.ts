import { useEffect, useState } from "react";

import { authApi } from "../../../api/authApi";
import { facilityApi } from "../../../api/facilityApi";
import deviceApi from "../../../api/deviceApi";
import mediaApi from "../../../api/mediaApi";

import type { MediaApiItem } from "../../../api/mediaApi";
import type { Facility } from "../../../types/facility.types";
import type { DeviceResponse } from "../../../types/device.types";

export function descendantIds(
  facilities: Facility[],
  rootId: string,
): Set<string> {
  const ids = new Set<string>([rootId]);

  let changed = true;

  while (changed) {
    changed = false;

    facilities.forEach((facility) => {
      if (
        facility.parentId &&
        ids.has(facility.parentId) &&
        !ids.has(facility.id)
      ) {
        ids.add(facility.id);
        changed = true;
      }
    });
  }

  return ids;
}

export function useDashboardDetails(includeMedia: boolean) {
  const [facilities, setFacilities] = useState<Facility[]>([]);

  const [devices, setDevices] = useState<DeviceResponse[]>([]);

  const [media, setMedia] = useState<MediaApiItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let isMounted = true;

    setLoading(true);
    setError("");

    const loadData = async () => {
      try {
        const user = await authApi.getMe();

        const organizationId = user.organizationId;

        if (!organizationId) {
          throw new Error("Tài khoản không thuộc tổ chức.");
        }

        const facilityResponse =
          await facilityApi.getByOrganization(organizationId);

        if (
          !facilityResponse.success ||
          !Array.isArray(facilityResponse.data)
        ) {
          throw new Error("Không thể tải danh sách cơ sở.");
        }

        const organizationFacilities = facilityResponse.data.filter(
          (facility) => facility.organizationId === organizationId,
        );

        const allowedIds = user.facilityId
          ? descendantIds(organizationFacilities, user.facilityId)
          : new Set(organizationFacilities.map((facility) => facility.id));

        const [deviceList, mediaList] = await Promise.all([
          deviceApi.getAll({
            organizationId,
            facilityId: user.facilityId || undefined,
          }),

          includeMedia
            ? mediaApi.getAll()
            : Promise.resolve([] as MediaApiItem[]),
        ]);

        if (!isMounted) return;

        setFacilities(
          organizationFacilities.filter((facility) =>
            allowedIds.has(facility.id),
          ),
        );

        setDevices(
          deviceList.filter(
            (device) =>
              device.organizationId === organizationId &&
              allowedIds.has(device.facilityId),
          ),
        );

        setMedia(
          mediaList.filter(
            (item) =>
              item.organizationId === organizationId &&
              (!user.facilityId ||
                (!!item.facilityId && allowedIds.has(item.facilityId))),
          ),
        );
      } catch (err) {
        if (!isMounted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải dữ liệu thống kê.",
        );

        console.error("Không thể tải Dashboard chi tiết:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      isMounted = false;
    };
  }, [includeMedia, revision]);

  const retry = () => {
    setRevision((previous) => previous + 1);
  };

  return {
    facilities,
    devices,
    media,
    loading,
    error,
    retry,
  };
}
