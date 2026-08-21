import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useBulkImportLookupValuesMutation, useLookupValuesQuery } from "@/hooks/useLookupValuesAdmin";
import type { LookupCategoryRow } from "@/types/database";

type RowStatus = "valid" | "dup_in_file" | "dup_in_db" | "invalid";

interface ParsedRow {
  code: string;
  value: string;
  description: string | null;
  display_order: number;
  status: RowStatus;
}

const STATUS_CONFIG: Record<RowStatus, { label: string; variant: BadgeProps["variant"] }> = {
  valid: { label: "Hợp lệ", variant: "success" },
  dup_in_file: { label: "Trùng mã trong file", variant: "warning" },
  dup_in_db: { label: "Đã tồn tại trong danh mục", variant: "danger" },
  invalid: { label: "Thiếu mã/giá trị", variant: "danger" },
};

interface ImportLookupValuesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: LookupCategoryRow[];
  defaultCategoryId?: string | null;
}

function downloadTemplate() {
  const csv = "code,value,description,display_order\nHAIPHONG,Cảng Hải Phòng,,1\n";
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "mau-nhap-du-lieu-tham-chieu.csv";
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * [ĐÃ CHỐT — Spec_06 mục 2.5] Nhập hàng loạt cho lookup_value, áp dụng chung
 * cho mọi category: chọn category đích → tải file mẫu → upload file → preview
 * trước khi xác nhận ghi → báo lỗi rõ dòng nào trùng code trong cùng category.
 * Lọc trùng ở CLIENT trước khi insert (trùng trong file + trùng với DB hiện
 * có) để preview phản ánh đúng những gì sẽ thực sự được ghi.
 */
export function ImportLookupValuesDialog({
  open,
  onOpenChange,
  categories,
  defaultCategoryId,
}: ImportLookupValuesDialogProps) {
  const [categoryId, setCategoryId] = useState<string | null>(defaultCategoryId ?? null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const { data: existingValues } = useLookupValuesQuery(categoryId);
  const importMutation = useBulkImportLookupValuesMutation(categoryId);

  const existingCodes = useMemo(
    () => new Set((existingValues ?? []).map((v) => v.code.toLowerCase())),
    [existingValues]
  );

  const validRows = rows.filter((r) => r.status === "valid");

  function resetFile() {
    setRows([]);
    setFileName(null);
  }

  function normalizeRawRows(raw: Record<string, unknown>[]): ParsedRow[] {
    const seenInFile = new Set<string>();
    return raw.map((r): ParsedRow => {
      const entries: Record<string, unknown> = {};
      Object.entries(r).forEach(([k, v]) => {
        entries[k.trim().toLowerCase()] = v;
      });

      const code = String(entries.code ?? "").trim();
      const value = String(entries.value ?? "").trim();
      const descriptionRaw = entries.description;
      const description =
        descriptionRaw !== undefined && descriptionRaw !== null && String(descriptionRaw).trim()
          ? String(descriptionRaw).trim()
          : null;
      const displayOrderRaw = entries.display_order;
      const parsedOrder = Number(displayOrderRaw);
      const display_order = Number.isFinite(parsedOrder) ? parsedOrder : 99;

      if (!code || !value) {
        return { code, value, description, display_order, status: "invalid" };
      }

      const codeLower = code.toLowerCase();
      if (seenInFile.has(codeLower)) {
        return { code, value, description, display_order, status: "dup_in_file" };
      }
      seenInFile.add(codeLower);

      if (existingCodes.has(codeLower)) {
        return { code, value, description, display_order, status: "dup_in_db" };
      }

      return { code, value, description, display_order, status: "valid" };
    });
  }

  async function handleFile(file: File) {
    setFileName(file.name);
    setIsParsing(true);
    const ext = file.name.split(".").pop()?.toLowerCase();

    if (ext === "csv") {
      const Papa = (await import("papaparse")).default;
      Papa.parse<Record<string, unknown>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          setRows(normalizeRawRows(results.data));
          setIsParsing(false);
        },
        error: () => setIsParsing(false),
      });
    } else {
      const XLSX = await import("xlsx");
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
        setRows(normalizeRawRows(json));
        setIsParsing(false);
      };
      reader.onerror = () => setIsParsing(false);
      reader.readAsArrayBuffer(file);
    }
  }

  const handleConfirmImport = () => {
    if (validRows.length === 0) return;
    importMutation.mutate(
      validRows.map((r) => ({
        code: r.code,
        value: r.value,
        description: r.description,
        display_order: r.display_order,
      })),
      {
        onSuccess: () => {
          resetFile();
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetFile();
        onOpenChange(next);
      }}
    >
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Nhập dữ liệu tham chiếu từ CSV/Excel</DialogTitle>
          <DialogDescription>
            Áp dụng chung cho mọi danh mục — chọn danh mục đích, tải file mẫu
            nếu cần, rồi upload file để xem trước kết quả trước khi ghi.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <Label>Danh mục đích</Label>
              <Select
                value={categoryId ?? undefined}
                onValueChange={(v) => {
                  setCategoryId(v);
                  resetFile();
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Chọn danh mục" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="button" variant="outline" onClick={downloadTemplate}>
              <Download className="h-3.5 w-3.5" />
              Tải file mẫu
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label>File CSV hoặc Excel (.csv, .xlsx, .xls)</Label>
            <label
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border-base bg-bg-strip px-4 py-6 text-center transition-colors hover:border-ocean-500",
                !categoryId && "pointer-events-none opacity-50"
              )}
            >
              <Upload className="h-5 w-5 text-text-sub" />
              <span className="text-lg text-text-main">
                {fileName ?? "Chọn file hoặc kéo thả vào đây"}
              </span>
              <span className="text-sm text-text-sub">
                Cột bắt buộc: code, value — tuỳ chọn: description, display_order
              </span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                disabled={!categoryId}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {isParsing && <p className="text-sm text-text-sub">Đang đọc file…</p>}

          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-lg font-medium text-text-main">
                  Xem trước ({rows.length} dòng)
                </p>
                <div className="flex items-center gap-3 text-sm">
                  <span className="flex items-center gap-1 text-success">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {validRows.length} hợp lệ
                  </span>
                  {rows.length - validRows.length > 0 && (
                    <span className="flex items-center gap-1 text-danger">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {rows.length - validRows.length} bị bỏ qua
                    </span>
                  )}
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto rounded-md border border-border-base">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Mã</TableHead>
                      <TableHead>Giá trị</TableHead>
                      <TableHead>Mô tả</TableHead>
                      <TableHead className="w-16">Thứ tự</TableHead>
                      <TableHead className="w-44">Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r, idx) => (
                      <TableRow
                        key={idx}
                        className={cn(r.status !== "valid" && "bg-danger-bg/30")}
                      >
                        <TableCell className="text-text-sub">{idx + 1}</TableCell>
                        <TableCell className="font-medium">{r.code || "—"}</TableCell>
                        <TableCell>{r.value || "—"}</TableCell>
                        <TableCell className="text-text-sub">{r.description || "—"}</TableCell>
                        <TableCell>{r.display_order}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_CONFIG[r.status].variant}>
                            {STATUS_CONFIG[r.status].label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            type="button"
            onClick={handleConfirmImport}
            disabled={validRows.length === 0 || importMutation.isPending}
          >
            {importMutation.isPending
              ? "Đang nhập…"
              : `Xác nhận nhập ${validRows.length} dòng hợp lệ`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
