import type { ReactNode } from "react";
import { Command } from "lucide-react";

import { ROUTES } from "../../constants/route.constants";

export interface DashboardBreadcrumbItem {
  label: string;
  path?: string;
  icon?: ReactNode;
}

const dashboardRoutes: readonly string[] = [
  ROUTES.DASHBOARD,
  ROUTES.DASHBOARD_FACILITIES,
  ROUTES.DASHBOARD_DEVICES,
  ROUTES.DASHBOARD_BROADCASTS,
];

export function getDashboardBreadcrumbs(
  pathname: string,
): DashboardBreadcrumbItem[] | null {
  if (!dashboardRoutes.includes(pathname)) {
    return null;
  }

  return [
    {
      label: "Dashboard",
      icon: <Command className="breadcrumb-icon" />,
    },
  ];
}
