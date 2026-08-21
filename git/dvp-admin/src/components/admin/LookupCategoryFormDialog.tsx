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
import {
  useCreateLookupCategoryMutation,
  useUpdateLookupCategoryMutation,
} from "@/hooks/useLookupValuesAdmin";
import type { LookupCategoryRow } from "@/types/database";

const formSchema = z.object({
  code: z
    .string()
    .min(2, "Tối thiểu 2 ký tự")
    .regex(/^[a-zA-Z0-9_]+$/, "Chỉ gồm chữ, số, gạch dưới"),
  name: z.string().min(2, "Nhập tên danh mục"),
});

type FormValues = z.infer<typeof formSchema>;

interface LookupCategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingCategory?: LookupCategoryRow | null;
}

export function LookupCategoryFormDialog({
  open,
  onOpenChange,
  editingCategory,
}: LookupCategoryFormDialogProps) {
  const createMutation = useCreateLookupCategoryMutation();
  const updateMutation = useUpdateLookupCategoryMutation();
  const isEditing = Boolean(editingCategory);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { code: "", name: "" },
  });

  useEffect(() => {
    if (open) {
      reset({
        code: editingCategory?.code ?? "",
        name: editingCategory?.name ?? "",
      });
    }
  }, [open, editingCategory, reset]);

  const onSubmit = handleSubmit((values) => {
    if (isEditing && editingCategory) {
      updateMutation.mutate(
        { id: editingCategory.id, name: values.name },
        { onSuccess: () => onOpenChange(false) }
      );
    } else {
      createMutation.mutate(values, { onSuccess: () => onOpenChange(false) });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Sửa danh mục" : "Thêm danh mục dữ liệu tham chiếu"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="code">Mã danh mục</Label>
            <Input
              id="code"
              {...register("code")}
              placeholder="vd: port"
              disabled={isEditing}
            />
            {errors.code && <p className="text-sm text-danger">{errors.code.message}</p>}
            {isEditing && (
              <p className="text-sm text-text-sub">
                Không thể đổi mã danh mục sau khi tạo (đang được tham chiếu ở nơi khác).
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name">Tên danh mục</Label>
            <Input id="name" {...register("name")} placeholder="vd: Cảng biển" />
            {errors.name && <p className="text-sm text-danger">{errors.name.message}</p>}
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
              {isPending ? "Đang lưu…" : isEditing ? "Lưu thay đổi" : "Thêm danh mục"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
