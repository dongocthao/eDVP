import { useState } from "react";
import { ChevronDown, ChevronRight, Folder, Ship, Calendar, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavTreeNode } from "@/types/database";

export interface NavTreeProps {
  nodes: NavTreeNode[];
  selectedId?: string;
  onSelect: (node: NavTreeNode) => void;
}

const ICONS: Record<NavTreeNode["type"], React.ElementType> = {
  year: Calendar,
  vessel: Ship,
  voyage: Folder,
  group: Layers,
};

/** Cây điều hướng Năm → Tàu → Chuyến → Nhóm chứng từ, có count mỗi node (dùng chung pattern với Screen 8 matrixTree) */
export function NavTree({ nodes, selectedId, onSelect }: NavTreeProps) {
  return (
    <div className="py-1 text-md">
      {nodes.map((node) => (
        <TreeItem
          key={node.id}
          node={node}
          depth={0}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function TreeItem({
  node,
  depth,
  selectedId,
  onSelect,
}: {
  node: NavTreeNode;
  depth: number;
  selectedId?: string;
  onSelect: (node: NavTreeNode) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = !!node.children?.length;
  const Icon = ICONS[node.type];
  const isSelected = selectedId === node.id;

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-md px-2 py-1.5 cursor-pointer hover:bg-bg-strip",
          isSelected && "bg-ocean-100 text-ocean-800 font-medium"
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => {
          onSelect(node);
          if (hasChildren) setExpanded((v) => !v);
        }}
      >
        {hasChildren ? (
          expanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-sub" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-sub" />
          )
        ) : (
          <span className="w-3.5 shrink-0" />
        )}
        <Icon className="h-3.5 w-3.5 shrink-0 text-text-sub" />
        <span className="min-w-0 flex-1 truncate">{node.label}</span>
        <span className="shrink-0 rounded-pill bg-bg-strip px-1.5 text-xs font-medium text-text-sub">
          {node.count}
        </span>
      </div>
      {hasChildren && expanded && (
        <div>
          {node.children!.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}
