import { Badge } from "@/components/ui/badge";
import type { ClaimStatus } from "@/types/database";

/**
 * Với document_type thuộc nhóm Khiếu nại, badge hiển thị theo docs.claim.status
 * (không phải docs.document.status) — xem Spec_01 mục 2.1.
 * Enum claim_status khác enum document_status nên KHÔNG dùng chung <StatusBadge>
 * (contract của StatusBadge cố định 5 giá trị document_status).
 */
const CLAIM_STATUS_MAP: Record<
  ClaimStatus,
  { label: string; tone: "success" | "warning" | "danger" | "info" | "neutral" }
> = {
  not_applicable: { label: "Không phát sinh", tone: "neutral" },
  processing: { label: "Đang xử lý", tone: "warning" },
  settled: { label: "Đã giải quyết", tone: "success" },
  rejected: { label: "Từ chối", tone: "danger" },
  closed: { label: "Đã đóng", tone: "info" },
};

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  const meta = CLAIM_STATUS_MAP[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
