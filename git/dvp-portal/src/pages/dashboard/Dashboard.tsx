import { useState, type ReactNode } from 'react';
import { AlertTriangle, ClipboardList, Files, HardDrive, ShieldCheck } from 'lucide-react';
import { KpiCard } from '@/components/shared/KpiCard';
import { FilterBar } from '@/components/dashboard/FilterBar';
import { ExportPanel } from '@/components/dashboard/ExportPanel';
import { VoyagesByMonthChart } from '@/components/dashboard/VoyagesByMonthChart';
import { DocumentStatusDonut } from '@/components/dashboard/DocumentStatusDonut';
import { TopVesselsTable } from '@/components/dashboard/TopVesselsTable';
import { UrgentVoyagesTable } from '@/components/dashboard/UrgentVoyagesTable';
import { useDashboardSummary, type DashboardFilters } from '@/hooks/useDashboardSummary';
import { formatBytes, formatNumber, formatTrend } from '@/lib/utils';

const DEFAULT_FILTERS: DashboardFilters = {
  year: new Date().getFullYear(),
  vesselId: null,
  operationType: null,
};

export default function DashboardPage() {
  const [filters, setFilters] = useState<DashboardFilters>(DEFAULT_FILTERS);
  const [exportOpen, setExportOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useDashboardSummary(filters);
  const kpis = data?.kpis;

  return (
    <div className="min-h-screen bg-bg-canvas">
      {/* Topbar */}
      <header className="flex h-topbar items-center justify-between bg-ocean-900 px-6 text-white">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck className="h-5 w-5 text-accentCyan" />
          Digital Voyage Portal
        </div>
        <div className="text-md text-ocean-100">Thống kê tổng hợp</div>
        <div className="flex items-center gap-2 text-md">
          <div className="flex h-7 w-7 items-center justify-center rounded-pill bg-ocean-700 text-sm font-semibold">
            BD
          </div>
          Ban Giám Đốc
        </div>
      </header>

      {/* Ribbon */}
      <div className="flex h-ribbon items-center gap-6 border-b border-border-base bg-bg-panel px-6">
        <RibbonGroup label="Điều hướng">
          <span className="text-md font-medium text-ocean-700">Dashboard</span>
        </RibbonGroup>
      </div>

      <main className="mx-auto flex max-w-[1400px] flex-col gap-5 px-6 py-6">
        <FilterBar filters={filters} onChange={setFilters} onExportClick={() => setExportOpen(true)} />

        {isError && (
          <div className="flex items-center justify-between rounded-lg border border-danger bg-danger-bg px-5 py-4 text-danger">
            <span>Không tải được dữ liệu Dashboard. Vui lòng thử lại.</span>
            <button onClick={() => refetch()} className="font-medium underline">
              Thử lại
            </button>
          </div>
        )}

        {/* 5 KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <KpiCard
            icon={<ClipboardList className="h-4 w-4" />}
            label={`Tổng số chuyến (${filters.year})`}
            value={isLoading ? '—' : formatNumber(kpis?.total_voyages ?? 0)}
            trend={formatTrend(kpis?.total_voyages_trend) ?? undefined}
          />
          <KpiCard
            icon={<Files className="h-4 w-4" />}
            label="Tổng chứng từ lưu trữ"
            value={isLoading ? '—' : formatNumber(kpis?.total_documents ?? 0)}
            trend={formatTrend(kpis?.total_documents_trend) ?? undefined}
          />
          <KpiCard
            icon={<ShieldCheck className="h-4 w-4" />}
            label="Hồ sơ đủ chứng từ bắt buộc"
            value={isLoading ? '—' : `${Math.round((kpis?.sufficient_ratio ?? 0) * 100)}%`}
          />
          <KpiCard
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Chứng từ quá hạn bổ sung"
            value={isLoading ? '—' : formatNumber(kpis?.overdue_documents ?? 0)}
            trend={formatTrend(kpis?.overdue_documents_trend) ?? undefined}
            trendIsNegative={(kpis?.overdue_documents_trend ?? 0) > 0}
          />
          <KpiCard
            icon={<HardDrive className="h-4 w-4" />}
            label="Dung lượng lưu trữ"
            value={isLoading ? '—' : formatBytes(kpis?.storage_bytes ?? 0)}
          />
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <VoyagesByMonthChart data={data?.monthly_voyages} isLoading={isLoading} />
          <DocumentStatusDonut data={data?.document_status_donut} isLoading={isLoading} />
        </div>

        {/* Tables */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TopVesselsTable data={data?.top_vessels} isLoading={isLoading} />
          <UrgentVoyagesTable data={data?.urgent_voyages} isLoading={isLoading} />
        </div>
      </main>

      <ExportPanel open={exportOpen} onOpenChange={setExportOpen} filters={filters} />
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
