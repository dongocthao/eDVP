import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { VesselRow } from "@/types/database";

/** core.vessel active list — dùng cho select "Tên tàu" ở modal Khởi tạo chuyến đi */
export function useVessels() {
  return useQuery({
    queryKey: ["vessels"],
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("core")
        .from("vessel")
        .select("id, company_id, name, code, is_active")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as VesselRow[];
    },
    staleTime: 5 * 60_000,
  });
}
