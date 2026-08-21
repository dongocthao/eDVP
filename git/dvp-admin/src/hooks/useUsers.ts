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
// [ĐÃ CHỐT — Spec_06 mục 2.1 + Spec_07 mục 7] Dùng supabase.auth.admin.inviteUserByEmail()
// (KHÔNG dùng createUser() với mật khẩu ngẫu nhiên) để Supabase tự gửi email mời kèm
// link kích hoạt — link đó dẫn thẳng tới lv-reset (đặt mật khẩu lần đầu, xem Spec_07).
//
// ⚠️ TODO QUAN TRỌNG (bắt buộc trước khi dùng thật):
// `supabase.auth.admin.*` yêu cầu SERVICE ROLE KEY — KHÔNG BAO GIỜ được gọi trực
// tiếp từ client (browser) vì sẽ lộ service_role key. Cần tạo 1 Supabase Edge
// Function riêng (vd `admin-invite-user`), chạy ở server với service_role key
// trong biến môi trường của Edge Function (KHÔNG phải VITE_*), làm các việc:
//   1. supabase.auth.admin.inviteUserByEmail(email)
//   2. INSERT security.app_user với cùng `id` vừa trả về (full_name, username,
//      email, department_lookup_value_id, requires_mfa nếu có)
//   3. INSERT security.user_group_member cho các group_id được chọn trong form
//   4. Trả về row app_user đã tạo (hoặc lỗi rõ ràng nếu email đã tồn tại)
// Client (hook này) chỉ gọi `supabase.functions.invoke('admin-invite-user', {...})`
// — code mẫu bên dưới đã đúng cấu trúc, chỉ cần Edge Function tồn tại ở backend.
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
      // TODO: thay bằng Edge Function thật khi đã deploy (xem TODO phía trên).
      const { data, error } = await supabase.functions.invoke("admin-invite-user", {
        body: input,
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
        description:
          error.message ||
          "Edge Function admin-invite-user chưa sẵn sàng ở backend — xem TODO trong src/hooks/useUsers.ts",
      });
    },
  });
}

// -----------------------------------------------------------------------------
// RESET MẬT KHẨU — gọi Supabase Auth Admin API qua Edge Function, KHÔNG tự sinh
// mật khẩu hay tự hash. [ĐÃ CHỐT — Spec_06 mục 2.1 / API]
// ⚠️ TODO: cần Edge Function `admin-reset-password` gọi
// supabase.auth.admin.generateLink({ type: 'recovery', email }) hoặc
// supabase.auth.resetPasswordForEmail(email) với quyền service_role.
// -----------------------------------------------------------------------------
export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: async (userId: string) => {
      // TODO: thay bằng Edge Function thật khi đã deploy.
      const { data, error } = await supabase.functions.invoke("admin-reset-password", {
        body: { user_id: userId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Đã gửi email đặt lại mật khẩu.");
    },
    onError: (error: Error) => {
      toast.error("Không thể gửi email đặt lại mật khẩu", {
        description:
          error.message ||
          "Edge Function admin-reset-password chưa sẵn sàng ở backend — xem TODO trong src/hooks/useUsers.ts",
      });
    },
  });
}

// -----------------------------------------------------------------------------
// KHOÁ / MỞ KHOÁ TÀI KHOẢN
// [ĐÃ CHỐT — QUAN TRỌNG BẢO MẬT — Spec_06 mục 2.1 & A4 Consolidated_Confirmations]
// Route handler PHẢI đồng bộ CẢ 2 việc trong cùng 1 transaction nghiệp vụ:
//   (1) UPDATE security.app_user SET status = 'locked'/'active'
//       (khi unlock: reset thêm failed_login_count = 0)
//   (2) Gọi supabase.auth.admin.updateUserById(userId, { ban_duration: '876000h' })
//       để khoá vô thời hạn, hoặc ban_duration: 'none' để mở khoá.
// Nếu CHỈ làm (1) mà bỏ qua (2): tài khoản bị khoá VẪN ĐĂNG NHẬP ĐƯỢC THẬT,
// chỉ app tự ẩn UI — đây chính là lỗ hổng bảo mật bị cảnh báo ở A4.
//
// ⚠️ TODO: (2) cần service_role nên PHẢI qua Edge Function (vd `admin-set-user-lock`).
// Ở đây hook đã set cờ DB (1) ngay qua client (đi qua RLS bình thường, chỉ
// system_admin mới có quyền edit theo policy p_app_user_update), ĐỒNG THỜI gọi
// Edge Function cho (2) — nếu Edge Function chưa deploy, sẽ báo lỗi rõ ràng thay
// vì âm thầm chỉ khoá UI.
// -----------------------------------------------------------------------------
export function useSetUserLockMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, lock }: { userId: string; lock: boolean }) => {
      const { error: dbError } = await supabase
        .schema("security")
        .from("app_user")
        .update(
          lock
            ? { status: "locked" }
            : { status: "active", failed_login_count: 0 }
        )
        .eq("id", userId);
      if (dbError) throw dbError;

      // TODO: thay bằng Edge Function thật khi đã deploy (xem TODO phía trên).
      const { error: authError } = await supabase.functions.invoke(
        "admin-set-user-lock",
        { body: { user_id: userId, lock } }
      );
      if (authError) throw authError;

      return { userId, lock };
    },
    onSuccess: ({ lock }) => {
      toast.success(lock ? "Đã khoá tài khoản." : "Đã mở khoá tài khoản.");
      queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
    },
    onError: (error: Error) => {
      toast.error("Đồng bộ khoá tài khoản chưa hoàn tất", {
        description:
          "Đã set cờ DB, nhưng Edge Function admin-set-user-lock (đồng bộ Supabase Auth thật) " +
          "chưa sẵn sàng — tài khoản có thể vẫn đăng nhập được. " +
          (error.message ?? ""),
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
