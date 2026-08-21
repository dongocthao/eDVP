import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/shared/StatusBadge';
import type { DashboardSummary, DocumentStatus } from '@/types/database';

interface Props {
  data?: DashboardSummary['document_status_donut'];
  isLoading: boolean;
}

const STATUS_LABEL: Record<DocumentStatus, string> = {
  sufficient: 'Đủ',
  missing: 'Thiếu',
  overdue: 'Quá hạn',
  pending: 'Chờ duyệt',
  not_applicable: 'Không phát sinh',
};

const STATUS_COLOR: Record<DocumentStatus, string> = {
  sufficient: '#1e8e5a',
  missing: '#c77c00',
  overdue: '#d13438',
  pending: '#2563eb',
  not_applicable: '#5b6b79',
};

export function DocumentStatusDonut({ data, isLoading }: Props) {
  const total = (data ?? []).reduce((sum, d) => sum + d.count, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tỷ lệ chứng từ theo trạng thái</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[260px] w-full" />
        ) : (
          <div className="flex items-center gap-6">
            <ResponsiveContainer width="60%" height={240}>
              <PieChart>
                <Pie
                  data={data ?? []}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={62}
                  outerRadius={92}
                  paddingAngle={2}
                >
                  {(data ?? []).map((entry) => (
                    <Cell key={entry.status} fill={STATUS_COLOR[entry.status]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number, _name, item) => [
                    `${value} chứng từ`,
                    STATUS_LABEL[(item.payload as { status: DocumentStatus }).status],
                  ]}
                  contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#d7dde3' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-1 flex-col gap-2">
              {(data ?? []).map((d) => (
                <div key={d.status} className="flex items-center justify-between text-md">
                  <StatusBadge status={d.status} />
                  <span className="font-semibold text-text-main">
                    {d.count}
                    <span className="ml-1 font-normal text-text-sub">
                      ({total ? Math.round((d.count / total) * 100) : 0}%)
                    </span>
                  </span>
                </div>
              ))}
              {total === 0 && <p className="text-md text-text-sub">Chưa có dữ liệu</p>}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
