import { Star, User } from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ClaimStatusBadge } from "@/components/documents/ClaimStatusBadge";
import { DocumentRowActions, type DocumentRowActionsProps } from "@/components/documents/DocumentRowActions";
import { Checkbox } from "@/components/ui/checkbox";
import type { DocumentListItem } from "@/types/database";

export interface DocumentCardProps extends Omit<DocumentRowActionsProps, "doc"> {
  doc: DocumentListItem;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (doc: DocumentListItem) => void;
}

/** <DocumentCard> — dùng ở chế độ xem "Thẻ" (Screen 1 mục 8: cần component mới) */
export function DocumentCard({
  doc,
  selected,
  onToggleSelect,
  onOpen,
  ...actionProps
}: DocumentCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border-base bg-white p-3 transition-shadow hover:shadow-sm cursor-pointer",
        selected && "ring-2 ring-ocean-600"
      )}
      onClick={() => onOpen(doc)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Checkbox
            checked={selected}
            onClick={(e) => e.stopPropagation()}
            onCheckedChange={() => onToggleSelect(doc.id)}
            className="mt-0.5"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              {doc.mandatory && (
                <Star className="h-3 w-3 shrink-0 fill-warning text-warning" />
              )}
              <span className="truncate text-md font-semibold text-text-main">
                {doc.document_type.name}
              </span>
            </div>
            <span className="text-sm text-text-sub">
              {doc.document_type.form_code ?? "—"} · {doc.copies_required} bản
            </span>
          </div>
        </div>
        {doc.is_claim_group ? (
          <ClaimStatusBadge status={doc.effective_status as any} />
        ) : (
          <StatusBadge status={doc.effective_status} />
        )}
      </div>

      <div className="flex items-center justify-between text-sm text-text-sub">
        <span>
          {doc.current_version ? `Phiên bản v${doc.current_version.version_no}` : "Chưa có phiên bản"}
        </span>
        <span>{formatDateTime(doc.current_version?.uploaded_at)}</span>
      </div>

      {doc.current_version?.uploaded_by_user && (
        <div className="flex items-center gap-1 text-sm text-text-sub">
          <User className="h-3 w-3" />
          <span className="truncate">{doc.current_version.uploaded_by_user.full_name}</span>
        </div>
      )}

      <div className="mt-1 flex items-center justify-end border-t border-border-base pt-2">
        <DocumentRowActions doc={doc} {...actionProps} />
      </div>
    </div>
  );
}
