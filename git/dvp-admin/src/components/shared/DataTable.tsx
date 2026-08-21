import { useMemo, useState } from "react";
import {
  type ColumnDef,
  type ExpandedState,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getGroupedRowModel,
  getExpandedRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface DataTableProps<TData> {
  columns: ColumnDef<TData, any>[];
  data: TData[];
  groupBy?: string;
  isLoading?: boolean;
  emptyMessage?: string;
  className?: string;
  /** Callback khi click 1 dòng (không tính dòng nhóm) */
  onRowClick?: (row: TData) => void;
}

/**
 * Bảng dữ liệu dùng chung — nền @tanstack/react-table.
 * Hỗ trợ: resize cột (kéo viền phải header), sort theo cột, group theo 1 field.
 * Quy ước props giữ nguyên giữa các nhóm code song song: columns / data / groupBy?.
 */
export function DataTable<TData>({
  columns,
  data,
  groupBy,
  isLoading,
  emptyMessage = "Không có dữ liệu",
  className,
  onRowClick,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [grouping] = useState<string[]>(groupBy ? [groupBy] : []);
  const [expanded, setExpanded] = useState<ExpandedState>({});

  const columnsWithSize = useMemo(
    () => columns.map((c) => ({ enableResizing: true, ...c })),
    [columns]
  );

  const table = useReactTable({
    data,
    columns: columnsWithSize,
    state: { sorting, grouping, expanded },
    onSortingChange: setSorting,
    onExpandedChange: setExpanded,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getGroupedRowModel: groupBy ? getGroupedRowModel() : undefined,
    getExpandedRowModel: groupBy ? getExpandedRowModel() : undefined,
    columnResizeMode: "onChange",
    autoResetExpanded: false,
  });

  return (
    <div className={cn("overflow-auto rounded-lg border border-border-base bg-bg-panel", className)}>
      <Table style={{ width: table.getTotalSize() }}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => (
                <TableHead
                  key={header.id}
                  style={{ width: header.getSize(), position: "relative" }}
                  className={cn(
                    header.column.getCanSort() && "cursor-pointer select-none"
                  )}
                  onClick={header.column.getToggleSortingHandler()}
                >
                  <div className="flex items-center gap-1">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {header.column.getCanSort() && (
                      <span className="text-text-sub">
                        {header.column.getIsSorted() === "asc" ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : header.column.getIsSorted() === "desc" ? (
                          <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </span>
                    )}
                  </div>
                  {header.column.getCanResize() && (
                    <div
                      onMouseDown={header.getResizeHandler()}
                      onTouchStart={header.getResizeHandler()}
                      className={cn(
                        "absolute right-0 top-0 h-full w-1 cursor-col-resize touch-none select-none bg-transparent hover:bg-ocean-500",
                        header.column.getIsResizing() && "bg-ocean-600"
                      )}
                    />
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-24 text-center text-text-sub">
                Đang tải dữ liệu…
              </TableCell>
            </TableRow>
          ) : table.getRowModel().rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-24 text-center text-text-sub">
                {emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => {
              if (row.getIsGrouped()) {
                return (
                  <TableRow key={row.id} className="bg-bg-strip hover:bg-bg-strip">
                    <TableCell colSpan={columns.length}>
                      <button
                        onClick={row.getToggleExpandedHandler()}
                        className="flex items-center gap-1.5 font-semibold text-text-main"
                      >
                        {row.getIsExpanded() ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                        {String(row.groupingValue)}
                        <span className="font-normal text-text-sub">
                          ({row.subRows.length})
                        </span>
                      </button>
                    </TableCell>
                  </TableRow>
                );
              }
              return (
                <TableRow
                  key={row.id}
                  onClick={() => onRowClick?.(row.original)}
                  className={cn(onRowClick && "cursor-pointer")}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} style={{ width: cell.column.getSize() }}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
