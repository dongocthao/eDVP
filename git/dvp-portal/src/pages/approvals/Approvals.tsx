import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, ShieldCheck, Sliders, Workflow } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { ApprovalQueueList } from '@/components/approvals/ApprovalQueueList';
import { QueueFilterBar } from '@/components/approvals/QueueFilterBar';
import { BulkActionBar } from '@/components/approvals/BulkActionBar';
import { ApprovalDetailPanel } from '@/components/approvals/ApprovalDetailPanel';
import { useApprovalQueue } from '@/hooks/useApprovals';
import type { ApprovalTab, ApprovalQueueFilters } from '@/hooks/useApprovals';
import type { ApprovalQueueItem } from '@/types/database';

export default function ApprovalsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<ApprovalTab>('mine');
  const [filters, setFilters] = useState<ApprovalQueueFilters>({ groupId: null, priority: null });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);

  const { data: items, isLoading } = useApprovalQueue(tab, filters);

  const checkedIdsArray = useMemo(() => Array.from(checkedIds), [checkedIds]);

  function handleTabChange(next: string) {
    setTab(next as ApprovalTab);
    setSelectedId(null);
    setCheckedIds(new Set());
  }

  function handleSelect(item: ApprovalQueueItem) {
    setSelectedId(item.approval_id);
  }

  function toggleChecked(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleDecided() {
    // Item vừa quyết định sẽ tự biến mất khỏi hàng đợi "Chờ tôi duyệt" nhờ
    // react-query invalidate — bỏ chọn để tránh panel phải trỏ vào id đã rời queue.
    setSelectedId(null);
  }

  function handleBulkDone(result: { succeededIds: string[]; failedIds: string[] }) {
    setCheckedIds(new Set());
    if (result.failedIds.length === 0) {
      setBulkMessage(`Đã duyệt thành công ${result.succeededIds.length} chứng từ.`);
    } else {
      setBulkMessage(
        `Duyệt thành công ${result.succeededIds.length}/${
          result.succeededIds.length + result.failedIds.length
        } chứng từ — ${result.failedIds.length} mục đã bị xử lý trước đó nên bị bỏ qua.`
      );
    }
    if (selectedId && result.succeededIds.includes(selectedId)) setSelectedId(null);
  }

  return (
    <div className="min-h-screen bg-bg-canvas">
      {/* Topbar */}
      <header className="flex h-topbar items-center justify-between bg-ocean-900 px-6 text-white">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-5 w-5 text-accentCyan" />
          Digital Voyage Portal
        </div>
        <div className="text-md text-ocean-100">Phê duyệt tài liệu</div>
        <div className="flex items-center gap-2 text-md">
          <div className="flex h-7 w-7 items-center justify-center rounded-pill bg-ocean-700 text-sm font-semibold">
            LD
          </div>
          Lãnh đạo bộ phận
        </div>
      </header>

      {/* Ribbon */}
      <div className="flex h-ribbon items-center gap-6 border-b border-border-base bg-bg-panel px-6">
        <RibbonGroup label="Màn hình">
          <ClipboardCheck className="h-4 w-4 text-ocean-700" />
          <span className="text-md font-medium text-ocean-700">Phê duyệt tài liệu</span>
        </RibbonGroup>
        <div className="h-8 w-px bg-border-base" />
        {/* [Spec_08 §5 #10, #11] điều hướng sang Screen 6 — thuộc nhóm khác, khai báo route trước */}
        <RibbonGroup label="Cấu hình">
          <Button variant="ghost" size="sm" onClick={() => navigate('/admin/document-catalog')}>
            <Sliders className="h-4 w-4" />
            Cấu hình SLA
          </Button>
          <Button variant="ghost" size="sm" onClick={() => navigate('/admin/permissions')}>
            <Workflow className="h-4 w-4" />
            Ma trận duyệt
          </Button>
        </RibbonGroup>
      </div>

      <main className="mx-auto flex h-[calc(100vh-52px-58px)] max-w-[1400px] gap-0 px-0">
        {/* Cột trái: hàng đợi */}
        <div className="flex w-[420px] shrink-0 flex-col border-r border-border-base bg-bg-panel">
          <Tabs value={tab} onValueChange={handleTabChange} className="flex flex-1 flex-col">
            <TabsList className="px-3 pt-2">
              <TabsTrigger value="mine">Chờ tôi duyệt</TabsTrigger>
              <TabsTrigger value="history">Lịch sử đã xử lý</TabsTrigger>
            </TabsList>

            <QueueFilterBar filters={filters} onChange={setFilters} />

            {bulkMessage && (
              <div className="flex items-start justify-between gap-2 bg-info-bg px-3 py-2 text-sm text-info">
                <span>{bulkMessage}</span>
                <button onClick={() => setBulkMessage(null)} className="font-medium underline">
                  Đóng
                </button>
              </div>
            )}

            <TabsContent value="mine" className="flex flex-1 flex-col overflow-hidden">
              <ApprovalQueueList
                tab="mine"
                items={items ?? []}
                isLoading={isLoading}
                selectedId={selectedId}
                onSelect={handleSelect}
                checkedIds={checkedIds}
                onToggleChecked={toggleChecked}
              />
              <BulkActionBar checkedIds={checkedIdsArray} onDone={handleBulkDone} />
            </TabsContent>

            <TabsContent value="history" className="flex flex-1 flex-col overflow-hidden">
              <ApprovalQueueList
                tab="history"
                items={items ?? []}
                isLoading={isLoading}
                selectedId={selectedId}
                onSelect={handleSelect}
                checkedIds={checkedIds}
                onToggleChecked={toggleChecked}
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Cột phải: chi tiết */}
        <div className="flex-1 overflow-hidden bg-bg-canvas">
          <ApprovalDetailPanel approvalId={selectedId} onDecided={handleDecided} />
        </div>
      </main>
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
