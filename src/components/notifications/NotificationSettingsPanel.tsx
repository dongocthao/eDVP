import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { EVENT_TYPES, useNotificationSettings, useToggleNotificationSetting } from '@/hooks/useNotifications';
import type { NotifyEventType } from '@/types/database';

const EVENT_TYPE_LABEL: Record<NotifyEventType, string> = {
  doc_needs_approval: 'Chứng từ cần duyệt',
  sla_overdue: 'Quá hạn SLA',
  sla_upcoming: 'Sắp tới hạn SLA',
  approval_result: 'Kết quả phê duyệt',
  voyage_close_reminder: 'Nhắc đóng hồ sơ chuyến',
  system: 'Thông báo hệ thống',
};

interface Props {
  onClose: () => void;
}

/** [Spec_09 §2.3, §5 #6] 6 dòng khớp đúng notify_event_type — KHÁC notification.type */
export function NotificationSettingsPanel({ onClose }: Props) {
  const { data: settings, isLoading } = useNotificationSettings();
  const toggle = useToggleNotificationSetting();

  return (
    <div className="flex w-detailPanel shrink-0 flex-col border-l border-border-base bg-bg-panel">
      <div className="flex items-center justify-between border-b border-border-base px-4 py-3">
        <h3 className="text-lg font-semibold text-text-main">Cài đặt thông báo</h3>
        <Button size="icon" variant="ghost" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-4 scrollbar-thin">
        {isLoading || !settings ? (
          <div className="flex flex-col gap-3">
            {EVENT_TYPES.map((k) => (
              <Skeleton key={k} className="h-14 w-full" />
            ))}
          </div>
        ) : (
          <>
            <div className="mb-1 grid grid-cols-[1fr_auto_auto] items-center gap-3 px-1 text-sm font-medium text-text-sub">
              <span>Loại sự kiện</span>
              <span className="text-center">Trong app</span>
              <span className="text-center">Email</span>
            </div>
            {EVENT_TYPES.map((eventType) => {
              const row = settings[eventType];
              return (
                <div
                  key={eventType}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-md px-1 py-2.5 hover:bg-bg-strip"
                >
                  <span className="text-md text-text-main">{EVENT_TYPE_LABEL[eventType]}</span>
                  <Switch
                    checked={row.channel_in_app}
                    onCheckedChange={(v) => toggle.mutate({ eventType, channel: 'channel_in_app', value: v })}
                    className="mx-auto"
                  />
                  <Switch
                    checked={row.channel_email}
                    onCheckedChange={(v) => toggle.mutate({ eventType, channel: 'channel_email', value: v })}
                    className="mx-auto"
                  />
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
