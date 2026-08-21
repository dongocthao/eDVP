import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Quy ước dùng chung toàn hệ thống (khớp giữa 3 nhóm code song song):
// sufficient -> success/"Đủ" | missing -> warning/"Thiếu" | overdue -> danger/"Quá hạn"
// pending -> info/"Chờ duyệt" | not_applicable -> neutral/"Không phát sinh"
export type DocumentStatus =
  | "sufficient"
  | "missing"
  | "overdue"
  | "pending"
  | "not_applicable";

const STATUS_CONFIG: Record<
  DocumentStatus,
  { label: string; variant: "success" | "warning" | "danger" | "info" | "neutral" }
> = {
  sufficient: { label: "Đủ", variant: "success" },
  missing: { label: "Thiếu", variant: "warning" },
  overdue: { label: "Quá hạn", variant: "danger" },
  pending: { label: "Chờ duyệt", variant: "info" },
  not_applicable: { label: "Không phát sinh", variant: "neutral" },
};

export interface StatusBadgeProps {
  status: DocumentStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  if (!config) return null;
  return (
    <Badge variant={config.variant} className={cn("font-medium", className)}>
      {config.label}
    </Badge>
  );
}
