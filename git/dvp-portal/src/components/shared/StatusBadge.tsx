import { cn } from '@/lib/utils';
import type { DocumentStatus } from '@/types/database';

export interface StatusBadgeProps {
  status: DocumentStatus;
  className?: string;
}

const STATUS_CONFIG: Record<DocumentStatus, { label: string; text: string; bg: string }> = {
  sufficient: { label: 'Đủ', text: 'text-success', bg: 'bg-success-bg' },
  missing: { label: 'Thiếu', text: 'text-warning', bg: 'bg-warning-bg' },
  overdue: { label: 'Quá hạn', text: 'text-danger', bg: 'bg-danger-bg' },
  pending: { label: 'Chờ duyệt', text: 'text-info', bg: 'bg-info-bg' },
  not_applicable: { label: 'Không phát sinh', text: 'text-neutral', bg: 'bg-neutral-bg' },
};

/**
 * <StatusBadge status="sufficient" /> — quy ước dùng chung giữa 3 nhóm.
 * Nhận đúng 1 trong 5 giá trị docs.document_status.
 */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-pill px-3 py-1 text-sm font-medium whitespace-nowrap',
        cfg.bg,
        cfg.text,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
