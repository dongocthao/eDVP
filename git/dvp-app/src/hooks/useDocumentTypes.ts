import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { DocumentGroupRow, DocumentTypeRow } from "@/types/database";

/** Toàn bộ catalog.document_type đang active — dùng cho modal "Thêm mới" (Spec_01 mục 6) */
export function useDocumentTypes() {
  return useQuery({
    queryKey: ["document-types"],
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_type")
        .select("*, group:document_group(*)")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as (DocumentTypeRow & { group: DocumentGroupRow })[];
    },
    staleTime: 5 * 60_000,
  });
}
