import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ReadonlyValue } from "@/components/shared/FormField";
import type { DetailMode } from "@/components/documents/DetailRibbon";
import type { ExtractFieldSlot } from "@/hooks/useDocumentDetail";

export interface ExtractFieldsTabProps {
  mode: DetailMode;
  slots: ExtractFieldSlot[];
  onChangeValue: (index: number, value: string) => void;
  onChangeLabel: (index: number, label: string) => void;
  onAddCustomField: () => void;
  onRemoveCustomField: (index: number) => void;
}

/** Tab "Trích yếu" — 1 dòng / template + các đầu mục tự do (custom_label) — Spec_02 mục 5 hàng #5 */
export function ExtractFieldsTab({
  mode,
  slots,
  onChangeValue,
  onChangeLabel,
  onAddCustomField,
  onRemoveCustomField,
}: ExtractFieldsTabProps) {
  const isEditable = mode === "editing" || mode === "adding";

  if (slots.length === 0 && !isEditable) {
    return (
      <div className="flex h-32 items-center justify-center text-md text-text-sub">
        Chưa có trích yếu nào
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {slots.map((slot, index) => (
        <div key={slot.id ?? `new-${index}`} className="flex items-start gap-2">
          <div className="w-40 shrink-0 pt-1.5">
            {slot.isCustom && isEditable ? (
              <Input
                value={slot.custom_label ?? ""}
                onChange={(e) => onChangeLabel(index, e.target.value)}
                placeholder="Tên trường"
                className="text-md"
              />
            ) : (
              <label className="text-md font-medium text-text-main">
                {slot.label}
                {slot.is_required && isEditable && <span className="text-danger"> *</span>}
              </label>
            )}
          </div>
          <div className="min-w-0 flex-1">
            {isEditable ? (
              <Input
                type={slot.data_type === "date" ? "date" : slot.data_type === "number" ? "number" : "text"}
                value={slot.value}
                onChange={(e) => onChangeValue(index, e.target.value)}
              />
            ) : (
              <ReadonlyValue>{slot.value}</ReadonlyValue>
            )}
          </div>
          {slot.isCustom && isEditable && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onRemoveCustomField(index)}
              title="Xoá đầu mục"
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" />
            </Button>
          )}
        </div>
      ))}

      {isEditable && (
        <Button variant="secondary" size="sm" onClick={onAddCustomField} className="self-start">
          <Plus className="h-3.5 w-3.5" />
          Thêm đầu mục trích yếu
        </Button>
      )}
    </div>
  );
}
