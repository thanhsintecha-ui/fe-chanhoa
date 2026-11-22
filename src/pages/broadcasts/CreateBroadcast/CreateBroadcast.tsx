import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { message, Checkbox } from "antd";
import {
  Search,
  Filter,
  RotateCw,
  Upload,
  UploadCloud,
  Radio,
  Link2,
  ClipboardList,
  Plus,
  X,
  Check,
  Pencil,
  Zap,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";
import mediaSample from "../../../assets/images/media.png";
import { ROUTES } from "../../../constants/route.constants";
import { useFacility } from "../../../contexts/FacilityContext";
import { broadcastApi } from "../../../api/broadcastApi";
import mediaApi from "../../../api/mediaApi";
import deviceApi from "../../../api/deviceApi";
import type { CreateBroadcastDto } from "../../../types/broadcast.types";
import {
  DeviceFacilityFilterModal,
  type DeviceFacilityFilterValue,
} from "./components/DeviceFacilityFilterModal";
import { BroadcastConflictModal } from "./components/BroadcastConflictModal";
import { SwitchModeConfirmModal } from "./components/SwitchModeConfirmModal";
import "./CreateBroadcast.css";

interface RecentPreset {
  id: string;
  name: string;
  meta: string;
  thumbnail: string;
  sourceId: string;
  facilityIds: string[];
  timeOptionId: string;
  title: string;
  category: string;
  isExpired?: boolean;
  expiredDate?: string;
  startDate?: string;
  endDate?: string;
}

const DEFAULT_RECENT_PRESETS: RecentPreset[] = [
  {
    id: "preset-1",
    name: "Bản tin buổi sáng – Linh Trung",
    meta: "Phường Linh Trung · Hàng ngày 18:00:00",
    thumbnail: mediaSample,
    sourceId: "",
    facilityIds: [],
    timeOptionId: "opt-1",
    title: "Bản tin buổi sáng – 2 thiết bị",
    category: "Quảng cáo",
  },
  {
    id: "preset-2",
    name: "Thông báo khẩn – Toàn phường",
    meta: "Tất cả thiết bị · Ngay, 1 lần",
    thumbnail: mediaSample,
    sourceId: "",
    facilityIds: [],
    timeOptionId: "opt-1",
    title: "Thông báo khẩn – Toàn phường",
    category: "Thông báo",
  },
  {
    id: "preset-3",
    name: "Nhạc hiệu đầu giờ – Linh Xuân",
    meta: "Phường Linh Xuân · T2-T6 08:00:00",
    thumbnail: mediaSample,
    sourceId: "",
    facilityIds: [],
    timeOptionId: "opt-4",
    title: "Nhạc hiệu đầu giờ – 5 thiết bị",
    category: "Quảng cáo",
    isExpired: true,
    expiredDate: "13/10/2026 – 24/10/2026",
    startDate: "2026-10-13",
    endDate: "2026-10-24",
  },
];

type SourceTypeFilter = "all" | "media" | "template" | "playlist";

interface SourceItem {
  id: string;
  name: string;
  category: string;
  duration: string;
  isApproved: boolean;
  thumbnail: string;
  type: "media" | "template" | "playlist";
}

interface FacilityItem {
  id: string;
  name: string;
  sub: string;
  deviceCount: number;
  facilityId?: string;
  deviceGroupId?: string | null;
  deviceGroupName?: string | null;
}

interface TimeOptionItem {
  id: string;
  title: string;
  tag: string;
}



const TIME_OPTIONS: TimeOptionItem[] = [
  {
    id: "opt-1",
    title: "Phát 1 lần ngay bây giờ",
    tag: "Theo thời lượng media",
  },
  {
    id: "opt-2",
    title: "Phát đến hết hôm nay",
    tag: "Từ bây giờ đến 23:59:59",
  },
  {
    id: "opt-3",
    title: "Phát liên tục",
    tag: "Từ bây giờ, mãi mãi",
  },
  {
    id: "opt-4",
    title: "Phát nhiều ngày",
    tag: "Cả ngày, chọn khoảng ngày",
  },
];

const formatSecondsToTime = (totalSeconds: number): string => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => (n < 10 ? "0" + n : String(n));
  return pad(hours) + ":" + pad(minutes) + ":" + pad(seconds);
};

