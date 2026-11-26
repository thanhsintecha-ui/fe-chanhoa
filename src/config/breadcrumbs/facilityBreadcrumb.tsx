import type { ReactNode } from "react";
import { Network } from "lucide-react";

import { ROUTES } from "../../constants/route.constants";

export interface FacilityBreadcrumbItem {
  label: string;
  path?: string;
  icon?: ReactNode;
}

export function getFacilityBreadcrumbs(
  pathname: string,
  facilityName?: string,
): FacilityBreadcrumbItem[] | null {
  const isFacilityMediaDetail = new RegExp(
    `^${ROUTES.FACILITIES}/[^/]+/media/[^/]+$`,
  ).test(pathname);

  const isFacilityList = pathname === ROUTES.FACILITIES;

  if (!isFacilityList && !isFacilityMediaDetail) {
    return null;
  }

  const items: FacilityBreadcrumbItem[] = [
    {
      label: "Quản lý cơ sở",
      icon: <Network className="breadcrumb-icon" />,
    },
  ];

  if (isFacilityMediaDetail) {
    items.push({
      label: "Thông tin file media",
    });

    return items;
  }

  if (facilityName) {
    items.push({
      label: `Quản lý cơ sở - ${facilityName}`,
    });
  }

  return items;
}
