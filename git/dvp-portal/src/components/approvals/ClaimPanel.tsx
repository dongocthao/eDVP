import { formatDateVN } from '@/lib/utils';
import type { ClaimDetail } from '@/types/database';

const CLAIM_TYPE_LABEL: Record<ClaimDetail['claim_type'], string> = {
  hull_machinery: 'Thân vỏ / Máy móc (H&M)',
  pi: 'P&I',
  crew: 'Thuyền viên',
};

const CLAIM_STATUS_LABEL: Record<string, string> = {
  not_applicable: 'Không phát sinh',
  processing: 'Đang xử lý',
  settled: 'Đã giải quyết',
  rejected: 'Bị từ chối',
  closed: 'Đã đóng',
};

interface ClaimPanelProps {
  claim: ClaimDetail;
}

/**
 * Panel phụ BÊN CẠNH preview file (không thay thế), tổng hợp docs.claim +
 * extract_field liên quan để người duyệt xem nhanh — đúng quyết định đã chốt
 * ở Spec_08 §2.2, KHÔNG dùng UI form riêng cho claim.
 */
export function ClaimPanel({ claim }: ClaimPanelProps) {
  return (
    <div className="rounded-md border border-purple/30 bg-purple-bg px-4 py-3">
      <p className="mb-2 text-md font-semibold text-purple">Thông tin khiếu nại</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-md">
        <Field label="Loại khiếu nại" value={CLAIM_TYPE_LABEL[claim.claim_type]} />
        <Field label="Trạng thái" value={CLAIM_STATUS_LABEL[claim.status] ?? claim.status} />
        <Field label="Loại sự cố" value={claim.incident_type ?? '—'} />
        <Field label="Ngày sự cố" value={formatDateVN(claim.incident_date)} />
        <Field
          label="Giá trị tổn thất ước tính"
          value={
            claim.estimated_damage_amount != null
              ? `${new Intl.NumberFormat('vi-VN').format(claim.estimated_damage_amount)} ${
                  claim.estimated_damage_currency ?? ''
                }`
              : '—'
          }
        />
        <Field label="Giám định viên" value={claim.surveyor ?? '—'} />
      </dl>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-text-sub">{label}</dt>
      <dd className="font-medium text-text-main">{value}</dd>
    </div>
  );
}
