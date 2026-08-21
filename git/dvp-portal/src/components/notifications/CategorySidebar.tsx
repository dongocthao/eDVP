import type { ReactNode } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Inbox,
  ListTodo,
  Settings as SettingsIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { NotificationCategory, NotificationCounts } from '@/types/database';

interface CategoryDef {
  key: NotificationCategory;
  label: string;
  icon: ReactNode;
}

const CATEGORIES: CategoryDef[] = [
  { key: 'all', label: 'Tất cả', icon: <Inbox className="h-4 w-4" /> },
  { key: 'unread', label: 'Chưa đọc', icon: <Bell className="h-4 w-4" /> },
  { key: 'approval', label: 'Chờ tôi duyệt', icon: <ClipboardCheck className="h-4 w-4" /> },
  { key: 'sla', label: 'Cảnh báo SLA', icon: <AlertTriangle className="h-4 w-4" /> },
  { key: 'result', label: 'Kết quả xử lý', icon: <CheckCircle2 className="h-4 w-4" /> },
  { key: 'todo', label: 'Nhắc việc', icon: <ListTodo className="h-4 w-4" /> },
  { key: 'system', label: 'Hệ thống', icon: <SettingsIcon className="h-4 w-4" /> },
];

interface Props {
  selected: NotificationCategory;
  onSelect: (category: NotificationCategory) => void;
  counts?: NotificationCounts;
}

export function CategorySidebar({ selected, onSelect, counts }: Props) {
  return (
    <nav className="flex w-[230px] shrink-0 flex-col gap-0.5 border-r border-border-base bg-bg-panel p-3">
      {CATEGORIES.map((cat) => {
        const count =
          cat.key === 'all'
            ? counts?.total
            : cat.key === 'unread'
              ? counts?.unread
              : counts?.by_type[cat.key]?.unread;
        return (
          <button
            key={cat.key}
            onClick={() => onSelect(cat.key)}
            className={cn(
              'flex items-center justify-between gap-2 rounded-md px-3 py-2 text-md font-medium text-text-main transition-colors hover:bg-bg-strip',
              selected === cat.key && 'bg-ocean-100 text-ocean-900'
            )}
          >
            <span className="flex items-center gap-2">
              {cat.icon}
              {cat.label}
            </span>
            {!!count && (
              <span
                className={cn(
                  'rounded-pill px-2 py-0.5 text-xs font-semibold',
                  selected === cat.key ? 'bg-ocean-700 text-white' : 'bg-bg-strip text-text-sub'
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
