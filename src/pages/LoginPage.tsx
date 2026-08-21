import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Ship } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  fetchAppUserSecurityInfo,
  getTotpFactorId,
  recordLoginSuccess,
} from "@/hooks/useAuthFlows";
import { LoginPasswordView } from "@/components/auth/LoginPasswordView";
import { LoginOtpRequestView } from "@/components/auth/LoginOtpRequestView";
import { LoginOtpSentView } from "@/components/auth/LoginOtpSentView";
import { LoginMfaView } from "@/components/auth/LoginMfaView";
import { LoginForgotView } from "@/components/auth/LoginForgotView";
import { LoginResetView } from "@/components/auth/LoginResetView";

type LoginView =
  | "lv-password"
  | "lv-otp-request"
  | "lv-otp-sent"
  | "lv-mfa"
  | "lv-forgot"
  | "lv-reset";

/**
 * Màn hình Đăng nhập — 6 sub-view chuyển bằng local state (không route riêng
 * cho từng sub-view), map trực tiếp Supabase Auth theo Spec_07_Login.md.
 * THIẾT KẾ: card trắng bo góc giữa màn hình, nền gradient ocean-900→ocean-700
 * phủ toàn màn, logo/tên hệ thống phía trên card.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const [view, setView] = useState<LoginView>("lv-password");
  const [email, setEmail] = useState("");
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);

  // [Spec_07 mục 7 - Edge case] lv-reset CHỈ vào được qua link trong email —
  // Supabase tự thiết lập session tạm khi user click link và báo qua sự kiện
  // PASSWORD_RECOVERY. Lắng nghe sự kiện này để tự chuyển sang lv-reset thay
  // vì có 1 nút điều hướng thẳng như "Xem demo" trong mockup.
  useEffect(() => {
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setView("lv-reset");
      }
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  // [ĐÃ CHỐT — Spec_07 mục 2, LOGIC QUAN TRỌNG] Sau khi signInWithPassword
  // hoặc verifyOtp THÀNH CÔNG: kiểm tra security.app_user.requires_mfa —
  // true thì bắt buộc qua lv-mfa trước, false thì vào thẳng /dashboard.
  const proceedAfterPrimaryAuth = async (userId: string) => {
    const info = await fetchAppUserSecurityInfo(userId);

    if (info.isLocked) {
      await supabase.auth.signOut();
      throw new Error(
        "Tài khoản đã bị khoá do đăng nhập sai quá 5 lần, liên hệ Quản trị hệ thống."
      );
    }

    await recordLoginSuccess(userId);

    if (info.requiresMfa) {
      const factorId = await getTotpFactorId();
      if (!factorId) {
        await supabase.auth.signOut();
        throw new Error(
          "Tài khoản yêu cầu MFA nhưng chưa thiết lập TOTP — liên hệ Quản trị hệ thống."
        );
      }
      setPendingUserId(userId);
      setView("lv-mfa");
      return;
    }

    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-br from-ocean-900 to-ocean-700 px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5 text-white">
        <Ship className="h-7 w-7" />
        <span className="text-2xl font-semibold tracking-wide">
          Digital Voyage Portal
        </span>
      </div>

      <div className="w-full max-w-modal-sm rounded-xl bg-bg-panel p-8 shadow-xl">
        {view === "lv-password" && (
          <LoginPasswordView
            email={email}
            onEmailChange={setEmail}
            onSuccess={proceedAfterPrimaryAuth}
            onForgotPassword={() => setView("lv-forgot")}
            onUseOtp={() => setView("lv-otp-request")}
          />
        )}

        {view === "lv-otp-request" && (
          <LoginOtpRequestView
            email={email}
            onEmailChange={setEmail}
            onSent={() => setView("lv-otp-sent")}
            onBack={() => setView("lv-password")}
          />
        )}

        {view === "lv-otp-sent" && (
          <LoginOtpSentView
            email={email}
            onSuccess={proceedAfterPrimaryAuth}
            onBack={() => setView("lv-otp-request")}
          />
        )}

        {view === "lv-mfa" && pendingUserId && (
          <LoginMfaView
            userId={pendingUserId}
            onSuccess={() => navigate("/dashboard", { replace: true })}
          />
        )}

        {view === "lv-forgot" && (
          <LoginForgotView
            email={email}
            onEmailChange={setEmail}
            onBack={() => setView("lv-password")}
          />
        )}

        {view === "lv-reset" && (
          <LoginResetView onSuccess={() => navigate("/dashboard", { replace: true })} />
        )}
      </div>
    </div>
  );
}
