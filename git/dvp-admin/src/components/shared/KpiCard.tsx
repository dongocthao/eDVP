import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  trend?: string;
  className?: string;
}

/** Thẻ số liệu tổng quan dùng chung ở các màn hình thống kê. */
export function KpiCard({ icon, label, value, trend, className }: KpiCardProps) {
  const isPositiveTrend = typeof trend === "string" && trend.trim().startsWith("+");
  const isNegativeTrend = typeof trend === "string" && trend.trim().startsWith("-");

  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-lg border border-border-base bg-bg-panel p-5 shadow-sm",
        className
      )}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ocean-100 text-ocean-700">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base text-text-sub">{label}</p>
        <div className="flex items-baseline gap-2">
          <p className="text-3xl font-bold text-text-main">{value}</p>
          {trend && (
            <span
              className={cn(
                "text-sm font-medium",
                isPositiveTrend && "text-success",
                isNegativeTrend && "text-danger",
                !isPositiveTrend && !isNegativeTrend && "text-text-sub"
              )}
            >
              {trend}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
