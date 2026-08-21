import { useMemo, useState } from "react";

export interface OcrMatch {
  start: number;
  end: number;
}

/**
 * State tìm kiếm OCR dùng chung giữa tab "Nội dung OCR" và overlay kính lúp trên preview
 * (Spec_02 [ĐÃ CHỐT] #10/#11/#13 — gõ ở 1 trong 2 nơi thì nơi kia cũng cập nhật theo).
 * Tìm TẤT CẢ kết quả khớp (không phân biệt hoa/thường), highlight toàn bộ + đếm "X/Y".
 */
export function useOcrSearch(text: string | null | undefined) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [overlayOpen, setOverlayOpen] = useState(false);

  const matches = useMemo<OcrMatch[]>(() => {
    if (!text || !query.trim()) return [];
    const needle = query.trim().toLowerCase();
    const haystack = text.toLowerCase();
    const result: OcrMatch[] = [];
    let from = 0;
    while (from <= haystack.length) {
      const idx = haystack.indexOf(needle, from);
      if (idx === -1) break;
      result.push({ start: idx, end: idx + needle.length });
      from = idx + needle.length;
    }
    return result;
  }, [text, query]);

  const boundedActiveIndex = matches.length === 0 ? 0 : Math.min(activeIndex, matches.length - 1);

  const next = () => {
    if (matches.length === 0) return;
    setActiveIndex((i) => (i + 1) % matches.length);
  };
  const prev = () => {
    if (matches.length === 0) return;
    setActiveIndex((i) => (i - 1 + matches.length) % matches.length);
  };
  const changeQuery = (q: string) => {
    setQuery(q);
    setActiveIndex(0);
  };

  return {
    query,
    setQuery: changeQuery,
    matches,
    activeIndex: boundedActiveIndex,
    setActiveIndex,
    next,
    prev,
    overlayOpen,
    setOverlayOpen,
    matchCount: matches.length,
  };
}

export type UseOcrSearchReturn = ReturnType<typeof useOcrSearch>;
