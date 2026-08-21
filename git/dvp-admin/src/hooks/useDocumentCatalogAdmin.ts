import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { DocumentGroupRow, DocumentTypeRow } from "@/types/database";

export const DOCUMENT_GROUPS_KEY = ["catalog", "document-groups"] as const;
export const documentTypesKey = (groupId: string) =>
  ["catalog", "document-types", groupId] as const;

// -----------------------------------------------------------------------------
// catalog.document_group
// -----------------------------------------------------------------------------
export function useDocumentGroupsQuery() {
  return useQuery({
    queryKey: DOCUMENT_GROUPS_KEY,
    queryFn: async (): Promise<DocumentGroupRow[]> => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_group")
        .select("*")
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as DocumentGroupRow[];
    },
  });
}

export type DocumentGroupInput = Partial<DocumentGroupRow> &
  Pick<DocumentGroupRow, "name">;

export function useCreateDocumentGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: DocumentGroupInput) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_group")
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data as DocumentGroupRow;
    },
    onSuccess: () => {
      toast.success("Đã thêm nhóm tài liệu.");
      queryClient.invalidateQueries({ queryKey: DOCUMENT_GROUPS_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể thêm nhóm tài liệu", { description: error.message });
    },
  });
}

export function useUpdateDocumentGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<DocumentGroupRow> & { id: string }) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_group")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as DocumentGroupRow;
    },
    onSuccess: () => {
      toast.success("Đã cập nhật nhóm tài liệu.");
      queryClient.invalidateQueries({ queryKey: DOCUMENT_GROUPS_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật nhóm tài liệu", { description: error.message });
    },
  });
}

// [Spec_06 mục 7 - Edge case] Xoá document_group cứng có thể vỡ FK nếu còn
// document_type tham chiếu → soft-delete (is_active=false) thay vì DELETE thật.
export function useSoftDeleteDocumentGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .schema("catalog")
        .from("document_group")
        .update({ is_active: isActive })
        .eq("id", id);
      if (error) throw error;
      return { id, isActive };
    },
    onSuccess: ({ isActive }) => {
      toast.success(isActive ? "Đã bật lại nhóm tài liệu." : "Đã ẩn nhóm tài liệu.");
      queryClient.invalidateQueries({ queryKey: DOCUMENT_GROUPS_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật trạng thái nhóm tài liệu", {
        description: error.message,
      });
    },
  });
}

// -----------------------------------------------------------------------------
// catalog.document_type
// -----------------------------------------------------------------------------
export function useDocumentTypesQuery(groupId: string | null) {
  return useQuery({
    queryKey: groupId ? documentTypesKey(groupId) : ["catalog", "document-types", "none"],
    enabled: Boolean(groupId),
    queryFn: async (): Promise<DocumentTypeRow[]> => {
      if (!groupId) return [];
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_type")
        .select("*")
        .eq("group_id", groupId)
        .order("display_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as DocumentTypeRow[];
    },
  });
}

export type DocumentTypeInput = Partial<DocumentTypeRow> &
  Pick<DocumentTypeRow, "name" | "group_id">;

export function useCreateDocumentTypeMutation(groupId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: DocumentTypeInput) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_type")
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data as DocumentTypeRow;
    },
    onSuccess: () => {
      toast.success("Đã thêm loại chứng từ.");
      if (groupId) queryClient.invalidateQueries({ queryKey: documentTypesKey(groupId) });
    },
    onError: (error: Error) => {
      toast.error("Không thể thêm loại chứng từ", { description: error.message });
    },
  });
}

// ⚠️ Đây là nơi ĐÚNG để sửa "Tên chứng từ" (document_type.name) — khác với
// Screen 2 (Chi tiết chứng từ) nơi field này PHẢI readonly vì sửa ở đó sẽ vô
// tình đổi tên loại chứng từ dùng CHUNG cho mọi chuyến (xem A1/Consolidated_
// Confirmations.md). Ở đây là màn quản trị danh mục dùng chung nên sửa là đúng.
export function useUpdateDocumentTypeMutation(groupId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<DocumentTypeRow> & { id: string }) => {
      const { data, error } = await supabase
        .schema("catalog")
        .from("document_type")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as DocumentTypeRow;
    },
    onSuccess: () => {
      toast.success("Đã cập nhật loại chứng từ.");
      if (groupId) queryClient.invalidateQueries({ queryKey: documentTypesKey(groupId) });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật loại chứng từ", { description: error.message });
    },
  });
}

// [Spec_06 mục 7 - Edge case] Xoá document_type đang có docs.document tham
// chiếu → CHẶN xoá cứng, dùng soft-delete is_active=false.
export function useSoftDeleteDocumentTypeMutation(groupId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .schema("catalog")
        .from("document_type")
        .update({ is_active: isActive })
        .eq("id", id);
      if (error) throw error;
      return { id, isActive };
    },
    onSuccess: ({ isActive }) => {
      toast.success(isActive ? "Đã bật lại loại chứng từ." : "Đã ẩn loại chứng từ.");
      if (groupId) queryClient.invalidateQueries({ queryKey: documentTypesKey(groupId) });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật trạng thái loại chứng từ", {
        description: error.message,
      });
    },
  });
}
