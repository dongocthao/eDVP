import { Minus, Plus, Printer, FileDown, AlertTriangle } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { formatBytes, formatDateTime } from "@/lib/utils";
import type { PrintableItem } from "@/hooks/usePrintManifest";

export type PrintScope = "single" | "all";
export type PageScope = "all" | "specific";
export type PaperSize = "A4" | "A3";
export type Orientation = "portrait" | "landscape";
export type WatermarkOption = "none" | "da-doi-chieu" | "ban-sao" | "custom";

export interface PrintOptionsState {
  scope: PrintScope;
  pageScope: PageScope;
  pageRange: string;
  copies: number;
  paperSize: PaperSize;
  orientation: Orientation;
  watermark: WatermarkOption;
  watermarkCustomText: string;
}

export interface PrintOptionsPanelProps {
  options: PrintOptionsState;
  onChange: (patch: Partial<PrintOptionsState>) => void;
  selectedItem: PrintableItem | undefined;
  skippedTypeNames: string[];
  onPrint: () => void;
  onExportPdf: () => void;
  exporting: boolean;
  totalPagesOfSelected: number;
}

/** Panel phải Screen 3 — 2 tab "In ấn"/"Thông tin", KHÔNG có dropdown "Máy in" (đã chốt bỏ) */
export function PrintOptionsPanel({
  options,
  onChange,
  selectedItem,
  skippedTypeNames,
  onPrint,
  onExportPdf,
  exporting,
  totalPagesOfSelected,
}: PrintOptionsPanelProps) {
  return (
    <Tabs defaultValue="print" className="flex h-full flex-col">
      <TabsList className="shrink-0 px-3 pt-2">
        <TabsTrigger value="print">In ấn</TabsTrigger>
        <TabsTrigger value="info">Thông tin</TabsTrigger>
      </TabsList>

      <div className="min-h-0 flex-1 overflow-auto p-3.5">
        <TabsContent value="print" className="m-0 flex flex-col gap-4">
          <RadioGroup
            label="Phạm vi in"
            value={options.scope}
            options={[
              { value: "single", label: "Chứng từ này" },
              { value: "all", label: "Cả hồ sơ chuyến" },
            ]}
            onChange={(v) => onChange({ scope: v as PrintScope })}
          />

          {options.scope === "all" && skippedTypeNames.length > 0 && (
            <div className="flex gap-2 rounded-md bg-warning-bg px-2.5 py-2 text-sm text-warning">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {skippedTypeNames.length} chứng từ chưa có tệp sẽ bị bỏ qua:{" "}
                <span className="font-medium">{skippedTypeNames.join(", ")}</span>
              </span>
            </div>
          )}

          {options.scope === "single" && (
            <RadioGroup
              label="Trang"
              value={options.pageScope}
              options={[
                { value: "all", label: "Tất cả" },
                { value: "specific", label: "Trang cụ thể" },
              ]}
              onChange={(v) => onChange({ pageScope: v as PageScope })}
              disabled={totalPagesOfSelected <= 1}
            />
          )}
          {options.scope === "single" && options.pageScope === "specific" && (
            <Input
              placeholder="vd 1-3,5"
              value={options.pageRange}
              onChange={(e) => onChange({ pageRange: e.target.value })}
            />
          )}

          <div>
            <label className="mb-1 block text-md font-medium text-text-main">Số bản in</label>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                onClick={() => onChange({ copies: Math.max(1, options.copies - 1) })}
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <span className="w-10 text-center text-md font-medium">{options.copies}</span>
              <Button variant="secondary" size="icon" onClick={() => onChange({ copies: options.copies + 1 })}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
              <span className="text-sm text-text-sub">(không giới hạn)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-md font-medium text-text-main">Khổ giấy</label>
              <Select value={options.paperSize} onValueChange={(v) => onChange({ paperSize: v as PaperSize })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A4">A4</SelectItem>
                  <SelectItem value="A3">A3</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-md font-medium text-text-main">Hướng</label>
              <Select
                value={options.orientation}
                onValueChange={(v) => onChange({ orientation: v as Orientation })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="portrait">Dọc</SelectItem>
                  <SelectItem value="landscape">Ngang</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-md font-medium text-text-main">Đóng dấu watermark</label>
            <Select
              value={options.watermark}
              onValueChange={(v) => onChange({ watermark: v as WatermarkOption })}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Không đóng dấu</SelectItem>
                <SelectItem value="da-doi-chieu">ĐÃ ĐỐI CHIẾU</SelectItem>
                <SelectItem value="ban-sao">BẢN SAO</SelectItem>
                <SelectItem value="custom">Tuỳ chỉnh…</SelectItem>
              </SelectContent>
            </Select>
            {options.watermark === "custom" && (
              <Input
                className="mt-1.5"
                placeholder="Nhập nội dung watermark"
                value={options.watermarkCustomText}
                onChange={(e) => onChange({ watermarkCustomText: e.target.value })}
              />
            )}
          </div>

          <div className="mt-2 flex flex-col gap-2 border-t border-border-base pt-3.5">
            <Button variant="primary" onClick={onPrint} disabled={!selectedItem && options.scope === "single"}>
              <Printer className="h-3.5 w-3.5" />
              In chứng từ
            </Button>
            <Button variant="secondary" onClick={onExportPdf} disabled={exporting}>
              <FileDown className="h-3.5 w-3.5" />
              {exporting ? "Đang gộp PDF…" : "Xuất PDF gộp hồ sơ"}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="info" className="m-0 flex flex-col gap-2 text-md">
          {selectedItem ? (
            <>
              <InfoRow label="Tên chứng từ" value={selectedItem.documentType.name} />
              <InfoRow label="Nhóm" value={selectedItem.documentType.group?.name} />
              <InfoRow label="Số hiệu" value={selectedItem.documentType.form_code ?? "—"} />
              <InfoRow label="Phiên bản" value={`v${selectedItem.currentVersion.version_no}`} />
              <InfoRow label="Tên tệp" value={selectedItem.currentVersion.file_name} />
              <InfoRow label="Dung lượng" value={formatBytes(selectedItem.currentVersion.file_size_bytes)} />
              <InfoRow label="Cập nhật" value={formatDateTime(selectedItem.currentVersion.uploaded_at)} />
            </>
          ) : (
            <p className="text-text-sub">Chọn 1 chứng từ ở danh sách bên trái để xem thông tin.</p>
          )}
        </TabsContent>
      </div>
    </Tabs>
  );
}

function RadioGroup({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-md font-medium text-text-main">{label}</label>
      <div className="flex flex-col gap-1.5">
        {options.map((opt) => (
          <label
            key={opt.value}
            className="flex items-center gap-2 text-md text-text-main"
            style={{ opacity: disabled ? 0.4 : 1 }}
          >
            <input
              type="radio"
              checked={value === opt.value}
              onChange={() => onChange(opt.value)}
              disabled={disabled}
              className="h-3.5 w-3.5 accent-ocean-700"
            />
            {opt.label}
          </label>
        ))}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="flex justify-between gap-2 border-b border-border-base py-1.5">
      <span className="text-text-sub">{label}</span>
      <span className="text-right font-medium text-text-main">{value ?? "—"}</span>
    </div>
  );
}
