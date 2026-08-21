import { useState, type ReactNode } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  FileQuestion,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UseOcrSearchReturn } from "@/hooks/useOcrSearch";

const ZOOM_MIN = 50;
const ZOOM_MAX = 200;
const ZOOM_STEP = 25;

export interface DocumentViewerProps {
  /** URL để hiển thị file (signed URL Supabase Storage hoặc Google Drive webViewLink) */
  fileUrl: string | null;
  mimeType: string | null;
  /** Trang hiện tại — kiểm soát từ ngoài (controlled). Nếu bỏ trống, component tự quản lý nội bộ. */
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  /** Cắm state tìm kiếm OCR dùng chung với tab OCR (Spec_02 #13) — bỏ trống thì ẩn nút kính lúp */
  ocrSearch?: UseOcrSearchReturn;
  /** Tiêu đề nhỏ hiển thị trên toolbar, vd "v3 — van-don-goc.pdf" */
  title?: string;
  /** Badge phụ, vd trạng thái hoặc tag "Hiện hành" */
  badge?: ReactNode;
  onDownload?: () => void;
  className?: string;
}

/**
 * <DocumentViewer fileUrl mimeType currentPage? totalPages? onPageChange? />
 * Component dùng chung — Screen 2 (Chi tiết chứng từ), Screen 3 (Xem & In), và Screen 8
 * (Phê duyệt, nhóm khác) đều tái dùng component này để tránh code 2-3 viewer riêng biệt.
 *
 * Giới hạn kỹ thuật đã biết: PDF hiển thị qua <iframe> (trình duyệt tự render), ảnh qua <img>.
 * Zoom/rotate áp dụng bằng CSS transform lên toàn khung xem — không phải zoom gốc của PDF viewer
 * trình duyệt, nhưng đáp ứng đúng yêu cầu UI (50–200%, bước 25%, xoay 90°/click).
 * Overlay tìm kiếm OCR ở đây là thanh tìm kiếm đồng bộ với tab "Nội dung OCR" (state dùng chung
 * qua hook useOcrSearch) — không highlight trực tiếp trên pixel PDF/ảnh (không khả thi khi không
 * có text-layer riêng), phần highlight thật nằm ở tab OCR.
 */
