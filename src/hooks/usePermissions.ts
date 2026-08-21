import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type {
  PermissionActionField,
  PermissionRow,
  PermissionTargetType,
} from "@/types/database";
import type { PermissionScopeSelection } from "@/types/permissionScope";

const PERMISSIONS_QUERY_KEY = "admin-permissions" as const;

function permissionsQueryKey(scope: PermissionScopeSelection) {
  return [PERMISSIONS_QUERY_KEY, scope.type, scopeIdOf(scope)] as const;
}

function scopeIdOf(scope: PermissionScopeSelection): string {
  switch (scope.type) {
    case "module":
      return scope.moduleCode;
    case "document_group":
      return scope.documentGroupId;
    case "document_type":
      return scope.documentTypeId;
  }
}

// -----------------------------------------------------------------------------
// GET toàn bộ permission tại 1 scope đang chọn ở cây trái.
// [ĐÃ CHỐT — Spec_06 mục 2.3 lưu ý quan trọng] mỗi lần đổi node cây = tải lại
// lưới matrix3 tương ứng scope đó, KHÔNG gộp nhiều scope trong 1 lưới.
// -----------------------------------------------------------------------------
export function usePermissionsForScope(scope: PermissionScopeSelection | null) {
  return useQuery({
    queryKey: scope ? permissionsQueryKey(scope) : [PERMISSIONS_QUERY_KEY, "none"],
    enabled: Boolean(scope),
    queryFn: async (): Promise<PermissionRow[]> => {
      if (!scope) return [];
      let query = supabase.schema("security").from("permission").select("*");

      if (scope.type === "module") {
        query = query.eq("scope_type", "module").eq("module_code", scope.moduleCode);
      } else if (scope.type === "document_group") {
        query = query
          .eq("scope_type", "document_group")
          .eq("document_group_id", scope.documentGroupId);
      } else {
        query = query
          .eq("scope_type", "document_type")
          .eq("document_type_id", scope.documentTypeId);
      }

      const { data, error } = await query.order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as PermissionRow[];
    },
  });
}

interface AddTargetInput {
  scope: PermissionScopeSelection;
  targetType: PermissionTargetType;
  targetId: string; // user_id hoặc user_group_id tuỳ targetType
}

// -----------------------------------------------------------------------------
// TICK CHỌN TARGET → INSERT NGAY 1 dòng permission rỗng (toàn bộ can_*=false).
// [ĐÃ CHỐT — Spec_06 mục 2.3 & mục 5 #2] Ghi thẳng DB, KHÔNG giữ ở local state
// trước, để tránh mất dữ liệu nếu người dùng rời trang giữa chừng.
//
// RÀNG BUỘC: DB đã có 6 UNIQUE partial index chống trùng (target, scope cụ thể)
// — xem uk_permission_user_module/doc_group/doc_type và uk_permission_group_*
// trong DVP_Database_Schema_v1.2.sql mục 10. Nếu insert trùng, Postgres trả lỗi
// code '23505' (unique_violation) — bắt lỗi này và hiện thông báo thân thiện
// thay vì để crash hoặc hiện lỗi kỹ thuật khó hiểu.
// -----------------------------------------------------------------------------
export function useAddPermissionTargetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ scope, targetType, targetId }: AddTargetInput) => {
      const scopeFields =
        scope.type === "module"
          ? { scope_type: "module" as const, module_code: scope.moduleCode }
          : scope.type === "document_group"
          ? {
              scope_type: "document_group" as const,
              document_group_id: scope.documentGroupId,
            }
          : {
              scope_type: "document_type" as const,
              document_type_id: scope.documentTypeId,
            };

      const targetFields =
        targetType === "user"
          ? { target_type: "user" as const, user_id: targetId, user_group_id: null }
          : {
              target_type: "user_group" as const,
              user_group_id: targetId,
              user_id: null,
            };

      const { data, error } = await supabase
        .schema("security")
        .from("permission")
        .insert({
          ...scopeFields,
          ...targetFields,
          can_view: false,
          can_create: false,
          can_edit: false,
          can_delete: false,
          can_print: false,
          can_approve: false,
        })
        .select()
        .single();

      if (error) {
        if (error.code === "23505") {
          // Unique violation — đã tồn tại đúng 1 dòng cho (target, scope) này.
          throw new PermissionAlreadyExistsError();
        }
        throw error;
      }
      return data as PermissionRow;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: permissionsQueryKey(variables.scope) });
    },
    onError: (error: unknown, variables) => {
      if (error instanceof PermissionAlreadyExistsError) {
        toast.warning("Đã có quyền cho mục này rồi", {
          description: "Xem lại lưới bên dưới — dòng quyền tương ứng đã tồn tại.",
        });
        // Đồng bộ lại lưới để hiện đúng dòng đã có sẵn (phòng khi UI đang lệch).
        queryClient.invalidateQueries({ queryKey: permissionsQueryKey(variables.scope) });
        return;
      }
      const message = error instanceof Error ? error.message : "Lỗi không xác định";
      toast.error("Không thể thêm quyền", { description: message });
    },
  });
}

