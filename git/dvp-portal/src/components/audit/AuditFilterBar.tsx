import { useState, type ReactNode } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuditUserOptions, useAuditVoyageOptions } from '@/hooks/useAuditLog';
import type { AuditVoyageOption } from '@/types/database';

export interface DateRangeValue {
  dateFrom: Date;
  dateTo: Date;
}

interface Props {
  dateRange: DateRangeValue;
  onDateRangeChange: (range: DateRangeValue) => void;
  actorId: string | null;
  onActorIdChange: (id: string | null) => void;
  voyage: AuditVoyageOption | null;
  onVoyageChange: (voyage: AuditVoyageOption | null) => void;
  onOpenAdvanced: () => void;
  advancedActiveCount: number;
  onResetFilters: () => void;
}

function toInputDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function AuditFilterBar({
  dateRange,
  onDateRangeChange,
  actorId,
  onActorIdChange,
  voyage,
  onVoyageChange,
  onOpenAdvanced,
  advancedActiveCount,
  onResetFilters,
}: Props) {
  const { data: users } = useAuditUserOptions(true);

  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-border-base bg-bg-strip px-4 py-3">
      <Field label="Từ ngày">
        <input
          type="date"
          value={toInputDate(dateRange.dateFrom)}
          onChange={(e) =>
            onDateRangeChange({ ...dateRange, dateFrom: new Date(e.target.value + 'T00:00:00') })
          }
          className="h-8 rounded-md border border-border-base bg-bg-panel px-2 text-md text-text-main outline-none focus:ring-2 focus:ring-ocean-500"
        />
      </Field>
      <Field label="Đến ngày">
        <input
          type="date"
          value={toInputDate(dateRange.dateTo)}
          onChange={(e) =>
            onDateRangeChange({ ...dateRange, dateTo: new Date(e.target.value + 'T23:59:59') })
          }
          className="h-8 rounded-md border border-border-base bg-bg-panel px-2 text-md text-text-main outline-none focus:ring-2 focus:ring-ocean-500"
        />
      </Field>

      <Field label="Người dùng">
        <Select value={actorId ?? 'all'} onValueChange={(v) => onActorIdChange(v === 'all' ? null : v)}>
          <SelectTrigger className="h-8 min-w-[170px] text-sm">
            <SelectValue placeholder="Tất cả người dùng" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả người dùng</SelectItem>
            {users?.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.full_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field label="Tàu / Chuyến">
        <VoyageCombobox value={voyage} onChange={onVoyageChange} />
      </Field>

      <Button variant="secondary" size="sm" onClick={onOpenAdvanced}>
        <SlidersHorizontal className="h-4 w-4" />
        Lọc nâng cao
        {advancedActiveCount > 0 && (
          <span className="rounded-pill bg-ocean-700 px-1.5 text-xs text-white">{advancedActiveCount}</span>
        )}
      </Button>

      <Button variant="ghost" size="sm" onClick={onResetFilters}>
        Xoá lọc
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium text-text-sub">{label}</span>
      {children}
    </div>
  );
}

function VoyageCombobox({
  value,
  onChange,
}: {
  value: AuditVoyageOption | null;
  onChange: (v: AuditVoyageOption | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const { data: options } = useAuditVoyageOptions(query, open);

  if (value) {
    return (
      <div className="flex h-8 items-center gap-1.5 rounded-md border border-border-base bg-bg-panel px-2 text-sm">
        <span className="font-medium text-text-main">
          {value.vessel_name} · {value.voyage_code}
        </span>
        <button onClick={() => onChange(null)} className="text-text-sub hover:text-danger">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Tìm mã chuyến / tên tàu…"
        className="h-8 w-[180px] rounded-md border border-border-base bg-bg-panel px-2 text-md text-text-main outline-none focus:ring-2 focus:ring-ocean-500"
      />
      {open && (
        <div className="absolute left-0 top-9 z-20 max-h-60 w-[240px] overflow-y-auto rounded-md border border-border-base bg-bg-panel shadow-lg">
          {options?.length === 0 && (
            <p className="px-3 py-2 text-sm text-text-sub">Không tìm thấy chuyến phù hợp</p>
          )}
          {options?.map((opt) => (
            <button
              key={opt.id}
              onMouseDown={() => {
                onChange(opt);
                setQuery('');
                setOpen(false);
              }}
              className="block w-full px-3 py-2 text-left text-sm text-text-main hover:bg-ocean-100"
            >
              {opt.vessel_name} · {opt.voyage_code}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
