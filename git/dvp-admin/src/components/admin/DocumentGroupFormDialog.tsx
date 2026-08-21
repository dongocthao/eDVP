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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateDocumentGroupMutation,
  useUpdateDocumentGroupMutation,
} from "@/hooks/useDocumentCatalogAdmin";
import type { AppliesToType, DocumentGroupRow } from "@/types/database";

const APPLIES_TO_OPTIONS: { value: AppliesToType; label: string }[] = [
  { value: "voyage", label: "Chuyến (voyage)" },
  { value: "time_charter", label: "Cho thuê định hạn (time charter)" },
  { value: "both", label: "Cả hai" },
];

const formSchema = z.object({
  name: z.string().min(2, "Nhập tên nhóm"),
  icon: z.string().nullable(),
  applies_to: z.enum(["voyage", "time_charter", "both"]),
  display_order: z.coerce.number().int().min(0),
});

type FormValues = z.infer<typeof formSchema>;

interface DocumentGroupFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGroup?: DocumentGroupRow | null;
}

export function DocumentGroupFormDialog({
  open,
  onOpenChange,
  editingGroup,
}: DocumentGroupFormDialogProps) {
  const createMutation = useCreateDocumentGroupMutation();
  const updateMutation = useUpdateDocumentGroupMutation();
  const isEditing = Boolean(editingGroup);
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
      name: "",
      icon: "",
      applies_to: "both",
      display_order: 99,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: editingGroup?.name ?? "",
        icon: editingGroup?.icon ?? "",
        applies_to: editingGroup?.applies_to ?? "both",
        display_order: editingGroup?.display_order ?? 99,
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
      createMutation.mutate(values, { onSuccess: () => onOpenChange(false) });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Sửa nhóm tài liệu" : "Thêm nhóm tài liệu"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Tên nhóm</Label>
            <Input id="name" {...register("name")} placeholder="vd: Tài liệu thương vụ" />
            {errors.name && <p className="text-sm text-danger">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="icon">Icon (tên lucide-react, tuỳ chọn)</Label>
            <Input id="icon" {...register("icon")} placeholder="vd: file-text" />
          </div>

          <div className="space-y-1.5">
            <Label>Áp dụng cho</Label>
            <Controller
              control={control}
              name="applies_to"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLIES_TO_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="display_order">Thứ tự hiển thị</Label>
            <Input
              id="display_order"
              type="number"
              {...register("display_order")}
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
              {isPending ? "Đang lưu…" : isEditing ? "Lưu thay đổi" : "Thêm nhóm"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
