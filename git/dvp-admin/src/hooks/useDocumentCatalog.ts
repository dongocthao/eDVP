import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { DocumentGroupRow, DocumentTypeRow } from "@/types/database";

export interface DocumentGroupWithTypes extends DocumentGroupRow {
  document_types: DocumentTypeRow[];
}

/**
 * Cây "Nhóm tài liệu > Loại chứng từ" dùng cho cây phân quyền (ad3) và cho
 * phân hệ ad4 (Danh mục nhóm tài liệu) sau này. Chỉ lấy nhóm/loại đang active.
 */
export function useDocumentCatalogTree() {
  return useQuery({
    queryKey: ["catalog", "document-tree"],
    queryFn: async (): Promise<DocumentGroupWithTypes[]> => {
      const { data: groups, error: groupsError } = await supabase
        .schema("catalog")
        .from("document_group")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (groupsError) throw groupsError;

      const { data: types, error: typesError } = await supabase
        .schema("catalog")
        .from("document_type")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (typesError) throw typesError;

      const typesByGroup = new Map<string, DocumentTypeRow[]>();
      (types ?? []).forEach((t) => {
        const list = typesByGroup.get(t.group_id) ?? [];
        list.push(t);
        typesByGroup.set(t.group_id, list);
      });

      return (groups ?? []).map((g) => ({
        ...g,
        document_types: typesByGroup.get(g.id) ?? [],
      }));
    },
    staleTime: 5 * 60_000,
  });
}
