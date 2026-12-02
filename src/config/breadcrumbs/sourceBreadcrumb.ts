import { createElement } from "react";
import { CloudDownload } from "lucide-react";

import { ROUTES } from "../../constants/route.constants";

export function getSourceBreadcrumbs(pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "");

  const mediaDetailPrefix = `${ROUTES.SOURCE_MEDIA}/`;

  if (!normalizedPath.startsWith(mediaDetailPrefix)) {
    return null;
  }

  const mediaId = normalizedPath.slice(mediaDetailPrefix.length);

  if (!mediaId || mediaId.includes("/")) {
    return null;
  }

  return [
    {
      label: "Quản lý thông tin",
      icon: createElement(CloudDownload, {
        className: "breadcrumb-icon",
      }),
    },
    {
      label: "Nguồn thông tin",
      path: ROUTES.SOURCE_MEDIA,
    },
    {
      label: "Chi tiết media file",
    },
  ];
}
