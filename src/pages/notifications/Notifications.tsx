import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2, Settings as SettingsIcon, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { CategorySidebar } from '@/components/notifications/CategorySidebar';
import { NotificationList } from '@/components/notifications/NotificationList';
import { NotificationSettingsPanel } from '@/components/notifications/NotificationSettingsPanel';
import {
  useDeleteReadNotifications,
  useMarkAllRead,
  useMarkNotificationRead,
  useNotificationCounts,
  useNotificationList,
  useNotificationRealtimeSync,
} from '@/hooks/useNotifications';
import { resolveNotificationRoute, RelatedObjectNotFoundError } from '@/hooks/useNotificationNavigation';
import type { Notification, NotificationCategory } from '@/types/database';

export default function NotificationsPage() {
  const navigate = useNavigate();
  useNotificationRealtimeSync();
  const [category, setCategory] = useState<NotificationCategory>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // [Spec_09 §5 #8] "Bỏ qua" không xoá dữ liệu, chỉ ẩn khỏi view "Chưa đọc"/"Tất
  // cả" đang lọc — schema không có cột lưu trạng thái này nên xử lý session-only
  // ở client (mất khi tải lại trang); vẫn hiện lại nếu chọn đúng category gốc.
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());

  const { data: counts } = useNotificationCounts();
  const {
    data: pages,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useNotificationList(category);

  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllRead();
  const deleteRead = useDeleteReadNotifications();

  const items = useMemo(() => {
    const flat = (pages?.pages ?? []).flat();
    const hideDismissed = category === 'all' || category === 'unread';
    return hideDismissed ? flat.filter((n) => !dismissedIds.has(n.id)) : flat;
  }, [pages, category, dismissedIds]);

  function handleOpen(item: Notification) {
    if (!item.is_read) markRead.mutate(item.id);
  }

  async function handleAction(item: Notification) {
    if (!item.is_read) markRead.mutate(item.id);
    try {
      const route = await resolveNotificationRoute(item.related_object_type, item.related_object_id);
      navigate(route);
    } catch (err) {
      if (err instanceof RelatedObjectNotFoundError) {
        setErrorBanner(err.message);
      } else {
        setErrorBanner('Không thể mở nội dung này. Vui lòng thử lại.');
      }
    }
  }

  function handleDismiss(item: Notification) {
    if (!item.is_read) markRead.mutate(item.id);
    setDismissedIds((prev) => new Set(prev).add(item.id));
  }

  async function handleDeleteRead() {
    await deleteRead.mutateAsync();
    setDeleteConfirmOpen(false);
  }

  return (
    <div className="min-h-screen bg-bg-canvas">
      {/* Topbar */}
      <header className="flex h-topbar items-center justify-between bg-ocean-900 px-6 text-white">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-5 w-5 text-accentCyan" />
          Digital Voyage Portal
        </div>
        <div className="text-md text-ocean-100">Trung tâm thông báo</div>
        <div className="flex items-center gap-2 text-md">
          <div className="flex h-7 w-7 items-center justify-center rounded-pill bg-ocean-700 text-sm font-semibold">
            <Bell className="h-3.5 w-3.5" />
          </div>
        </div>
      </header>

      {/* Ribbon */}
      <div className="flex h-ribbon items-center gap-6 border-b border-border-base bg-bg-panel px-6">
        <RibbonGroup label="Xử lý">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending || !counts?.unread}
          >
            {markAllRead.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            Đánh dấu đã đọc
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDeleteConfirmOpen(true)}>
            <Trash2 className="h-4 w-4" />
            Xoá đã đọc
          </Button>
        </RibbonGroup>
        <div className="h-8 w-px bg-border-base" />
        <RibbonGroup label="Cài đặt">
          <Button
            size="sm"
            variant={settingsOpen ? 'secondary' : 'ghost'}
            onClick={() => setSettingsOpen((v) => !v)}
          >
            <SettingsIcon className="h-4 w-4" />
            Cài đặt thông báo
          </Button>
        </RibbonGroup>
      </div>

      <main className="flex h-[calc(100vh-52px-58px)] max-w-[1400px] mx-auto">
        <CategorySidebar selected={category} onSelect={setCategory} counts={counts} />

        <div className="flex flex-1 flex-col overflow-hidden bg-bg-panel">
          {errorBanner && (
            <div className="flex items-center justify-between bg-danger-bg px-4 py-2 text-md text-danger">
              <span>{errorBanner}</span>
              <button onClick={() => setErrorBanner(null)} className="font-medium underline">
                Đóng
              </button>
            </div>
          )}
          <NotificationList
            category={category}
            items={items}
            isLoading={isLoading}
            hasNextPage={!!hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onFetchNextPage={fetchNextPage}
            onOpen={handleOpen}
            onAction={handleAction}
            onDismiss={handleDismiss}
          />
        </div>

        {settingsOpen && <NotificationSettingsPanel onClose={() => setSettingsOpen(false)} />}
      </main>

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent widthClass="max-w-modalSm">
          <DialogHeader>
            <DialogTitle>Xoá thông báo đã đọc?</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-md text-text-main">
              Toàn bộ thông báo đã đọc sẽ bị xoá vĩnh viễn. Hành động này không thể hoàn tác.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleDeleteRead} disabled={deleteRead.isPending}>
              {deleteRead.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Xoá đã đọc
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RibbonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">{children}</div>
      <span className="text-xs text-text-sub">{label}</span>
    </div>
  );
}
