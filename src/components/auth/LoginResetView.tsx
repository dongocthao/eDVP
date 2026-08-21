import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { useUpdatePasswordMutation } from "@/hooks/useAuthFlows";

// [ĐÃ CHỐT — Spec_07 mục 6] Tối thiểu 8 ký tự + 1 chữ hoa + 1 chữ số — KHÔNG
// bắt buộc ký tự đặc biệt (cân bằng an toàn và trải nghiệm nhập liệu).
const schema = z
  .object({
    password: z
      .string()
      .min(8, "Tối thiểu 8 ký tự")
      .regex(/[A-Z]/, "Cần ít nhất 1 chữ hoa")
      .regex(/[0-9]/, "Cần ít nhất 1 chữ số"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

type FormValues = z.infer<typeof schema>;

interface LoginResetViewProps {
  onSuccess: () => void;
}

export function LoginResetView({ onSuccess }: LoginResetViewProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const mutation = useUpdatePasswordMutation();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await mutation.mutateAsync(values.password);
      onSuccess();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Không thể cập nhật mật khẩu.");
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-text-main">Đặt mật khẩu mới</h1>
        <p className="text-base text-text-sub">Nhập mật khẩu mới cho tài khoản của bạn</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="new-password">Mật khẩu mới</Label>
        <Input id="new-password" type="password" {...register("password")} placeholder="••••••••" />
        {errors.password && <p className="text-sm text-danger">{errors.password.message}</p>}
        <PasswordStrengthMeter password={watch("password")} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirm-password">Xác nhận mật khẩu mới</Label>
        <Input
          id="confirm-password"
          type="password"
          {...register("confirmPassword")}
          placeholder="••••••••"
        />
        {errors.confirmPassword && (
          <p className="text-sm text-danger">{errors.confirmPassword.message}</p>
        )}
      </div>

      {formError && <p className="text-sm text-danger">{formError}</p>}

      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? "Đang cập nhật…" : "Cập nhật mật khẩu"}
      </Button>
    </form>
  );
}
