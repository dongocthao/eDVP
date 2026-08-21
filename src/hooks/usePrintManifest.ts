import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type {
  AppUserRow,
  DocumentGroupRow,
  DocumentRow,
  DocumentStatus,
  DocumentTypeRow,
  DocumentVersionRow,
} from "@/types/database";

export interface VoyageCargoRow {
  id: string;
  voyage_id: string;
  cargo_description: string;
  weight: number | null;
  weight_uom_lookup_value_id: string | null;
  display_order: number;
}

export interface PrintableItem {
  document: DocumentRow;
  documentType: DocumentTypeRow & { group: DocumentGroupRow };
  currentVersion: DocumentVersionRow;
}

export interface ManifestRow {
  documentType: DocumentTypeRow & { group: DocumentGroupRow };
  status: DocumentStatus;
  copiesRequired: number;
}

/**
 * Toàn bộ dữ liệu cần cho Screen 3: danh sách chứng từ CÓ file để chọn in (trái),
 * dữ liệu trang bìa (voyage mở rộng + cargo + tên người liên quan), và danh mục
 * checklist đầy đủ TẤT CẢ document_type active (kể cả chưa phát sinh document).
 */
export function usePrintManifest(voyageId: string | undefined) {
  const query = useQuery({
    queryKey: ["print-manifest", voyageId],
    queryFn: async () => {
      if (!voyageId) throw new Error("Thiếu voyageId");

      const [docsRes, typesRes, cargoRes] = await Promise.all([
        supabase.schema("docs").from("document").select("*").eq("voyage_id", voyageId).is("deleted_at", null),
        supabase
          .schema("catalog")
          .from("document_type")
          .select("*, group:document_group(*)")
          .eq("is_active", true)
          .order("display_order", { ascending: true }),
        supabase
          .schema("core")
          .from("voyage_cargo")
          .select("*")
          .eq("voyage_id", voyageId)
          .order("display_order", { ascending: true }),
      ]);
      if (docsRes.error) throw docsRes.error;
      if (typesRes.error) throw typesRes.error;
      if (cargoRes.error) throw cargoRes.error;

      const documents = (docsRes.data ?? []) as DocumentRow[];
      const types = (typesRes.data ?? []) as (DocumentTypeRow & { group: DocumentGroupRow })[];
      const cargo = (cargoRes.data ?? []) as VoyageCargoRow[];

      const docIds = documents.map((d) => d.id);
      const { data: versionsData, error: versionsErr } = docIds.length
        ? await supabase
            .schema("docs")
            .from("document_version")
            .select("*")
            .in("document_id", docIds)
            .eq("is_current", true)
            .is("deleted_at", null)
        : { data: [] as DocumentVersionRow[], error: null };
      if (versionsErr) throw versionsErr;
      const versions = (versionsData ?? []) as DocumentVersionRow[];

      return { documents, types, cargo, versions };
    },
    enabled: !!voyageId,
  });

  const typeMap = useMemo(
    () => new Map((query.data?.types ?? []).map((t) => [t.id, t])),
    [query.data]
  );
  const versionByDoc = useMemo(
    () => new Map((query.data?.versions ?? []).map((v) => [v.document_id, v])),
    [query.data]
  );
  const docByType = useMemo(
    () => new Map((query.data?.documents ?? []).map((d) => [d.document_type_id, d])),
    [query.data]
  );

  /** Danh sách trái — CHỈ chứng từ đã có version hiện hành (Spec_03 mục 2.1 dữ liệu) */
  const printableItems = useMemo<PrintableItem[]>(() => {
    if (!query.data) return [];
    return query.data.documents
      .map((doc) => {
        const type = typeMap.get(doc.document_type_id);
        const version = versionByDoc.get(doc.id);
        if (!type || !version) return null;
        return { document: doc, documentType: type, currentVersion: version };
      })
      .filter((x): x is PrintableItem => x !== null);
  }, [query.data, typeMap, versionByDoc]);

  /** Danh mục checklist đầy đủ — TẤT CẢ document_type active, kể cả chưa phát sinh document */
  const manifestRows = useMemo<ManifestRow[]>(() => {
    if (!query.data) return [];
    return query.data.types.map((type) => {
      const doc = docByType.get(type.id);
      return {
        documentType: type,
        status: doc?.status ?? "missing",
        copiesRequired: doc?.copies_required ?? type.copies_required_default,
      };
    });
  }, [query.data, docByType]);

  /** Chứng từ sẽ bị bỏ qua khi xuất "Cả hồ sơ chuyến" — chưa có file */
  const skippedTypeNames = useMemo(() => {
    if (!query.data) return [];
    return query.data.types
      .filter((t) => {
        const doc = docByType.get(t.id);
        return !doc || !versionByDoc.get(doc.id);
      })
      .map((t) => t.name);
  }, [query.data, docByType, versionByDoc]);

  return {
    ...query,
    printableItems,
    manifestRows,
    cargo: query.data?.cargo ?? [],
    skippedTypeNames,
  };
}

/** Tên người dùng cho trang bìa (khai thác viên / người kiểm tra / lãnh đạo duyệt) */
export function useUserNames(ids: (string | null | undefined)[]) {
  const cleanIds = Array.from(new Set(ids.filter(Boolean) as string[])).sort();
  return useQuery({
    queryKey: ["user-names", cleanIds],
    queryFn: async () => {
      if (cleanIds.length === 0) return new Map<string, AppUserRow>();
      const { data, error } = await supabase
        .schema("security")
        .from("app_user")
        .select("id, full_name, username, email, status")
        .in("id", cleanIds);
      if (error) throw error;
      return new Map((data ?? []).map((u) => [u.id, u as AppUserRow]));
    },
    enabled: cleanIds.length > 0,
  });
}
