import { Loader2 } from 'lucide-react';
import { NotificationItem } from '@/components/notifications/NotificationItem';
import { Skeleton } from '@/components/ui/skeleton';
import { useInfiniteScrollSentinel } from '@/hooks/useInfiniteScrollSentinel';
import { groupNotificationsByDay } from '@/lib/utils';
import type { Notification, NotificationCategory } from '@/types/database';

interface Props {
  category: NotificationCategory;
  items: Notification[];
  isLoading: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
  onOpen: (item: Notification) => void;
  onAction: (item: Notification) => void;
  onDismiss: (item: Notification) => void;
}

export function NotificationList({
  category,
  items,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
  onOpen,
  onAction,
  onDismiss,
}: Props) {
  const sentinelRef = useInfiniteScrollSentinel(onFetchNextPage, hasNextPage && !isFetchingNextPage);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 p-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-10 text-center text-md text-text-sub">
        {category === 'unread' ? 'Không có thông báo chưa đọc' : 'Không có thông báo nào'}
      </div>
    );
  }

  const groups = groupNotificationsByDay(items);

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      {groups.map((group) => (
        <div key={group.label}>
          <div className="sticky top-0 bg-bg-strip px-4 py-1.5 text-sm font-semibold text-text-sub">
            {group.label}
          </div>
          <div className="divide-y divide-border-base">
            {group.items.map((item) => (
              <NotificationItem
                key={item.id}
                item={item}
                onOpen={onOpen}
                onAction={onAction}
                onDismiss={onDismiss}
              />
            ))}
          </div>
        </div>
      ))}

      <div ref={sentinelRef} className="flex items-center justify-center py-4">
        {isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin text-text-sub" />}
        {!hasNextPage && <span className="text-sm text-text-sub">Đã hết thông báo</span>}
      </div>
    </div>
  );
}
