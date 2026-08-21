import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "print"
  | "approve";

export interface PermissionScope {
  documentTypeId?: string | null;
  documentGroupId?: string | null;
  moduleCode?: string | null;
}

/**
 * Gọi security.fn_has_permission(user_id, action, document_type_id, document_group_id, module_code)
 * qua Supabase RPC (schema 'security' cần được expose trong Extra search path của project).
 * Cache theo react-query để tránh gọi lặp lại nhiều lần cho cùng 1 scope trong 1 phiên render.
 */
export function usePermission(action: PermissionAction, scope: PermissionScope = {}) {
  const { documentTypeId = null, documentGroupId = null, moduleCode = null } = scope;

  return useQuery({
    queryKey: ["permission", action, documentTypeId, documentGroupId, moduleCode],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;
      if (!userId) return false;

      const { data, error } = await supabase.schema("security").rpc("fn_has_permission", {
        p_user_id: userId,
        p_action: action,
        p_document_type_id: documentTypeId,
        p_document_group_id: documentGroupId,
        p_module_code: moduleCode,
      });

      if (error) {
        // eslint-disable-next-line no-console
        console.error("[usePermission] fn_has_permission lỗi:", error.message);
        return false;
      }
      return Boolean(data);
    },
    staleTime: 60_000,
  });
}

/**
 * Kiểm tra quyền `view` module `voyage` — dùng phổ biến nhất cho việc vào được màn hình.
 */
export function useModulePermission(action: PermissionAction, moduleCode = "voyage") {
  return usePermission(action, { moduleCode });
}