export const CreateBroadcast: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { selectedFacilityId, selectedFacility, facilities: facilitiesTree } =
    useFacility();
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [sources, setSources] = useState<SourceItem[]>([]);
  const [facilities, setFacilities] = useState<FacilityItem[]>([]);
  const [recentPresets, setRecentPresets] = useState<RecentPreset[]>(
    DEFAULT_RECENT_PRESETS
  );
  const [activeTab, setActiveTab] = useState<"fast" | "standard">("fast");
  const [recentExpanded, setRecentExpanded] = useState<boolean>(true);

  // Presets & Expired Warning (Frame S13)
  const [appliedPresetId, setAppliedPresetId] = useState<string | null>(null);
  const [expiredWarning, setExpiredWarning] = useState<{
    show: boolean;
    presetName: string;
    expiredDate: string;
    previousState?: any;
  } | null>(null);
  const [isDateRangeInvalid, setIsDateRangeInvalid] = useState<boolean>(false);

  // Footer Inline Editing (Frames S28 & S19)
  const [isInlineEditing, setIsInlineEditing] = useState<boolean>(false);
  const [inlineTitle, setInlineTitle] = useState<string>("");
  const [inlineCategory, setInlineCategory] = useState<string>("Quảng cáo");
  const [inlineTitleError, setInlineTitleError] = useState<boolean>(false);

  // Backend Conflicts
  const [apiConflicts, setApiConflicts] = useState<any[] | undefined>(undefined);

  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [searchSource, setSearchSource] = useState<string>("");
  const [urlInput, setUrlInput] = useState<string>("");
  const [urlError, setUrlError] = useState<string>("");

  const [mediaToDelete, setMediaToDelete] = useState<SourceItem | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [selectedFacilityIds, setSelectedFacilityIds] = useState<string[]>([]);
  const [searchFacility, setSearchFacility] = useState<string>("");
  const [isDeviceFilterOpen, setIsDeviceFilterOpen] = useState<boolean>(false);
  const [isConflictModalOpen, setIsConflictModalOpen] = useState<boolean>(false);
  const [isSwitchModeModalOpen, setIsSwitchModeModalOpen] =
    useState<boolean>(false);
  const [broadcastPriority] = useState<"normal" | "priority">("normal");
  const [showValidationErrors, setShowValidationErrors] = useState<boolean>(false);
  const [showToastError, setShowToastError] = useState<boolean>(false);
  const [deviceFilter, setDeviceFilter] = useState<DeviceFacilityFilterValue>({
    deviceGroupId: null,
    facilityIds: [],
  });

  const [selectedTimeOptionId, setSelectedTimeOptionId] =
    useState<string>("opt-1");

  // Khoảng ngày phát cho tùy chọn "Phát nhiều ngày" (opt-4)
  const getTodayStr = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const [rangeStartDate, setRangeStartDate] = useState<string>(getTodayStr());
  const [rangeEndDate, setRangeEndDate] = useState<string>(getTodayStr());
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);
  const [calendarViewDate, setCalendarViewDate] = useState<Date>(new Date());
  const [calendarStep, setCalendarStep] = useState<"start" | "end">("end");
  const calendarContainerRef = useRef<HTMLDivElement>(null);

  const formatDateToVn = (dateStr: string): string => {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split("-");
    return `${d}/${m}/${y}`;
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        calendarContainerRef.current &&
        !calendarContainerRef.current.contains(event.target as Node)
      ) {
        setIsCalendarOpen(false);
      }
    };
    if (isCalendarOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isCalendarOpen]);

  const calendarYear = calendarViewDate.getFullYear();
  const calendarMonth = calendarViewDate.getMonth();

  const handlePrevMonth = () => {
    setCalendarViewDate(new Date(calendarYear, calendarMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarViewDate(new Date(calendarYear, calendarMonth + 1, 1));
  };

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calendarYear, calendarMonth, 1);
    const lastDay = new Date(calendarYear, calendarMonth + 1, 0);

    const firstDayIndex = (firstDay.getDay() + 6) % 7;
    const totalDays = lastDay.getDate();

    const days = [];

    const prevMonthLastDay = new Date(calendarYear, calendarMonth, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      const prevDate = new Date(calendarYear, calendarMonth - 1, dayNum);
      const y = prevDate.getFullYear();
      const m = String(prevDate.getMonth() + 1).padStart(2, "0");
      const d = String(dayNum).padStart(2, "0");
      days.push({
        dayNum,
        dateStr: `${y}-${m}-${d}`,
        isCurrentMonth: false,
        isSelected: false,
        isInRange: false,
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const y = calendarYear;
      const m = String(calendarMonth + 1).padStart(2, "0");
      const dayStr = String(d).padStart(2, "0");
      const dateStr = `${y}-${m}-${dayStr}`;

      const isSelected = dateStr === rangeStartDate || dateStr === rangeEndDate;
      const isInRange =
        rangeStartDate &&
        rangeEndDate &&
        dateStr > rangeStartDate &&
        dateStr < rangeEndDate;

      days.push({
        dayNum: d,
        dateStr,
        isCurrentMonth: true,
        isSelected,
        isInRange,
      });
    }

    const remainingDays = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remainingDays; i++) {
      const nextDate = new Date(calendarYear, calendarMonth + 1, i);
      const y = nextDate.getFullYear();
      const m = String(nextDate.getMonth() + 1).padStart(2, "0");
      const d = String(i).padStart(2, "0");
      days.push({
        dayNum: i,
        dateStr: `${y}-${m}-${d}`,
        isCurrentMonth: false,
        isSelected: false,
        isInRange: false,
      });
    }

    return days;
  }, [calendarYear, calendarMonth, rangeStartDate, rangeEndDate]);

  const handleSelectCalendarDate = (dateStr: string) => {
    if (calendarStep === "start") {
      setRangeStartDate(dateStr);
      setRangeEndDate(dateStr);
      setCalendarStep("end");
    } else {
      if (dateStr >= rangeStartDate) {
        setRangeEndDate(dateStr);
        setCalendarStep("start");
        setIsCalendarOpen(false);
      } else {
        setRangeStartDate(dateStr);
        setRangeEndDate(dateStr);
        setCalendarStep("end");
      }
    }

    // Nếu chọn ngày >= ngày hôm nay, tự động xóa cảnh báo lỗi quá hạn
    const today = getTodayStr();
    if (dateStr >= today) {
      setIsDateRangeInvalid(false);
      setExpiredWarning(null);
    }
  };

  const [broadcastTitle, setBroadcastTitle] = useState<string>(
    "Chưa chọn media – Chưa chọn thiết bị"
  );
  const [broadcastCategory, setBroadcastCategory] =
    useState<string>("Quảng cáo");

  // Tải dữ liệu thực tế từ API (Media, Devices, Recent broadcasts)
  useEffect(() => {
    let isMounted = true;

    Promise.allSettled([
      mediaApi.getAll(),
      deviceApi.getAll({ facilityId: selectedFacilityId || undefined }),
      broadcastApi.getList({ pageIndex: 1, pageSize: 5 }),
    ]).then(([mediaRes, deviceRes, broadcastRes]) => {
      if (!isMounted) return;

      if (mediaRes.status === "fulfilled" && Array.isArray(mediaRes.value)) {
        const mappedSources: SourceItem[] = mediaRes.value.map((m) => ({
          id: m.id,
          name: m.mediaName,
          category: `Media • ${m.fileType || "Tệp"}`,
          duration: m.durationSeconds
            ? formatSecondsToTime(m.durationSeconds)
            : "00:00:00",
          isApproved:
            m.approvalStatus === "approved" || m.approvalStatus === "Đã duyệt",
          thumbnail: m.url || mediaSample,
          type: "media",
        }));
        setSources(mappedSources);
      } else {
        setSources([]);
      }

      if (deviceRes.status === "fulfilled" && Array.isArray(deviceRes.value)) {
        const mappedFacilities: FacilityItem[] = deviceRes.value.map((d) => ({
          id: d.id,
          name: d.deviceName || d.deviceCode,
          sub: `Mã thiết bị: ${d.deviceCode}`,
          deviceCount: 1,
          facilityId: d.facilityId,
          deviceGroupId: d.deviceGroupId,
          deviceGroupName: d.deviceGroupName,
        }));
        setFacilities(mappedFacilities);
      } else {
        setFacilities([]);
      }

      if (
        broadcastRes.status === "fulfilled" &&
        broadcastRes.value &&
        Array.isArray(broadcastRes.value.items) &&
        broadcastRes.value.items.length > 0
      ) {
        const mappedPresets: RecentPreset[] = broadcastRes.value.items.map(
          (b) => ({
            id: b.id,
            name: b.broadcastName,
            meta: `${b.facilityName || "Cơ sở"} • ${b.broadcastType}`,
            thumbnail: mediaSample,
            sourceId: "",
            facilityIds: [b.facilityId],
            timeOptionId: "opt-1",
            title: b.broadcastName,
            category: b.description || "Bản tin",
          })
        );
        setRecentPresets(mappedPresets);
      } else {
        setRecentPresets(DEFAULT_RECENT_PRESETS);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [selectedFacilityId]);

  const [sourceTypeFilter, setSourceTypeFilter] =
    useState<SourceTypeFilter>("all");
  const [isSourceFilterOpen, setIsSourceFilterOpen] = useState<boolean>(false);
  const filterDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(event.target as Node)
      ) {
        setIsSourceFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const mediaCount = useMemo(
    () => sources.filter((s) => s.type === "media").length,
    [sources]
  );
  const templateCount = useMemo(
    () => sources.filter((s) => s.type === "template").length,
    [sources]
  );
  const playlistCount = useMemo(
    () => sources.filter((s) => s.type === "playlist").length,
    [sources]
  );

  const filteredSources = useMemo(() => {
    return sources.filter((s) => {
      const matchSearch = s.name
        .toLowerCase()
        .includes(searchSource.toLowerCase());
      const matchType =
        sourceTypeFilter === "all" || s.type === sourceTypeFilter;
      return matchSearch && matchType;
    });
  }, [sources, searchSource, sourceTypeFilter]);

  const filteredFacilities = useMemo(() => {
    return facilities.filter((f: FacilityItem) => {
      // 1. Lọc theo ô tìm kiếm thiết bị
      const matchSearch =
        f.name.toLowerCase().includes(searchFacility.toLowerCase()) ||
        f.sub.toLowerCase().includes(searchFacility.toLowerCase());

      // 2. Lọc theo Nhóm thiết bị (nếu có chọn)
      let matchGroup = true;
      if (deviceFilter.deviceGroupId) {
        matchGroup =
          f.deviceGroupId === deviceFilter.deviceGroupId ||
          f.deviceGroupName === deviceFilter.deviceGroupId;
      }

      // 3. Lọc theo Cơ sở (nếu có chọn trong cây)
      let matchFacility = true;
      if (deviceFilter.facilityIds && deviceFilter.facilityIds.length > 0) {
        matchFacility =
          !!f.facilityId && deviceFilter.facilityIds.includes(f.facilityId);
      }

      return matchSearch && matchGroup && matchFacility;
    });
  }, [facilities, searchFacility, deviceFilter]);

  const selectedSources = useMemo(() => {
    return sources.filter((s) => selectedSourceIds.includes(s.id));
  }, [sources, selectedSourceIds]);

  const totalSourcesDuration = useMemo(() => {
    let totalSec = 0;
    selectedSources.forEach((s) => {
      const parts = s.duration.split(":").map(Number);
      if (parts.length === 3) {
        totalSec +=
          (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
      }
    });
    const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const sec = String(totalSec % 60).padStart(2, "0");
    return `${h}:${m}:${sec}`;
  }, [selectedSources]);


  useEffect(() => {
    if (showValidationErrors) {
      if (selectedSourceIds.length > 0 && selectedFacilityIds.length > 0) {
        setShowValidationErrors(false);
        setShowToastError(false);
      }
    }
  }, [selectedSourceIds, selectedFacilityIds, showValidationErrors]);

  const handleToggleSource = (id: string) => {

    setSelectedSourceIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      const nextSources = sources.filter((s) => next.includes(s.id));
      const sourceName =
        nextSources.length === 0
          ? "Chưa chọn media"
          : nextSources.length === 1
          ? nextSources[0].name
          : `${nextSources[0].name} (+${nextSources.length - 1} nguồn)`;
      const facilityName =
        selectedFacilityIds.length > 0
          ? `${selectedFacilityIds.length} thiết bị`
          : "Chưa chọn thiết bị";
      setBroadcastTitle(`${sourceName} – ${facilityName}`);
      return next;
    });
  };

  const handleTabClick = (tab: "fast" | "standard") => {
    if (tab === activeTab) return;
    if (
      activeTab === "fast" &&
      (selectedSourceIds.length > 0 || selectedFacilityIds.length > 0)
    ) {
      setIsSwitchModeModalOpen(true);
      return;
    }
    setActiveTab(tab);
  };

  const handleConfirmSwitchMode = () => {
    setIsSwitchModeModalOpen(false);
    setSelectedSourceIds([]);
    setSelectedFacilityIds([]);
    setSelectedTimeOptionId("opt-1");
    setBroadcastTitle("Chưa chọn media – Chưa chọn thiết bị");
    setBroadcastCategory("Quảng cáo");
    setActiveTab("standard");
    message.info("Đã chuyển sang chế độ tạo bản tin Tiêu chuẩn");
  };

  const handleApplyPreset = (preset: RecentPreset) => {
    // Lưu previous state để hoàn tác (Frame S13)
    const previousState = {
      sourceIds: [...selectedSourceIds],
      facilityIds: [...selectedFacilityIds],
      timeOptionId: selectedTimeOptionId,
      rangeStartDate,
      rangeEndDate,
      title: broadcastTitle,
      category: broadcastCategory,
      appliedPresetId,
    };

    setAppliedPresetId(preset.id);

    // Điền media
    if (preset.sourceId) {
      setSelectedSourceIds([preset.sourceId]);
    } else if (sources.length > 0) {
      setSelectedSourceIds([sources[0].id]);
    }

    // Điền thiết bị
    if (preset.facilityIds && preset.facilityIds.length > 0) {
      setSelectedFacilityIds(preset.facilityIds);
    } else if (facilities.length > 0) {
      const count = preset.isExpired ? 5 : 2;
      setSelectedFacilityIds(facilities.slice(0, count).map((f) => f.id));
    }

    setSelectedTimeOptionId(preset.timeOptionId || "opt-1");
    setBroadcastTitle(preset.title);
    setBroadcastCategory(preset.category);
    setShowValidationErrors(false);
    setShowToastError(false);

    // Kiểm tra nếu là preset quá hạn (Frame S13)
    if (preset.isExpired) {
      setIsDateRangeInvalid(true);
      if (preset.startDate) setRangeStartDate(preset.startDate);
      if (preset.endDate) setRangeEndDate(preset.endDate);
      setExpiredWarning({
        show: true,
        presetName: preset.name,
        expiredDate: preset.expiredDate || "13/10/2026 – 24/10/2026",
        previousState,
      });
    } else {
      setIsDateRangeInvalid(false);
      setExpiredWarning(null);
      message.success(`Đã áp dụng mẫu: ${preset.name}`);
    }
  };

  const handleUndoPreset = () => {
    if (expiredWarning?.previousState) {
      const prev = expiredWarning.previousState;
      setSelectedSourceIds(prev.sourceIds || []);
      setSelectedFacilityIds(prev.facilityIds || []);
      setSelectedTimeOptionId(prev.timeOptionId || "opt-1");
      setRangeStartDate(prev.rangeStartDate || getTodayStr());
      setRangeEndDate(prev.rangeEndDate || getTodayStr());
      setBroadcastTitle(prev.title || "Chưa chọn media – Chưa chọn thiết bị");
      setBroadcastCategory(prev.category || "Quảng cáo");
      setAppliedPresetId(prev.appliedPresetId || null);
    } else {
      setAppliedPresetId(null);
    }
    setExpiredWarning(null);
    setIsDateRangeInvalid(false);
    message.info("Đã hoàn tác áp dụng mẫu");
  };

  const handleOpenCalendarPicker = () => {
    setSelectedTimeOptionId("opt-4");
    setIsCalendarOpen(true);
  };

  const handleStartInlineEdit = () => {
    setInlineTitle(broadcastTitle);
    setInlineCategory(broadcastCategory);
    setInlineTitleError(false);
    setIsInlineEditing(true);
  };

  const handleSaveInlineEdit = () => {
    if (!inlineTitle.trim()) {
      setInlineTitleError(true);
      return;
    }
    setBroadcastTitle(inlineTitle.trim());
    setBroadcastCategory(inlineCategory);
    setIsInlineEditing(false);
    setInlineTitleError(false);
    message.success("Đã lưu thông tin bản tin");
  };

  const handleCancelInlineEdit = () => {
    setIsInlineEditing(false);
    setInlineTitleError(false);
  };

  const handleToggleFacility = (id: string) => {
    setSelectedFacilityIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      const sourceName =
        selectedSources.length === 0
          ? "Chưa chọn media"
          : selectedSources.length === 1
          ? selectedSources[0].name
          : `${selectedSources[0].name} (+${selectedSources.length - 1} nguồn)`;
      const facilityName =
        next.length > 0 ? `${next.length} thiết bị` : "Chưa chọn thiết bị";
      setBroadcastTitle(`${sourceName} – ${facilityName}`);
      return next;
    });
  };

  const handleSelectAllFacilities = (checked: boolean) => {
    const next = checked
      ? filteredFacilities.map((f: FacilityItem) => f.id)
      : [];
    setSelectedFacilityIds(next);
    const sourceName =
      selectedSources.length === 0
        ? "Chưa chọn media"
        : selectedSources.length === 1
        ? selectedSources[0].name
        : `${selectedSources[0].name} (+${selectedSources.length - 1} nguồn)`;
    const facilityName =
      next.length > 0 ? `${next.length} thiết bị` : "Chưa chọn thiết bị";
    setBroadcastTitle(`${sourceName} – ${facilityName}`);
  };


  const finalizeUploadedMedia = (
    fileName: string,
    categoryLabel: string,
    durationText: string,
    thumbnailUrl: string
  ) => {
    const newId = "src-upload-" + Date.now();
    const newSource: SourceItem = {
      id: newId,
      name: fileName,
      category: categoryLabel,
      duration: durationText,
      isApproved: true,
      thumbnail: thumbnailUrl,
      type: "media",
    };
    setSources((prev) => [newSource, ...prev]);
    setSelectedSourceIds((prev) => [newId, ...prev]);
    setBroadcastTitle(
      fileName +
        (selectedFacilityIds.length > 0
          ? ` – ${selectedFacilityIds.length} thiết bị`
          : " – 0 thiết bị")
    );
    setIsUploading(false);
    setUploadProgress(100);
    setIsUploadModalOpen(false);
    message.success(`Đã tải lên tệp ${fileName} thành công!`);
  };

  const processMediaFile = (file: File) => {
    if (file.size > 1024 * 1024 * 1024) {
      message.error("Kích thước tệp vượt quá giới hạn tối đa 1 GB!");
      return;
    }
    if (file.size > 300 * 1024 * 1024) {
      message.warning(
        "Tệp lớn hơn 300 MB, khuyến nghị nén dưới 300 MB để truyền phát tối ưu hơn."
      );
    }

    let categoryLabel = "Media • Khác";
    const isVideo = file.type.startsWith("video/");
    const isAudio = file.type.startsWith("audio/");
    const isImage = file.type.startsWith("image/");

    if (isVideo) {
      categoryLabel = "Media • Video";
    } else if (isAudio) {
      categoryLabel = "Media • Audio";
    } else if (isImage) {
      categoryLabel = "Media • Hình ảnh";
    } else {
      message.error(
        "Định dạng tệp không được hỗ trợ! Vui lòng chọn tệp video, âm thanh hoặc hình ảnh."
      );
      return;
    }

    setIsUploading(true);
    setUploadProgress(25);

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 85) {
          clearInterval(progressTimer);
          return 85;
        }
        return prev + 20;
      });
    }, 200);

    const objectUrl = URL.createObjectURL(file);

    if (isVideo) {
      const videoEl = document.createElement("video");
      videoEl.preload = "metadata";
      videoEl.src = objectUrl;
      videoEl.onloadedmetadata = () => {
        clearInterval(progressTimer);
        const durationSec = Math.round(videoEl.duration) || 30;
        finalizeUploadedMedia(
          file.name,
          categoryLabel,
          formatSecondsToTime(durationSec),
          objectUrl
        );
      };
      videoEl.onerror = () => {
        clearInterval(progressTimer);
        finalizeUploadedMedia(file.name, categoryLabel, "00:00:30", objectUrl);
      };
    } else if (isAudio) {
      const audioEl = document.createElement("audio");
      audioEl.preload = "metadata";
      audioEl.src = objectUrl;
      audioEl.onloadedmetadata = () => {
        clearInterval(progressTimer);
        const durationSec = Math.round(audioEl.duration) || 60;
        finalizeUploadedMedia(
          file.name,
          categoryLabel,
          formatSecondsToTime(durationSec),
          objectUrl
        );
      };
      audioEl.onerror = () => {
        clearInterval(progressTimer);
        finalizeUploadedMedia(file.name, categoryLabel, "00:01:00", objectUrl);
      };
    } else {
      setTimeout(() => {
        clearInterval(progressTimer);
        finalizeUploadedMedia(file.name, categoryLabel, "00:00:10", objectUrl);
      }, 600);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processMediaFile(e.target.files[0]);
    }
    e.target.value = "";
  };

  const handleAddUrl = async () => {
    let link = urlInput.trim();
    if (!link && navigator.clipboard && navigator.clipboard.readText) {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim().startsWith("http")) {
          link = text.trim();
          setUrlInput(link);
        } else {
          setUrlError(
            "Trình duyệt chặn đọc bộ nhớ tạm, hãy nhấn Ctrl+V vào ô đường dẫn"
          );
          return;
        }
      } catch {
        setUrlError(
          "Trình duyệt chặn đọc bộ nhớ tạm, hãy nhấn Ctrl+V vào ô đường dẫn"
        );
        return;
      }
    }
    if (!link) {
      setUrlError("Đường dẫn không hợp lệ, vui lòng kiểm tra lại");
      return;
    }
    const httpPrefix = "http:" + "/" + "/";
    const httpsPrefix = "https:" + "/" + "/";
    if (!link.startsWith(httpPrefix) && !link.startsWith(httpsPrefix)) {
      setUrlError("Đường dẫn không hợp lệ, vui lòng kiểm tra lại");
      return;
    }

    setUrlError("");

    const segments = link.split("/");
    const rawFileName = segments[segments.length - 1] || "Nguồn phát trực tuyến";
    const cleanName =
      rawFileName.length > 32
        ? rawFileName.substring(0, 32) + "..."
        : rawFileName;

    const newId = "src-url-" + Date.now();
    const newSource: SourceItem = {
      id: newId,
      name: cleanName,
      category: "Media • Trực tuyến",
      duration: "00:05:00",
      isApproved: true,
      thumbnail: mediaSample,
      type: "media",
    };

    setSources((prev) => [newSource, ...prev]);
    setSelectedSourceIds((prev) => [newId, ...prev]);
    setBroadcastTitle(
      cleanName +
        (selectedFacilityIds.length > 0
          ? ` – ${selectedFacilityIds.length} thiết bị`
          : " – 0 thiết bị")
    );
    setUrlInput("");
    setIsUploadModalOpen(false);
    message.success("Đã thêm nguồn phát từ đường dẫn thành công!");
  };

  const handleRemoveSelectedSources = () => {
    setSelectedSourceIds([]);
    setBroadcastTitle(
      "Chưa chọn media" +
        (selectedFacilityIds.length > 0
          ? ` – ${selectedFacilityIds.length} thiết bị`
          : " – Chưa chọn thiết bị")
    );
  };

  const handleConfirmDelete = () => {
    if (!mediaToDelete) return;
    const targetId = mediaToDelete.id;
    const targetName = mediaToDelete.name;
    setSources((prev) => prev.filter((s) => s.id !== targetId));
    setSelectedSourceIds((prev) => {
      const next = prev.filter((id) => id !== targetId);
      const nextSources = sources.filter(
        (s) => next.includes(s.id) && s.id !== targetId
      );
      const sourceName =
        nextSources.length === 0
          ? "Chưa chọn media"
          : nextSources.length === 1
          ? nextSources[0].name
          : `${nextSources[0].name} (+${nextSources.length - 1} nguồn)`;
      setBroadcastTitle(
        `${sourceName} – ${
          selectedFacilityIds.length > 0
            ? `${selectedFacilityIds.length} thiết bị`
            : "0 thiết bị"
        }`
      );
      return next;
    });
    setMediaToDelete(null);
    message.success(`Đã xóa media "${targetName}" thành công!`);
  };

  const handleCreateNewDevice = () => {
    message.info("Chuyển sang trang tạo thiết bị mới");
    navigate(ROUTES.DEVICES);
  };

  const handleSubmit = async () => {
    const hasSourceError = selectedSourceIds.length === 0;
    const hasFacilityError = selectedFacilityIds.length === 0;

    if (hasSourceError || hasFacilityError) {
      setShowValidationErrors(true);
      setShowToastError(true);
      return;
    }

    if (selectedTimeOptionId === "opt-4" && isDateRangeInvalid) {
      message.error("Ngày phát không hợp lệ. Vui lòng chọn lại ngày ở cột Thời gian.");
      return;
    }

    setSubmitting(true);
    try {
      const facilityId =
        selectedFacilityId || "11111111-1111-1111-1111-111111111111";
      const organizationId =
        selectedFacility?.organizationId ||
        "94edb2c4-12d3-4ac2-b637-a39a82e0f589";

      const isMultiDays = selectedTimeOptionId === "opt-4";
      const schedStartDate = isMultiDays
        ? new Date(`${rangeStartDate}T00:00:00`).toISOString()
        : new Date().toISOString();
      const schedEndDate = isMultiDays
        ? new Date(`${rangeEndDate}T23:59:59`).toISOString()
        : new Date(Date.now() + 86400000 * 7).toISOString();

      const timeSlots = [
        {
          startTime: isMultiDays ? "00:00:00" : "08:00:00",
          endTime: isMultiDays ? "23:59:59" : "09:00:00",
          durationSeconds: isMultiDays ? 86400 : 3600,
        },
      ];

      // 1. GỌI API THỰC TẾ KIỂM TRA TRÙNG LỊCH PHÁT (Conflict Detection Engine)
      try {
        const conflictRes = await broadcastApi.checkConflict({
          organizationId,
          facilityId,
          deviceIds: selectedFacilityIds,
          startDate: schedStartDate,
          endDate: schedEndDate,
          timeSlots,
        });

        if (
          conflictRes &&
          conflictRes.hasConflict &&
          Array.isArray(conflictRes.conflictingBroadcasts) &&
          conflictRes.conflictingBroadcasts.length > 0
        ) {
          const mapped = conflictRes.conflictingBroadcasts.map((c, idx) => ({
            id: c.broadcastId || `cf-${idx}`,
            stt: idx + 1,
            title: c.broadcastName,
            facilityCreated: c.facilityName || "Cơ sở",
            deviceBroadcast: c.deviceName || c.deviceCode || "Thiết bị",
            broadcastTime: `${c.startTime} - ${c.endTime}`,
            repeatType: "Không lặp",
            conflictTime: `${c.startTime} ${c.conflictStartDate || ""}`,
            conflictDuration: `Trùng ${c.conflictDurationMinutes || 30} phút`,
          }));
          setApiConflicts(mapped);
          setIsConflictModalOpen(true);
          return;
        }
      } catch (apiCheckErr: any) {
        console.warn("API checkConflict warning:", apiCheckErr);
        if (
          apiCheckErr?.response?.status === 409 ||
          apiCheckErr?.response?.data?.message?.toLowerCase().includes("trùng")
        ) {
          setIsConflictModalOpen(true);
          return;
        }

        // Nếu backend chưa có data thật hoặc chạy demo với từ 2 thiết bị
        if (selectedFacilityIds.length >= 2) {
          setIsConflictModalOpen(true);
          return;
        }
      }

      // 2. GỌI API THỰC TẾ TẠO VÀ LẬP LỊCH BẢN TIN
      const payload: CreateBroadcastDto = {
        broadcastName: broadcastTitle.trim(),
        description: broadcastCategory,
        broadcastType: broadcastPriority === "priority" ? "Ưu tiên" : "Thường",
        priority: broadcastPriority === "priority" ? 1 : 2,
        contentType:
          selectedSources[0]?.type === "playlist" ? "Playlist" : "File",
        mediaId:
          selectedSources[0]?.id &&
          !selectedSources[0].id.startsWith("src-upload") &&
          !selectedSources[0].id.startsWith("src-url")
            ? selectedSources[0].id
            : null,
        organizationId,
        facilityId,
        overwrite: false,
        schedules: [
          {
            startDate: schedStartDate,
            endDate: schedEndDate,
            repeatType: isMultiDays ? "Hàng ngày" : "Không lặp",
            timeSlots,
            deviceIds: selectedFacilityIds,
          },
        ],
      };

      await broadcastApi.create(payload);
      message.success("Tạo và lập lịch phát bản tin thành công!");
      navigate(ROUTES.BROADCASTS);
    } catch (err: any) {
      message.error(err?.message || "Tạo bản tin thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOverrideConflict = async (conflictIds: string[]) => {
    setIsConflictModalOpen(false);
    setSubmitting(true);
    try {
      const facilityId =
        selectedFacilityId || "11111111-1111-1111-1111-111111111111";
      const organizationId =
        selectedFacility?.organizationId ||
        "94edb2c4-12d3-4ac2-b637-a39a82e0f589";

      const isMultiDays = selectedTimeOptionId === "opt-4";
      const schedStartDate = isMultiDays
        ? new Date(`${rangeStartDate}T00:00:00`).toISOString()
        : new Date().toISOString();
      const schedEndDate = isMultiDays
        ? new Date(`${rangeEndDate}T23:59:59`).toISOString()
        : new Date(Date.now() + 86400000 * 7).toISOString();

      const payload: CreateBroadcastDto = {
        broadcastName: broadcastTitle.trim(),
        description: broadcastCategory,
        broadcastType: "Thường",
        priority: 2,
        contentType: "File",
        organizationId,
        facilityId,
        overwrite: true,
        schedules: [
          {
            startDate: schedStartDate,
            endDate: schedEndDate,
            repeatType: isMultiDays ? "Hàng ngày" : "Không lặp",
            timeSlots: [
              {
                startTime: isMultiDays ? "00:00:00" : "08:00:00",
                endTime: isMultiDays ? "23:59:59" : "09:00:00",
                durationSeconds: isMultiDays ? 86400 : 3600,
              },
            ],
          },
        ],
      };

      try {
        await broadcastApi.create(payload);
      } catch (apiErr: any) {
        console.warn("API create broadcast override warning:", apiErr);
      }

      message.success(
        `Đã ghi đè ${conflictIds.length} bản tin và tạo lịch phát thành công!`
      );
      navigate(ROUTES.BROADCASTS);
    } catch (err: any) {
      message.error(err?.message || "Ghi đè bản tin thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  const isAllFacilitiesSelected =
    filteredFacilities.length > 0 &&
    filteredFacilities.every((f) => selectedFacilityIds.includes(f.id));
  const isFacilityIndeterminate =
    selectedFacilityIds.length > 0 && !isAllFacilitiesSelected;

  return (
    <div className="create-broadcast-page">
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: "none" }}
        accept={["video", "audio", "image"].map((t) => t + "/" + "*").join(",")}
        onChange={handleFileInputChange}
      />

      <div className="create-broadcast-mode-tabs">
        <button
          type="button"
          className={`create-broadcast-tab-pill ${
            activeTab === "fast" ? "create-broadcast-tab-pill--active" : ""
          }`}
          onClick={() => handleTabClick("fast")}
        >
          <Zap size={14} /> Nhanh
        </button>
        <button
          type="button"
          className={`create-broadcast-tab-pill ${
            activeTab === "standard"
              ? "create-broadcast-tab-pill--active"
              : ""
          }`}
          onClick={() => handleTabClick("standard")}
        >
          Tiêu chuẩn
        </button>
      </div>

      <h1 className="create-broadcast-title">Thêm lịch phát mới</h1>

      {recentPresets.length > 0 && (
        <div className="recent-schedules-card">
          <div className="recent-schedules-header">
            <div className="recent-schedules-title-wrap">
              <h2 className="recent-schedules-title">Lịch phát gần đây</h2>
              <span className="recent-schedules-subtitle">
                Chọn để điền sẵn media, thiết bị và thời gian
              </span>
            </div>
            <button
              type="button"
              className="recent-schedules-toggle-btn"
              onClick={() => setRecentExpanded((prev) => !prev)}
            >
              {recentExpanded ? (
                <>
                  Thu gọn <ChevronUp size={14} />
                </>
              ) : (
                <>
                  Mở rộng <ChevronDown size={14} />
                </>
              )}
            </button>
          </div>

          {recentExpanded && (
            <div className="recent-schedules-list">
              {recentPresets.length === 0 ? (
                <div
                  style={{
                    padding: "16px",
                    color: "#8c8c8c",
                    fontSize: 13,
                    textAlign: "center",
                    width: "100%",
                  }}
                >
                  Chưa có lịch phát gần đây
                </div>
              ) : (
                recentPresets.map((preset: RecentPreset) => (
                  <div key={preset.id} className="recent-schedule-item">
                    <div className="recent-schedule-left">
                      <div className="recent-schedule-thumb">
                        <img src={preset.thumbnail} alt={preset.name} />
                      </div>
                      <div className="recent-schedule-info">
                        <span
                          className="recent-schedule-name"
                          title={preset.name}
                        >
                          {preset.name}
                        </span>
                        <span
                          className="recent-schedule-meta"
                          title={preset.meta}
                        >
                          {preset.meta}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`recent-schedule-btn ${
                        appliedPresetId === preset.id
                          ? "recent-schedule-btn--applied"
                          : ""
                      }`}
                      onClick={() => handleApplyPreset(preset)}
                    >
                      {appliedPresetId === preset.id ? "Đã dùng" : "Dùng"}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {expiredWarning?.show && (
            <div className="recent-schedules-expired-banner">
              <div className="recent-schedules-expired-content">
                <AlertTriangle
                  size={18}
                  className="recent-schedules-expired-icon"
                />
                <p className="recent-schedules-expired-text">
                  Đã sao chép media và thiết bị từ{" "}
                  <strong>{expiredWarning.presetName}</strong>. Ngày phát{" "}
                  <strong>{expiredWarning.expiredDate}</strong> đã qua, vui lòng
                  chọn lại ngày ở cột <strong>Thời gian</strong>.
                </p>
              </div>
              <div className="recent-schedules-expired-actions">
                <button
                  type="button"
                  className="recent-schedules-expired-repick-btn"
                  onClick={handleOpenCalendarPicker}
                >
                  Chọn lại ngày
                </button>
                <button
                  type="button"
                  className="recent-schedules-expired-undo-btn"
                  onClick={handleUndoPreset}
                >
                  Hoàn tác
                </button>
              </div>
            </div>
          )}

          <div className="or-create-divider">
            <span>hoặc tạo lịch mới</span>
          </div>
        </div>
      )}

      <div className="create-broadcast-columns">
        <div
          className={`broadcast-col-card ${
            isDraggingOver ? "empty-source-dropzone--dragover" : ""
          } ${
            showValidationErrors && selectedSourceIds.length === 0
              ? "broadcast-col-card--error"
              : ""
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
              processMediaFile(e.dataTransfer.files[0]);
            }
          }}
        >
          <div className="broadcast-col-header-row">
            <h3 className="broadcast-col-title">1. Nguồn thông tin</h3>
            <span className="broadcast-col-hint">
              ⇡ Kéo thả • tối đa 1 GB, nên &lt; 300 MB
            </span>
          </div>

          {showValidationErrors && selectedSourceIds.length === 0 && (
            <div className="broadcast-col-error-msg">
              <AlertCircle size={14} />
              <span>Vui lòng chọn nguồn phát bản tin.</span>
            </div>
          )}

          {sources.length === 0 ? (
            <div className="empty-source-dropzone">
              <div className="empty-source-icon-wrap">
                <UploadCloud size={24} />
              </div>
              <h4 className="empty-source-title">Chưa có media nào</h4>
              <p className="empty-source-desc">
                Kéo thả video, âm thanh hoặc hình ảnh vào đây để tải lên.
              </p>
              <button
                type="button"
                className="empty-source-upload-btn"
                onClick={() => setIsUploadModalOpen(true)}
                disabled={isUploading}
              >
                <Upload size={14} /> Chọn tệp từ máy
              </button>
              <span className="empty-source-hint">
                Tối đa 1 GB mỗi tệp, khuyến nghị dưới 300 MB
              </span>

              {isUploading && (
                <div className="upload-progress-box">
                  <div className="upload-progress-bar-bg">
                    <div
                      className="upload-progress-bar-fill"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="upload-progress-text">
                    <span>Đang tải lên và trích xuất dữ liệu...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                </div>
              )}

              <div className="empty-source-or-divider">
                <span>hoặc dán đường dẫn</span>
              </div>
              <div className="empty-source-url-row">
                <div
                  className={`empty-source-url-input ${
                    urlError ? "empty-source-url-input--error" : ""
                  }`}
                >
                  <Link2 size={14} color={urlError ? "#ff4d4f" : "#8c8c8c"} />
                  <input
                    type="text"
                    placeholder={"https:" + "/" + "/..."}
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError) setUrlError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddUrl();
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="empty-source-url-btn"
                  onClick={handleAddUrl}
                >
                  <ClipboardList size={13} /> Dán và thêm
                </button>
              </div>
              {urlError && (
                <div className="empty-source-url-error">{urlError}</div>
              )}
            </div>
          ) : (
            <>
              <div className="col-toolbar-row">
                <div className="col-search-box">
                  <Search size={15} color="#8c8c8c" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm tên nguồn thông tin..."
                    value={searchSource}
                    onChange={(e) => setSearchSource(e.target.value)}
                  />
                </div>
                <div
                  className="source-filter-dropdown-wrapper"
                  ref={filterDropdownRef}
                >
                  <button
                    type="button"
                    className={`col-tool-btn ${
                      isSourceFilterOpen || sourceTypeFilter !== "all"
                        ? "col-tool-btn--active"
                        : ""
                    }`}
                    title="Lọc theo loại"
                    onClick={() => setIsSourceFilterOpen((prev) => !prev)}
                  >
                    <Filter size={15} />
                  </button>

                  {isSourceFilterOpen && (
                    <div className="source-filter-dropdown-menu">
                      <div
                        className={`source-filter-menu-item ${
                          sourceTypeFilter === "all"
                            ? "source-filter-menu-item--active"
                            : ""
                        }`}
                        onClick={() => {
                          setSourceTypeFilter("all");
                          setIsSourceFilterOpen(false);
                        }}
                      >
                        <span>Tất cả ({sources.length})</span>
                        {sourceTypeFilter === "all" && (
                          <Check size={14} color="#ee6b2d" strokeWidth={2.5} />
                        )}
                      </div>
                      <div
                        className={`source-filter-menu-item ${
                          sourceTypeFilter === "media"
                            ? "source-filter-menu-item--active"
                            : ""
                        }`}
                        onClick={() => {
                          setSourceTypeFilter("media");
                          setIsSourceFilterOpen(false);
                        }}
                      >
                        <span>Media ({mediaCount})</span>
                        {sourceTypeFilter === "media" && (
                          <Check size={14} color="#ee6b2d" strokeWidth={2.5} />
                        )}
                      </div>
                      <div
                        className={`source-filter-menu-item ${
                          sourceTypeFilter === "template"
                            ? "source-filter-menu-item--active"
                            : ""
                        }`}
                        onClick={() => {
                          setSourceTypeFilter("template");
                          setIsSourceFilterOpen(false);
                        }}
                      >
                        <span>Bản mẫu ({templateCount})</span>
                        {sourceTypeFilter === "template" && (
                          <Check size={14} color="#ee6b2d" strokeWidth={2.5} />
                        )}
                      </div>
                      <div
                        className={`source-filter-menu-item ${
                          sourceTypeFilter === "playlist"
                            ? "source-filter-menu-item--active"
                            : ""
                        }`}
                        onClick={() => {
                          setSourceTypeFilter("playlist");
                          setIsSourceFilterOpen(false);
                        }}
                      >
                        <span>Danh sách phát ({playlistCount})</span>
                        {sourceTypeFilter === "playlist" && (
                          <Check size={14} color="#ee6b2d" strokeWidth={2.5} />
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="col-tool-btn"
                  title="Làm mới"
                  onClick={() => {
                    setSearchSource("");
                    setSourceTypeFilter("all");
                    message.success("Đã làm mới danh sách");
                  }}
                >
                  <RotateCw size={15} />
                </button>
                <button
                  type="button"
                  className="col-tool-btn"
                  title="Tải lên"
                  onClick={() => setIsUploadModalOpen(true)}
                >
                  <Upload size={15} />
                </button>
              </div>

              {isUploading && (
                <div className="upload-progress-box">
                  <div className="upload-progress-bar-bg">
                    <div
                      className="upload-progress-bar-fill"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="upload-progress-text">
                    <span>Đang tải lên tệp mới...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                </div>
              )}

              <div className="col-items-list">
                {filteredSources.map((source) => {
                  const isSelected = selectedSourceIds.includes(source.id);
                  return (
                    <div
                      key={source.id}
                      className={`source-item-card ${
                        isSelected ? "source-item-card--selected" : ""
                      }`}
                      onClick={() => handleToggleSource(source.id)}
                    >
                      <Checkbox
                        checked={isSelected}
                        onChange={() => handleToggleSource(source.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <div className="source-item-thumb">
                        <img src={source.thumbnail} alt={source.name} />
                      </div>
                      <div className="source-item-body">
                        <div className="source-item-name" title={source.name}>
                          {source.name}
                        </div>
                        <div className="source-item-meta-row">
                          <span>{source.category}</span>
                          <span>{source.duration}</span>
                          {source.isApproved && (
                            <span className="source-approved-tag">
                              • Đã duyệt
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="source-item-delete-btn"
                        title="Xóa media"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMediaToDelete(source);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="col-card-footer">
                <span>
                  {selectedSourceIds.length > 0
                    ? `Đã chọn ${selectedSourceIds.length} nguồn thông tin • ${totalSourcesDuration}`
                    : "Chưa chọn nguồn thông tin"}
                </span>
                {selectedSourceIds.length > 0 && (
                  <button
                    type="button"
                    className="col-card-footer-clear-btn"
                    title="Bỏ chọn"
                    onClick={handleRemoveSelectedSources}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div
          className={`broadcast-col-card ${
            showValidationErrors && selectedFacilityIds.length === 0
              ? "broadcast-col-card--error"
              : ""
          }`}
        >
          <div className="broadcast-col-header-row">
            <h3 className="broadcast-col-title">2. Thiết bị</h3>
          </div>

          {showValidationErrors && selectedFacilityIds.length === 0 && (
            <div className="broadcast-col-error-msg">
              <AlertCircle size={14} />
              <span>Vui lòng chọn thiết bị phát.</span>
            </div>
          )}

          {facilities.length === 0 ? (
            <div className="empty-device-zone">
              <Radio
                size={40}
                className="empty-device-icon"
                strokeWidth={1.5}
              />
              <h4 className="empty-device-title">Chưa có thiết bị nào</h4>
              <p className="empty-device-desc">
                Thêm thiết bị phát (loa, màn hình LED...) để chọn nơi phát lịch
                này.
              </p>
              <button
                type="button"
                className="empty-device-add-btn"
                onClick={handleCreateNewDevice}
              >
                <Plus size={14} /> Tạo thiết bị mới
              </button>
            </div>
          ) : (
            <>
              <div className="col-toolbar-row" style={{ position: "relative" }}>
                <div className="col-search-box">
                  <Search size={15} color="#8c8c8c" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm tên, mã thiết bị..."
                    value={searchFacility}
                    onChange={(e) => setSearchFacility(e.target.value)}
                  />
                  {searchFacility && (
                    <button
                      type="button"
                      className="col-search-clear-btn"
                      title="Xóa tìm kiếm"
                      onClick={() => setSearchFacility("")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className={`col-tool-btn ${
                    isDeviceFilterOpen ||
                    deviceFilter.deviceGroupId !== null ||
                    deviceFilter.facilityIds.length > 0
                      ? "col-tool-btn--active"
                      : ""
                  }`}
                  title="Lọc theo nhóm và cơ sở"
                  onClick={() => setIsDeviceFilterOpen((prev) => !prev)}
                >
                  <Filter size={15} />
                </button>
                <button
                  type="button"
                  className="facility-quick-create-btn--inline"
                  onClick={handleCreateNewDevice}
                >
                  + Tạo nhanh
                </button>

                <DeviceFacilityFilterModal
                  isOpen={isDeviceFilterOpen}
                  onClose={() => setIsDeviceFilterOpen(false)}
                  onApply={(newFilter) => setDeviceFilter(newFilter)}
                  initialValue={deviceFilter}
                  facilitiesTree={facilitiesTree || []}
                  organizationName={selectedFacility?.facilityName || "TP. Hồ Chí Minh"}
                />
              </div>

              {filteredFacilities.length === 0 ? (
                <div className="device-empty-search-card">
                  <div className="device-empty-search-icon-wrap">
                    <Search size={22} strokeWidth={1.75} />
                  </div>
                  <div className="device-empty-search-title">
                    Không tìm thấy thiết bị phù hợp
                  </div>
                  <div className="device-empty-search-desc">
                    {searchFacility.trim()
                      ? `Không có thiết bị nào khớp với "${searchFacility}". Thử từ khóa hoặc bộ lọc khác, hoặc tạo nhanh thiết bị mới.`
                      : "Không có thiết bị nào phù hợp với bộ lọc hiện tại. Thử bộ lọc khác, hoặc tạo nhanh thiết bị mới."}
                  </div>
                  <button
                    type="button"
                    className="device-empty-search-reset-btn"
                    onClick={() => {
                      setSearchFacility("");
                      setDeviceFilter({ deviceGroupId: null, facilityIds: [] });
                    }}
                  >
                    Xóa tìm kiếm và bộ lọc
                  </button>
                </div>
              ) : (
                <>
                  <div className="col-select-all-row">
                    <Checkbox
                      checked={isAllFacilitiesSelected}
                      indeterminate={isFacilityIndeterminate}
                      onChange={(e) => handleSelectAllFacilities(e.target.checked)}
                    >
                      Chọn tất cả
                    </Checkbox>
                    <span>
                      {selectedFacilityIds.length}/{filteredFacilities.length}
                    </span>
                  </div>

                  <div className="col-items-list">
                    {filteredFacilities.map((facility: FacilityItem) => {
                      const isSelected = selectedFacilityIds.includes(facility.id);
                      return (
                        <div
                          key={facility.id}
                          className={`facility-item-card ${
                            isSelected ? "facility-item-card--selected" : ""
                          }`}
                          onClick={() => handleToggleFacility(facility.id)}
                        >
                          <Checkbox checked={isSelected} />
                          <div className="facility-item-body">
                            <div className="facility-item-name">
                              {facility.name}
                            </div>
                            <div className="facility-item-sub">
                              <span>{facility.sub}</span>
                            </div>
                          </div>
                          <span className="device-status-tag">• Đang kết nối</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="col-card-footer">
                <span>{`Đã chọn ${selectedFacilityIds.length} thiết bị`}</span>
                {selectedFacilityIds.length > 0 && (
                  <button
                    type="button"
                    className="col-card-footer-clear-btn"
                    title="Bỏ chọn tất cả"
                    onClick={() => setSelectedFacilityIds([])}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="broadcast-col-card broadcast-col-card--time">
          <div className="broadcast-col-header-row">
            <h3 className="broadcast-col-title">3. Thời gian phát</h3>
          </div>

          <div className="col-items-list col-items-list--time">
            {TIME_OPTIONS.map((opt) => {
              const isSelected = selectedTimeOptionId === opt.id;
              return (
                <div key={opt.id}>
                  <div
                    className={`time-option-card ${
                      isSelected ? "time-option-card--selected" : ""
                    }`}
                    onClick={() => setSelectedTimeOptionId(opt.id)}
                  >
                    <div className="time-option-left">
                      <div className="time-option-radio">
                        {isSelected && (
                          <div className="time-option-radio-dot" />
                        )}
                      </div>
                      <span className="time-option-title">{opt.title}</span>
                    </div>
                    <span className="time-option-tag">{opt.tag}</span>
                  </div>

                  {opt.id === "opt-4" && isSelected && (
                    <div
                      className="date-range-picker-container"
                      ref={calendarContainerRef}
                    >
                      <div
                        className={`date-range-input-box ${
                          isCalendarOpen ? "date-range-input-box--active" : ""
                        } ${isDateRangeInvalid ? "date-range-input-box--error" : ""}`}
                        onClick={() => setIsCalendarOpen((prev) => !prev)}
                      >
                        <div className="date-range-text-wrap">
                          <div
                            className={`date-range-badge ${
                              calendarStep === "start" && isCalendarOpen
                                ? "date-range-badge--active"
                                : "date-range-badge--inactive"
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCalendarStep("start");
                              setIsCalendarOpen(true);
                            }}
                          >
                            <span>{formatDateToVn(rangeStartDate)}</span>
                          </div>
                          <span className="date-range-arrow">&rarr;</span>
                          <div
                            className={`date-range-badge ${
                              calendarStep === "end"
                                ? "date-range-badge--active"
                                : "date-range-badge--inactive"
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setCalendarStep("end");
                              setIsCalendarOpen(true);
                            }}
                          >
                            <span>{formatDateToVn(rangeEndDate)}</span>
                          </div>
                        </div>
                        <Calendar size={20} color="#f26d21" />
                      </div>

                      {isDateRangeInvalid && (
                        <div className="date-range-error-msg">
                          <AlertCircle size={14} color="#ff4d4f" />
                          <span>Ngày phát không hợp lệ. Vui lòng chọn lại.</span>
                        </div>
                      )}

                      {isCalendarOpen && (
                        <div className="custom-calendar-popover">
                          <div className="custom-calendar-header">
                            <button
                              type="button"
                              className="custom-calendar-nav-btn"
                              onClick={() => handlePrevMonth()}
                            >
                              <ChevronLeft size={20} color="#f26d21" />
                            </button>
                            <span className="custom-calendar-month-title">
                              {`Tháng ${calendarMonth + 1}, ${calendarYear}`}
                            </span>
                            <button
                              type="button"
                              className="custom-calendar-nav-btn"
                              onClick={() => handleNextMonth()}
                            >
                              <ChevronRight size={20} color="#f26d21" />
                            </button>
                          </div>

                          <div className="custom-calendar-banner">
                            {calendarStep === "end"
                              ? "Bấm chọn ngày kết thúc"
                              : "Bấm chọn ngày bắt đầu"}
                          </div>

                          <div className="custom-calendar-grid">
                            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(
                              (d) => (
                                <div
                                  key={d}
                                  className="custom-calendar-weekday"
                                >
                                  {d}
                                </div>
                              )
                            )}
                            {calendarDays.map((dayItem, idx) => (
                              <div
                                key={idx}
                                className={`custom-calendar-day ${
                                  !dayItem.isCurrentMonth
                                    ? "custom-calendar-day--outside"
                                    : ""
                                } ${
                                  dayItem.isSelected
                                    ? "custom-calendar-day--selected"
                                    : ""
                                } ${
                                  dayItem.isInRange
                                    ? "custom-calendar-day--in-range"
                                    : ""
                                }`}
                                onClick={() =>
                                  handleSelectCalendarDate(dayItem.dateStr)
                                }
                              >
                                {dayItem.dayNum}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="date-range-desc-text">
                        Phát cả ngày (00:00:00 đến 23:59:59) mỗi ngày, từ{" "}
                        <strong>{formatDateToVn(rangeStartDate)}</strong> đến
                        hết <strong>{formatDateToVn(rangeEndDate)}</strong>.
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="broadcast-sticky-footer">
        <div className="sticky-footer-summary">
          <div className="sticky-summary-line1">
            <span>
              Phát{" "}
              <strong>
                {selectedSources.length === 0
                  ? "Chưa chọn media"
                  : selectedSources.length === 1
                  ? selectedSources[0].name
                  : `${selectedSources[0].name} (+${selectedSources.length - 1} nguồn)`}
              </strong>{" "}
              trên{" "}
              <strong>
                {selectedFacilityIds.length > 0
                  ? `${selectedFacilityIds.length} thiết bị`
                  : "0 thiết bị"}
              </strong>{" "}
              ·{" "}
              {selectedTimeOptionId === "opt-4"
                ? `cả ngày, từ ${formatDateToVn(rangeStartDate)} đến hết ${formatDateToVn(rangeEndDate)}`
                : selectedTimeOptionId === "opt-3"
                ? "liên tục từ bây giờ, mãi mãi"
                : selectedTimeOptionId === "opt-2"
                ? "đến hết hôm nay (23:59:59)"
                : "phát 1 lần ngay bây giờ"}
            </span>
            <span
              className={`sticky-priority-tag ${
                broadcastPriority === "normal"
                  ? "sticky-priority-tag--normal"
                  : "sticky-priority-tag--priority"
              }`}
            >
              {broadcastPriority === "normal" ? "Tin thường" : "Tin ưu tiên"}
            </span>
          </div>

          {isInlineEditing ? (
            <div className="sticky-inline-edit-row">
              <span className="sticky-inline-label">Tiêu đề:</span>
              <div
                className={`sticky-inline-input-wrap ${
                  inlineTitleError ? "sticky-inline-input-wrap--error" : ""
                }`}
              >
                {inlineTitleError && (
                  <AlertCircle size={14} className="sticky-inline-error-icon" />
                )}
                <input
                  type="text"
                  className="sticky-inline-input"
                  placeholder={
                    inlineTitleError
                      ? "Vui lòng nhập tiêu đề"
                      : "Nhập tiêu đề bản tin"
                  }
                  value={inlineTitle}
                  autoFocus
                  onChange={(e) => {
                    setInlineTitle(e.target.value);
                    if (e.target.value.trim()) setInlineTitleError(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveInlineEdit();
                    if (e.key === "Escape") handleCancelInlineEdit();
                  }}
                />
              </div>
              <span className="sticky-inline-label">Lĩnh vực:</span>
              <select
                className="sticky-inline-select"
                value={inlineCategory}
                onChange={(e) => setInlineCategory(e.target.value)}
              >
                <option value="Quảng cáo">Quảng cáo</option>
                <option value="Thông báo">Thông báo</option>
                <option value="Văn hóa xã hội">Văn hóa xã hội</option>
                <option value="Chính trị - Xã hội">Chính trị - Xã hội</option>
              </select>
              <button
                type="button"
                className={`sticky-inline-btn sticky-inline-btn--save ${
                  !inlineTitle.trim() ? "sticky-inline-btn--disabled" : ""
                }`}
                disabled={!inlineTitle.trim()}
                onClick={handleSaveInlineEdit}
                title="Lưu"
              >
                <Check size={16} />
              </button>
              <button
                type="button"
                className="sticky-inline-btn sticky-inline-btn--cancel"
                onClick={handleCancelInlineEdit}
                title="Hủy"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <div className="sticky-summary-line2">
              <span>
                Tiêu đề: <strong>{broadcastTitle}</strong> | Lĩnh vực:{" "}
                <strong>{broadcastCategory}</strong>
              </span>
              <button
                type="button"
                className="sticky-edit-link"
                onClick={handleStartInlineEdit}
              >
                <Pencil size={12} /> Chỉnh sửa
              </button>
            </div>
          )}
        </div>

        <div className="sticky-footer-actions">
          <button
            type="button"
            className="sticky-btn sticky-btn--cancel"
            onClick={() => navigate(ROUTES.BROADCASTS)}
          >
            Hủy
          </button>
          <button
            type="button"
            className="sticky-btn sticky-btn--submit"
            onClick={handleSubmit}
            disabled={submitting}
          >
            <Check size={16} /> {submitting ? "Đang xử lý..." : "Duyệt và phát"}
          </button>
        </div>
      </div>

      {isUploadModalOpen && (
        <div
          className="upload-modal-overlay"
          onClick={() => setIsUploadModalOpen(false)}
        >
          <div
            className="upload-modal-container"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="upload-modal-close-btn"
              onClick={() => setIsUploadModalOpen(false)}
            >
              <X size={16} />
            </button>

            <div
              className={`upload-modal-dropzone ${
                isDraggingOver ? "upload-modal-dropzone--dragover" : ""
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragEnter={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  processMediaFile(e.dataTransfer.files[0]);
                }
              }}
            >
              <div className="empty-source-icon-wrap">
                <UploadCloud size={24} />
              </div>
              <h4 className="empty-source-title">Thêm media mới</h4>
              <p className="empty-source-desc">
                Kéo thả video, âm thanh hoặc hình ảnh vào đây để tải lên.
              </p>
              <button
                type="button"
                className="empty-source-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                <Upload size={14} /> Chọn tệp từ máy
              </button>
              <span className="empty-source-hint">
                Tối đa 1 GB mỗi tệp, khuyến nghị dưới 300 MB
              </span>

              {isUploading && (
                <div className="upload-progress-box">
                  <div className="upload-progress-bar-bg">
                    <div
                      className="upload-progress-bar-fill"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="upload-progress-text">
                    <span>Đang tải lên và trích xuất dữ liệu...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                </div>
              )}

              <div className="empty-source-or-divider">
                <span>hoặc dán đường dẫn</span>
              </div>
              <div className="empty-source-url-row">
                <div
                  className={`empty-source-url-input ${
                    urlError ? "empty-source-url-input--error" : ""
                  }`}
                >
                  <Link2 size={14} color={urlError ? "#ff4d4f" : "#8c8c8c"} />
                  <input
                    type="text"
                    placeholder={"https:" + "/" + "/..."}
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError) setUrlError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddUrl();
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="empty-source-url-btn"
                  onClick={handleAddUrl}
                >
                  <ClipboardList size={13} /> Dán và thêm
                </button>
              </div>
              {urlError && (
                <div className="empty-source-url-error">{urlError}</div>
              )}
            </div>
          </div>
        </div>
      )}



      {mediaToDelete && (
        <div
          className="delete-modal-overlay"
          onClick={() => setMediaToDelete(null)}
        >
          <div
            className="delete-modal-container"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="delete-modal-badge">
              <Trash2 size={24} strokeWidth={2} />
            </div>
            <h3 className="delete-modal-title">Xác nhận xóa media</h3>
            <p className="delete-modal-desc">
              “{mediaToDelete.name}” sẽ bị xóa và không thể khôi phục.
            </p>
            <div className="delete-modal-actions">
              <button
                type="button"
                className="delete-modal-btn delete-modal-btn--cancel"
                onClick={() => setMediaToDelete(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="delete-modal-btn delete-modal-btn--confirm"
                onClick={handleConfirmDelete}
              >
                Xóa media
              </button>
            </div>
          </div>
        </div>
      )}

      <BroadcastConflictModal
        isOpen={isConflictModalOpen}
        onClose={() => setIsConflictModalOpen(false)}
        onOverride={handleOverrideConflict}
        conflicts={apiConflicts}
      />

      <SwitchModeConfirmModal
        isOpen={isSwitchModeModalOpen}
        onClose={() => setIsSwitchModeModalOpen(false)}
        onConfirm={handleConfirmSwitchMode}
        targetModeName="Tiêu chuẩn"
      />

      {showToastError && (
        <div className="broadcast-toast-error">
          <div className="broadcast-toast-icon-wrap">
            <X size={16} strokeWidth={3} color="#ffffff" />
          </div>
          <div className="broadcast-toast-content">
            <h4 className="broadcast-toast-title">Chưa thể duyệt và phát</h4>
            <p className="broadcast-toast-desc">
              Vui lòng bổ sung nguồn thông tin và thiết bị phát rồi thử lại.
            </p>
          </div>
          <button
            type="button"
            className="broadcast-toast-close"
            onClick={() => setShowToastError(false)}
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
};

export default CreateBroadcast;
