import { AlertCircle, Clock } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatDateVN, formatSla } from '@/lib/utils';
import type { ApprovalQueueItem } from '@/types/database';
import type { ApprovalTab } from '@/hooks/useApprovals';

interface Props {
  tab: ApprovalTab;
  items: ApprovalQueueItem[];
  isLoading: boolean;
  selectedId: string | null;
  onSelect: (item: ApprovalQueueItem) => void;
  checkedIds: Set<string>;
  onToggleChecked: (id: string) => void;
}

export function ApprovalQueueList({
  tab,
  items,
  isLoading,
  selectedId,
  onSelect,
  checkedIds,
  onToggleChecked,
}: Props) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-center text-md text-text-sub">
        {tab === 'mine' ? 'Không có gì cần duyệt 🎉' : 'Chưa có mục nào đã xử lý'}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col divide-y divide-border-base overflow-y-auto scrollbar-thin">
      {items.map((item) => {
        const sla = formatSla(item.sla_due_at);
        const isSelected = item.approval_id === selectedId;
        return (
          <div
            key={item.approval_id}
            onClick={() => onSelect(item)}
            className={cn(
              'flex cursor-pointer gap-3 px-4 py-3 transition-colors hover:bg-ocean-100/40',
              isSelected && 'bg-ocean-100'
            )}
          >
            {tab === 'mine' && (
              <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={checkedIds.has(item.approval_id)}
                  onCheckedChange={() => onToggleChecked(item.approval_id)}
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-md font-semibold text-text-main">{item.document_type_name}</p>
                {item.priority === 'urgent' && (
                  <span className="shrink-0 rounded-pill bg-danger-bg px-2 py-0.5 text-xs font-medium text-danger">
                    Khẩn
                  </span>
                )}
              </div>
              <p className="truncate text-sm text-text-sub">
                {item.vessel_name} · {item.voyage_code} · {item.document_group_name}
              </p>
              <div className="mt-1.5 flex items-center justify-between text-sm text-text-sub">
                <span>{item.submitted_by_name ?? 'Không rõ'} · {formatDateVN(item.submitted_at)}</span>
                <span className="font-medium text-text-main">
                  {item.round}/{item.round_total} lần
                </span>
              </div>
              {sla && (
                <div
                  className={cn(
                    'mt-1.5 flex items-center gap-1 text-sm font-medium',
                    sla.isOverdue ? 'text-danger' : 'text-text-sub'
                  )}
                >
                  {sla.isOverdue ? <AlertCircle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                  {sla.text}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
