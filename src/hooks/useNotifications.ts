import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type {
  Notification,
  NotificationCategory,
  NotificationCounts,
  NotificationSetting,
  NotifyEventType,
} from '@/types/database';

const PAGE_SIZE = 20;

export const EVENT_TYPES: NotifyEventType[] = [
  'doc_needs_approval',
  'sla_overdue',
  'sla_upcoming',
  'approval_result',
  'voyage_close_reminder',
  'system',
];

export function useNotificationCounts() {
  return useQuery({
    queryKey: ['notification-counts'],
    queryFn: async (): Promise<NotificationCounts> => {
      const { data, error } = await supabase.rpc('fn_notification_counts');
      if (error) throw error;
      return data as unknown as NotificationCounts;
    },
    staleTime: 30_000,
  });
}

/** [Spec_09 §9] Đồng bộ nhiều tab qua Supabase Realtime cho notification của chính user. */
export function useNotificationRealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function subscribe() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      channel = supabase
        .channel(`notify.notification.${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'notify',
            table: 'notification',
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            queryClient.invalidateQueries({ queryKey: ['notification-list'] });
            queryClient.invalidateQueries({ queryKey: ['notification-counts'] });
          }
        )
        .subscribe();
    }

    subscribe();

    return () => {
      cancelled = true;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [queryClient]);
}

/** [Spec_09 §7] infinite scroll, load 20 item/lần */
export function useNotificationList(category: NotificationCategory) {
  return useInfiniteQuery({
    queryKey: ['notification-list', category],
    queryFn: async ({ pageParam }): Promise<Notification[]> => {
      let query = supabase
        .schema('notify')
        .from('notification')
        .select('id, user_id, type, title, description, related_object_type, related_object_id, is_read, created_at')
        .order('created_at', { ascending: false })
        .range(pageParam * PAGE_SIZE, pageParam * PAGE_SIZE + PAGE_SIZE - 1);

      if (category === 'unread') {
        query = query.eq('is_read', false);
      } else if (category !== 'all') {
        query = query.eq('type', category);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => (lastPage.length < PAGE_SIZE ? undefined : allPages.length),
  });
}

/** PATCH /api/notifications/:id/read (Spec_09 §5 #1, #7) */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .schema('notify')
        .from('notification')
        .update({ is_read: true })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-list'] });
      queryClient.invalidateQueries({ queryKey: ['notification-counts'] });
    },
  });
}

/** POST /api/notifications/mark-all-read (Spec_09 §5 #3) */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Chưa đăng nhập');
      const { error } = await supabase
        .schema('notify')
        .from('notification')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-list'] });
      queryClient.invalidateQueries({ queryKey: ['notification-counts'] });
    },
  });
}

/** DELETE /api/notifications/read (Spec_09 §5 #4) — cần patch RLS, xem notification_counts.sql */
export function useDeleteReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Chưa đăng nhập');
      const { error } = await supabase
        .schema('notify')
        .from('notification')
        .delete()
        .eq('user_id', user.id)
        .eq('is_read', true);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-list'] });
      queryClient.invalidateQueries({ queryKey: ['notification-counts'] });
    },
  });
}

/** GET /api/notification-settings — 6 event_type cố định, điền default nếu user chưa có dòng nào */
export function useNotificationSettings() {
  return useQuery({
    queryKey: ['notification-settings'],
    queryFn: async (): Promise<Record<NotifyEventType, NotificationSetting>> => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Chưa đăng nhập');

      const { data, error } = await supabase
        .schema('notify')
        .from('notification_setting')
        .select('user_id, event_type, channel_in_app, channel_email')
        .eq('user_id', user.id);
      if (error) throw error;

      const byType = new Map((data ?? []).map((row) => [row.event_type, row]));
      const result = {} as Record<NotifyEventType, NotificationSetting>;
      for (const eventType of EVENT_TYPES) {
        result[eventType] = byType.get(eventType) ?? {
          user_id: user.id,
          event_type: eventType,
          channel_in_app: true, // khớp DEFAULT TRUE ở schema khi user chưa từng đổi
          channel_email: true,
        };
      }
      return result;
    },
  });
}

interface ToggleSettingParams {
  eventType: NotifyEventType;
  channel: 'channel_in_app' | 'channel_email';
  value: boolean;
}

/** PATCH /api/notification-settings (Spec_09 §5 #6) — autosave ngay khi đổi */
export function useToggleNotificationSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ eventType, channel, value }: ToggleSettingParams) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Chưa đăng nhập');

      const { error } = await supabase
        .schema('notify')
        .from('notification_setting')
        .upsert(
          { user_id: user.id, event_type: eventType, [channel]: value },
          { onConflict: 'user_id,event_type' }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-settings'] });
    },
  });
}
