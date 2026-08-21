import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateLookupValueMutation,
  useUpdateLookupValueMutation,
} from "@/hooks/useLookupValuesAdmin";
import type { LookupValueRow } from "@/types/database";

const formSchema = z.object({
  code: z
    .string()
    .min(1, "Nhập mã")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Chỉ gồm chữ, số, gạch ngang/dưới, dấu chấm"),
  value: z.string().min(1, "Nhập giá trị hiển thị"),
  description: z.string().nullable(),
  display_order: z.coerce.number().int().min(0),
  status: z.enum(["active", "inactive"]),
});

type FormValues = z.infer<typeof formSchema>;

interface LookupValueFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryId: string;
  editingValue?: LookupValueRow | null;
}

export function LookupValueFormDialog({
  open,
  onOpenChange,
  categoryId,
  editingValue,
}: LookupValueFormDialogProps) {
  const createMutation = useCreateLookupValueMutation(categoryId);
  const updateMutation = useUpdateLookupValueMutation(categoryId);
  const isEditing = Boolean(editingValue);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: "",
      value: "",
      description: "",
      display_order: 99,
      status: "active",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        code: editingValue?.code ?? "",
        value: editingValue?.value ?? "",
        description: editingValue?.description ?? "",
        display_order: editingValue?.display_order ?? 99,
        status: editingValue?.status ?? "active",
      });
    }
  }, [open, editingValue, reset]);

  const onSubmit = handleSubmit((values) => {
    if (isEditing && editingValue) {
      updateMutation.mutate(
        { id: editingValue.id, ...values },
        { onSuccess: () => onOpenChange(false) }
      );
    } else {
      createMutation.mutate(
        { ...values, category_id: categoryId },
        { onSuccess: () => onOpenChange(false) }
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Sửa giá trị" : "Thêm giá trị"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="code">Mã</Label>
              <Input id="code" {...register("code")} placeholder="vd: HAIPHONG" />
              {errors.code && <p className="text-sm text-danger">{errors.code.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="display_order">Thứ tự</Label>
              <Input id="display_order" type="number" {...register("display_order")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="value">Giá trị hiển thị</Label>
            <Input id="value" {...register("value")} placeholder="vd: Cảng Hải Phòng" />
            {errors.value && <p className="text-sm text-danger">{errors.value.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Mô tả</Label>
            <Textarea id="description" {...register("description")} rows={2} />
          </div>

          <div className="space-y-1.5">
            <Label>Trạng thái</Label>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Đang dùng</SelectItem>
                    <SelectItem value="inactive">Ngừng dùng</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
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
              {isPending ? "Đang lưu…" : isEditing ? "Lưu thay đổi" : "Thêm giá trị"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
