import { useState } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForgotPasswordMutation } from "@/hooks/useAuthFlows";

interface LoginForgotViewProps {
  email: string;
  onEmailChange: (email: string) => void;
  onBack: () => void;
}

// [ĐÃ CHỐT — Spec_07 mục 5 #9] Chỉ hiện banner thành công, KHÔNG tự chuyển
// sang lv-reset — lv-reset chỉ vào được qua link thật trong email.
export function LoginForgotView({ email, onEmailChange, onBack }: LoginForgotViewProps) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mutation = useForgotPasswordMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await mutation.mutateAsync(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi email, thử lại sau.");
    }
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-text-sub hover:text-text-main"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Quay lại đăng nhập
      </button>

      <div>
        <h1 className="text-xl font-semibold text-text-main">Quên mật khẩu?</h1>
        <p className="text-base text-text-sub">Nhập email để nhận liên kết đặt lại mật khẩu</p>
      </div>

      {sent ? (
        <div className="flex flex-col items-center gap-2 rounded-md bg-success-bg p-4 text-center">
          <MailCheck className="h-6 w-6 text-success" />
          <p className="text-lg font-medium text-success">Đã gửi email đặt lại mật khẩu</p>
          <p className="text-base text-text-sub">
            Kiểm tra hộp thư {email} và làm theo hướng dẫn trong email.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">Email</Label>
            <Input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="ban@vtc.com.vn"
              required
            />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? "Đang gửi…" : "Gửi liên kết đặt lại mật khẩu"}
          </Button>
        </form>
      )}
    </div>
  );
}
