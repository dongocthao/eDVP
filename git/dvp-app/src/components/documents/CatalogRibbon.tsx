import {
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  BarChart3,
  Printer,
  FileSpreadsheet,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface CatalogRibbonProps {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPrint: boolean;
  hasSelection: boolean;
  singleSelected: boolean;
  readOnly: boolean;
  onAdd: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRefresh: () => void;
  onStats: () => void;
  onPrint: () => void;
  onExportExcel: () => void;
  onCloseVoyage: () => void;
}

function RibbonGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-between border-r border-border-base px-2.5 py-1.5 last:border-r-0">
      <div className="flex flex-1 items-center gap-1.5">{children}</div>
      <span className="text-xs text-text-sub">{label}</span>
    </div>
  );
}

/** Ribbon toolbar Screen 1 — style Office ribbon, cao 58px theo DesignTokens.layout.ribbonHeight */
export function CatalogRibbon({
  canCreate,
  canEdit,
  canDelete,
  canPrint,
  hasSelection,
  singleSelected,
  readOnly,
  onAdd,
  onEdit,
  onDelete,
  onRefresh,
  onStats,
  onPrint,
  onExportExcel,
  onCloseVoyage,
}: CatalogRibbonProps) {
  return (
    <div
      className={cn(
        "flex h-ribbon shrink-0 items-stretch border-b border-border-base bg-white px-2"
      )}
    >
      <RibbonGroup label="Dữ liệu">
        {canCreate && (
          <Button
            variant="primary"
            size="sm"
            onClick={onAdd}
            disabled={readOnly}
            title="Thêm mới chứng từ"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm mới
          </Button>
        )}
        {canEdit && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onEdit}
            disabled={readOnly || !singleSelected}
            title="Sửa chứng từ đã chọn"
          >
            <Pencil className="h-3.5 w-3.5" />
            Sửa
          </Button>
        )}
        {canDelete && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onDelete}
            disabled={readOnly || !hasSelection}
            title="Xoá chứng từ đã chọn"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xoá
          </Button>
        )}
      </RibbonGroup>

      <RibbonGroup label="Xem">
        <Button variant="ghost" size="sm" onClick={onRefresh} title="Làm mới">
          <RefreshCw className="h-3.5 w-3.5" />
          Làm mới
        </Button>
        <Button variant="ghost" size="sm" onClick={onStats} title="Xem thống kê">
          <BarChart3 className="h-3.5 w-3.5" />
          Thống kê
        </Button>
      </RibbonGroup>

      {canPrint && (
        <RibbonGroup label="Xuất dữ liệu">
          <Button variant="ghost" size="sm" onClick={onPrint} title="In">
            <Printer className="h-3.5 w-3.5" />
            In
          </Button>
          <Button variant="ghost" size="sm" onClick={onExportExcel} title="Xuất Excel">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Xuất Excel
          </Button>
        </RibbonGroup>
      )}

      {canEdit && !readOnly && (
        <RibbonGroup label="Vòng đời">
          <Button variant="secondary" size="sm" onClick={onCloseVoyage} title="Đóng hồ sơ chuyến">
            <Lock className="h-3.5 w-3.5" />
            Đóng hồ sơ
          </Button>
        </RibbonGroup>
      )}
    </div>
  );
}
