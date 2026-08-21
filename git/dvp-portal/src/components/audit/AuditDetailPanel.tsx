import { ShieldAlert } from 'lucide-react';
import { formatDateTimeVN } from '@/lib/utils';
import type { AuditLogRow } from '@/types/database';

interface Props {
  row: AuditLogRow | null;
}

export function AuditDetailPanel({ row }: Props) {
  if (!row) {
    return (
      <div className="flex h-full items-center justify-center text-md text-text-sub">
        Chọn 1 dòng trong bảng để xem chi tiết
      </div>
    );
  }

  const hasDiff = row.diff_before !== null || row.diff_after !== null;

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-5 scrollbar-thin">
      {row.is_security_flagged && (
        <div className="flex items-center gap-2 rounded-md bg-danger-bg px-3 py-2 text-md font-medium text-danger">
          <ShieldAlert className="h-4 w-4" />
          Hoạt động được đánh dấu cảnh báo bảo mật
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border border-border-base bg-bg-strip px-4 py-3 text-md">
        <Field label="Thời gian" value={formatDateTimeVN(row.occurred_at)} />
        <Field label="Người dùng" value={row.actor_name ?? 'Hệ thống'} />
        <Field label="Hành động" value={row.action_type} />
        <Field label="Loại đối tượng" value={row.object_type ?? '—'} />
        <Field label="Đối tượng" value={row.object_label ?? '—'} className="col-span-2" />
        <Field label="Địa chỉ IP" value={row.ip_address ?? '—'} />
        <Field label="Thiết bị" value={row.device_info ?? '—'} />
      </div>

      {row.description && (
        <div>
          <p className="mb-1 text-sm font-medium text-text-sub">Mô tả</p>
          <p className="text-md text-text-main">{row.description}</p>
        </div>
      )}

      {hasDiff && (
        <div>
          <p className="mb-2 text-sm font-medium text-text-sub">Chi tiết thay đổi</p>
          <div className="grid grid-cols-2 gap-3">
            <DiffBox label="Trước" value={row.diff_before} tone="danger" />
            <DiffBox label="Sau" value={row.diff_after} tone="success" />
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <p className="text-sm text-text-sub">{label}</p>
      <p className="break-words font-medium text-text-main">{value}</p>
    </div>
  );
}

function DiffBox({
  label,
  value,
  tone,
}: {
  label: string;
  value: Record<string, unknown> | null;
  tone: 'danger' | 'success';
}) {
  return (
    <div className="rounded-md border border-border-base bg-bg-strip">
      <p
        className={
          'border-b border-border-base px-3 py-1.5 text-sm font-semibold ' +
          (tone === 'danger' ? 'text-danger' : 'text-success')
        }
      >
        {label}
      </p>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words px-3 py-2 text-xs text-text-main">
        {value ? JSON.stringify(value, null, 2) : '—'}
      </pre>
    </div>
  );
}
