import React, { useState, useEffect, useMemo, useRef } from "react";
import { Search, ChevronDown, ChevronRight, Check } from "lucide-react";
import { deviceGroupApi, type DeviceGroupResponse } from "../../../../api/deviceGroupApi";
import type { Facility } from "../../../facilities/types/facility.types";
import "./DeviceFacilityFilterModal.css";

export interface DeviceFacilityFilterValue {
  deviceGroupId: string | null;
  facilityIds: string[];
}

export interface DeviceFacilityFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (filter: DeviceFacilityFilterValue) => void;
  initialValue?: DeviceFacilityFilterValue;
  facilitiesTree: Facility[];
  organizationName?: string;
}

export const DeviceFacilityFilterModal: React.FC<DeviceFacilityFilterModalProps> = ({
  isOpen,
  onClose,
  onApply,
  initialValue,
  facilitiesTree,
  organizationName = "TP. Hồ Chí Minh",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Nhóm thiết bị states
  const [deviceGroups, setDeviceGroups] = useState<DeviceGroupResponse[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(
    initialValue?.deviceGroupId || null
  );
  const [searchGroupText, setSearchGroupText] = useState<string>("");

  // Cơ sở states
  const [selectedFacilityIds, setSelectedFacilityIds] = useState<string[]>(
    initialValue?.facilityIds || []
  );
  const [searchFacilityText, setSearchFacilityText] = useState<string>("");
  const [expandedNodeIds, setExpandedNodeIds] = useState<string[]>([]);

  // Tải danh sách nhóm thiết bị từ API
  useEffect(() => {
    let isMounted = true;
    deviceGroupApi.getAll().then((res) => {
      if (!isMounted) return;
      if (res && res.length > 0) {
        setDeviceGroups(res);
      } else {
        // Fallback các nhóm mẫu theo thiết kế nếu API chưa seed dữ liệu
        setDeviceGroups([
          { id: "grp-1", groupName: "Phường Linh Trung", organizationId: "", facilityId: "", isActive: true, deviceCount: 2, createdAt: "" },
          { id: "grp-2", groupName: "Phường Linh Xuân", organizationId: "", facilityId: "", isActive: true, deviceCount: 1, createdAt: "" },
          { id: "grp-3", groupName: "Phường Bình Chiểu", organizationId: "", facilityId: "", isActive: true, deviceCount: 1, createdAt: "" },
          { id: "grp-4", groupName: "Phường Tam Bình", organizationId: "", facilityId: "", isActive: true, deviceCount: 0, createdAt: "" },
          { id: "grp-5", groupName: "Phường Tam Phú", organizationId: "", facilityId: "", isActive: true, deviceCount: 0, createdAt: "" },
          { id: "grp-6", groupName: "Phường Hiệp Bình Phước", organizationId: "", facilityId: "", isActive: true, deviceCount: 0, createdAt: "" },
        ]);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // Cập nhật giá trị khi mở popup
  useEffect(() => {
    if (isOpen) {
      setSelectedGroupId(initialValue?.deviceGroupId || null);
      setSelectedFacilityIds(initialValue?.facilityIds || []);
      // Mặc định mở rộng các node cấp 1
      if (facilitiesTree.length > 0) {
        const allIds: string[] = [];
        const collectIds = (nodes: Facility[]) => {
          nodes.forEach((n) => {
            allIds.push(n.id);
            if (n.children && n.children.length > 0) {
              collectIds(n.children);
            }
          });
        };
        collectIds(facilitiesTree);
        setExpandedNodeIds(allIds);
      }
    }
  }, [isOpen, initialValue, facilitiesTree]);

  // Click outside để đóng popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  // Lọc nhóm thiết bị theo từ khóa
  const filteredGroups = useMemo(() => {
    if (!searchGroupText.trim()) return deviceGroups;
    return deviceGroups.filter((g) =>
      g.groupName.toLowerCase().includes(searchGroupText.trim().toLowerCase())
    );
  }, [deviceGroups, searchGroupText]);

  // Toggle mở rộng node
  const handleToggleExpand = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedNodeIds((prev) =>
      prev.includes(nodeId)
        ? prev.filter((id) => id !== nodeId)
        : [...prev, nodeId]
    );
  };

  // Lấy tất cả ID của 1 node và con cháu
  const getAllDescendantIds = (node: Facility): string[] => {
    let ids = [node.id];
    if (node.children && node.children.length > 0) {
      node.children.forEach((c) => {
        ids = ids.concat(getAllDescendantIds(c));
      });
    }
    return ids;
  };

  // Toggle chọn cơ sở
  const handleToggleFacility = (node: Facility, isDirectOnly: boolean = false) => {
    if (isDirectOnly) {
      // Chỉ chọn node hiện tại
      setSelectedFacilityIds((prev) =>
        prev.includes(node.id)
          ? prev.filter((id) => id !== node.id)
          : [...prev, node.id]
      );
    } else {
      // Chọn node và tất cả con cháu
      const targetIds = getAllDescendantIds(node);
      const isAllSelected = targetIds.every((id) =>
        selectedFacilityIds.includes(id)
      );

      if (isAllSelected) {
        setSelectedFacilityIds((prev) =>
          prev.filter((id) => !targetIds.includes(id))
        );
      } else {
        setSelectedFacilityIds((prev) =>
          Array.from(new Set([...prev, ...targetIds]))
        );
      }
    }
  };

  // Chọn toàn bộ cây từ node gốc (thanh cam)
  const allTreeFacilityIds = useMemo(() => {
    let ids: string[] = [];
    const extract = (nodes: Facility[]) => {
      nodes.forEach((n) => {
        ids.push(n.id);
        if (n.children && n.children.length > 0) {
          extract(n.children);
        }
      });
    };
    extract(facilitiesTree);
    return ids;
  }, [facilitiesTree]);

  const isAllTreeSelected =
    allTreeFacilityIds.length > 0 &&
    allTreeFacilityIds.every((id) => selectedFacilityIds.includes(id));

  const handleToggleAllTree = () => {
    if (isAllTreeSelected) {
      setSelectedFacilityIds([]);
    } else {
      setSelectedFacilityIds(allTreeFacilityIds);
    }
  };

  // Xử lý Bỏ lọc
  const handleResetFilter = () => {
    setSelectedGroupId(null);
    setSelectedFacilityIds([]);
  };

  // Xử lý Áp dụng
  const handleApply = () => {
    onApply({
      deviceGroupId: selectedGroupId,
      facilityIds: selectedFacilityIds,
    });
    onClose();
  };

  if (!isOpen) return null;

  // Render đệ quy các node cơ sở
  const renderFacilityNode = (node: Facility, depth: number = 0) => {
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedNodeIds.includes(node.id);
    const targetIds = getAllDescendantIds(node);
    const isSelected = targetIds.every((id) =>
      selectedFacilityIds.includes(id)
    );
    const isIndeterminate =
      !isSelected && targetIds.some((id) => selectedFacilityIds.includes(id));
    const isDirectSelected = selectedFacilityIds.includes(node.id);

    // Kiểm tra search text: node hiện tại hoặc các node con có khớp từ khóa không
    const hasMatchingDescendant = (n: Facility): boolean => {
      if (
        n.facilityName
          .toLowerCase()
          .includes(searchFacilityText.trim().toLowerCase())
      ) {
        return true;
      }
      return !!n.children?.some(hasMatchingDescendant);
    };

    if (searchFacilityText.trim() && !hasMatchingDescendant(node)) {
      return null;
    }

    return (
      <div key={node.id} className="facility-tree-node">
        <div className="facility-tree-row" style={{ paddingLeft: `${depth * 16 + 8}px` }}>
          <input
            type="checkbox"
            checked={isSelected || isDirectSelected}
            ref={(input) => {
              if (input) input.indeterminate = isIndeterminate;
            }}
            onChange={() => handleToggleFacility(node, false)}
          />

          <span
            style={{ flex: 1, cursor: "pointer", fontWeight: hasChildren ? 500 : 400 }}
            onClick={() => handleToggleFacility(node, false)}
          >
            {node.facilityName}
          </span>

          {hasChildren && (
            <button
              type="button"
              className="facility-tree-row-expand-btn"
              onClick={(e) => handleToggleExpand(node.id, e)}
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          )}
        </div>

        {/* Tùy chọn "Chỉ [Tên]" cho node cha */}
        {hasChildren && isExpanded && (
          <div
            className="facility-tree-row"
            style={{ paddingLeft: `${(depth + 1) * 16 + 8}px`, color: "#595959", fontSize: "12px" }}
          >
            <input
              type="checkbox"
              checked={isDirectSelected}
              onChange={() => handleToggleFacility(node, true)}
            />
            <span
              style={{ cursor: "pointer" }}
              onClick={() => handleToggleFacility(node, true)}
            >
              Chỉ {node.facilityName}
            </span>
          </div>
        )}

        {/* Render con cháu nếu mở rộng */}
        {hasChildren && isExpanded && (
          <div className="facility-tree-children">
            {node.children!.map((child) => renderFacilityNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="device-facility-filter-popover" ref={containerRef}>
      <div className="device-facility-filter-body">
        {/* CỘT TRÁI: NHÓM THIẾT BỊ */}
        <div className="device-group-col">
          <div className="filter-col-title">Nhóm thiết bị</div>
          <div className="filter-search-input-wrap">
            <Search size={14} color="#8c8c8c" />
            <input
              type="text"
              placeholder="Tìm nhóm..."
              value={searchGroupText}
              onChange={(e) => setSearchGroupText(e.target.value)}
            />
          </div>

          <div className="device-group-list">
            <div
              className={`device-group-item ${
                selectedGroupId === null ? "device-group-item--active" : ""
              }`}
              onClick={() => setSelectedGroupId(null)}
            >
              <span>Tất cả nhóm</span>
              {selectedGroupId === null && (
                <Check size={14} color="#ee6b2d" strokeWidth={2.5} />
              )}
            </div>

            {filteredGroups.map((group) => {
              const isActive = selectedGroupId === group.id;
              return (
                <div
                  key={group.id}
                  className={`device-group-item ${
                    isActive ? "device-group-item--active" : ""
                  }`}
                  onClick={() => setSelectedGroupId(group.id)}
                >
                  <span title={group.groupName}>{group.groupName}</span>
                  {isActive && (
                    <Check size={14} color="#ee6b2d" strokeWidth={2.5} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* CỘT PHẢI: CƠ SỞ */}
        <div className="facility-tree-col">
          <div className="filter-col-title">Cơ sở</div>
          <div className="filter-search-input-wrap">
            <Search size={14} color="#8c8c8c" />
            <input
              type="text"
              placeholder="Tìm quận, phường, khu phố..."
              value={searchFacilityText}
              onChange={(e) => setSearchFacilityText(e.target.value)}
            />
          </div>

          <div className="facility-tree-scroll">
            {/* Thanh tiêu đề cam cấp cao nhất */}
            <div className="facility-top-header" onClick={handleToggleAllTree}>
              <div className="facility-top-header-left">
                <input
                  type="checkbox"
                  checked={isAllTreeSelected}
                  onChange={(e) => {
                    e.stopPropagation();
                    handleToggleAllTree();
                  }}
                />
                <span>{organizationName}</span>
              </div>
              <span className="facility-top-header-count">
                Đã chọn {selectedFacilityIds.length} cơ sở
              </span>
            </div>

            {/* Danh sách các cơ sở phân cấp */}
            {facilitiesTree.length > 0 ? (
              facilitiesTree.map((facility) => renderFacilityNode(facility, 0))
            ) : (
              <div style={{ padding: "16px", textAlign: "center", color: "#8c8c8c", fontSize: "12px" }}>
                Đang tải hoặc chưa có cây cơ sở...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="device-facility-filter-footer">
        <button
          type="button"
          className="filter-reset-btn"
          onClick={handleResetFilter}
        >
          Bỏ lọc
        </button>
        <button
          type="button"
          className="filter-apply-btn"
          onClick={handleApply}
        >
          Áp dụng
        </button>
      </div>
    </div>
  );
};

export default DeviceFacilityFilterModal;
