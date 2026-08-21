import {
  Plus,
  Pencil,
  Save,
  X as XIcon,
  Trash2,
  UploadCloud,
  Download,
  Columns2,
  Printer,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type DetailMode = "view" | "editing" | "adding";

export interface DetailRibbonProps {
  mode: DetailMode;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canView: boolean;
  canPrint: boolean;
  readOnly: boolean;
  canCompare: boolean;
  saving: boolean;
  onAdd: () => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onAddVersion: () => void;
  onDownload: () => void;
  onCompare: () => void;
  onPrint: () => void;
  onShare: () => void;
}

function RibbonGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-between border-r border-border-base px-2.5 py-1.5 last:border-r-0">
      <div className="flex flex-1 items-center gap-1.5">{children}</div>
      <span className="text-xs text-text-sub">{label}</span>
    </div>
  );
}

/** Ribbon Screen 2 — mode Xem/Thêm mới/Chỉnh sửa, giữ đúng logic setDocMode của mockup gốc */
export function DetailRibbon({
  mode,
  canCreate,
  canEdit,
  canDelete,
  canView,
  canPrint,
  readOnly,
  canCompare,
  saving,
  onAdd,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  onAddVersion,
  onDownload,
  onCompare,
  onPrint,
  onShare,
}: DetailRibbonProps) {
  const isEditingLike = mode === "editing" || mode === "adding";

  return (
    <div className={cn("flex h-ribbon shrink-0 items-stretch border-b border-border-base bg-white px-2")}>
      <RibbonGroup label="Chế độ">
        {!isEditingLike && canCreate && !readOnly && (
          <Button variant="primary" size="sm" onClick={onAdd}>
            <Plus className="h-3.5 w-3.5" />
            Thêm mới
          </Button>
        )}
        {!isEditingLike && canEdit && !readOnly && (
          <Button variant="secondary" size="sm" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" />
            Chỉnh sửa
          </Button>
        )}
        {isEditingLike && (
          <>
            <Button variant="primary" size="sm" onClick={onSave} disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? "Đang lưu…" : "Lưu"}
            </Button>
            <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
              <XIcon className="h-3.5 w-3.5" />
              Huỷ
            </Button>
          </>
        )}
      </RibbonGroup>

      {!isEditingLike && (
        <RibbonGroup label="Dữ liệu">
          {canDelete && !readOnly && (
            <Button variant="secondary" size="sm" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" />
              Xoá
            </Button>
          )}
        </RibbonGroup>
      )}

      {!isEditingLike && (
        <RibbonGroup label="Tệp tin">
          {canEdit && !readOnly && (
            <Button variant="ghost" size="sm" onClick={onAddVersion} title="Thêm phiên bản">
              <UploadCloud className="h-3.5 w-3.5" />
              Thêm phiên bản
            </Button>
          )}
          {canView && (
            <Button variant="ghost" size="sm" onClick={onDownload} title="Tải xuống">
              <Download className="h-3.5 w-3.5" />
              Tải xuống
            </Button>
          )}
          {canView && canCompare && (
            <Button variant="ghost" size="sm" onClick={onCompare} title="So sánh 2 phiên bản">
              <Columns2 className="h-3.5 w-3.5" />
              So sánh
            </Button>
          )}
        </RibbonGroup>
      )}

      {!isEditingLike && (
        <RibbonGroup label="Xuất / chia sẻ">
          {canPrint && (
            <Button variant="ghost" size="sm" onClick={onPrint} title="In">
              <Printer className="h-3.5 w-3.5" />
              In
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onShare} title="Chia sẻ nội bộ">
            <Share2 className="h-3.5 w-3.5" />
            Chia sẻ
          </Button>
        </RibbonGroup>
      )}
    </div>
  );
}
