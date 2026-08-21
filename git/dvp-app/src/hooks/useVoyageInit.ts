import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { VoyageInitFormValues } from "@/components/documents/voyageInitSchema";
import type { VoyageRow } from "@/types/database";

export class DuplicateVoyageCodeError extends Error {}

/**
 * POST tạo voyage mới — Spec_04 mục 2. `voyage_year` là NOT NULL trong schema nhưng KHÔNG có
 * field riêng trên form (theo đúng danh sách field ở Spec_04) → suy ra tự động từ `start_date`
 * (hoặc năm hiện tại nếu chưa nhập ngày bắt đầu), ghi rõ giả định này ở đây.
 *
 * Sau INSERT, schema v1.2 đã có trigger `trg_seed_documents_on_voyage_insert` TỰ ĐỘNG tạo sẵn
 * docs.document cho mọi document_type đang active — KHÔNG cần code gì thêm ở frontend.
 */
export function useCreateVoyage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { values: VoyageInitFormValues; createdBy: string | null }) => {
      const { values, createdBy } = params;
      const voyageYear = values.start_date
        ? new Date(values.start_date).getFullYear()
        : new Date().getFullYear();

      const { data, error } = await supabase
        .schema("core")
        .from("voyage")
        .insert({
          voyage_code: values.voyage_code,
          voyage_symbol: values.voyage_symbol || null,
          contract_code: values.contract_code || null,
          contract_date: values.contract_date || null,
          vessel_id: values.vessel_id,
          operation_type: values.operation_type,
          voyage_year: voyageYear,
          operation_code: values.operation_code || null,
          operator_user_id: values.operator_user_id || null,
          department_lookup_value_id: values.department_lookup_value_id || null,
          start_date: values.start_date || null,
          end_date: values.end_date || null,
          description: values.description || null,
          created_by: createdBy,
        })
        .select()
        .single();

      if (error) {
        if ((error as { code?: string }).code === "23505") {
          throw new DuplicateVoyageCodeError("Ký hiệu chuyến đã tồn tại cho tàu này");
        }
        throw error;
      }
      return data as VoyageRow;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["nav-tree"] });
    },
  });
}
