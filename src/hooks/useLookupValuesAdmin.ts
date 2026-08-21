import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { LookupCategoryRow, LookupValueRow } from "@/types/database";

export const LOOKUP_CATEGORIES_KEY = ["catalog", "lookup-categories"] as const;
export const lookupValuesKey = (categoryId: string) =>
  ["catalog", "lookup-values", categoryId] as const;

// -----------------------------------------------------------------------------
// catalog.lookup_category
// -----------------------------------------------------------------------------
export function useLookupCategoriesQuery() {
  return useQuery({
    queryKey: LOOKUP_CATEGORIES_KEY,
    queryFn: async (): Promise<LookupCategoryRow[]> => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_category")
        .select("*")
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as LookupCategoryRow[];
    },
  });
}

export function useCreateLookupCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { code: string; name: string }) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_category")
        .insert(input)
        .select()
        .single();
      if (error) {
        if (error.code === "23505") {
          throw new Error("Mã danh mục này đã tồn tại.");
        }
        throw error;
      }
      return data as LookupCategoryRow;
    },
    onSuccess: () => {
      toast.success("Đã thêm danh mục.");
      queryClient.invalidateQueries({ queryKey: LOOKUP_CATEGORIES_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể thêm danh mục", { description: error.message });
    },
  });
}

export function useUpdateLookupCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_category")
        .update({ name })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as LookupCategoryRow;
    },
    onSuccess: () => {
      toast.success("Đã cập nhật danh mục.");
      queryClient.invalidateQueries({ queryKey: LOOKUP_CATEGORIES_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật danh mục", { description: error.message });
    },
  });
}

// Xoá category sẽ CASCADE xoá toàn bộ lookup_value bên trong (FK ON DELETE
// CASCADE, xem DVP_Database_Schema_v1.2.sql mục 04) — UI phải cảnh báo rõ số
// lượng giá trị sẽ mất trước khi cho xoá (xử lý ở ConfirmDialog tại trang).
export function useDeleteLookupCategoryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .schema("catalog")
        .from("lookup_category")
        .delete()
        .eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => {
      toast.success("Đã xoá danh mục.");
      queryClient.invalidateQueries({ queryKey: LOOKUP_CATEGORIES_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể xoá danh mục", { description: error.message });
    },
  });
}

// -----------------------------------------------------------------------------
// catalog.lookup_value
// -----------------------------------------------------------------------------
export function useLookupValuesQuery(categoryId: string | null) {
  return useQuery({
    queryKey: categoryId ? lookupValuesKey(categoryId) : ["catalog", "lookup-values", "none"],
    enabled: Boolean(categoryId),
    queryFn: async (): Promise<LookupValueRow[]> => {
      if (!categoryId) return [];
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .select("*")
        .eq("category_id", categoryId)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as LookupValueRow[];
    },
  });
}

export type LookupValueInput = Partial<LookupValueRow> &
  Pick<LookupValueRow, "category_id" | "code" | "value">;

export function useCreateLookupValueMutation(categoryId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LookupValueInput) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .insert(input)
        .select()
        .single();
      if (error) {
        if (error.code === "23505") {
          throw new Error(`Mã "${input.code}" đã tồn tại trong danh mục này.`);
        }
        throw error;
      }
      return data as LookupValueRow;
    },
    onSuccess: () => {
      toast.success("Đã thêm giá trị.");
      if (categoryId) queryClient.invalidateQueries({ queryKey: lookupValuesKey(categoryId) });
    },
    onError: (error: Error) => {
      toast.error("Không thể thêm giá trị", { description: error.message });
    },
  });
}

export function useUpdateLookupValueMutation(categoryId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<LookupValueRow> & { id: string }) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) {
        if (error.code === "23505") {
          throw new Error("Mã này đã tồn tại trong danh mục.");
        }
        throw error;
      }
      return data as LookupValueRow;
    },
    onSuccess: () => {
      toast.success("Đã cập nhật giá trị.");
      if (categoryId) queryClient.invalidateQueries({ queryKey: lookupValuesKey(categoryId) });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật giá trị", { description: error.message });
    },
  });
}

export function useDeleteLookupValueMutation(categoryId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .delete()
        .eq("id", id);
      if (error) {
        if (error.code === "23503") {
          throw new Error(
            "Không thể xoá vì giá trị này đang được dùng ở nơi khác trong hệ thống."
          );
        }
        throw error;
      }
      return id;
    },
    onSuccess: () => {
      toast.success("Đã xoá giá trị.");
      if (categoryId) queryClient.invalidateQueries({ queryKey: lookupValuesKey(categoryId) });
    },
    onError: (error: Error) => {
      toast.error("Không thể xoá giá trị", { description: error.message });
    },
  });
}

// -----------------------------------------------------------------------------
// NHẬP HÀNG LOẠT (CSV/Excel) — [ĐÃ CHỐT — Spec_06 mục 2.5]
// Chèn nhiều dòng 1 lượt sau khi đã lọc trùng ở phía client (xem
// components/admin/ImportLookupValuesDialog.tsx) — nếu vẫn có dòng trùng lọt
// qua (race condition hiếm), Postgres sẽ chặn ở UNIQUE (category_id, code) và
// toàn bộ batch insert bị rollback; UI báo lỗi rõ ràng thay vì âm thầm mất dữ liệu.
// -----------------------------------------------------------------------------
export function useBulkImportLookupValuesMutation(categoryId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      rows: Pick<LookupValueRow, "code" | "value" | "description" | "display_order">[]
    ) => {
      if (!categoryId) throw new Error("Chưa chọn danh mục đích.");
      const payload = rows.map((r) => ({ ...r, category_id: categoryId }));
      const { data, error } = await supabase
        .schema("catalog")
        .from("lookup_value")
        .insert(payload)
        .select();
      if (error) {
        if (error.code === "23505") {
          throw new Error(
            "Một số mã đã tồn tại trong danh mục (có thể vừa được người khác thêm) — vui lòng tải lại và kiểm tra lại preview."
          );
        }
        throw error;
      }
      return (data ?? []) as LookupValueRow[];
    },
    onSuccess: (data) => {
      toast.success(`Đã nhập thành công ${data.length} dòng.`);
      if (categoryId) queryClient.invalidateQueries({ queryKey: lookupValuesKey(categoryId) });
    },
    onError: (error: Error) => {
      toast.error("Nhập dữ liệu thất bại", { description: error.message });
    },
  });
}
