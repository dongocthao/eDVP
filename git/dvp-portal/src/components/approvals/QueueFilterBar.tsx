import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useDocumentGroupOptions } from '@/hooks/useApprovals';
import type { DocumentPriority } from '@/types/database';
import type { ApprovalQueueFilters } from '@/hooks/useApprovals';

const PRIORITY_LABEL: Record<DocumentPriority, string> = {
  urgent: 'Khẩn',
  normal: 'Bình thường',
};

interface Props {
  filters: ApprovalQueueFilters;
  onChange: (filters: ApprovalQueueFilters) => void;
}

export function QueueFilterBar({ filters, onChange }: Props) {
  const { data: groups } = useDocumentGroupOptions();

  return (
    <div className="flex items-center gap-2 border-b border-border-base bg-bg-strip px-3 py-2">
      <Select
        value={filters.groupId ?? 'all'}
        onValueChange={(v) => onChange({ ...filters, groupId: v === 'all' ? null : v })}
      >
        <SelectTrigger className="h-8 min-w-[140px] text-sm">
          <SelectValue placeholder="Tất cả nhóm" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tất cả nhóm</SelectItem>
          {groups?.map((g) => (
            <SelectItem key={g.id} value={g.id}>
              {g.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={filters.priority ?? 'all'}
        onValueChange={(v) =>
          onChange({ ...filters, priority: v === 'all' ? null : (v as DocumentPriority) })
        }
      >
        <SelectTrigger className="h-8 min-w-[130px] text-sm">
          <SelectValue placeholder="Tất cả ưu tiên" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Tất cả ưu tiên</SelectItem>
          {(Object.keys(PRIORITY_LABEL) as DocumentPriority[]).map((p) => (
            <SelectItem key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
