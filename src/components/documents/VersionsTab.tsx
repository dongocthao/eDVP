import { useRef, useState } from "react";
import { UploadCloud, Eye, Download, History, FileText } from "lucide-react";
import { cn, formatBytes, formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { DocumentVersionRow } from "@/types/database";

export interface VersionsTabProps {
  versions: DocumentVersionRow[];
  canView: boolean;
  canEdit: boolean;
  readOnly: boolean;
  selectedVersionId?: string;
  onSelectVersion: (v: DocumentVersionRow) => void;
  onDownloadVersion: (v: DocumentVersionRow) => void;
  onUploadFile: (file: File) => void;
  uploading: boolean;
  uploadError: string | null;
}

const ACCEPTED = ".pdf,.jpg,.jpeg,.png,.tif,.tiff";

/** Tab "Phiên bản" — dropzone upload + danh sách version (mới nhất trên đầu) — Spec_02 mục 5 #6-#9 */
export function VersionsTab({
  versions,
  canView,
  canEdit,
  readOnly,
  selectedVersionId,
  onSelectVersion,
  onDownloadVersion,
  onUploadFile,
  uploading,
  uploadError,
}: VersionsTabProps) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const canUpload = canEdit && !readOnly;

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onUploadFile(files[0]);
  };

  return (
    <div className="flex flex-col gap-3">
      {canUpload ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border-2 border-dashed p-6 text-center transition-colors",
            dragOver ? "border-ocean-600 bg-ocean-100" : "border-border-base bg-bg-strip hover:bg-ocean-100/40"
          )}
        >
          <UploadCloud className="h-6 w-6 text-ocean-700" />
          <span className="text-md font-medium text-text-main">
            {uploading ? "Đang tải lên…" : "Kéo-thả file vào đây hoặc bấm để chọn"}
          </span>
          <span className="text-sm text-text-sub">PDF/JPG/PNG/TIFF, tối đa 50MB</span>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED}
            className="hidden"
            disabled={uploading}
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      ) : (
        <p className="text-md text-text-sub">Bạn không có quyền tải phiên bản mới.</p>
      )}

      {uploadError && (
        <div className="rounded-md bg-danger-bg px-3 py-2 text-md text-danger">{uploadError}</div>
      )}

      <div className="flex flex-col gap-2">
        {versions.length === 0 ? (
          <div className="flex h-24 items-center justify-center text-md text-text-sub">
            Chưa có phiên bản nào
          </div>
        ) : (
          versions.map((v) => (
            <div
              key={v.id}
              className={cn(
                "flex items-center gap-3 rounded-lg border border-border-base bg-white p-2.5",
                selectedVersionId === v.id && "ring-2 ring-ocean-600"
              )}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-ocean-100 text-ocean-700">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-text-main">v{v.version_no}</span>
                  {v.is_current ? (
                    <span className="rounded-pill bg-success-bg px-1.5 py-0.5 text-xs font-medium text-success">
                      Hiện hành
                    </span>
                  ) : (
                    <span className="rounded-pill bg-neutral-bg px-1.5 py-0.5 text-xs font-medium text-neutral">
                      Đã thay thế
                    </span>
                  )}
                </div>
                <div className="truncate text-sm text-text-sub">{v.file_name}</div>
                <div className="text-sm text-text-sub">
                  {formatBytes(v.file_size_bytes)} · {formatDateTime(v.uploaded_at)} ·{" "}
                  {v.uploaded_by_user?.full_name ?? "—"}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <Button variant="ghost" size="icon" title="Xem" onClick={() => onSelectVersion(v)}>
                  <Eye className="h-3.5 w-3.5" />
                </Button>
                {canView && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Tải xuống"
                    onClick={() => onDownloadVersion(v)}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </Button>
                )}
                {!v.is_current && (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Xem (lịch sử — coi như trùng chức năng Xem)"
                    onClick={() => onSelectVersion(v)}
                  >
                    <History className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
