import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { recordLoginFailure, usePasswordLoginMutation } from "@/hooks/useAuthFlows";

const schema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(1, "Nhập mật khẩu"),
  remember: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

interface LoginPasswordViewProps {
  email: string;
  onEmailChange: (email: string) => void;
  onSuccess: (userId: string) => Promise<void>;
  onForgotPassword: () => void;
  onUseOtp: () => void;
}

export function LoginPasswordView({
  email,
  onEmailChange,
  onSuccess,
  onForgotPassword,
  onUseOtp,
}: LoginPasswordViewProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const loginMutation = usePasswordLoginMutation();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email, password: "", remember: true },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    onEmailChange(values.email);
    try {
      const data = await loginMutation.mutateAsync({
        email: values.email,
        password: values.password,
      });
      if (data.user) {
        await onSuccess(data.user.id);
      }
    } catch {
      // [ĐÃ CHỐT — Spec_07 mục 5 #2,#3] Hiện lỗi inline dưới field, KHÔNG
      // chuyển view. Đồng thời ghi nhận lần sai qua Edge Function (xem TODO ở
      // recordLoginFailure) để tự khoá sau 5 lần liên tiếp.
      const { locked } = await recordLoginFailure(values.email);
      setFormError(
        locked
          ? "Tài khoản đã bị khoá do đăng nhập sai quá 5 lần, liên hệ Quản trị hệ thống."
          : "Email hoặc mật khẩu không đúng."
      );
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-text-main">Đăng nhập</h1>
        <p className="text-base text-text-sub">Digital Voyage Portal</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" {...register("email")} placeholder="ban@vtc.com.vn" />
        {errors.email && <p className="text-sm text-danger">{errors.email.message}</p>}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Mật khẩu</Label>
        <Input id="password" type="password" {...register("password")} placeholder="••••••••" />
        {(errors.password || formError) && (
          <p className="text-sm text-danger">{errors.password?.message || formError}</p>
        )}
      </div>

      <div className="flex items-center justify-between">
        {/* TODO: Supabase client cấu hình persistSession toàn cục (xem
            lib/supabase.ts) — chưa hỗ trợ bật/tắt lưu phiên đăng nhập THEO
            TỪNG LẦN đăng nhập từ checkbox này. Nếu cần "Ghi nhớ đăng nhập"
            ảnh hưởng thật tới thời hạn phiên, cần custom storage adapter
            riêng cho trường hợp KHÔNG ghi nhớ (dùng sessionStorage thay vì
            localStorage) — hiện checkbox chỉ là UI. */}
        <label className="flex items-center gap-2 text-base text-text-sub">
          <Checkbox
            checked={watch("remember")}
            onCheckedChange={(c) => setValue("remember", c === true)}
          />
          Ghi nhớ đăng nhập
        </label>
        <button
          type="button"
          onClick={onForgotPassword}
          className="text-base text-ocean-700 hover:underline"
        >
          Quên mật khẩu?
        </button>
      </div>

      <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
        {loginMutation.isPending ? "Đang đăng nhập…" : "Đăng nhập"}
      </Button>

      <div className="relative py-1 text-center text-sm text-text-sub">
        <div className="absolute inset-x-0 top-1/2 -z-10 h-px bg-border-base" />
        <span className="bg-bg-panel px-2">hoặc</span>
      </div>

      <Button type="button" variant="outline" className="w-full" onClick={onUseOtp}>
        Đăng nhập bằng Magic Link / mã OTP
      </Button>
    </form>
  );
}
