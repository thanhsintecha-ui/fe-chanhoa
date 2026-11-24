import React from "react";
import { Modal, Button, Descriptions } from "antd";
import { useNavigate } from "react-router-dom";
import { ExternalLink, X } from "lucide-react";

export interface ReportDetailField {
  label: string;
  value: string | number | React.ReactNode;
}

export interface ReportDetailModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  facilityName: string;
  details: ReportDetailField[];
  targetRoute?: string;
  targetRouteLabel?: string;
}

export const ReportDetailModal: React.FC<ReportDetailModalProps> = ({
  visible,
  onClose,
  title,
  facilityName,
  details,
  targetRoute,
  targetRouteLabel = "Đến trang quản lý",
}) => {
  const navigate = useNavigate();

  const handleNavigate = () => {
    onClose();
    if (targetRoute) {
      navigate(targetRoute);
    }
  };

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      title={
        <div style={{ fontSize: 18, fontWeight: 600, color: "#1D2939" }}>
          {title}
        </div>
      }
      width={560}
      footer={[
        <Button key="close" onClick={onClose} icon={<X size={16} />}>
          Đóng
        </Button>,
        targetRoute && (
          <Button
            key="navigate"
            type="primary"
            style={{ backgroundColor: "#F26D21", borderColor: "#F26D21" }}
            onClick={handleNavigate}
            icon={<ExternalLink size={16} />}
          >
            {targetRouteLabel}
          </Button>
        ),
      ]}
      centered
    >
      <div style={{ marginTop: 16 }}>
        <div
          style={{
            marginBottom: 16,
            padding: "10px 14px",
            backgroundColor: "#F9FAFB",
            borderRadius: 8,
            border: "1px solid #EAECF0",
          }}
        >
          <span style={{ color: "#667085", fontSize: 13 }}>Cơ sở báo cáo:</span>
          <div style={{ fontWeight: 600, fontSize: 15, color: "#1D2939", marginTop: 2 }}>
            {facilityName}
          </div>
        </div>

        <Descriptions
          bordered
          column={1}
          size="middle"
          labelStyle={{ width: "45%", fontWeight: 500, color: "#344054", backgroundColor: "#F8F9FA" }}
          contentStyle={{ color: "#1D2939", fontWeight: 500 }}
        >
          {details.map((field, idx) => (
            <Descriptions.Item key={idx} label={field.label}>
              {field.value}
            </Descriptions.Item>
          ))}
        </Descriptions>
      </div>
    </Modal>
  );
};

export default ReportDetailModal;

