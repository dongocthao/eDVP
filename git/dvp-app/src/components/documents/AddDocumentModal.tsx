import { useState } from "react";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import type { DocumentTypeRow } from "@/types/database";

const schema = z.object({
  document_type_id: z.string().min(1, "Vui lòng chọn loại chứng từ"),
  mandatory: z.boolean().optional(),
  copies_required: z.coerce.number().int().positive("Số bản phải lớn hơn 0").optional(),
  sla_due_at: z.string().optional(),
});

export interface AddDocumentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentTypes: DocumentTypeRow[];
  existingTypeIds: Set<string>;
  onSubmit: (values: {
    document_type_id: string;
    mandatory?: boolean;
    copies_required?: number;
    sla_due_at?: string | null;
  }) => Promise<void>;
  isSubmitting?: boolean;
}

/** Modal "Thêm mới" — Spec_01 mục 6, chỉ gán document_type, không upload file tại đây */
export function AddDocumentModal({
  open,
  onOpenChange,
  documentTypes,
  existingTypeIds,
  onSubmit,
  isSubmitting,
}: AddDocumentModalProps) {
  const [typeId, setTypeId] = useState("");
  const [mandatory, setMandatory] = useState<boolean | undefined>(undefined);
  const [copies, setCopies] = useState("");
  const [slaDate, setSlaDate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const reset = () => {
    setTypeId("");
    setMandatory(undefined);
    setCopies("");
    setSlaDate("");
    setErrors({});
  };

  const selectedType = documentTypes.find((t) => t.id === typeId);

  const handleSubmit = async () => {
    const parsed = schema.safeParse({
      document_type_id: typeId,
      mandatory,
      copies_required: copies || undefined,
      sla_due_at: slaDate || undefined,
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fieldErrors[issue.path[0] as string] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    await onSubmit({
      document_type_id: parsed.data.document_type_id,
      mandatory: parsed.data.mandatory ?? selectedType?.mandatory_default,
      copies_required: parsed.data.copies_required ?? selectedType?.copies_required_default,
      sla_due_at: parsed.data.sla_due_at ? new Date(parsed.data.sla_due_at).toISOString() : null,
    });
    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent widthClassName="max-w-modal-md">
        <DialogHeader>
          <DialogTitle>Thêm mới chứng từ</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3.5">
          <div>
            <label className="mb-1 block text-md font-medium text-text-main">
              Loại chứng từ <span className="text-danger">*</span>
            </label>
            <Select value={typeId} onValueChange={setTypeId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="— Chọn loại chứng từ —" />
              </SelectTrigger>
              <SelectContent>
                {documentTypes.map((t) => (
                  <SelectItem key={t.id} value={t.id} disabled={existingTypeIds.has(t.id)}>
                    {t.name}
                    {existingTypeIds.has(t.id) ? " (đã có)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.document_type_id && (
              <p className="mt-1 text-sm text-danger">{errors.document_type_id}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-md font-medium text-text-main">Bắt buộc</label>
              <Select
                value={mandatory === undefined ? "default" : mandatory ? "yes" : "no"}
                onValueChange={(v) =>
                  setMandatory(v === "default" ? undefined : v === "yes")
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">
                    Theo mặc định loại chứng từ
                    {selectedType ? ` (${selectedType.mandatory_default ? "Bắt buộc" : "Không"})` : ""}
                  </SelectItem>
                  <SelectItem value="yes">Bắt buộc</SelectItem>
                  <SelectItem value="no">Không bắt buộc</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-md font-medium text-text-main">Số bản</label>
              <Input
                type="number"
                min={1}
                placeholder={String(selectedType?.copies_required_default ?? 1)}
                value={copies}
                onChange={(e) => setCopies(e.target.value)}
              />
              {errors.copies_required && (
                <p className="mt-1 text-sm text-danger">{errors.copies_required}</p>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-md font-medium text-text-main">
              Hạn SLA (tuỳ chọn)
            </label>
            <Input type="date" value={slaDate} onChange={(e) => setSlaDate(e.target.value)} />
            <p className="mt-1 text-sm text-text-sub">
              Có thể đặt trong quá khứ (phục vụ nhập bù dữ liệu cũ).
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Đang lưu…" : "Lưu"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
