import React, { useState, useMemo, useRef, useEffect } from "react";
import {
  X,
  AlertTriangle,
  Search,
  Info,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
} from "lucide-react";
import "./BroadcastConflictModal.css";

export interface ConflictItem {
  id: string;
  stt: number;
  title: string;
  facilityCreated: string;
  facilityBroadcast?: string;
  deviceBroadcast?: string;
  broadcastTime: string;
  repeatType: string;
  conflictTime: string;
  conflictDuration: string;
}

export interface BroadcastConflictModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOverride: (conflictIds: string[]) => void;
  conflicts?: ConflictItem[];
  viewMode?: "device" | "facility";
}

const DEFAULT_DEVICE_TAGS = [
  "Loa Linh Trung 01",
  "Loa Linh Trung 02",
  "Loa Khu phố 6 – Linh Trung",
  "Màn hình LED Linh Xuân",
  "Loa Bình Chiểu 01",
  "Loa Tam Bình 01",
  "Loa Linh Trung 03",
];

const DEFAULT_FACILITY_TAGS = [
  "Phường Linh Trung",
  "Phường Linh Xuân",
  "Phường Linh Chiểu",
  "Phường Bình Chiểu",
  "Phường Tam Bình",
];

const DEFAULT_CONFLICTS: ConflictItem[] = [
  {
    id: "cf-1",
    stt: 1,
    title: "Bản tin buổi sáng – Linh Trung",
    facilityCreated: "TP. Hồ Chí Minh",
    facilityBroadcast: "Phường Linh Trung, Phường Linh Xuân, Phường Linh Chiểu",
    deviceBroadcast: "Loa Linh Trung 01, Loa Lin...",
    broadcastTime: "03/11/2026 – 03/11/2026",
    repeatType: "Không lặp",
    conflictTime: "06:00 03/11/2026",
    conflictDuration: "Trùng 2h45p30s",
  },
  {
    id: "cf-2",
    stt: 2,
    title: "Thông báo lịch tiêm chủng",
    facilityCreated: "TP. Hồ Chí Minh",
    facilityBroadcast: "Phường Linh Trung, Phường Bình Chiểu",
    deviceBroadcast: "Loa Linh Trung 01, Loa Bin...",
    broadcastTime: "03/11/2026 – 03/11/2026",
    repeatType: "Lặp hằng ngày",
    conflictTime: "07:30 03/11/2026",
    conflictDuration: "Trùng 15p00s",
  },
  {
    id: "cf-3",
    stt: 3,
    title: "Nhạc hiệu phát thanh đầu giờ",
    facilityCreated: "TP. Thủ Đức",
    facilityBroadcast: "Phường Linh Xuân",
    deviceBroadcast: "Màn hình LED Linh Xuân",
    broadcastTime: "03/11/2026 – 03/11/2026",
    repeatType: "Lặp theo tháng vào các ngày",
    conflictTime: "06:00 03/11/2026",
    conflictDuration: "Trùng 1h00p00s",
  },
  {
    id: "cf-4",
    stt: 4,
    title: "Thông báo tạm ngưng cấp nước",
    facilityCreated: "TP. Thủ Đức",
    facilityBroadcast: "Phường Bình Chiểu, Phường Tam Bình",
    deviceBroadcast: "Loa Bình Chiểu 01, Loa Ta...",
    broadcastTime: "03/11/2026 – 03/11/2026",
    repeatType: "Lặp theo tuần vào các ngày",
    conflictTime: "09:15 03/11/2026",
    conflictDuration: "Trùng 30p00s",
  },
  {
    id: "cf-5",
    stt: 5,
    title: "Tuyên truyền phòng cháy chữa cháy",
    facilityCreated: "Phường Linh Trung",
    facilityBroadcast: "Phường Linh Trung",
    deviceBroadcast: "Loa Linh Trung 02",
    broadcastTime: "03/11/2026 – 03/11/2026",
    repeatType: "Không lặp",
    conflictTime: "10:00 03/11/2026",
    conflictDuration: "Trùng 2h00p00s",
  },
];

