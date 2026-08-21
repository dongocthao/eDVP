import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { OtpInput } from "@/components/auth/OtpInput";
import { useCountdown } from "@/hooks/useCountdown";
import { useOtpRequestMutation, useVerifyOtpMutation } from "@/hooks/useAuthFlows";

interface LoginOtpSentViewProps {
  email: string;
  onSuccess: (userId: string) => Promise<void>;
  onBack: () => void;
}

export function LoginOtpSentView({ email, onSuccess, onBack }: LoginOtpSentViewProps) {
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const verifyMutation = useVerifyOtpMutation();
  const resendMutation = useOtpRequestMutation();
  const { remaining, isActive, start } = useCountdown(47);

  // [ĐÃ CHỐT — Spec_07 mục 5 #5] Đủ 6 số → tự động gọi verifyOtp, không cần
  // bấm nút riêng.
  const handleComplete = async (code: string) => {
    setError(null);
    try {
      const data = await verifyMutation.mutateAsync({ email, token: code });
      if (data.user) await onSuccess(data.user.id);
    } catch {
      setError("Mã không đúng hoặc đã hết hạn.");
      setResetKey((k) => k + 1);
    }
  };

  const handleResend = async () => {
    try {
      await resendMutation.mutateAsync(email);
      start(47);
      setResetKey((k) => k + 1);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi lại mã.");
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-text-sub hover:text-text-main"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại
      </button>

      <div className="text-center">
        <h1 className="text-xl font-semibold text-text-main">Nhập mã xác thực</h1>
        <p className="text-base text-text-sub">Đã gửi mã 6 số tới {email}</p>
      </div>

      <OtpInput
        onComplete={handleComplete}
        disabled={verifyMutation.isPending}
        error={Boolean(error)}
        resetKey={resetKey}
      />

      {error && <p className="text-center text-sm text-danger">{error}</p>}
      {verifyMutation.isPending && (
        <p className="text-center text-sm text-text-sub">Đang xác thực…</p>
      )}

      <div className="text-center text-base text-text-sub">
        {isActive ? (
          <span>Gửi lại mã sau {remaining}s</span>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            className="text-ocean-700 hover:underline disabled:opacity-50"
            disabled={resendMutation.isPending}
          >
            Gửi lại mã
          </button>
        )}
      </div>
    </div>
  );
}
