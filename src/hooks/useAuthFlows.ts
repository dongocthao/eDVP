import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

// -----------------------------------------------------------------------------
// Sau khi signInWithPassword / verifyOtp THÀNH CÔNG, kiểm tra
// security.app_user.requires_mfa + status của chính user đó (RLS cho phép tự
// đọc dòng của mình: `id = auth.uid()`). [ĐÃ CHỐT — Spec_07 mục 2 lưu ý kiến
// trúc quan trọng]
// -----------------------------------------------------------------------------
export interface AppUserSecurityInfo {
  requiresMfa: boolean;
  isLocked: boolean;
}

export async function fetchAppUserSecurityInfo(userId: string): Promise<AppUserSecurityInfo> {
  const { data, error } = await supabase
    .schema("security")
    .from("app_user")
    .select("requires_mfa, status")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return {
    requiresMfa: data.requires_mfa,
    isLocked: data.status === "locked",
  };
}

// -----------------------------------------------------------------------------
// lv-password — supabase.auth.signInWithPassword()
// -----------------------------------------------------------------------------
export function usePasswordLoginMutation() {
  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },
  });
}

// [ĐÃ CHỐT — Spec_07 mục 5 #3] Ghi nhận đăng nhập SAI để khoá sau 5 lần liên
// tiếp. Route thật cần gọi security.fn_record_login_failure(user_id), nhưng ở
// thời điểm này (signInWithPassword vừa thất bại) client CHƯA có session nên
// KHÔNG đọc được security.app_user để tự resolve user_id từ email (RLS chỉ
// cho tự đọc dòng của chính mình). Vì vậy bắt buộc phải qua Edge Function chạy
// service_role để tra email → user_id rồi gọi hàm RPC.
//
// ⚠️ TODO: tạo Edge Function `auth-record-login-failure` nhận { email }, dùng
// service_role để: (1) tra auth.users theo email lấy user id, (2) gọi
// `security.fn_record_login_failure(user_id)`, (3) trả về { locked: boolean }
// để client hiện đúng thông báo "Tài khoản đã bị khoá do đăng nhập sai quá 5
// lần, liên hệ Quản trị hệ thống" khi vừa chạm mốc khoá.
export async function recordLoginFailure(email: string): Promise<{ locked: boolean }> {
  try {
    const { data, error } = await supabase.functions.invoke("auth-record-login-failure", {
      body: { email },
    });
    if (error) throw error;
    return (data as { locked: boolean }) ?? { locked: false };
  } catch {
    // Edge Function chưa deploy — không chặn luồng đăng nhập, chỉ bỏ qua việc
    // ghi nhận (tài khoản sẽ không tự khoá cho tới khi Edge Function sẵn sàng).
    return { locked: false };
  }
}

// Đăng nhập ĐÚNG: user đã có session (auth.uid() khả dụng) nên có thể gọi RPC
// trực tiếp từ client — fn_record_login_success là SECURITY DEFINER nên tự xử
// lý UPDATE security.app_user mà không cần service_role.
export async function recordLoginSuccess(userId: string): Promise<void> {
  const { error } = await supabase.schema("security").rpc("fn_record_login_success", {
    p_user_id: userId,
  });
  if (error) {
    // eslint-disable-next-line no-console
    console.error("[auth] Không thể reset failed_login_count:", error.message);
  }
}

// -----------------------------------------------------------------------------
// lv-otp-request — supabase.auth.signInWithOtp({email}) — DÙNG CHUNG 1 API cho
// cả Magic Link và mã OTP 6 số; khác biệt nằm ở template email cấu hình trên
// Supabase Dashboard, không phải ở code client. [Spec_07 mục 2]
// -----------------------------------------------------------------------------
export function useOtpRequestMutation() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      if (error) throw error;
    },
  });
}

// -----------------------------------------------------------------------------
// lv-otp-sent — supabase.auth.verifyOtp()
// -----------------------------------------------------------------------------
export function useVerifyOtpMutation() {
  return useMutation({
    mutationFn: async ({ email, token }: { email: string; token: string }) => {
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "email",
      });
      if (error) throw error;
      return data;
    },
  });
}

// -----------------------------------------------------------------------------
// lv-mfa — supabase.auth.mfa.challenge() + verify(). Supabase có sẵn TOTP MFA
// factor, không tự xây. [Spec_07 mục 2]
// -----------------------------------------------------------------------------
export async function getTotpFactorId(): Promise<string | null> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  const totp = data.totp?.find((f) => f.status === "verified");
  return totp?.id ?? null;
}

export function useMfaChallengeMutation() {
  return useMutation({
    mutationFn: async (factorId: string) => {
      const { data, error } = await supabase.auth.mfa.challenge({ factorId });
      if (error) throw error;
      return data;
    },
  });
}

export function useMfaVerifyMutation() {
  return useMutation({
    mutationFn: async ({
      factorId,
      challengeId,
      code,
    }: {
      factorId: string;
      challengeId: string;
      code: string;
    }) => {
      const { data, error } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
      if (error) throw error;
      return data;
    },
  });
}

// [ĐÃ CHỐT — Spec_07 mục 5 #8] Backup code KHÔNG được Supabase Auth hỗ trợ sẵn
// cho TOTP MFA → tự quản lý qua security.mfa_backup_code (chỉ SECURITY DEFINER
// mới đọc/ghi được, bảng này KHÔNG có RLS policy nào mở cho client — xem
// DVP_Database_Schema_v1.2.sql mục 14). Do đó bắt buộc verify qua Edge Function.
//
// ⚠️ TODO: tạo Edge Function `auth-verify-backup-code` nhận { user_id, code },
// dùng service_role để: (1) hash code người dùng nhập, (2) so khớp với
// security.mfa_backup_code.code_hash CHƯA có used_at, (3) nếu khớp: set
// used_at = now() + cấp session đầy đủ (hoặc trả về 1 flag để client tự nâng
// AAL), nếu sai: trả lỗi "Mã không đúng/đã dùng".
export async function verifyBackupCode(
  userId: string,
  code: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke("auth-verify-backup-code", {
      body: { user_id: userId, code },
    });
    if (error) throw error;
    return (data as { success: boolean }) ?? { success: false };
  } catch (err) {
    return {
      success: false,
      message:
        "Edge Function auth-verify-backup-code chưa sẵn sàng ở backend — không thể xác minh mã dự phòng lúc này. " +
        (err instanceof Error ? err.message : ""),
    };
  }
}

// -----------------------------------------------------------------------------
// lv-forgot — supabase.auth.resetPasswordForEmail()
// -----------------------------------------------------------------------------
export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
    },
  });
}

// -----------------------------------------------------------------------------
// lv-reset — supabase.auth.updateUser({password}) — chỉ vào được qua link
// trong email (Supabase tự thiết lập session tạm từ token trong URL, xử lý
// bởi sự kiện onAuthStateChange 'PASSWORD_RECOVERY' ở LoginPage).
// -----------------------------------------------------------------------------
export function useUpdatePasswordMutation() {
  return useMutation({
    mutationFn: async (password: string) => {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      return data;
    },
  });
}
