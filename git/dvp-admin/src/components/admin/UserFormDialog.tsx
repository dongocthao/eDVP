import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLookupValuesByCategory } from "@/hooks/useLookupValues";
import { useUserGroupsQuery } from "@/hooks/useUserGroups";
import { useInviteUserMutation } from "@/hooks/useUsers";

const formSchema = z.object({
  full_name: z.string().min(2, "Nhập họ tên đầy đủ"),
  username: z
    .string()
    .min(3, "Tối thiểu 3 ký tự")
    .regex(/^[a-zA-Z0-9._]+$/, "Chỉ gồm chữ, số, dấu chấm, gạch dưới"),
  email: z.string().email("Email không hợp lệ"),
  department_lookup_value_id: z.string().nullable(),
  requires_mfa: z.boolean(),
  group_ids: z.array(z.string()).min(1, "Chọn ít nhất 1 nhóm quyền"),
});

type FormValues = z.infer<typeof formSchema>;

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UserFormDialog({ open, onOpenChange }: UserFormDialogProps) {
  const { data: departments } = useLookupValuesByCategory("department");
  const { data: groups } = useUserGroupsQuery();
  const inviteMutation = useInviteUserMutation();

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      full_name: "",
      username: "",
      email: "",
      department_lookup_value_id: null,
      requires_mfa: false,
      group_ids: [],
    },
  });

  const selectedGroupIds = watch("group_ids");

  const onSubmit = handleSubmit((values) => {
    inviteMutation.mutate(values, {
      onSuccess: () => {
        reset();
        onOpenChange(false);
      },
    });
  });

  const toggleGroup = (groupId: string, checked: boolean) => {
    const next = checked
      ? [...selectedGroupIds, groupId]
      : selectedGroupIds.filter((id) => id !== groupId);
    setValue("group_ids", next, { shouldValidate: true });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Thêm người dùng</DialogTitle>
          <DialogDescription>
            Hệ thống sẽ gửi email mời kích hoạt tài khoản — người dùng tự đặt mật
            khẩu lần đầu qua link trong email, không cần Admin cấp mật khẩu tạm.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Họ tên</Label>
              <Input id="full_name" {...register("full_name")} placeholder="Nguyễn Văn A" />
              {errors.full_name && (
                <p className="text-sm text-danger">{errors.full_name.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="username">Tài khoản</Label>
              <Input id="username" {...register("username")} placeholder="nguyenvana" />
              {errors.username && (
                <p className="text-sm text-danger">{errors.username.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" {...register("email")} placeholder="a@vtc.com.vn" />
            {errors.email && <p className="text-sm text-danger">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Bộ phận</Label>
            <Controller
              control={control}
              name="department_lookup_value_id"
              render={({ field }) => (
                <Select
                  value={field.value ?? undefined}
                  onValueChange={(v) => field.onChange(v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn bộ phận" />
                  </SelectTrigger>
                  <SelectContent>
                    {(departments ?? []).map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Nhóm quyền</Label>
            <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-md border border-border-base p-3">
              {(groups ?? []).map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-lg">
                  <Checkbox
                    checked={selectedGroupIds.includes(g.id)}
                    onCheckedChange={(checked) => toggleGroup(g.id, checked === true)}
                  />
                  {g.name}
                </label>
              ))}
            </div>
            {errors.group_ids && (
              <p className="text-sm text-danger">{errors.group_ids.message}</p>
            )}
          </div>

          <label className="flex items-center gap-2 text-lg">
            <Checkbox
              checked={watch("requires_mfa")}
              onCheckedChange={(checked) => setValue("requires_mfa", checked === true)}
            />
            Bắt buộc xác thực 2 lớp (MFA) khi đăng nhập
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={inviteMutation.isPending}
            >
              Huỷ
            </Button>
            <Button type="submit" disabled={inviteMutation.isPending}>
              {inviteMutation.isPending ? "Đang gửi lời mời…" : "Gửi lời mời"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
