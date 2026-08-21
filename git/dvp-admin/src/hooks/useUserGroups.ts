import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type {
  UserGroupInsert,
  UserGroupUpdate,
  UserGroupWithCount,
} from "@/types/database";

export const USER_GROUPS_QUERY_KEY = ["admin", "user-groups"] as const;

// -----------------------------------------------------------------------------
// GET danh sách nhóm + "Số thành viên" = COUNT(user_group_member) — Spec_06 mục 2.2
// -----------------------------------------------------------------------------
export function useUserGroupsQuery() {
  return useQuery({
    queryKey: USER_GROUPS_QUERY_KEY,
    queryFn: async (): Promise<UserGroupWithCount[]> => {
      const { data: groups, error: groupsError } = await supabase
        .schema("security")
        .from("user_group")
        .select("*")
        .order("display_order", { ascending: true });
      if (groupsError) throw groupsError;

      const { data: memberships, error: memberError } = await supabase
        .schema("security")
        .from("user_group_member")
        .select("group_id");
      if (memberError) throw memberError;

      const countByGroup = new Map<string, number>();
      (memberships ?? []).forEach((m) => {
        countByGroup.set(m.group_id, (countByGroup.get(m.group_id) ?? 0) + 1);
      });

      return (groups ?? []).map((g) => ({
        ...g,
        member_count: countByGroup.get(g.id) ?? 0,
      }));
    },
  });
}

export function useCreateUserGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: UserGroupInsert) => {
      const { data, error } = await supabase
        .schema("security")
        .from("user_group")
        .insert(input)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Đã thêm nhóm người dùng.");
      queryClient.invalidateQueries({ queryKey: USER_GROUPS_QUERY_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể thêm nhóm", { description: error.message });
    },
  });
}

export function useUpdateUserGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: UserGroupUpdate & { id: string }) => {
      const { data, error } = await supabase
        .schema("security")
        .from("user_group")
        .update(input)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Đã cập nhật nhóm người dùng.");
      queryClient.invalidateQueries({ queryKey: USER_GROUPS_QUERY_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể cập nhật nhóm", { description: error.message });
    },
  });
}

// [Spec_06 mục 7 - Edge case] Xoá user_group đang có thành viên → cảnh báo rõ số
// người sẽ mất quyền, confirm trước khi xoá. Việc cảnh báo/confirm nằm ở UI
// (GroupFormDialog / trang danh sách) trước khi gọi mutation này.
export function useDeleteUserGroupMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (groupId: string) => {
      const { error } = await supabase
        .schema("security")
        .from("user_group")
        .delete()
        .eq("id", groupId);
      if (error) throw error;
      return groupId;
    },
    onSuccess: () => {
      toast.success("Đã xoá nhóm người dùng.");
      queryClient.invalidateQueries({ queryKey: USER_GROUPS_QUERY_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể xoá nhóm", { description: error.message });
    },
  });
}
