import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * <KpiCard icon label value trend? />
 * Quy ước dùng chung 3 nhóm — props API cố định, không đổi.
 */
export interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  trend?: string;
  trendIsNegative?: boolean;
  className?: string;
}

export function KpiCard({
  icon,
  label,
  value,
  trend,
  trendIsNegative,
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border-base bg-white p-3",
        className
      )}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-ocean-100 text-ocean-700">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm text-text-sub">{label}</div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-semibold text-text-main">{value}</span>
          {trend && (
            <span
              className={cn(
                "text-sm font-medium",
                trendIsNegative ?? trend.trim().startsWith("-")
                  ? "text-danger"
                  : "text-success"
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