class PermissionAlreadyExistsError extends Error {
  constructor() {
    super("Đã có quyền cho mục này rồi");
    this.name = "PermissionAlreadyExistsError";
  }
}

// -----------------------------------------------------------------------------
// AUTOSAVE — PATCH ngay khi tick/bỏ tick checkbox hành động hoặc đổi
// inherit_to_children/is_denied. [ĐÃ CHỐT — Spec_06 mục 2.3 & mục 5 #3]
// Việc debounce ~300ms khi tick nhiều ô liên tiếp được xử lý ở
// usePermissionAutosave() (hooks/usePermissionAutosave.ts) — hook này chỉ lo
// phần gọi API PATCH thật.
// -----------------------------------------------------------------------------
type PermissionPatch = Partial<
  Pick<PermissionRow, PermissionActionField | "inherit_to_children" | "is_denied">
>;
interface UpdatePermissionVars {
  id: string;
  patch: PermissionPatch;
}
interface UpdatePermissionContext {
  previous?: PermissionRow[];
}

export function useUpdatePermissionMutation(scope: PermissionScopeSelection | null) {
  const queryClient = useQueryClient();
  return useMutation<PermissionRow, Error, UpdatePermissionVars, UpdatePermissionContext>({
    mutationFn: async ({ id, patch }) => {
      const { data, error } = await supabase
        .schema("security")
        .from("permission")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as PermissionRow;
    },
    // Optimistic update: checkbox phải phản hồi NGAY, không chờ network — nhất
    // là khi có debounce ~300ms phía trên (usePermissionAutosave).
    onMutate: async ({ id, patch }) => {
      if (!scope) return {};
      const key = permissionsQueryKey(scope);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PermissionRow[]>(key);
      if (previous) {
        queryClient.setQueryData<PermissionRow[]>(
          key,
          previous.map((p) => (p.id === id ? { ...p, ...patch } : p))
        );
      }
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (scope && context?.previous) {
        queryClient.setQueryData(permissionsQueryKey(scope), context.previous);
      }
      toast.error("Không thể lưu thay đổi quyền", { description: error.message });
    },
    onSuccess: (data) => {
      if (!scope) return;
      const key = permissionsQueryKey(scope);
      const current = queryClient.getQueryData<PermissionRow[]>(key);
      if (current) {
        queryClient.setQueryData(
          key,
          current.map((p) => (p.id === data.id ? data : p))
        );
      }
    },
  });
}

// -----------------------------------------------------------------------------
// XOÁ 1 dòng permission (icon "x" cuối lưới).
// -----------------------------------------------------------------------------
export function useDeletePermissionMutation(scope: PermissionScopeSelection | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .schema("security")
        .from("permission")
        .delete()
        .eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => {
      toast.success("Đã xoá quyền.");
      if (scope) {
        queryClient.invalidateQueries({ queryKey: permissionsQueryKey(scope) });
      }
    },
    onError: (error: Error) => {
      toast.error("Không thể xoá quyền", { description: error.message });
    },
  });
}
