import { Eye, Download, History, CloudUpload, Bell, Ban } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DocumentListItem } from "@/types/database";

export interface DocumentRowActionsProps {
  doc: DocumentListItem;
  canView: boolean;
  canEdit: boolean;
  readOnly: boolean;
  onView: (doc: DocumentListItem) => void;
  onDownload: (doc: DocumentListItem) => void;
  onHistory: (doc: DocumentListItem) => void;
  onUpload: (doc: DocumentListItem) => void;
  onRemind: (doc: DocumentListItem) => void;
}

function IconBtn({
  title,
  onClick,
  disabled,
  children,
}: {
  title: string;
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={cn(
        "flex h-6 w-6 items-center justify-center rounded-md text-text-sub hover:bg-bg-strip hover:text-ocean-700",
        disabled && "pointer-events-none opacity-30"
      )}
    >
      {children}
    </button>
  );
}

/** Icon: eye/download/history nếu có file; upload/bell nếu thiếu; ban xám nếu not_applicable — Spec_01 mục 5 */
export function DocumentRowActions({
  doc,
  canView,
  canEdit,
  readOnly,
  onView,
  onDownload,
  onHistory,
  onUpload,
  onRemind,
}: DocumentRowActionsProps) {
  if (doc.effective_status === "not_applicable") {
    return (
      <div className="flex items-center gap-0.5">
        <IconBtn title="Không phát sinh" disabled>
          <Ban className="h-3.5 w-3.5" />
        </IconBtn>
      </div>
    );
  }

  const hasFile = !!doc.current_version;

  return (
    <div className="flex items-center gap-0.5">
      {hasFile ? (
        <>
          {canView && (
            <IconBtn title="Xem" onClick={() => onView(doc)}>
              <Eye className="h-3.5 w-3.5" />
            </IconBtn>
          )}
          {canView && (
            <IconBtn title="Tải xuống" onClick={() => onDownload(doc)}>
              <Download className="h-3.5 w-3.5" />
            </IconBtn>
          )}
          <IconBtn title="Lịch sử phiên bản" onClick={() => onHistory(doc)}>
            <History className="h-3.5 w-3.5" />
          </IconBtn>
        </>
      ) : (
        <>
          {canEdit && !readOnly && (
            <IconBtn title="Tải lên" onClick={() => onUpload(doc)}>
              <CloudUpload className="h-3.5 w-3.5" />
            </IconBtn>
          )}
          {canEdit && !readOnly && (
            <IconBtn title="Gửi nhắc nhở" onClick={() => onRemind(doc)}>
              <Bell className="h-3.5 w-3.5" />
            </IconBtn>
          )}
        </>
      )}
    </div>
  );
}
