import { useMemo, useState } from "react";
import { Search, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePermission } from "@/hooks/usePermission";
import type { PrintableItem } from "@/hooks/usePrintManifest";

export interface DocumentPickerListProps {
  items: PrintableItem[];
  selectedId: string | undefined;
  onSelect: (item: PrintableItem) => void;
}

/** <DocumentPickerList> — Spec_03 mục 8, lọc client-side theo tên (debounce nhẹ qua state) */
export function DocumentPickerList({ items, selectedId, onSelect }: DocumentPickerListProps) {
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.documentType.name.toLowerCase().includes(q));
  }, [items, filter]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-1.5 border-b border-border-base p-2">
        <Search className="h-3.5 w-3.5 shrink-0 text-text-sub" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Lọc chứng từ…"
          className="min-w-0 flex-1 bg-transparent text-md text-text-main placeholder:text-text-sub focus:outline-none"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-1.5">
        {filtered.length === 0 ? (
          <p className="p-3 text-center text-md text-text-sub">Không có chứng từ khớp</p>
        ) : (
          filtered.map((item) => (
            <PrintablePickerItem
              key={item.document.id}
              item={item}
              selected={selectedId === item.document.id}
              onSelect={onSelect}
            />
          ))
        )}
      </div>
    </div>
  );
}

function PrintablePickerItem({
  item,
  selected,
  onSelect,
}: {
  item: PrintableItem;
  selected: boolean;
  onSelect: (item: PrintableItem) => void;
}) {
  const { data: canPrintItem = false, isLoading } = usePermission("print", {
    documentTypeId: item.documentType.id,
  });

  if (!isLoading && !canPrintItem) return null;

  return (
    <button
      onClick={() => onSelect(item)}
      disabled={isLoading}
      className={cn(
        "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-bg-strip",
        selected && "bg-ocean-100",
        isLoading && "opacity-50"
      )}
    >
      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ocean-700" />
      <div className="min-w-0">
        <div className="truncate text-md font-medium text-text-main">{item.documentType.name}</div>
        <div className="truncate text-sm text-text-sub">
          {item.documentType.group?.name} · v{item.currentVersion.version_no}
        </div>
      </div>
    </button>
  );
}
