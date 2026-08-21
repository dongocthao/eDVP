import type { ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useVesselOptions } from '@/hooks/useDashboardSummary';
import type { VesselOperationType } from '@/types/database';
import type { DashboardFilters } from '@/hooks/useDashboardSummary';

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i);

const OPERATION_TYPE_LABEL: Record<VesselOperationType, string> = {
  voyage: 'Chuyến (Voyage)',
  time_charter: 'Cho thuê định hạn (Time charter)',
  bareboat: 'Cho thuê tàu trần (Bareboat)',
};

interface FilterBarProps {
  filters: DashboardFilters;
  onChange: (filters: DashboardFilters) => void;
  onExportClick: () => void;
}

export function FilterBar({ filters, onChange, onExportClick }: FilterBarProps) {
  const { data: vessels } = useVesselOptions();

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-base bg-bg-panel px-5 py-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <FilterField label="Năm">
          <Select
            value={String(filters.year)}
            onValueChange={(v) => onChange({ ...filters, year: Number(v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {YEAR_OPTIONS.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="Đội tàu">
          <Select
            value={filters.vesselId ?? 'all'}
            onValueChange={(v) => onChange({ ...filters, vesselId: v === 'all' ? null : v })}
          >
            <SelectTrigger className="min-w-[180px]">
              <SelectValue placeholder="Toàn bộ đội tàu" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toàn bộ đội tàu</SelectItem>
              {vessels?.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="Loại hình">
          <Select
            value={filters.operationType ?? 'all'}
            onValueChange={(v) =>
              onChange({ ...filters, operationType: v === 'all' ? null : (v as VesselOperationType) })
            }
          >
            <SelectTrigger className="min-w-[200px]">
              <SelectValue placeholder="Tất cả loại hình" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả loại hình</SelectItem>
              {(Object.keys(OPERATION_TYPE_LABEL) as VesselOperationType[]).map((k) => (
                <SelectItem key={k} value={k}>
                  {OPERATION_TYPE_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="Khoảng thời gian">
          {/* [Spec_05 §7 Edge case] Mockup chỉ có placeholder text, chưa thiết kế
             UI date-range thật — để "Năm nay" cố định + option "Tuỳ chọn" disabled
             kèm ghi chú, tránh code hành vi chưa được xác nhận. */}
          <Select value="this_year" disabled>
            <SelectTrigger className="min-w-[150px]">
              <SelectValue placeholder="Năm nay" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="this_year">Năm nay</SelectItem>
              <SelectItem value="custom">Tuỳ chọn (chưa hỗ trợ)</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </div>

      <Button onClick={onExportClick} variant="secondary">
        <Download className="h-4 w-4" />
        Xuất báo cáo
      </Button>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium text-text-sub">{label}</span>
      {children}
    </div>
  );
}
