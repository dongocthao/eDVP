import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface RibbonGroup {
  label: string;
  children: ReactNode;
}

interface RibbonProps {
  groups: RibbonGroup[];
  className?: string;
}

/**
 * Ribbon toolbar (cao 58px) — style giống Microsoft Office ribbon: các nhóm nút
 * hành động, mỗi nhóm có label nhỏ phía dưới, phân cách bằng đường kẻ dọc.
 */
export function Ribbon({ groups, className }: RibbonProps) {
  return (
    <div
      className={cn(
        "flex h-ribbon shrink-0 items-stretch gap-0 border-b border-border-base bg-bg-strip px-3",
        className
      )}
    >
      {groups.map((group, idx) => (
        <div
          key={group.label}
          className={cn(
            "flex flex-col items-center justify-center gap-1 px-4",
            idx > 0 && "border-l border-border-base"
          )}
        >
          <div className="flex items-center gap-1.5">{group.children}</div>
          <span className="text-sm text-text-sub">{group.label}</span>
        </div>
      ))}
    </div>
  );
}
