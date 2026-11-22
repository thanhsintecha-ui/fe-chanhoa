export type BroadcastType = "priority" | "normal";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type BroadcastStatus =
  | "playing"
  | "paused"
  | "waiting"
  | "finished"
  | "not-playing"
  | "scheduled"
  | "cancelled";

export type RepeatType = "none" | "daily" | "weekly" | "monthly";

export interface BroadcastSource {
  id: string;
  name: string;
  description?: string;
  qualities: Array<"4K" | "2K" | "FHD" | "HD">;
  duration: string;
}

export interface BroadcastFacility {
  id: string;
  name: string;
  active: boolean;
}

export interface BroadcastDevice {
  id: string;
  name: string;
  facility: string;
  address: string;
}

export interface BroadcastTimeSlot {
  startTime: string;
  endTime: string;
  times: number;
}

export interface BroadcastHistoryItem {
  id: string;
  deviceCode: string;
  deviceName: string;
  startTime: string;
  endTime: string;
  facility: string;
}

export interface BroadcastItem {
  id: string;
  code: string;
  title: string;
  type: BroadcastType;
  approvalStatus: ApprovalStatus;
  broadcastStatus: BroadcastStatus;
  repeatType: RepeatType;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  facility: string;
  creator: string;
  isChildFacility: boolean;
  category?: string;
  sourceType?: string;
  sourceName?: string;
  rejectReason?: string;

  facilityDisplay?: "tags" | "devices";
  facilities?: BroadcastFacility[];
  devices?: BroadcastDevice[];

  sources?: BroadcastSource[];

  broadcastMode?: string;
  timeSlots?: BroadcastTimeSlot[];
  repeatDays?: string[];

  history?: BroadcastHistoryItem[];

  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  canReject?: boolean;
  canCancel?: boolean;
  canPause?: boolean;
  canResume?: boolean;
}

export const typeLabels: Record<BroadcastType, string> = {
  priority: "Tin ưu tiên",
  normal: "Tin thường",
};

export const approvalLabels: Record<ApprovalStatus, string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối duyệt",
};

export const broadcastLabels: Record<BroadcastStatus, string> = {
  playing: "Đang phát",
  paused: "Tạm ngưng",
  waiting: "Chờ phát",
  finished: "Đã kết thúc",
  "not-playing": "Chưa phát",
  scheduled: "Sắp tới lịch",
  cancelled: "Đã hủy",
};

export const repeatLabels: Record<RepeatType, string> = {
  none: "Không lặp",
  daily: "Hằng ngày",
  weekly: "Ngày trong tuần",
  monthly: "Ngày trong tháng",
};

// Dữ liệu mẫu (1 bản tin mock data fallback để xem giao diện khi backend chưa có dữ liệu)
export const DEFAULT_DEMO_BROADCAST: BroadcastItem = {
  id: "bc-demo-01",
  code: "BT-202611-001",
  title: "Bản tin tuyên truyền an toàn giao thông & phòng cháy chữa cháy",
  type: "normal",
  approvalStatus: "approved",
  broadcastStatus: "playing",
  repeatType: "daily",
  startDate: "2026-11-20",
  endDate: "2026-11-30",
  startTime: "06:30:00",
  endTime: "07:00:00",
  facility: "Phường Linh Trung",
  creator: "Nguyễn Văn A",
  isChildFacility: false,
  category: "Tuyên truyền - Văn hóa",
  sourceType: "Media - Video",
  sourceName: "Video clip ATGT PCCC Q4-2026",
  facilities: [
    { id: "fac-1", name: "Phường Linh Trung", active: true },
    { id: "fac-2", name: "Phường Linh Xuân", active: true },
  ],
  devices: [
    {
      id: "dev-1",
      name: "Loa Linh Trung 01",
      facility: "Phường Linh Trung",
      address: "Khu phố 1, đường Hoàng Diệu 2",
    },
    {
      id: "dev-2",
      name: "Loa Linh Trung 02",
      facility: "Phường Linh Trung",
      address: "Khu phố 2, đường số 9",
    },
  ],
  sources: [
    {
      id: "src-1",
      name: "Video clip ATGT PCCC Q4-2026",
      qualities: ["FHD", "HD"],
      duration: "00:15:30",
    },
  ],
  broadcastMode: "Phát hằng ngày",
  timeSlots: [
    { startTime: "06:30:00", endTime: "07:00:00", times: 1 },
    { startTime: "17:30:00", endTime: "18:00:00", times: 1 },
  ],
  history: [
    {
      id: "his-1",
      deviceCode: "TB-001",
      deviceName: "Loa Linh Trung 01",
      startTime: "06:30:00 21/11/2026",
      endTime: "07:00:00 21/11/2026",
      facility: "Phường Linh Trung",
    },
  ],
  canEdit: true,
  canDelete: true,
  canPause: true,
  canCancel: true,
};

export const broadcastsMock: BroadcastItem[] = [DEFAULT_DEMO_BROADCAST];
export const broadcastHistoryMock: BroadcastHistoryItem[] = DEFAULT_DEMO_BROADCAST.history || [];
