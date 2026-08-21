import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * <DataTable columns={...} data={...} groupBy?={string} />
 * Quy ước dùng chung 3 nhóm — props tối thiểu cố định (columns, data, groupBy).
 * Các props còn lại là mở rộng tuỳ chọn, có default hợp lý, không phá vỡ hợp đồng tối thiểu.
 */
export interface DataTableProps<T> {
  columns: ColumnDef<T, any>[];
  data: T[];
  groupBy?: string;
  /** Lấy khoá nhóm từ 1 dòng — mặc định đọc field `groupBy` trên object */
  getGroupKey?: (row: T) => string;
  /** Thứ tự nhóm mong muốn (vd theo display_order) */
  groupOrder?: string[];
  /** Custom render nội dung header 1 nhóm (label, đếm, màu badge...) */
  renderGroupHeader?: (params: {
    groupKey: string;
    rows: T[];
    collapsed: boolean;
    onToggle: () => void;
  }) => ReactNode;
  /** Khoá dùng để lưu trạng thái thu gọn nhóm vào localStorage — bỏ trống thì không lưu */
  collapseStorageKey?: string;
  rowKey?: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectedIds?: Set<string>;
  isLoading?: boolean;
  className?: string;
  emptyMessage?: string;
}

export function DataTable<T>({
  columns,
  data,
  groupBy,
  getGroupKey,
  groupOrder,
  renderGroupHeader,
  collapseStorageKey,
  rowKey,
  onRowClick,
  selectedIds,
  isLoading,
  className,
  emptyMessage = "Không có dữ liệu",
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => {
    if (!collapseStorageKey) return new Set();
    try {
      const raw = localStorage.getItem(collapseStorageKey);
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    if (!collapseStorageKey) return;
    localStorage.setItem(
      collapseStorageKey,
      JSON.stringify(Array.from(collapsedGroups))
    );
  }, [collapsedGroups, collapseStorageKey]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    columnResizeMode: "onChange",
  });

  const groups = useMemo(() => {
    if (!groupBy) return null;
    const keyOf = getGroupKey ?? ((row: T) => String((row as any)[groupBy]));
    const map = new Map<string, T[]>();
    for (const row of data) {
      const k = keyOf(row);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(row);
    }
    let keys = Array.from(map.keys());
    if (groupOrder) {
      keys = [
        ...groupOrder.filter((k) => map.has(k)),
        ...keys.filter((k) => !groupOrder.includes(k)),
      ];
    }
    return keys.map((k) => ({ key: k, rows: map.get(k)! }));
  }, [data, groupBy, getGroupKey, groupOrder]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center rounded-lg border border-border-base bg-white text-md text-text-sub">
        Đang tải dữ liệu...
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border-base bg-white text-md text-text-sub">
        {emptyMessage}
      </div>
    );
  }

  const headerRow = (
    <tr className="sticky top-0 z-10 bg-bg-strip">
      {table.getFlatHeaders().map((header) => (
        <th
          key={header.id}
          onClick={header.column.getToggleSortingHandler()}
          style={{ width: header.getSize() }}
          className="relative select-none whitespace-nowrap border-b border-border-base px-3 py-2 text-left text-sm font-semibold text-text-sub cursor-pointer"
        >
          {header.isPlaceholder
            ? null
            : flexRender(header.column.columnDef.header, header.getContext())}
          {{
            asc: " ▲",
            desc: " ▼",
          }[header.column.getIsSorted() as string] ?? null}
        </th>
      ))}
    </tr>
  );

  const defaultRowKey = (row: T) => {
    const candidate = row as Record<string, unknown>;
    return String(candidate.id ?? candidate.key ?? JSON.stringify(row));
  };

  const keyOfRow = rowKey ?? defaultRowKey;

  const renderDataRow = (row: T) => {
    const id = keyOfRow(row);
    const tableRow = table
      .getRowModel()
      .rows.find((r) => keyOfRow(r.original) === id);
    if (!tableRow) return null;
    const isSelected = selectedIds?.has(id);
    return (
      <tr
        key={id}
        onClick={() => onRowClick?.(row)}
        className={cn(
          "border-b border-border-base transition-colors hover:bg-bg-strip",
          onRowClick && "cursor-pointer",
          isSelected && "bg-ocean-100/60"
        )}
      >
        {tableRow.getVisibleCells().map((cell) => (
          <td key={cell.id} className="px-3 py-2 text-md text-text-main align-middle">
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </td>
        ))}
      </tr>
    );
  };

  return (
    <div className={cn("overflow-auto rounded-lg border border-border-base bg-white", className)}>
      <table className="w-full border-collapse text-left">
        <thead>{headerRow}</thead>
        <tbody>
          {groups
            ? groups.map(({ key, rows }) => {
                const collapsed = collapsedGroups.has(key);
                return (
                  <FragmentGroup key={key}>
                    <tr
                      className="cursor-pointer bg-bg-strip/70 hover:bg-bg-strip"
                      onClick={() => toggleGroup(key)}
                    >
                      <td colSpan={columns.length} className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          {collapsed ? (
                            <ChevronRight className="h-3.5 w-3.5 text-text-sub" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-text-sub" />
                          )}
                          {renderGroupHeader ? (
                            renderGroupHeader({
                              groupKey: key,
                              rows,
                              collapsed,
                              onToggle: () => toggleGroup(key),
                            })
                          ) : (
                            <span className="text-md font-semibold">
                              {key} ({rows.length})
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                    {!collapsed && rows.map((row) => renderDataRow(row))}
                  </FragmentGroup>
                );
              })
            : table.getRowModel().rows.map((r) => renderDataRow(r.original))}
        </tbody>
      </table>
    </div>
  );
}

// Helper nhỏ để tránh phải import Fragment mỗi lần dùng key trong .map lồng nhau
function FragmentGroup({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