export function DocumentViewer({
  fileUrl,
  mimeType,
  currentPage,
  totalPages = 1,
  onPageChange,
  ocrSearch,
  title,
  badge,
  onDownload,
  className,
}: DocumentViewerProps) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [internalPage, setInternalPage] = useState(1);

  const page = currentPage ?? internalPage;
  const setPage = (p: number) => {
    const clamped = Math.max(1, Math.min(totalPages, p));
    if (onPageChange) onPageChange(clamped);
    else setInternalPage(clamped);
  };

  const zoomIn = () => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP));
  const zoomOut = () => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP));
  const rotate = () => setRotation((r) => (r + 90) % 360);

  const isPdf = mimeType === "application/pdf";
  const isImage = !!mimeType && mimeType.startsWith("image/");

  return (
    <div className={cn("flex h-full flex-col overflow-hidden rounded-lg border border-border-base bg-bg-strip", className)}>
      {/* Ribbon nhỏ hiển thị tên/trạng thái file đang xem */}
      {(title || badge) && (
        <div className="flex shrink-0 items-center justify-between border-b border-border-base bg-white px-3 py-1.5">
          <span className="truncate text-md font-medium text-text-main">{title}</span>
          {badge}
        </div>
      )}

      {/* Toolbar zoom / rotate / page-nav / search */}
      <div className="flex shrink-0 items-center gap-1 border-b border-border-base bg-white px-2 py-1.5">
        <ToolbarButton title="Thu nhỏ" onClick={zoomOut} disabled={zoom <= ZOOM_MIN}>
          <ZoomOut className="h-3.5 w-3.5" />
        </ToolbarButton>
        <span className="w-11 text-center text-sm text-text-sub">{zoom}%</span>
        <ToolbarButton title="Phóng to" onClick={zoomIn} disabled={zoom >= ZOOM_MAX}>
          <ZoomIn className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="mx-1 h-4 w-px bg-border-base" />

        <ToolbarButton title="Xoay 90°" onClick={rotate}>
          <RotateCw className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="mx-1 h-4 w-px bg-border-base" />

        <ToolbarButton title="Trang trước" onClick={() => setPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </ToolbarButton>
        <span className="min-w-[52px] text-center text-sm text-text-sub">
          Trang {page}/{totalPages}
        </span>
        <ToolbarButton
          title="Trang sau"
          onClick={() => setPage(page + 1)}
          disabled={page >= totalPages}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </ToolbarButton>

        <div className="flex-1" />

        {onDownload && (
          <ToolbarButton title="Tải xuống" onClick={onDownload}>
            <Download className="h-3.5 w-3.5" />
          </ToolbarButton>
        )}
        {ocrSearch && (
          <ToolbarButton
            title="Tìm trong nội dung OCR"
            onClick={() => ocrSearch.setOverlayOpen(!ocrSearch.overlayOpen)}
            active={ocrSearch.overlayOpen}
          >
            <Search className="h-3.5 w-3.5" />
          </ToolbarButton>
        )}
      </div>

      {/* Overlay tìm kiếm OCR */}
      {ocrSearch?.overlayOpen && (
        <div className="flex shrink-0 items-center gap-2 border-b border-border-base bg-ocean-100 px-3 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-ocean-700" />
          <input
            autoFocus
            value={ocrSearch.query}
            onChange={(e) => ocrSearch.setQuery(e.target.value)}
            placeholder="Tìm trong nội dung OCR…"
            className="min-w-0 flex-1 bg-transparent text-md text-text-main placeholder:text-text-sub focus:outline-none"
          />
          <span className="shrink-0 text-sm text-text-sub">
            {ocrSearch.matchCount > 0 ? `${ocrSearch.activeIndex + 1}/${ocrSearch.matchCount}` : "0/0"}
          </span>
          <ToolbarButton title="Kết quả trước" onClick={ocrSearch.prev} disabled={ocrSearch.matchCount === 0}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton title="Kết quả sau" onClick={ocrSearch.next} disabled={ocrSearch.matchCount === 0}>
            <ChevronRight className="h-3.5 w-3.5" />
          </ToolbarButton>
          <ToolbarButton title="Đóng" onClick={() => ocrSearch.setOverlayOpen(false)}>
            <X className="h-3.5 w-3.5" />
          </ToolbarButton>
        </div>
      )}

      {/* Vùng preview */}
      <div className="flex flex-1 items-center justify-center overflow-auto bg-neutral-bg/40 p-4">
        {!fileUrl ? (
          <div className="flex flex-col items-center gap-2 text-text-sub">
            <FileQuestion className="h-10 w-10" />
            <span className="text-md">Chưa có tệp để xem trước</span>
          </div>
        ) : (
          <div
            style={{
              transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
              transformOrigin: "center center",
              transition: "transform 120ms ease-out",
            }}
          >
            {isPdf ? (
              <iframe
                title={title ?? "document-preview"}
                src={totalPages > 1 ? `${fileUrl}#page=${page}` : fileUrl}
                className="h-[720px] w-[560px] rounded-md border border-border-base bg-white shadow-sm"
              />
            ) : isImage ? (
              // eslint-disable-next-line jsx-a11y/img-redundant-alt
              <img
                src={fileUrl}
                alt={title ?? "Xem trước tài liệu"}
                className="max-h-[720px] max-w-[720px] rounded-md border border-border-base bg-white object-contain shadow-sm"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-md border border-border-base bg-white p-8 text-text-sub shadow-sm">
                <FileQuestion className="h-8 w-8" />
                <span className="text-md">Không thể xem trước định dạng này</span>
                {onDownload && (
                  <button
                    onClick={onDownload}
                    className="text-md font-medium text-ocean-700 hover:underline"
                  >
                    Tải xuống để mở
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ToolbarButton({
  title,
  onClick,
  disabled,
  active,
  children,
}: {
  title: string;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-6 w-6 items-center justify-center rounded-md text-text-sub hover:bg-bg-strip hover:text-ocean-700",
        active && "bg-ocean-100 text-ocean-800",
        disabled && "pointer-events-none opacity-30"
      )}
    >
      {children}
    </button>
  );
}
