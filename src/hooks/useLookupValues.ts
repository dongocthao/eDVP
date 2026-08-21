import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { LookupValueRow } from "@/types/database";

/**
 * Lấy danh sách catalog.lookup_value thuộc 1 category (lọc theo code danh mục,
 * vd 'department'). Dùng cho dropdown Bộ phận ở Screen 6 (ad1) và nơi khác.
 */
export function useLookupValuesByCategory(categoryCode: string) {
  return useQuery({
    queryKey: ["lookup-values", categoryCode],
    queryFn: async (): Promise<LookupValueRow[]> => {
      const { data: category, error: categoryError } = await supabase
        .schema("catalog")
        .from("lookup_category")
        .select("id")
        .eq("code", categoryCode)
        .maybeSingle();
      if (categoryError) throw categoryError;
      if (!category) return [];

      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .select("*")
        .eq("category_id", (category as { id: string }).id)
        .eq("status", "active")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as LookupValueRow[];
    },
    staleTime: 5 * 60_000,
  });
}

/** Alias dùng bởi module Documents. */
export function useLookupValues(categoryCode: string) {
  return useLookupValuesByCategory(categoryCode);
}
