import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FilterChip {
  id: string;
  label: string;
}

export interface FilterChipBarProps {
  chips: FilterChip[];
  onRemove: (id: string) => void;
  onClearAll: () => void;
  className?: string;
}

/** <FilterChipBar> — hỗ trợ chip xoá được, cần component mới theo mục 8 Spec_01 */
export function FilterChipBar({
  chips,
  onRemove,
  onClearAll,
  className,
}: FilterChipBarProps) {
  if (chips.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1 rounded-pill border border-ocean-500/40 bg-ocean-100 px-2 py-0.5 text-sm text-ocean-800"
        >
          {chip.label}
          <button
            type="button"
            onClick={() => onRemove(chip.id)}
            className="rounded-full p-0.5 hover:bg-ocean-500/20"
            aria-label={`Xoá lọc ${chip.label}`}
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="text-sm font-medium text-ocean-700 underline-offset-2 hover:underline"
      >
        Xoá lọc
      </button>
    </div>
  );
}
