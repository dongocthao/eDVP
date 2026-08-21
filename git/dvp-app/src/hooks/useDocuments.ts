import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type {
  AppUserRow,
  ClaimRow,
  DocumentGroupRow,
  DocumentGroupSummary,
  DocumentListItem,
  DocumentRow,
  DocumentStatus,
  DocumentTypeRow,
  DocumentVersionRow,
} from "@/types/database";

const CLAIM_GROUP_NAME = "Khiếu nại";

export function documentsQueryKey(voyageId: string | undefined) {
  return ["documents", voyageId] as const;
}

/**
 * Tải toàn bộ document của 1 voyage, join document_type/group, current_version, claim (nếu nhóm
 * Khiếu nại), và người upload — join client-side qua nhiều query để tránh phụ thuộc cú pháp
 * embed PostgREST cross-schema phức tạp/khó đoán trên môi trường Supabase thật.
 *
 * Ghi chú hiệu năng: 1 voyage chỉ có ~35–58 chứng từ (Spec_01 mục 10) → không cần phân trang,
 * load hết 1 lần rồi group ở client, đúng quyết định đã chốt.
 */
export function useDocumentCatalogData(voyageId: string | undefined) {
  const query = useQuery({
    queryKey: documentsQueryKey(voyageId),
    queryFn: async () => {
      if (!voyageId) throw new Error("Thiếu voyageId");

      const { data: docs, error: docsErr } = await supabase
        .schema("docs")
        .from("document")
        .select("*")
        .eq("voyage_id", voyageId)
        .is("deleted_at", null);
      if (docsErr) throw docsErr;
      const documents = (docs ?? []) as DocumentRow[];
      if (documents.length === 0) {
        return { documents: [], types: [], groups: [], versions: [], claims: [], users: [] };
      }

      const typeIds = Array.from(new Set(documents.map((d) => d.document_type_id)));
      const docIds = documents.map((d) => d.id);

      const [typesRes, versionsRes] = await Promise.all([
        supabase
          .schema("catalog")
          .from("document_type")
          .select("*, group:document_group(*)")
          .in("id", typeIds),
        supabase
          .schema("docs")
          .from("document_version")
          .select("*")
          .in("document_id", docIds)
          .eq("is_current", true)
          .is("deleted_at", null),
      ]);
      if (typesRes.error) throw typesRes.error;
      if (versionsRes.error) throw versionsRes.error;

      const types = (typesRes.data ?? []) as (DocumentTypeRow & { group: DocumentGroupRow })[];
      const versions = (versionsRes.data ?? []) as DocumentVersionRow[];

      const claimGroupTypeIds = types
        .filter((t) => t.group?.name === CLAIM_GROUP_NAME)
        .map((t) => t.id);
      const claimDocIds = documents
        .filter((d) => claimGroupTypeIds.includes(d.document_type_id))
        .map((d) => d.id);

      const [claimsRes, usersRes] = await Promise.all([
        claimDocIds.length
          ? supabase.schema("docs").from("claim").select("*").in("document_id", claimDocIds).is("deleted_at", null)
          : Promise.resolve({ data: [] as ClaimRow[], error: null }),
        supabase
          .schema("security")
          .from("app_user")
          .select("id, full_name, username, email, status")
          .in(
            "id",
            Array.from(new Set(versions.map((v) => v.uploaded_by).filter(Boolean) as string[]))
          ),
      ]);
      if (claimsRes.error) throw claimsRes.error;
      if (usersRes.error) throw usersRes.error;

      return {
        documents,
        types,
        groups: Array.from(new Map(types.map((t) => [t.group.id, t.group])).values()),
        versions,
        claims: (claimsRes.data ?? []) as ClaimRow[],
        users: (usersRes.data ?? []) as AppUserRow[],
      };
    },
    enabled: !!voyageId,
  });

  const items = useMemo<DocumentListItem[]>(() => {
    if (!query.data) return [];
    const { documents, types, versions, claims, users } = query.data;
    const typeMap = new Map(types.map((t) => [t.id, t]));
    const versionMap = new Map(versions.map((v) => [v.document_id, v]));
    const claimMap = new Map(claims.map((c) => [c.document_id, c]));
    const userMap = new Map(users.map((u) => [u.id, u]));

    return documents.map((doc) => {
      const type = typeMap.get(doc.document_type_id)!;
      const version = versionMap.get(doc.id) ?? null;
      const claim = claimMap.get(doc.id) ?? null;
      const isClaimGroup = type?.group?.name === CLAIM_GROUP_NAME;

      if (version?.uploaded_by) {
        version.uploaded_by_user = userMap.get(version.uploaded_by);
      }

      // [ĐÃ CHỐT] nhóm Khiếu nại: badge theo claim.status; nếu claim chưa tồn tại -> fallback document.status
      const effectiveStatus = isClaimGroup && claim ? claim.status : doc.status;

      return {
        ...doc,
        document_type: type,
        current_version: version,
        claim,
        is_claim_group: isClaimGroup,
        effective_status: effectiveStatus,
      } satisfies DocumentListItem;
    });
  }, [query.data]);

  const groupSummaries = useMemo<DocumentGroupSummary[]>(() => {
    if (!query.data) return [];
    const byGroup = new Map<string, DocumentListItem[]>();
    for (const item of items) {
      const gid = item.document_type.group_id;
      if (!byGroup.has(gid)) byGroup.set(gid, []);
      byGroup.get(gid)!.push(item);
    }
    return query.data.groups
      .slice()
      .sort((a, b) => a.display_order - b.display_order)
      .map((group) => {
        const groupItems = byGroup.get(group.id) ?? [];
        // Mẫu số Y KHÔNG tính document/claim ở trạng thái not_applicable (C1.9, áp dụng chung)
        const countable = groupItems.filter((i) => i.effective_status !== "not_applicable");
        const sufficientCount = countable.filter(
          (i) => i.effective_status === "sufficient" || i.effective_status === "settled" || i.effective_status === "closed"
        ).length;
        return {
          group,
          items: groupItems,
          sufficientCount,
          totalCount: countable.length,
          hasOverdue: groupItems.some((i) => i.effective_status === "overdue"),
          hasMissing: groupItems.some((i) => i.effective_status === "missing"),
        };
      });
  }, [items, query.data]);

  const statusCounts = useMemo(() => {
    const counts: Record<DocumentStatus, number> = {
      sufficient: 0,
      missing: 0,
      pending: 0,
      overdue: 0,
      not_applicable: 0,
    };
    for (const item of items) {
      // Donut đếm theo docs.document.status "gốc" (không phải claim.status) để nhất quán số liệu KPI
      counts[item.status] += 1;
    }
    return counts;
  }, [items]);

  return {
    items,
    groups: groupSummaries,
    statusCounts,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isRefetching: query.isRefetching,
  };
}

