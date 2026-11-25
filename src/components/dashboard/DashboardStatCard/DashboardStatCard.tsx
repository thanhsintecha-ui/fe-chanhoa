import { Card } from "antd";
import { CaretRightFilled } from "@ant-design/icons";

import type { DashboardStatCardProps } from "../dashboard.types";

import "./DashboardStatCard.css";

function DashboardStatCard({
  variant,
  icon: Icon,
  title,
  value,
  total,
  unit,
  subtitle,
  className = "",
  onClick,
}: DashboardStatCardProps) {
  return (
    <Card
      className={`stat-card stat-card--${variant} ${
        onClick ? "stat-card--clickable" : ""
      } ${className}`}
      variant="borderless"
      onClick={onClick}
      styles={{
        body: {
          padding: 0,
          height: "100%",
        },
      }}>
      <div className="stat-card__inner">
        {Icon && (
          <>
            <Icon className="stat-card__bg-icon" size={90} strokeWidth={1.25} />

            <span className="stat-card__badge">
              <Icon size={18} />
            </span>
          </>
        )}

        <div className="stat-card__body">
          <div className="stat-card__content">
            <div className="stat-card__value">
              {value}

              {total !== undefined && (
                <span className="stat-card__total">/{total}</span>
              )}

              {unit && <span className="stat-card__unit">{unit}</span>}
            </div>

            {subtitle && <div className="stat-card__subtitle">{subtitle}</div>}
          </div>
        </div>

        <div
          className={`stat-card__title ${
            onClick ? "stat-card__title--clickable" : ""
          }`}>
          <span className="stat-card__label">{title}</span>

          {onClick && (
            <CaretRightFilled className="stat-card__arrow" aria-hidden="true" />
          )}
        </div>
      </div>
    </Card>
  );
}

export default DashboardStatCard;
