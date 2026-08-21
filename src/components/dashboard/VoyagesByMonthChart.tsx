import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { DashboardSummary } from '@/types/database';

interface Props {
  data?: DashboardSummary['monthly_voyages'];
  isLoading: boolean;
}

function monthLabel(ym: string) {
  const [, m] = ym.split('-');
  return `Th${Number(m)}`;
}

export function VoyagesByMonthChart({ data, isLoading }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Chuyến khởi tạo theo tháng</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[260px] w-full" />
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data ?? []} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d7dde3" vertical={false} />
              <XAxis
                dataKey="month"
                tickFormatter={monthLabel}
                tick={{ fontSize: 11, fill: '#5b6b79' }}
                axisLine={{ stroke: '#d7dde3' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#5b6b79' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                labelFormatter={(v) => monthLabel(String(v))}
                formatter={(v: number) => [`${v} chuyến`, 'Số chuyến']}
                contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#d7dde3' }}
              />
              <Bar dataKey="count" fill="#006994" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
