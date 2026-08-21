import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * <StatusBadge status={string} />
 * Quy ước dùng chung 3 nhóm — props API cố định, không đổi.
 * Nhận 1 trong 5 giá trị: 'sufficient' | 'missing' | 'overdue' | 'pending' | 'not_applicable'
 */
export type StatusBadgeValue =
  | "sufficient"
  | "missing"
  | "overdue"
  | "pending"
  | "not_applicable";

const STATUS_MAP: Record<
  StatusBadgeValue,
  { label: string; tone: "success" | "warning" | "danger" | "info" | "neutral" }
> = {
  sufficient: { label: "Đủ", tone: "success" },
  missing: { label: "Thiếu", tone: "warning" },
  overdue: { label: "Quá hạn", tone: "danger" },
  pending: { label: "Chờ duyệt", tone: "info" },
  not_applicable: { label: "Không phát sinh", tone: "neutral" },
};

export interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const meta = STATUS_MAP[status as StatusBadgeValue] ?? {
    label: status,
    tone: "neutral" as const,
  };
  return (
    <Badge tone={meta.tone} className={cn(className)}>
      {meta.label}
    </Badge>
  );
}
