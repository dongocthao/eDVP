import { Fragment, useEffect, useRef } from "react";
import { Search, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OcrStatus } from "@/types/database";
import type { UseOcrSearchReturn } from "@/hooks/useOcrSearch";

export interface OcrTabProps {
  ocrStatus: OcrStatus;
  ocrText: string | null;
  ocrConfidence: number | null;
  search: UseOcrSearchReturn;
}

/**
 * Tab "Nội dung OCR" — [ĐÃ CHỐT] tìm TẤT CẢ kết quả khớp, highlight toàn bộ, đếm "X/Y",
 * điều hướng prev/next. Dùng chung state search với overlay kính lúp trên DocumentViewer
 * (Spec_02 #10/#11/#13) — truyền cùng 1 `useOcrSearch()` instance từ trang cha xuống cả 2 nơi.
 */
export function OcrTab({ ocrStatus, ocrText, ocrConfidence, search }: OcrTabProps) {
  const activeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [search.activeIndex, search.matches.length]);

  if (ocrStatus === "pending" || ocrStatus === "processing") {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 text-text-sub">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span className="text-md">Đang xử lý OCR, quay lại sau</span>
      </div>
    );
  }

  if (ocrStatus === "failed") {
    return (
      <div className="flex h-40 items-center justify-center text-md text-danger">
        OCR xử lý thất bại cho phiên bản này
      </div>
    );
  }

  if (ocrStatus === "not_required" || !ocrText) {
    return (
      <div className="flex h-40 items-center justify-center text-md text-text-sub">
        Không có nội dung OCR cho phiên bản này
      </div>
    );
  }

  // Ghép các đoạn text xen kẽ với match để highlight — mỗi match 1 <mark>
  const segments: { text: string; isMatch: boolean; matchIndex?: number }[] = [];
  let cursor = 0;
  search.matches.forEach((m, i) => {
    if (m.start > cursor) segments.push({ text: ocrText.slice(cursor, m.start), isMatch: false });
    segments.push({ text: ocrText.slice(m.start, m.end), isMatch: true, matchIndex: i });
    cursor = m.end;
  });
  if (cursor < ocrText.length) segments.push({ text: ocrText.slice(cursor), isMatch: false });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 rounded-md border border-border-base bg-white px-2.5 py-1.5">
        <Search className="h-3.5 w-3.5 shrink-0 text-text-sub" />
        <input
          value={search.query}
          onChange={(e) => search.setQuery(e.target.value)}
          placeholder="Tìm trong nội dung OCR…"
          className="min-w-0 flex-1 text-md text-text-main placeholder:text-text-sub focus:outline-none"
        />
        <span className="shrink-0 text-sm text-text-sub">
          {search.matchCount > 0 ? `${search.activeIndex + 1}/${search.matchCount}` : "0/0"}
        </span>
        <button
          onClick={search.prev}
          disabled={search.matchCount === 0}
          className="rounded p-1 text-text-sub hover:bg-bg-strip disabled:opacity-30"
          title="Kết quả trước"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={search.next}
          disabled={search.matchCount === 0}
          className="rounded p-1 text-text-sub hover:bg-bg-strip disabled:opacity-30"
          title="Kết quả sau"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {ocrConfidence !== null && (
        <span className="text-sm text-text-sub">Độ tin cậy OCR: {ocrConfidence.toFixed(1)}%</span>
      )}

      <div className="whitespace-pre-wrap rounded-lg border border-border-base bg-white p-3 text-md leading-relaxed text-text-main">
        {segments.map((seg, i) => (
          <Fragment key={i}>
            {seg.isMatch ? (
              <mark
                ref={seg.matchIndex === search.activeIndex ? activeRef : undefined}
                className={cn(
                  "rounded-sm px-0.5",
                  seg.matchIndex === search.activeIndex
                    ? "bg-warning text-white"
                    : "bg-warning-bg text-text-main"
                )}
              >
                {seg.text}
              </mark>
            ) : (
              seg.text
            )}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
