import { useCallback, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ResizablePanelProps {
  min?: number;
  max?: number;
  defaultWidth?: number;
  children: ReactNode;
  className?: string;
  /** Splitter nằm bên phải panel (mặc định) hay bên trái */
  handleSide?: "left" | "right";
}

/** Sidebar trái resizable bằng kéo-thả splitter, giữ nguyên hành vi mockup (min:190,max:420) */
export function ResizablePanel({
  min = 190,
  max = 420,
  defaultWidth = 270,
  children,
  className,
  handleSide = "right",
}: ResizablePanelProps) {
  const [width, setWidth] = useState(defaultWidth);
  const draggingRef = useRef(false);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      draggingRef.current = true;
      const startX = e.clientX;
      const startWidth = width;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);

      const onMove = (moveEvent: PointerEvent) => {
        if (!draggingRef.current) return;
        const delta =
          handleSide === "right"
            ? moveEvent.clientX - startX
            : startX - moveEvent.clientX;
        const next = Math.min(max, Math.max(min, startWidth + delta));
        setWidth(next);
      };
      const onUp = () => {
        draggingRef.current = false;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [width, min, max, handleSide]
  );

  return (
    <div
      className={cn("relative flex shrink-0 border-border-base", className)}
      style={{ width }}
    >
      <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      <div
        onPointerDown={onPointerDown}
        className={cn(
          "absolute top-0 z-20 h-full w-1.5 cursor-col-resize hover:bg-ocean-500/30",
          handleSide === "right" ? "-right-0.5" : "-left-0.5"
        )}
      />
    </div>
  );
}
