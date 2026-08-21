import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useCurrentUserId } from '@/hooks/useCurrentUser';
import type {
  ApprovalDecideAction,
  ApprovalDetail,
  ApprovalQueueItem,
  DocumentGroup,
  DocumentPriority,
  EligibleApprover,
} from '@/types/database';

export type ApprovalTab = 'mine' | 'history';

export interface ApprovalQueueFilters {
  groupId: string | null;
  priority: DocumentPriority | null;
}

const ACTION_TO_STATUS: Record<ApprovalDecideAction, 'approved' | 'rejected' | 'needs_revision'> = {
  approve: 'approved',
  reject: 'rejected',
  revise: 'needs_revision',
};

/** GET /api/approvals/queue?tab=mine|history — xem supabase/sql/approval_queue.sql */
export function useApprovalQueue(tab: ApprovalTab, filters: ApprovalQueueFilters) {
  return useQuery({
    queryKey: ['approval-queue', tab, filters],
    queryFn: async (): Promise<ApprovalQueueItem[]> => {
      const { data, error } = await supabase.rpc('fn_approval_queue', {
        p_tab: tab,
        p_group_id: filters.groupId,
        p_priority: filters.priority,
      });
      if (error) throw error;
      return (data ?? []) as unknown as ApprovalQueueItem[];
    },
    staleTime: 30_000,
  });
}

/** Chi tiết 1 item khi click trong hàng đợi (Spec_08 §5 #1) */
export function useApprovalDetail(approvalId: string | null) {
  return useQuery({
    queryKey: ['approval-detail', approvalId],
    queryFn: async (): Promise<ApprovalDetail | null> => {
      const { data, error } = await supabase.rpc('fn_approval_detail', {
        p_approval_id: approvalId as string,
      });
      if (error) throw error;
      return data as unknown as ApprovalDetail | null;
    },
    enabled: !!approvalId,
  });
}

export function useDocumentGroupOptions() {
  return useQuery({
    queryKey: ['document-group-options'],
    queryFn: async (): Promise<Pick<DocumentGroup, 'id' | 'name'>[]> => {
      const { data, error } = await supabase
        .schema('catalog')
        .from('document_group')
        .select('id, name')
        .order('display_order');
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 10 * 60_000,
  });
}

/** Tuỳ chỉnh lỗi khi item đã được người khác xử lý trước (edge case Spec_08 §7) */
export class AlreadyProcessedError extends Error {
  constructor() {
    super('Yêu cầu này vừa được xử lý (có thể bởi người duyệt khác) — đã tự động cập nhật lại hàng đợi.');
    this.name = 'AlreadyProcessedError';
  }
}

interface DecideParams {
  approvalId: string;
  action: ApprovalDecideAction;
  comment: string;
}

/** POST /api/approvals/:id/decide (Spec_08 §2.3, §5 #4/#6/#7) */
export function useDecideApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ approvalId, action, comment }: DecideParams) => {
      const { data, error } = await supabase
        .schema('workflow')
        .from('approval_request')
        .update({
          status: ACTION_TO_STATUS[action],
          decided_at: new Date().toISOString(),
          comment: comment || null,
        })
        .eq('id', approvalId)
        .eq('status', 'pending') // chặn ghi đè nếu đã bị xử lý trước đó
        .select('id');

      if (error) throw error; // vd lỗi trigger chặn tự duyệt — message tiếng Việt sẵn từ DB
      if (!data || data.length === 0) throw new AlreadyProcessedError();
      return data[0];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approval-queue'] });
      queryClient.invalidateQueries({ queryKey: ['approval-detail'] });
    },
  });
}

interface BulkDecideParams {
  approvalIds: string[];
  action: 'approve'; // [Spec_08 §5 #3] duyệt hàng loạt chỉ dùng cho action approve
}

interface BulkDecideResult {
  succeededIds: string[];
  failedIds: string[];
}

/** POST /api/approvals/bulk-decide (Spec_08 §2.3, §5 #3) */
export function useBulkDecideApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ approvalIds, action }: BulkDecideParams): Promise<BulkDecideResult> => {
      const decidedAt = new Date().toISOString();
      const results = await Promise.all(
        approvalIds.map(async (approvalId) => {
          const { data, error } = await supabase
            .schema('workflow')
            .from('approval_request')
            .update({ status: ACTION_TO_STATUS[action], decided_at: decidedAt })
            .eq('id', approvalId)
            .eq('status', 'pending')
            .select('id');

          return {
            approvalId,
            ok: !error && Boolean(data?.length),
          };
        })
      );

      const succeededIds = results.filter((r) => r.ok).map((r) => r.approvalId);
      const failedIds = results.filter((r) => !r.ok).map((r) => r.approvalId);
      return { succeededIds, failedIds };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approval-queue'] });
      queryClient.invalidateQueries({ queryKey: ['approval-detail'] });
    },
  });
}

interface ForwardParams {
  approvalId: string;
  newApproverId: string;
}

/** POST /api/approvals/:id/forward (Spec_08 §2.3, §5 #8) — xem fn_forward_approval */
export function useForwardApproval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ approvalId, newApproverId }: ForwardParams) => {
      const { error } = await supabase.rpc('fn_forward_approval', {
        p_approval_id: approvalId,
        p_new_approver_id: newApproverId,
      });
      if (error) {
        if (error.message?.includes('already_processed')) throw new AlreadyProcessedError();
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['approval-queue'] });
      queryClient.invalidateQueries({ queryKey: ['approval-detail'] });
    },
  });
}

export function useEligibleApprovers(documentTypeId: string | null) {
  const { userId } = useCurrentUserId();
  return useQuery({
    queryKey: ['eligible-approvers', documentTypeId, userId],
    queryFn: async (): Promise<EligibleApprover[]> => {
      const { data, error } = await supabase.rpc('fn_eligible_approvers', {
        p_document_type_id: documentTypeId as string,
        p_exclude_user_ids: userId ? [userId] : [],
      });
      if (error) throw error;
      return (data ?? []) as unknown as EligibleApprover[];
    },
    enabled: !!documentTypeId,
  });
}
