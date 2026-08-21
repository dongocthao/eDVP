import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTable } from '@/components/shared/DataTable';
import { fetchLatestOpenVoyageForVessel } from '@/hooks/useDashboardSummary';
import type { DashboardSummary } from '@/types/database';

type TopVesselRow = DashboardSummary['top_vessels'][number];

const columns: ColumnDef<TopVesselRow>[] = [
  { accessorKey: 'vessel_name', header: 'Tàu' },
  {
    accessorKey: 'missing_overdue_count',
    header: 'Số chứng từ thiếu/quá hạn',
    cell: (ctx) => (
      <span className="font-semibold text-danger">{ctx.getValue<number>()}</span>
    ),
  },
];

interface Props {
  data?: DashboardSummary['top_vessels'];
  isLoading: boolean;
}

export function TopVesselsTable({ data, isLoading }: Props) {
  const navigate = useNavigate();
  const [navigatingId, setNavigatingId] = useState<string | null>(null);
  const [navigationMessage, setNavigationMessage] = useState<string | null>(null);

  async function handleRowClick(row: TopVesselRow) {
    setNavigatingId(row.vessel_id);
    setNavigationMessage(null);
    try {
      // [Workaround Task 5] Route /vessels/:vesselId/voyages chưa có màn thật,
      // nên mở thẳng voyage đang open gần nhất của tàu và không điều hướng qua route trung gian.
      const voyageId = await fetchLatestOpenVoyageForVessel(row.vessel_id);
      if (voyageId) {
        navigate(`/voyages/${voyageId}/documents`);
      } else {
        setNavigationMessage(`Tàu ${row.vessel_name} chưa có chuyến đang mở để điều hướng.`);
      }
    } catch {
      setNavigationMessage('Không mở được chuyến gần nhất của tàu này. Vui lòng thử lại.');
    } finally {
      setNavigatingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top tàu có nhiều chứng từ thiếu/quá hạn nhất</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[220px] w-full" />
        ) : (
          <DataTable
            columns={columns}
            data={data ?? []}
            onRowClick={handleRowClick}
            emptyMessage="Không có tàu nào thiếu chứng từ trong bộ lọc hiện tại"
          />
        )}
        {navigatingId && <p className="mt-2 text-sm text-text-sub">Đang mở chuyến gần nhất…</p>}
        {navigationMessage && <p className="mt-2 text-sm text-warning">{navigationMessage}</p>}
      </CardContent>
    </Card>
  );
}
