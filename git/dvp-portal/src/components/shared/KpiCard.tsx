import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  trend?: string;
  /** true nếu trend là chiều xấu (vd quá hạn tăng) -> tô màu danger thay vì success */
  trendIsNegative?: boolean;
  className?: string;
}

/**
 * <KpiCard icon label value trend? /> — quy ước dùng chung giữa 3 nhóm,
 * dùng ở mọi màn hình thống kê (Dashboard, có thể cả Screen 1).
 */
export function KpiCard({ icon, label, value, trend, trendIsNegative, className }: KpiCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border-base bg-bg-panel p-5 shadow-sm',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-md font-medium text-text-sub">{label}</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-ocean-100 text-ocean-700">
          {icon}
        </div>
      </div>
      <div className="text-4xl font-extrabold text-text-main">{value}</div>
      {trend && (
        <span className={cn('text-sm font-medium', trendIsNegative ? 'text-danger' : 'text-success')}>
          {trend}
        </span>
      )}
    </div>
  );
}
