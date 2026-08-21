import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { VoyageRow } from "@/types/database";

/** GET voyage + vessel (breadcrumb "Chuyến 05/2026" / "VTC OCEAN 09") — Spec_01 mục 2.1 */
export function useVoyage(voyageId: string | undefined) {
  return useQuery({
    queryKey: ["voyage", voyageId],
    queryFn: async () => {
      if (!voyageId) throw new Error("Thiếu voyageId");
      const { data, error } = await supabase
        .schema("core")
        .from("voyage")
        .select("*, vessel:vessel_id(id, name, code)")
        .eq("id", voyageId)
        .is("deleted_at", null)
        .single();

      if (error) throw error;
      return data as VoyageRow;
    },
    enabled: !!voyageId,
  });
}
