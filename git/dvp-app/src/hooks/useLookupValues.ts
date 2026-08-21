import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { LookupValueRow } from "@/types/database";

/** catalog.lookup_value theo category (vd 'port', 'currency') — dùng cho fieldgroup Khiếu nại */
export function useLookupValues(categoryCode: string) {
  return useQuery({
    queryKey: ["lookup-values", categoryCode],
    queryFn: async () => {
      const { data: category, error: catErr } = await supabase
        .schema("catalog")
        .from("lookup_category")
        .select("id")
        .eq("code", categoryCode)
        .single();
      if (catErr) throw catErr;

      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .select("*")
        .eq("category_id", category.id)
        .eq("status", "active")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as LookupValueRow[];
    },
    staleTime: 5 * 60_000,
  });
}
