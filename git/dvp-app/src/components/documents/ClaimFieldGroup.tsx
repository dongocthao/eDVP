import { Input } from "@/components/ui/input";
import { ReadonlyValue } from "@/components/shared/FormField";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ClaimStatusBadge } from "@/components/documents/ClaimStatusBadge";
import { useLookupValues } from "@/hooks/useLookupValues";
import { formatDate } from "@/lib/utils";
import type { DetailMode } from "@/components/documents/DetailRibbon";
import type { ClaimRow, ClaimStatus } from "@/types/database";

const CLAIM_TYPE_LABEL: Record<ClaimRow["claim_type"], string> = {
  hull_machinery: "Thân vỏ & máy móc (H&M)",
  pi: "P&I",
  crew: "Thuyền viên",
};

export interface ClaimFieldGroupProps {
  mode: DetailMode;
  value: Partial<ClaimRow>;
  onChange: (patch: Partial<ClaimRow>) => void;
}

/**
 * Fieldgroup "Thông tin khiếu nại" — chỉ hiện khi document_type thuộc nhóm "Khiếu nại"
 * (Spec_02 mục 7, C2.9). Đọc/ghi trực tiếp docs.claim theo document_id (UNIQUE).
 */
export function ClaimFieldGroup({ mode, value, onChange }: ClaimFieldGroupProps) {
  const isEditable = mode === "editing" || mode === "adding";
  const { data: ports = [] } = useLookupValues("port");
  const { data: currencies = [] } = useLookupValues("currency");

  const portName = ports.find((p) => p.id === value.incident_port_lookup_value_id)?.value;
  const currencyCode = currencies.find(
    (c) => c.id === value.estimated_damage_currency_lookup_value_id
  )?.code;

  return (
    <section className="rounded-lg border border-info/30 bg-info-bg/40 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-md font-semibold text-info">Thông tin khiếu nại</h4>
        {value.status && <ClaimStatusBadge status={value.status as ClaimStatus} />}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-md font-medium text-text-main">Loại khiếu nại</label>
          {isEditable ? (
            <Select
              value={value.claim_type ?? ""}
              onValueChange={(v) => onChange({ claim_type: v as ClaimRow["claim_type"] })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="— Chọn —" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(CLAIM_TYPE_LABEL) as ClaimRow["claim_type"][]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {CLAIM_TYPE_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <ReadonlyValue>
              {value.claim_type ? CLAIM_TYPE_LABEL[value.claim_type] : undefined}
            </ReadonlyValue>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-md font-medium text-text-main">Loại sự cố</label>
          {isEditable ? (
            <Input
              value={value.incident_type ?? ""}
              onChange={(e) => onChange({ incident_type: e.target.value })}
            />
          ) : (
            <ReadonlyValue>{value.incident_type}</ReadonlyValue>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-md font-medium text-text-main">Cảng xảy ra sự cố</label>
          {isEditable ? (
            <Select
              value={value.incident_port_lookup_value_id ?? ""}
              onValueChange={(v) => onChange({ incident_port_lookup_value_id: v })}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="— Chọn cảng —" />
              </SelectTrigger>
              <SelectContent>
                {ports.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <ReadonlyValue>{portName}</ReadonlyValue>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-md font-medium text-text-main">Ngày xảy ra sự cố</label>
          {isEditable ? (
            <Input
              type="date"
              value={value.incident_date ?? ""}
              onChange={(e) => onChange({ incident_date: e.target.value })}
            />
          ) : (
            <ReadonlyValue>{formatDate(value.incident_date)}</ReadonlyValue>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-md font-medium text-text-main">Thiệt hại ước tính</label>
          {isEditable ? (
            <div className="flex gap-1.5">
              <Input
                type="number"
                min={0}
                value={value.estimated_damage_amount ?? ""}
                onChange={(e) =>
                  onChange({ estimated_damage_amount: e.target.value ? Number(e.target.value) : null })
                }
                className="flex-1"
              />
              <Select
                value={value.estimated_damage_currency_lookup_value_id ?? ""}
                onValueChange={(v) => onChange({ estimated_damage_currency_lookup_value_id: v })}
              >
                <SelectTrigger className="w-24">
                  <SelectValue placeholder="Tiền tệ" />
                </SelectTrigger>
                <SelectContent>
                  {currencies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <ReadonlyValue>
              {value.estimated_damage_amount
                ? `${value.estimated_damage_amount.toLocaleString("vi-VN")} ${currencyCode ?? ""}`
                : undefined}
            </ReadonlyValue>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-md font-medium text-text-main">Giám định viên</label>
          {isEditable ? (
            <Input
              value={value.surveyor ?? ""}
              onChange={(e) => onChange({ surveyor: e.target.value })}
            />
          ) : (
            <ReadonlyValue>{value.surveyor}</ReadonlyValue>
          )}
        </div>
      </div>
    </section>
  );
}
