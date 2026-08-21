import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import type { DocumentStatus } from "@/types/database";

const COLOR_BY_STATUS: Record<DocumentStatus, string> = {
  sufficient: "#1e8e5a", // --success
  missing: "#c77c00", // --warning
  overdue: "#d13438", // --danger
  pending: "#2563eb", // --info
  not_applicable: "#5b6b79", // --neutral
};

const LABEL_BY_STATUS: Record<DocumentStatus, string> = {
  sufficient: "Đủ",
  missing: "Thiếu",
  overdue: "Quá hạn",
  pending: "Chờ duyệt",
  not_applicable: "Không phát sinh",
};

export interface DocumentsDonutProps {
  counts: Record<DocumentStatus, number>;
}

/** Donut chart trạng thái chứng từ — panel phải Screen 1, map màu đúng theo design token */
export function DocumentsDonut({ counts }: DocumentsDonutProps) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const data = (Object.keys(counts) as DocumentStatus[])
    .filter((k) => counts[k] > 0)
    .map((k) => ({ key: k, name: LABEL_BY_STATUS[k], value: counts[k] }));

  if (total === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-text-sub">
        Chưa có dữ liệu
      </div>
    );
  }

  return (
    <div className="relative h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={44}
            outerRadius={64}
            paddingAngle={2}
            strokeWidth={0}
          >
            {data.map((entry) => (
              <Cell key={entry.key} fill={COLOR_BY_STATUS[entry.key as DocumentStatus]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number, name: string) => [`${value} chứng từ`, name]}
            contentStyle={{ fontSize: 11, borderRadius: 6 }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-text-main">{total}</span>
        <span className="text-xs text-text-sub">chứng từ</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1">
        {data.map((entry) => (
          <div key={entry.key} className="flex items-center gap-1.5 text-xs text-text-sub">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: COLOR_BY_STATUS[entry.key as DocumentStatus] }}
            />
            <span className="truncate">
              {entry.name} ({entry.value})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
