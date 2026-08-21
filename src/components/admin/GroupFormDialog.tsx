import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateUserGroupMutation,
  useUpdateUserGroupMutation,
} from "@/hooks/useUserGroups";
import type { UserGroupWithCount } from "@/types/database";

const formSchema = z.object({
  code: z
    .string()
    .min(2, "Tối thiểu 2 ký tự")
    .regex(/^[a-zA-Z0-9_]+$/, "Chỉ gồm chữ, số, gạch dưới"),
  name: z.string().min(2, "Nhập tên nhóm"),
  description: z.string().nullable(),
});

type FormValues = z.infer<typeof formSchema>;

interface GroupFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGroup?: UserGroupWithCount | null;
}

export function GroupFormDialog({
  open,
  onOpenChange,
  editingGroup,
}: GroupFormDialogProps) {
  const createMutation = useCreateUserGroupMutation();
  const updateMutation = useUpdateUserGroupMutation();
  const isEditing = Boolean(editingGroup);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { code: "", name: "", description: "" },
  });

  useEffect(() => {
    if (open) {
      reset({
        code: editingGroup?.code ?? "",
        name: editingGroup?.name ?? "",
        description: editingGroup?.description ?? "",
      });
    }
  }, [open, editingGroup, reset]);

  const onSubmit = handleSubmit((values) => {
    if (isEditing && editingGroup) {
      updateMutation.mutate(
        { id: editingGroup.id, ...values },
        { onSuccess: () => onOpenChange(false) }
      );
    } else {
      createMutation.mutate(
        { ...values, display_order: 99 },
        { onSuccess: () => onOpenChange(false) }
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Sửa nhóm người dùng" : "Thêm nhóm người dùng"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Mã nhóm</Label>
            <Input
              id="code"
              {...register("code")}
              placeholder="vd: operations"
              disabled={isEditing}
            />
            {errors.code && <p className="text-sm text-danger">{errors.code.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name">Tên nhóm</Label>
            <Input id="name" {...register("name")} placeholder="vd: Khai Thác" />
            {errors.name && <p className="text-sm text-danger">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Mô tả</Label>
            <Textarea id="description" {...register("description")} rows={3} />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Huỷ
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Đang lưu…" : isEditing ? "Lưu thay đổi" : "Thêm nhóm"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
