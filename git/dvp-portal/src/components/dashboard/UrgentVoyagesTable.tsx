import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTable } from '@/components/shared/DataTable';
import { cn, formatDateVN } from '@/lib/utils';
import type { DashboardSummary } from '@/types/database';

type UrgentVoyageRow = DashboardSummary['urgent_voyages'][number];

const PRIORITY_LABEL: Record<UrgentVoyageRow['priority_level'], { text: string; cls: string }> = {
  high: { text: 'Cao', cls: 'bg-danger-bg text-danger' },
  medium: { text: 'Trung bình', cls: 'bg-warning-bg text-warning' },
  low: { text: 'Thấp', cls: 'bg-neutral-bg text-neutral' },
};

const columns: ColumnDef<UrgentVoyageRow>[] = [
  { accessorKey: 'voyage_code', header: 'Chuyến' },
  { accessorKey: 'vessel_name', header: 'Tàu' },
  {
    accessorKey: 'end_date',
    header: 'Ngày kết thúc',
    cell: (ctx) => formatDateVN(ctx.getValue<string>()),
  },
  { accessorKey: 'days_remaining', header: 'Còn (ngày)' },
  { accessorKey: 'missing_count', header: 'Chứng từ thiếu' },
  {
    accessorKey: 'priority_level',
    header: 'Mức độ ưu tiên',
    cell: (ctx) => {
      const level = ctx.getValue<UrgentVoyageRow['priority_level']>();
      const cfg = PRIORITY_LABEL[level];
      return (
        <span className={cn('inline-flex rounded-pill px-3 py-1 text-sm font-medium', cfg.cls)}>
          {cfg.text}
        </span>
      );
    },
  },
];

interface Props {
  data?: DashboardSummary['urgent_voyages'];
  isLoading: boolean;
}

export function UrgentVoyagesTable({ data, isLoading }: Props) {
  const navigate = useNavigate();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chuyến cần xử lý gấp</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[220px] w-full" />
        ) : (
          <DataTable
            columns={columns}
            data={data ?? []}
            onRowClick={(row) => navigate(`/voyages/${row.voyage_id}/documents`)}
            emptyMessage="Không có chuyến nào cần xử lý gấp trong bộ lọc hiện tại"
          />
        )}
      </CardContent>
    </Card>
  );
}
