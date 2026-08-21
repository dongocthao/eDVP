import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Info } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateDocumentTypeMutation,
  useUpdateDocumentTypeMutation,
} from "@/hooks/useDocumentCatalogAdmin";
import type { DocumentTypeRow } from "@/types/database";

const ICON_COLOR_OPTIONS = ["blue", "purple", "green", "orange", "red", "cyan"];

const formSchema = z.object({
  name: z.string().min(2, "Nhập tên loại chứng từ"),
  form_code: z.string().nullable(),
  default_sla_hours: z.coerce.number().int().min(1, "Tối thiểu 1 giờ"),
  mandatory_default: z.boolean(),
  copies_required_default: z.coerce.number().int().min(1, "Tối thiểu 1 bản"),
  icon: z.string().nullable(),
  icon_color: z.string().nullable(),
  requires_approval: z.boolean(),
  display_order: z.coerce.number().int().min(0),
});

type FormValues = z.infer<typeof formSchema>;

interface DocumentTypeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: string;
  editingType?: DocumentTypeRow | null;
}

export function DocumentTypeFormDialog({
  open,
  onOpenChange,
  groupId,
  editingType,
}: DocumentTypeFormDialogProps) {
  const createMutation = useCreateDocumentTypeMutation(groupId);
  const updateMutation = useUpdateDocumentTypeMutation(groupId);
  const isEditing = Boolean(editingType);
  const isPending = createMutation.isPending || updateMutation.isPending;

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
      name: "",
      form_code: "",
      default_sla_hours: 48,
      mandatory_default: false,
      copies_required_default: 1,
      icon: "",
      icon_color: "blue",
      requires_approval: false,
      display_order: 99,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: editingType?.name ?? "",
        form_code: editingType?.form_code ?? "",
        default_sla_hours: editingType?.default_sla_hours ?? 48,
        mandatory_default: editingType?.mandatory_default ?? false,
        copies_required_default: editingType?.copies_required_default ?? 1,
        icon: editingType?.icon ?? "",
        icon_color: editingType?.icon_color ?? "blue",
        requires_approval: editingType?.requires_approval ?? false,
        display_order: editingType?.display_order ?? 99,
      });
    }
  }, [open, editingType, reset]);

  const onSubmit = handleSubmit((values) => {
    if (isEditing && editingType) {
      updateMutation.mutate(
        { id: editingType.id, ...values },
        { onSuccess: () => onOpenChange(false) }
      );
    } else {
      createMutation.mutate(
        { ...values, group_id: groupId },
        { onSuccess: () => onOpenChange(false) }
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Sửa loại chứng từ" : "Thêm loại chứng từ"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Tên chứng từ</Label>
            <Input id="name" {...register("name")} placeholder="vd: Vận đơn gốc (Bill of Lading)" />
            {errors.name && <p className="text-sm text-danger">{errors.name.message}</p>}
            <p className="flex items-start gap-1.5 text-sm text-text-sub">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              Đây là nơi ĐÚNG để đổi tên loại chứng từ — tên này dùng CHUNG cho
              mọi chuyến đi. Ở màn Chi tiết chứng từ, field này chỉ đọc để tránh
              đổi nhầm tên toàn hệ thống khi chỉ muốn sửa 1 chứng từ cụ thể.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="form_code">Số hiệu chứng từ (mã form)</Label>
              <Input id="form_code" {...register("form_code")} placeholder="vd: HS-02-01" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="default_sla_hours">SLA mặc định (giờ)</Label>
              <Input
                id="default_sla_hours"
                type="number"
                {...register("default_sla_hours")}
              />
              {errors.default_sla_hours && (
                <p className="text-sm text-danger">{errors.default_sla_hours.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="copies_required_default">Số bản gợi ý mặc định</Label>
              <Input
                id="copies_required_default"
                type="number"
                {...register("copies_required_default")}
              />
              {errors.copies_required_default && (
                <p className="text-sm text-danger">
                  {errors.copies_required_default.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="display_order">Thứ tự hiển thị</Label>
              <Input id="display_order" type="number" {...register("display_order")} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="icon">Icon (tên lucide-react, tuỳ chọn)</Label>
              <Input id="icon" {...register("icon")} placeholder="vd: file-text" />
            </div>
            <div className="space-y-1.5">
              <Label>Màu icon</Label>
              <Controller
                control={control}
                name="icon_color"
                render={({ field }) => (
                  <Select value={field.value ?? undefined} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Chọn màu" />
                    </SelectTrigger>
                    <SelectContent>
                      {ICON_COLOR_OPTIONS.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-lg">
              <Checkbox
                checked={watch("mandatory_default")}
                onCheckedChange={(checked) =>
                  setValue("mandatory_default", checked === true)
                }
              />
              Bắt buộc theo mặc định (khi khởi tạo chuyến mới)
            </label>
            <label className="flex items-center gap-2 text-lg">
              <Checkbox
                checked={watch("requires_approval")}
                onCheckedChange={(checked) =>
                  setValue("requires_approval", checked === true)
                }
              />
              Yêu cầu phê duyệt
            </label>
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
              {isPending ? "Đang lưu…" : isEditing ? "Lưu thay đổi" : "Thêm loại chứng từ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