/** POST tạo document mới (gán document_type) — Spec_01 mục 5 hàng #20, mục 6 */
export function useCreateDocument(voyageId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      document_type_id: string;
      mandatory?: boolean;
      copies_required?: number;
      sla_due_at?: string | null;
    }) => {
      if (!voyageId) throw new Error("Thiếu voyageId");
      const { data, error } = await supabase
        .schema("docs")
        .from("document")
        .insert({ voyage_id: voyageId, ...input })
        .select()
        .single();
      if (error) throw error;
      return data as DocumentRow;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: documentsQueryKey(voyageId) });
    },
  });
}

/** DELETE (soft) — Spec_01 mục 5 hàng #22, hỗ trợ optimistic + undo ở page component */
export function useDeleteDocuments(voyageId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .schema("docs")
        .from("document")
        .update({ deleted_at: new Date().toISOString() })
        .in("id", ids);
      if (error) throw error;
      return ids;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: documentsQueryKey(voyageId) });
    },
  });
}

/** Gửi nhắc nhở tới operator_user_id của voyage — Spec_01 mục 5 hàng #19, mục 3 (đã chốt C1.7) */
export function useSendReminder() {
  return useMutation({
    mutationFn: async (params: {
      operatorUserId: string;
      documentId: string;
      documentTypeName: string;
    }) => {
      const { error } = await supabase
        .schema("notify")
        .from("notification")
        .insert({
          user_id: params.operatorUserId,
          type: "todo",
          title: `Nhắc nộp chứng từ: ${params.documentTypeName}`,
          description: "Chứng từ đang thiếu, vui lòng bổ sung sớm.",
          related_object_type: "document",
          related_object_id: params.documentId,
        });
      if (error) throw error;
    },
  });
}
