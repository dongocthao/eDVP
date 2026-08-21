import { useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, FileSpreadsheet, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AuditCategorySidebar } from '@/components/audit/AuditCategorySidebar';
import { AuditFilterBar, type DateRangeValue } from '@/components/audit/AuditFilterBar';
import { AdvancedFilterPanel, type AdvancedFilters } from '@/components/audit/AdvancedFilterPanel';
import { AuditLogTable } from '@/components/audit/AuditLogTable';
import { AuditDetailPanel } from '@/components/audit/AuditDetailPanel';
import {
  exportAuditLogToExcel,
  PAGE_SIZE,
  useAuditLogQuery,
  useCanViewAuditLog,
  type AuditLogFilters,
} from '@/hooks/useAuditLog';
import type { AuditCategory, AuditLogRow, AuditVoyageOption } from '@/types/database';

function defaultDateRange(): DateRangeValue {
  const dateTo = new Date();
  const dateFrom = new Date();
  dateFrom.setDate(dateFrom.getDate() - 7);
  return { dateFrom, dateTo };
}

const EMPTY_ADVANCED: AdvancedFilters = { objectTypes: null, securityFlaggedOnly: false, ipAddress: null };

export default function AuditLogPage() {
  const { data: canView, isLoading: permissionLoading } = useCanViewAuditLog();

  const [category, setCategory] = useState<AuditCategory>('all');
  const [dateRange, setDateRange] = useState<DateRangeValue>(defaultDateRange());
  const [actorId, setActorId] = useState<string | null>(null);
  const [voyage, setVoyage] = useState<AuditVoyageOption | null>(null);
  const [advanced, setAdvanced] = useState<AdvancedFilters>(EMPTY_ADVANCED);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [selectedRow, setSelectedRow] = useState<AuditLogRow | null>(null);
  const [exportState, setExportState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const filters: AuditLogFilters = useMemo(
    () => ({
      dateFrom: dateRange.dateFrom,
      dateTo: dateRange.dateTo,
      actorId,
      voyageId: voyage?.id ?? null,
      category,
      objectTypes: advanced.objectTypes,
      securityFlaggedOnly: advanced.securityFlaggedOnly,
      ipAddress: advanced.ipAddress,
    }),
    [dateRange, actorId, voyage, category, advanced]
  );

  const { data, isLoading, isFetching } = useAuditLogQuery(filters, page);

  const advancedActiveCount =
    (advanced.objectTypes?.length ? 1 : 0) +
    (advanced.securityFlaggedOnly ? 1 : 0) +
    (advanced.ipAddress ? 1 : 0);

  function handleCategoryChange(next: AuditCategory) {
    setCategory(next);
    setPage(0);
    setSelectedRow(null);
  }

  function handleFilterChange<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(0);
      setSelectedRow(null);
    };
  }

  function handleResetFilters() {
    setDateRange(defaultDateRange());
    setActorId(null);
    setVoyage(null);
    setAdvanced(EMPTY_ADVANCED);
    setCategory('all');
    setPage(0);
    setSelectedRow(null);
  }

  async function handleExport() {
    setExportState('loading');
    setExportMessage(null);
    try {
      const { rowCount } = await exportAuditLogToExcel(filters);
      setExportState('idle');
      setExportMessage(`Đã xuất ${rowCount} dòng khớp bộ lọc hiện tại.`);
    } catch (err) {
      setExportState('error');
      setExportMessage(err instanceof Error ? err.message : 'Xuất Excel thất bại, vui lòng thử lại.');
    }
  }

  if (permissionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-canvas">
        <Skeleton className="h-10 w-64" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-bg-canvas text-center">
        <AlertTriangle className="h-10 w-10 text-warning" />
        <p className="text-lg font-semibold text-text-main">Bạn không có quyền xem Nhật ký hoạt động</p>
        <p className="max-w-md text-md text-text-sub">
          Màn hình này yêu cầu quyền "Xem" ở phân hệ Nhật ký hoạt động (module `audit`). Liên hệ Quản
          trị hệ thống nếu bạn cần quyền truy cập.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-canvas">
      <header className="flex h-topbar items-center justify-between bg-ocean-900 px-6 text-white">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-5 w-5 text-accentCyan" />
          Digital Voyage Portal
        </div>
        <div className="text-md text-ocean-100">Nhật ký hoạt động</div>
        <div className="flex items-center gap-2 text-md">
          <div className="flex h-7 w-7 items-center justify-center rounded-pill bg-ocean-700 text-sm font-semibold">
            QT
          </div>
          Quản trị hệ thống
        </div>
      </header>

      <div className="flex h-ribbon items-center gap-6 border-b border-border-base bg-bg-panel px-6">
        <RibbonGroup label="Dữ liệu">
          <Button size="sm" variant="ghost" onClick={handleExport} disabled={exportState === 'loading'}>
            {exportState === 'loading' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            Xuất Excel
          </Button>
        </RibbonGroup>
      </div>

      {exportMessage && (
        <div
          className={
            'px-6 py-2 text-md ' +
            (exportState === 'error' ? 'bg-danger-bg text-danger' : 'bg-info-bg text-info')
          }
        >
          {exportMessage}{' '}
          <button onClick={() => setExportMessage(null)} className="font-medium underline">
            Đóng
          </button>
        </div>
      )}

      <main className="mx-auto flex h-[calc(100vh-52px-58px)] max-w-[1500px]">
        <AuditCategorySidebar selected={category} onSelect={handleCategoryChange} />

        <div className="flex flex-1 flex-col overflow-hidden bg-bg-panel">
          <AuditFilterBar
            dateRange={dateRange}
            onDateRangeChange={handleFilterChange(setDateRange)}
            actorId={actorId}
            onActorIdChange={handleFilterChange(setActorId)}
            voyage={voyage}
            onVoyageChange={handleFilterChange(setVoyage)}
            onOpenAdvanced={() => setAdvancedOpen(true)}
            advancedActiveCount={advancedActiveCount}
            onResetFilters={handleResetFilters}
          />

          <AuditLogTable
            rows={data?.rows ?? []}
            isLoading={isLoading}
            totalCount={data?.total_count ?? 0}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            selectedId={selectedRow?.id ?? null}
            onSelectRow={setSelectedRow}
          />
          {isFetching && !isLoading && (
            <div className="border-t border-border-base px-4 py-1 text-sm text-text-sub">Đang cập nhật…</div>
          )}
        </div>

        <div className="w-detailPanel shrink-0 border-l border-border-base bg-bg-canvas">
          <AuditDetailPanel row={selectedRow} />
        </div>
      </main>

      <AdvancedFilterPanel
        open={advancedOpen}
        onOpenChange={setAdvancedOpen}
        value={advanced}
        onApply={(v) => {
          setAdvanced(v);
          setPage(0);
        }}
      />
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
