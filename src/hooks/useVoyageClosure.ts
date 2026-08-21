import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { documentsQueryKey } from "@/hooks/useDocuments";

export interface ClosureChecklistItem {
  key: "mandatory" | "overdue" | "pending_approval" | "claim_processing";
  label: string;
  ok: boolean;
  detail: string;
  linkTo: string;
}

export interface ClosureChecklistData {
  items: ClosureChecklistItem[];
  allOk: boolean;
  raw: {
    mandatoryTotal: number;
    mandatorySufficient: number;
    overdueCount: number;
    pendingApprovalCount: number;
    claimProcessingCount: number;
  };
}

function closureChecklistQueryKey(voyageId: string | undefined) {
  return ["closure-checklist", voyageId] as const;
}

interface ClosureRawCounts {
  mandatoryTotal: number;
  mandatorySufficient: number;
  overdueCount: number;
  pendingApprovalCount: number;
  claimProcessingCount: number;
}

/** Hàm thuần tách riêng để tái dùng cả trong useMemo lẫn sau khi refetch thủ công (xem modal) */
export function computeClosureChecklist(
  voyageId: string,
  raw: ClosureRawCounts
): ClosureChecklistData {
  const items: ClosureChecklistItem[] = [
    {
      key: "mandatory",
      label: "Chứng từ bắt buộc",
      ok: raw.mandatorySufficient === raw.mandatoryTotal,
      detail: `${raw.mandatorySufficient}/${raw.mandatoryTotal} đã đủ`,
      linkTo: `/voyages/${voyageId}/documents`,
    },
    {
      key: "overdue",
      label: "Không còn chứng từ quá hạn SLA",
      ok: raw.overdueCount === 0,
      detail: raw.overdueCount === 0 ? "Không có" : `${raw.overdueCount} chứng từ quá hạn`,
      linkTo: `/voyages/${voyageId}/documents`,
    },
    {
      key: "pending_approval",
      label: "Không còn chờ duyệt",
      ok: raw.pendingApprovalCount === 0,
      detail:
        raw.pendingApprovalCount === 0
          ? "Không có"
          : `${raw.pendingApprovalCount} yêu cầu đang chờ duyệt`,
      linkTo: `/approvals`,
    },
    {
      key: "claim_processing",
      label: "Không có khiếu nại đang xử lý",
      ok: raw.claimProcessingCount === 0,
      detail:
        raw.claimProcessingCount === 0
          ? "Không có"
          : `${raw.claimProcessingCount} khiếu nại đang xử lý`,
      linkTo: `/voyages/${voyageId}/documents`,
    },
  ];
  return { items, allOk: items.every((i) => i.ok), raw };
}

/** Tính checklist 4 điều kiện đóng hồ sơ — Spec_10 mục 2.1 (đã bỏ dòng "xác nhận phiên bản") */
export function useClosureChecklist(voyageId: string | undefined) {
  const query = useQuery({
    queryKey: closureChecklistQueryKey(voyageId),
    queryFn: async () => {
      if (!voyageId) throw new Error("Thiếu voyageId");

      const { data: docs, error: docsErr } = await supabase
        .schema("docs")
        .from("document")
        .select("id, mandatory, status")
        .eq("voyage_id", voyageId)
        .is("deleted_at", null);
      if (docsErr) throw docsErr;

      const documents = docs ?? [];
      const mandatoryDocs = documents.filter((d) => d.mandatory);
      const mandatoryTotal = mandatoryDocs.length;
      const mandatorySufficient = mandatoryDocs.filter((d) => d.status === "sufficient").length;
      const overdueCount = documents.filter((d) => d.status === "overdue").length;

      const docIds = documents.map((d) => d.id);

      const [approvalRes, claimRes] = await Promise.all([
        docIds.length
          ? supabase
              .schema("workflow")
              .from("approval_request")
              .select("id", { count: "exact", head: true })
              .in("document_id", docIds)
              .eq("status", "pending")
          : Promise.resolve({ count: 0, error: null }),
        docIds.length
          ? supabase
              .schema("docs")
              .from("claim")
              .select("id", { count: "exact", head: true })
              .in("document_id", docIds)
              .eq("status", "processing")
              .is("deleted_at", null)
          : Promise.resolve({ count: 0, error: null }),
      ]);
      if (approvalRes.error) throw approvalRes.error;
      if (claimRes.error) throw claimRes.error;

      return {
        mandatoryTotal,
        mandatorySufficient,
        overdueCount,
        pendingApprovalCount: approvalRes.count ?? 0,
        claimProcessingCount: claimRes.count ?? 0,
      };
    },
    enabled: !!voyageId,
  });

  const checklist = useMemo<ClosureChecklistData | null>(() => {
    if (!query.data || !voyageId) return null;
    return computeClosureChecklist(voyageId, query.data);
  }, [query.data, voyageId]);

  return { ...query, checklist };
}

/** INSERT core.voyage_closure_log — trigger DB tự đồng bộ voyage.status='closed' (Spec_10 mục 2.2) */
export function useCloseVoyage(voyageId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { closedBy: string; note: string; snapshot: ClosureChecklistData }) => {
      if (!voyageId) throw new Error("Thiếu voyageId");
      const { error } = await supabase.schema("core").from("voyage_closure_log").insert({
        voyage_id: voyageId,
        closed_by: params.closedBy,
        closure_note: params.note || null,
        snapshot: params.snapshot,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["voyage", voyageId] });
      qc.invalidateQueries({ queryKey: documentsQueryKey(voyageId) });
      qc.invalidateQueries({ queryKey: closureChecklistQueryKey(voyageId) });
      qc.invalidateQueries({ queryKey: ["nav-tree"] });
    },
  });
}