export const BroadcastConflictModal: React.FC<BroadcastConflictModalProps> = ({
  isOpen,
  onClose,
  onOverride,
  conflicts = DEFAULT_CONFLICTS,
  viewMode = "device",
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterTags, setFilterTags] = useState<string[]>(
    viewMode === "device" ? DEFAULT_DEVICE_TAGS : DEFAULT_FACILITY_TAGS
  );
  const [isFilterExpanded, setIsFilterExpanded] = useState<boolean>(false);
  const [selectedConflictDetail, setSelectedConflictDetail] =
    useState<ConflictItem | null>(null);
  const filterDropdownRef = useRef<HTMLDivElement>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Khi viewMode thay đổi, đồng bộ lại tag mặc định
  useEffect(() => {
    setFilterTags(
      viewMode === "device" ? DEFAULT_DEVICE_TAGS : DEFAULT_FACILITY_TAGS
    );
  }, [viewMode]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        filterDropdownRef.current &&
        !filterDropdownRef.current.contains(e.target as Node)
      ) {
        setIsFilterExpanded(false);
      }
    };
    if (isFilterExpanded) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isFilterExpanded]);

  const handleRemoveTag = (tagToRemove: string) => {
    setFilterTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const filteredConflicts = useMemo(() => {
    return conflicts.filter((item) => {
      const matchSearch =
        !searchTerm.trim() ||
        item.title.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        (item.deviceBroadcast &&
          item.deviceBroadcast
            .toLowerCase()
            .includes(searchTerm.toLowerCase().trim())) ||
        (item.facilityBroadcast &&
          item.facilityBroadcast
            .toLowerCase()
            .includes(searchTerm.toLowerCase().trim()));

      const targetField =
        viewMode === "device"
          ? item.deviceBroadcast || item.facilityBroadcast || ""
          : item.facilityBroadcast || item.deviceBroadcast || "";

      const matchFilter =
        filterTags.length === 0 ||
        filterTags.some((tag) =>
          targetField.toLowerCase().includes(tag.toLowerCase())
        );

      return matchSearch && matchFilter;
    });
  }, [conflicts, searchTerm, filterTags, viewMode]);

  const totalPages = Math.max(1, Math.ceil(filteredConflicts.length / pageSize));
  const currentItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredConflicts.slice(start, start + pageSize);
  }, [filteredConflicts, currentPage, pageSize]);

  // Số tag thu gọn hiển thị
  const collapsedTagCount = viewMode === "device" ? 2 : 3;

  if (!isOpen) return null;

  return (
    <div className="conflict-modal-overlay" onClick={onClose}>
      <div
        className="conflict-modal-container"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="conflict-modal-close-btn"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={20} />
        </button>

        <div className="conflict-modal-header">
          <h2 className="conflict-modal-title">
            Danh sách bản tin bị trùng lịch
          </h2>
          <div className="conflict-modal-alert">
            <AlertTriangle size={20} className="conflict-modal-alert-icon" />
            <p className="conflict-modal-alert-text">
              Lịch phát của bản tin trùng với{" "}
              <strong>{conflicts.length} bản tin</strong> bên dưới trên cùng thiết
              bị. Chọn <strong>Ghi đè</strong> để phát thay vào khung giờ trùng,
              hoặc hủy bản tin đang tạo.
            </p>
          </div>
        </div>

        <div className="conflict-modal-filters">
          <div
            className="conflict-filter-group conflict-filter-group--facility"
            ref={filterDropdownRef}
          >
            <label className="conflict-filter-label">
              {viewMode === "device" ? "Thiết bị phát" : "Cơ sở phát"}
            </label>
            <div
              className={`conflict-facility-tag-field ${
                isFilterExpanded ? "conflict-facility-tag-field--expanded" : ""
              }`}
              onClick={() => {
                if (!isFilterExpanded && filterTags.length > collapsedTagCount) {
                  setIsFilterExpanded(true);
                }
              }}
            >
              {filterTags.slice(0, collapsedTagCount).map((tag) => (
                <div key={tag} className="conflict-facility-tag">
                  <span>{tag}</span>
                  <button
                    type="button"
                    className="conflict-facility-tag-close"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveTag(tag);
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {filterTags.length > collapsedTagCount && (
                <span
                  className="conflict-facility-more-link"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFilterExpanded(true);
                  }}
                >
                  Xem thêm (+{filterTags.length - collapsedTagCount})
                </span>
              )}
            </div>

            {isFilterExpanded && (
              <div className="conflict-facility-expanded-box">
                <div className="conflict-facility-expanded-tags">
                  {filterTags.map((tag) => (
                    <div key={tag} className="conflict-facility-tag">
                      <span>{tag}</span>
                      <button
                        type="button"
                        className="conflict-facility-tag-close"
                        onClick={() => handleRemoveTag(tag)}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="conflict-facility-expanded-footer">
                  <p className="conflict-facility-count-text">
                    Đã chọn <strong>{filterTags.length}</strong>{" "}
                    {viewMode === "device" ? "thiết bị phát" : "cơ sở phát"}
                  </p>
                  <button
                    type="button"
                    className="conflict-facility-collapse-btn"
                    onClick={() => setIsFilterExpanded(false)}
                  >
                    <span>Thu gọn</span>
                    <ChevronUp size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="conflict-filter-group conflict-filter-group--search">
            <label className="conflict-filter-label">Tìm kiếm</label>
            <div className="conflict-search-input-wrap">
              <input
                type="text"
                className="conflict-search-input"
                placeholder="Nhập tên bản tin"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
              />
              <Search size={20} className="conflict-search-icon" />
            </div>
          </div>
        </div>

        <div className="conflict-table-wrapper">
          <div className="conflict-table-content">
            <div className="conflict-table-header">
              <div className="conflict-header-cell conflict-cell--stt">STT</div>
              <div className="conflict-header-cell conflict-cell--title">
                Bản tin
              </div>
              <div className="conflict-header-cell conflict-cell--creator">
                Cơ sở tạo
              </div>
              <div className="conflict-header-cell conflict-cell--facility">
                {viewMode === "device" ? "Thiết bị phát" : "Cơ sở phát"}
              </div>
              <div className="conflict-header-cell conflict-cell--time">
                Thời gian phát
              </div>
              <div className="conflict-header-cell conflict-cell--conflict-time">
                Lần trùng gần nhất
              </div>
              <div className="conflict-header-cell conflict-cell--action">
                Hành động
              </div>
            </div>

            {currentItems.map((item, idx) => (
              <div key={item.id} className="conflict-table-row">
                <div className="conflict-row-cell conflict-row-cell--stt">
                  {(currentPage - 1) * pageSize + idx + 1}
                </div>
                <div
                  className="conflict-row-cell conflict-row-cell--title"
                  title={item.title}
                >
                  {item.title}
                </div>
                <div
                  className="conflict-row-cell conflict-row-cell--creator"
                  title={item.facilityCreated}
                >
                  {item.facilityCreated}
                </div>
                <div
                  className="conflict-row-cell conflict-row-cell--facility"
                  title={item.deviceBroadcast || item.facilityBroadcast}
                >
                  {item.deviceBroadcast || item.facilityBroadcast}
                </div>
                <div className="conflict-row-cell conflict-row-cell--time">
                  <span>{item.broadcastTime}</span>
                  <span>{item.repeatType}</span>
                </div>
                <div className="conflict-row-cell conflict-row-cell--conflict-time">
                  <span className="conflict-time-point">{item.conflictTime}</span>
                  <span className="conflict-duration-badge">
                    {item.conflictDuration}
                  </span>
                </div>
                <div className="conflict-row-cell conflict-row-cell--action">
                  <button
                    type="button"
                    className="conflict-info-btn"
                    title="Xem chi tiết"
                    onClick={() => setSelectedConflictDetail(item)}
                  >
                    <Info size={20} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="conflict-pagination-bar">
            <div className="conflict-pagination-page-size">
              <span>Hiển thị</span>
              <div className="conflict-page-size-box">{pageSize}</div>
              <span>nội dung trong mỗi trang</span>
            </div>

            <div className="conflict-pagination-nav">
              <button
                type="button"
                className="conflict-page-btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className={`conflict-page-btn ${
                  currentPage === 1 ? "conflict-page-btn--active" : ""
                }`}
                onClick={() => setCurrentPage(1)}
              >
                1
              </button>
              <button
                type="button"
                className={`conflict-page-btn ${
                  currentPage === 2 ? "conflict-page-btn--active" : ""
                }`}
                onClick={() => setCurrentPage(2)}
              >
                2
              </button>
              <button
                type="button"
                className={`conflict-page-btn ${
                  currentPage === 3 ? "conflict-page-btn--active" : ""
                }`}
                onClick={() => setCurrentPage(3)}
              >
                3
              </button>
              <button
                type="button"
                className={`conflict-page-btn ${
                  currentPage === 4 ? "conflict-page-btn--active" : ""
                }`}
                onClick={() => setCurrentPage(4)}
              >
                4
              </button>
              <button
                type="button"
                className={`conflict-page-btn ${
                  currentPage === 5 ? "conflict-page-btn--active" : ""
                }`}
                onClick={() => setCurrentPage(5)}
              >
                5
              </button>
              <span className="conflict-pagination-ellipsis">...</span>
              <button
                type="button"
                className={`conflict-page-btn ${
                  currentPage === 10 ? "conflict-page-btn--active" : ""
                }`}
                onClick={() => setCurrentPage(10)}
              >
                10
              </button>
              <button
                type="button"
                className="conflict-page-btn"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="conflict-modal-footer">
          <div className="conflict-modal-actions">
            <button
              type="button"
              className="conflict-modal-back-btn"
              onClick={onClose}
            >
              Trở về
            </button>
            <button
              type="button"
              className="conflict-modal-override-btn"
              onClick={() => onOverride(conflicts.map((c) => c.id))}
            >
              Ghi đè {conflicts.length} bản tin
            </button>
          </div>
        </div>
      </div>

      {/* Mini Modal chi tiết bản tin khi bấm nút Info (i) */}
      {selectedConflictDetail && (
        <div
          className="conflict-detail-overlay"
          onClick={() => setSelectedConflictDetail(null)}
        >
          <div
            className="conflict-detail-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="conflict-detail-header">
              <h3 className="conflict-detail-title">Chi tiết bản tin bị trùng</h3>
              <button
                type="button"
                className="conflict-detail-close-btn"
                onClick={() => setSelectedConflictDetail(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="conflict-detail-body">
              <div className="conflict-detail-row">
                <span className="conflict-detail-label">Tên bản tin:</span>
                <span className="conflict-detail-val font-bold text-orange">
                  {selectedConflictDetail.title}
                </span>
              </div>
              <div className="conflict-detail-row">
                <span className="conflict-detail-label">Cơ sở tạo:</span>
                <span className="conflict-detail-val">
                  {selectedConflictDetail.facilityCreated}
                </span>
              </div>
              <div className="conflict-detail-row">
                <span className="conflict-detail-label">
                  {viewMode === "device" ? "Thiết bị phát:" : "Cơ sở phát:"}
                </span>
                <span className="conflict-detail-val">
                  {selectedConflictDetail.deviceBroadcast ||
                    selectedConflictDetail.facilityBroadcast}
                </span>
              </div>
              <div className="conflict-detail-row">
                <span className="conflict-detail-label">Thời gian phát:</span>
                <span className="conflict-detail-val">
                  {selectedConflictDetail.broadcastTime} ({selectedConflictDetail.repeatType})
                </span>
              </div>
              <div className="conflict-detail-row">
                <span className="conflict-detail-label">Lần trùng gần nhất:</span>
                <span className="conflict-detail-val">
                  {selectedConflictDetail.conflictTime}
                </span>
              </div>
              <div className="conflict-detail-row">
                <span className="conflict-detail-label">Thời lượng trùng:</span>
                <span className="conflict-detail-val font-semibold text-danger">
                  {selectedConflictDetail.conflictDuration}
                </span>
              </div>
            </div>
            <div className="conflict-detail-footer">
              <button
                type="button"
                className="conflict-modal-back-btn"
                style={{ height: 36, width: 100, fontSize: 14 }}
                onClick={() => setSelectedConflictDetail(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BroadcastConflictModal;
