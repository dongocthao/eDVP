import { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Send, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentViewer } from '@/components/approvals/DocumentViewer';
import { ClaimPanel } from '@/components/approvals/ClaimPanel';
import { ForwardModal } from '@/components/approvals/ForwardModal';
import { useApprovalDetail, useDecideApproval } from '@/hooks/useApprovals';
import { useDocumentFileUrl } from '@/hooks/useDocumentFileUrl';
import { formatDateTimeVN, formatSla } from '@/lib/utils';
import type { ApprovalDecideAction } from '@/types/database';

interface Props {
  approvalId: string | null;
  onDecided: () => void;
}

const PRIORITY_LABEL: Record<'urgent' | 'normal', string> = { urgent: 'Khẩn', normal: 'Bình thường' };

export function ApprovalDetailPanel({ approvalId, onDecided }: Props) {
  const { data: detail, isLoading } = useApprovalDetail(approvalId);
  const { data: fileUrl } = useDocumentFileUrl(detail?.document_version ?? null);
  const decide = useDecideApproval();

  const [comment, setComment] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [forwardOpen, setForwardOpen] = useState(false);

  if (!approvalId) {
    return (
      <div className="flex h-full items-center justify-center text-md text-text-sub">
        Chọn 1 mục trong hàng đợi để xem chi tiết
      </div>
    );
  }

  if (isLoading || !detail) {
    return (
      <div className="flex flex-col gap-4 p-5">
        <Skeleton className="h-[420px] w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const isHistoryItem = detail.status !== 'pending';
  const sla = formatSla(detail.sla_due_at);

  async function handleDecide(action: ApprovalDecideAction) {
    // [Spec_08 §5 #5, §6] bắt buộc ý kiến khi revise/reject, không bắt buộc khi approve
    if ((action === 'revise' || action === 'reject') && !comment.trim()) {
      setValidationError('Vui lòng nhập lý do trước khi gửi.');
      return;
    }
    setValidationError(null);
    try {
      await decide.mutateAsync({ approvalId: approvalId as string, action, comment });
      setComment('');
      onDecided();
    } catch {
      // lỗi hiển thị qua decide.error bên dưới (kể cả lỗi trigger chặn tự duyệt)
    }
  }

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto p-5 scrollbar-thin">
      <DocumentViewer
        fileUrl={fileUrl ?? null}
        mimeType={detail.document_version?.mime_type ?? null}
        fileName={detail.document_version?.file_name}
      />

      {detail.claim && <ClaimPanel claim={detail.claim} />}

      {/* Meta grid: người nộp / ngày nộp / ưu tiên / lần nộp */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border border-border-base bg-bg-strip px-4 py-3 text-md">
        <MetaField label="Người nộp" value={detail.submitted_by_name ?? '—'} />
        <MetaField label="Ngày nộp" value={formatDateTimeVN(detail.submitted_at)} />
        <MetaField label="Ưu tiên" value={PRIORITY_LABEL[detail.priority]} />
        <MetaField label="Lần nộp" value={`${detail.round}/${detail.round_total}`} />
        <MetaField label="Chuyến" value={`${detail.vessel_name} · ${detail.voyage_code}`} />
        <MetaField
          label="SLA"
          value={sla?.text ?? '—'}
          valueClassName={sla?.isOverdue ? 'text-danger' : undefined}
        />
      </div>

      {isHistoryItem ? (
        <div className="rounded-md border border-border-base bg-bg-strip px-4 py-3 text-md">
          <p className="font-medium text-text-main">
            Đã xử lý: {formatDateTimeVN(detail.decided_at)}
          </p>
          {detail.comment && <p className="mt-1 text-text-sub">Ý kiến: {detail.comment}</p>}
        </div>
      ) : (
        <>
          <div>
            <label className="mb-1.5 block text-md font-medium text-text-main">
              Ý kiến{' '}
              <span className="font-normal text-text-sub">
                (bắt buộc khi chọn "Yêu cầu bổ sung" hoặc "Không duyệt")
              </span>
            </label>
            <Textarea
              rows={4}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Nhập ý kiến, ghi chú cho người nộp…"
            />
            {validationError && (
              <p className="mt-1 flex items-center gap-1 text-sm text-danger">
                <AlertCircle className="h-3.5 w-3.5" />
                {validationError}
              </p>
            )}
          </div>

          {decide.isError && (
            <p className="rounded-md bg-danger-bg px-3 py-2 text-md text-danger">
              {(decide.error as Error).message}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => handleDecide('approve')}
              disabled={decide.isPending}
              className="bg-success hover:opacity-90"
            >
              {decide.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Duyệt
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleDecide('revise')}
              disabled={decide.isPending}
            >
              <RotateCcw className="h-4 w-4" />
              Yêu cầu bổ sung
            </Button>
            <Button variant="danger" onClick={() => handleDecide('reject')} disabled={decide.isPending}>
              <XCircle className="h-4 w-4" />
              Không duyệt
            </Button>
            <Button variant="ghost" onClick={() => setForwardOpen(true)} disabled={decide.isPending}>
              <Send className="h-4 w-4" />
              Chuyển tiếp cho người khác duyệt
            </Button>
          </div>
        </>
      )}

      <ForwardModal
        open={forwardOpen}
        onOpenChange={setForwardOpen}
        approvalId={detail.approval_id}
        documentTypeId={detail.document_type_id}
        onForwarded={onDecided}
      />
    </div>
  );
}

function MetaField({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div>
      <p className="text-sm text-text-sub">{label}</p>
      <p className={`font-medium text-text-main ${valueClassName ?? ''}`}>{value}</p>
    </div>
  );
}
