import type { ColumnDef } from '@tanstack/react-table';
import { ShieldAlert } from 'lucide-react';
import { DataTable } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatDateTimeVN } from '@/lib/utils';
import type { AuditActionType, AuditLogRow } from '@/types/database';

const ACTION_LABEL: Record<AuditActionType, string> = {
  login: 'Đăng nhập',
  login_failed: 'Đăng nhập thất bại',
  create: 'Tạo mới',
  update: 'Cập nhật',
  delete: 'Xoá',
  upload: 'Tải lên',
  download: 'Tải xuống',
  approve: 'Duyệt',
  reject: 'Từ chối',
  request_revision: 'Yêu cầu bổ sung',
  permission_change: 'Đổi phân quyền',
  security_alert: 'Cảnh báo bảo mật',
};

const ACTION_COLOR: Record<AuditActionType, string> = {
  login: 'bg-info-bg text-info',
  login_failed: 'bg-danger-bg text-danger',
  create: 'bg-success-bg text-success',
  update: 'bg-info-bg text-info',
  delete: 'bg-danger-bg text-danger',
  upload: 'bg-purple-bg text-purple',
  download: 'bg-purple-bg text-purple',
  approve: 'bg-success-bg text-success',
  reject: 'bg-danger-bg text-danger',
  request_revision: 'bg-warning-bg text-warning',
  permission_change: 'bg-warning-bg text-warning',
  security_alert: 'bg-danger-bg text-danger',
};

const columns: ColumnDef<AuditLogRow>[] = [
  {
    accessorKey: 'occurred_at',
    header: 'Thời gian',
    cell: (ctx) => {
      const row = ctx.row.original;
      return (
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          {row.is_security_flagged && <ShieldAlert className="h-3.5 w-3.5 text-danger" />}
          {formatDateTimeVN(row.occurred_at)}
        </span>
      );
    },
  },
  {
    accessorKey: 'actor_name',
    header: 'Người dùng',
    cell: (ctx) => ctx.row.original.actor_name ?? 'Hệ thống',
  },
  {
    accessorKey: 'action_type',
    header: 'Hành động',
    cell: (ctx) => {
      const type = ctx.row.original.action_type;
      return (
        <span className={cn('inline-flex rounded-pill px-2.5 py-1 text-sm font-medium', ACTION_COLOR[type])}>
          {ACTION_LABEL[type]}
        </span>
      );
    },
  },
  {
    id: 'object',
    header: 'Đối tượng tác động',
    cell: (ctx) => {
      const row = ctx.row.original;
      return (
        <span className="text-text-main">
          {row.object_label ?? '—'}
          {row.object_type && <span className="ml-1 text-sm text-text-sub">({row.object_type})</span>}
        </span>
      );
    },
  },
  {
    accessorKey: 'description',
    header: 'Mô tả',
    cell: (ctx) => <span className="line-clamp-1 text-text-sub">{ctx.getValue<string>() ?? '—'}</span>,
  },
  {
    id: 'client',
    header: 'IP / Thiết bị',
    cell: (ctx) => {
      const row = ctx.row.original;
      return (
        <div className="max-w-[220px] text-sm text-text-sub">
          <div className="font-medium text-text-main">{row.ip_address ?? '—'}</div>
          <div className="line-clamp-1">{row.device_info ?? '—'}</div>
        </div>
      );
    },
  },
];

interface Props {
  rows: AuditLogRow[];
  isLoading: boolean;
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  selectedId: string | null;
  onSelectRow: (row: AuditLogRow) => void;
}

export function AuditLogTable({
  rows,
  isLoading,
  totalCount,
  page,
  pageSize,
  onPageChange,
  selectedId,
  onSelectRow,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={rows}
            onRowClick={onSelectRow}
            selectedIds={selectedId ? new Set([selectedId]) : undefined}
            emptyMessage="Không có hoạt động nào khớp bộ lọc hiện tại"
          />
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border-base bg-bg-strip px-4 py-2.5">
        <span className="text-sm text-text-sub">
          Trang {page + 1}/{totalPages} · Tổng {totalCount} dòng
        </span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => onPageChange(page - 1)}>
            Trước
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page + 1 >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Sau
          </Button>
        </div>
      </div>
    </div>
  );
}
