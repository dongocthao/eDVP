import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOtpRequestMutation } from "@/hooks/useAuthFlows";

interface LoginOtpRequestViewProps {
  email: string;
  onEmailChange: (email: string) => void;
  onSent: () => void;
  onBack: () => void;
}

// [Spec_07 mục 2] Magic Link và mã OTP 6 số dùng CHUNG 1 API
// (supabase.auth.signInWithOtp) — khác biệt nằm ở template email cấu hình
// trên Supabase Dashboard, không phải ở code client.
export function LoginOtpRequestView({
  email,
  onEmailChange,
  onSent,
  onBack,
}: LoginOtpRequestViewProps) {
  const [method, setMethod] = useState<"magic_link" | "otp_code">("otp_code");
  const [error, setError] = useState<string | null>(null);
  const mutation = useOtpRequestMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email) {
      setError("Nhập email trước.");
      return;
    }
    try {
      await mutation.mutateAsync(email);
      onSent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi, thử lại sau.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-text-sub hover:text-text-main"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại
      </button>

      <div>
        <h1 className="text-xl font-semibold text-text-main">Đăng nhập không mật khẩu</h1>
        <p className="text-base text-text-sub">Chọn cách nhận mã để đăng nhập</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="otp-email">Email</Label>
        <Input
          id="otp-email"
          type="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="ban@vtc.com.vn"
        />
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 rounded-md border border-border-base p-3 text-lg has-[:checked]:border-ocean-600 has-[:checked]:bg-ocean-100">
          <input
            type="radio"
            name="otp-method"
            checked={method === "magic_link"}
            onChange={() => setMethod("magic_link")}
          />
          Gửi Magic Link qua email
        </label>
        <label className="flex items-center gap-2 rounded-md border border-border-base p-3 text-lg has-[:checked]:border-ocean-600 has-[:checked]:bg-ocean-100">
          <input
            type="radio"
            name="otp-method"
            checked={method === "otp_code"}
            onChange={() => setMethod("otp_code")}
          />
          Gửi mã OTP 6 số qua email
        </label>
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}

      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending
          ? "Đang gửi…"
          : method === "magic_link"
          ? "Gửi liên kết đăng nhập"
          : "Gửi mã đăng nhập"}
      </Button>
    </form>
  );
}
