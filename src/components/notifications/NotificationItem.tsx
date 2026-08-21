import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, EyeOff, ListTodo, Settings as SettingsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn, formatDateTimeVN } from '@/lib/utils';
import type { Notification, NotificationType } from '@/types/database';

const TYPE_CONFIG: Record<NotificationType, { icon: ReactNode; color: string; bg: string; actionLabel: string }> = {
  approval: {
    icon: <ClipboardCheck className="h-4 w-4" />,
    color: 'text-info',
    bg: 'bg-info-bg',
    actionLabel: 'Xem & duyệt',
  },
  sla: {
    icon: <AlertTriangle className="h-4 w-4" />,
    color: 'text-danger',
    bg: 'bg-danger-bg',
    actionLabel: 'Xem danh mục',
  },
  result: {
    icon: <CheckCircle2 className="h-4 w-4" />,
    color: 'text-success',
    bg: 'bg-success-bg',
    actionLabel: 'Xem chi tiết',
  },
  todo: {
    icon: <ListTodo className="h-4 w-4" />,
    color: 'text-warning',
    bg: 'bg-warning-bg',
    actionLabel: 'Xem danh mục',
  },
  system: {
    icon: <SettingsIcon className="h-4 w-4" />,
    color: 'text-neutral',
    bg: 'bg-neutral-bg',
    actionLabel: 'Xem chi tiết',
  },
};

interface Props {
  item: Notification;
  onOpen: (item: Notification) => void;
  onAction: (item: Notification) => void;
  onDismiss: (item: Notification) => void;
}

export function NotificationItem({ item, onOpen, onAction, onDismiss }: Props) {
  const cfg = TYPE_CONFIG[item.type];

  return (
    <div
      onClick={() => onOpen(item)}
      className={cn(
        'flex cursor-pointer gap-3 px-4 py-3 transition-colors hover:bg-ocean-100/40',
        !item.is_read && 'bg-ocean-100/20'
      )}
    >
      <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-pill', cfg.bg, cfg.color)}>
        {cfg.icon}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className={cn('text-md text-text-main', !item.is_read && 'font-semibold')}>{item.title}</p>
          {!item.is_read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-pill bg-ocean-700" />}
        </div>
        {item.description && <p className="mt-0.5 text-sm text-text-sub">{item.description}</p>}
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="text-sm text-text-sub">{formatDateTimeVN(item.created_at)}</span>
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <Button size="sm" variant="ghost" onClick={() => onAction(item)}>
              {cfg.actionLabel}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onDismiss(item)} title="Bỏ qua">
              <EyeOff className="h-3.5 w-3.5" />
              Bỏ qua
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
