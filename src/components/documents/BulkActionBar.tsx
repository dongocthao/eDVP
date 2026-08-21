import { FileSpreadsheet, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface BulkActionBarProps {
  selectedCount: number;
  onExportExcel: () => void;
  onBulkUpload: () => void;
  onClear: () => void;
  disabled?: boolean;
}

/** Bulk-action-bar — Spec_01 mục 5 hàng #13: Xuất Excel theo dòng chọn + Tải lên hàng loạt */
export function BulkActionBar({
  selectedCount,
  onExportExcel,
  onBulkUpload,
  onClear,
  disabled,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;
  return (
    <div className="flex items-center justify-between rounded-lg border border-ocean-500/40 bg-ocean-100 px-3 py-2">
      <div className="flex items-center gap-2 text-md font-medium text-ocean-800">
        <span>Đã chọn {selectedCount} chứng từ</span>
        <button
          type="button"
          onClick={onClear}
          className="rounded-full p-0.5 hover:bg-ocean-500/20"
          title="Bỏ chọn"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onExportExcel}>
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Xuất Excel (đã chọn)
        </Button>
        <Button variant="secondary" size="sm" onClick={onBulkUpload} disabled={disabled}>
          <UploadCloud className="h-3.5 w-3.5" />
          Tải lên hàng loạt
        </Button>
      </div>
    </div>
  );
}
