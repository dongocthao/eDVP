import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type { AppUserWithGroups, UserGroupRow } from "@/types/database";

export const USERS_QUERY_KEY = ["admin", "users"] as const;

// -----------------------------------------------------------------------------
// GET danh sách người dùng + TẤT CẢ nhóm họ thuộc (N-N qua user_group_member)
// [ĐÃ CHỐT — Spec_06 mục 2.1] hiển thị dạng nhiều chip nhỏ, không giới hạn 1 nhóm chính.
// -----------------------------------------------------------------------------
export function useUsersQuery() {
  return useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: async (): Promise<AppUserWithGroups[]> => {
      const { data: users, error: usersError } = await supabase
        .schema("security")
        .from("app_user")
        .select("*")
        .order("full_name", { ascending: true });
      if (usersError) throw usersError;

      const { data: memberships, error: memberError } = await supabase
        .schema("security")
        .from("user_group_member")
        .select("user_id, group_id");
      if (memberError) throw memberError;

      const { data: groups, error: groupsError } = await supabase
        .schema("security")
        .from("user_group")
        .select("id, code, name");
      if (groupsError) throw groupsError;

      const groupById = new Map(
        (groups ?? []).map((g) => [g.id, g as Pick<UserGroupRow, "id" | "code" | "name">])
      );
      const groupsByUser = new Map<string, Pick<UserGroupRow, "id" | "code" | "name">[]>();
      (memberships ?? []).forEach((m) => {
        const g = groupById.get(m.group_id);
        if (!g) return;
        const list = groupsByUser.get(m.user_id) ?? [];
        list.push(g);
        groupsByUser.set(m.user_id, list);
      });

      return (users ?? []).map((u) => ({
        ...u,
        groups: groupsByUser.get(u.id) ?? [],
      }));
    },
  });
}

// -----------------------------------------------------------------------------
// TẠO NGƯỜI DÙNG MỚI
// [ĐÃ CHỐT — Spec_06 mục 2.1 + Spec_07 mục 7] Dùng Edge Function chạy với
// service_role để gọi supabase.auth.admin.inviteUserByEmail() ở backend, rồi
// ghi security.app_user / security.user_group_member. Client không giữ hoặc gọi
// service_role trực tiếp.
// -----------------------------------------------------------------------------
export interface InviteUserInput {
  full_name: string;
  username: string;
  email: string;
  department_lookup_value_id: string | null;
  requires_mfa: boolean;
  group_ids: string[];
}

export function useInviteUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: InviteUserInput) => {
      const { data, error } = await supabase.functions.invoke("admin-user-auth", {
        body: { action: "invite-user", ...input },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Đã gửi lời mời kích hoạt tài khoản qua email.");
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể tạo người dùng", {
        description: error.message,
      });
    },
  });
}

// -----------------------------------------------------------------------------
// RESET MẬT KHẨU — gọi Supabase Auth qua Edge Function backend, KHÔNG tự sinh
// mật khẩu hay gọi từ browser. [ĐÃ CHỐT — Spec_06 mục 2.1 / API]
// -----------------------------------------------------------------------------
export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke("admin-user-auth", {
        body: { action: "reset-password", user_id: userId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Đã gửi email đặt lại mật khẩu.");
    },
    onError: (error: Error) => {
      toast.error("Không thể gửi email đặt lại mật khẩu", {
        description: error.message,
      });
    },
  });
}

// -----------------------------------------------------------------------------
// KHOÁ / MỞ KHOÁ TÀI KHOẢN
// [ĐÃ CHỐT — QUAN TRỌNG BẢO MẬT — Spec_06 mục 2.1 & A4 Consolidated_Confirmations]
// Edge Function đồng bộ CẢ 2 việc ở backend: update security.app_user và gọi
// supabase.auth.admin.updateUserById(..., { ban_duration }) bằng service_role.
// Client không set riêng cờ DB trước để tránh trạng thái "UI khoá nhưng Auth
// vẫn đăng nhập được" nếu backend lỗi.
// -----------------------------------------------------------------------------
export function useSetUserLockMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, lock }: { userId: string; lock: boolean }) => {
      const { error } = await supabase.functions.invoke("admin-user-auth", {
        body: { action: "set-user-lock", user_id: userId, lock },
      });
      if (error) throw error;

      return { userId, lock };
    },
    onSuccess: ({ lock }) => {
      toast.success(lock ? "Đã khoá tài khoản." : "Đã mở khoá tài khoản.");
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
    onError: (error: Error) => {
      toast.error("Không thể đồng bộ khoá tài khoản", {
        description: error.message,
      });
    },
  });
}

// -----------------------------------------------------------------------------
// XOÁ NGƯỜI DÙNG — [ĐÃ CHỐT] Soft-delete: dùng chung nút "Khoá" vĩnh viễn, KHÔNG
// xoá cứng auth.users (tránh vỡ FK created_by/updated_by ở khắp hệ thống).
// Về bản chất gọi lại đúng luồng khoá ở trên — tách hook riêng để UI có thể hiện
// nhãn/nội dung confirm khác (nhấn mạnh "vĩnh viễn").
// -----------------------------------------------------------------------------
export function useSoftDeleteUserMutation() {
  const lockMutation = useSetUserLockMutation();
  return {
    ...lockMutation,
    mutate: (userId: string) => lockMutation.mutate({ userId, lock: true }),
    mutateAsync: (userId: string) => lockMutation.mutateAsync({ userId, lock: true }),
  };
}
