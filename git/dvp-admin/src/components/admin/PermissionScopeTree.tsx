import { useState } from "react";
import { ChevronDown, ChevronRight, Folder, Layers, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDocumentCatalogTree } from "@/hooks/useDocumentCatalog";
import {
  PERMISSION_MODULES,
  scopeSelectionKey,
  type PermissionScopeSelection,
} from "@/types/permissionScope";

interface PermissionScopeTreeProps {
  value: PermissionScopeSelection | null;
  onChange: (scope: PermissionScopeSelection) => void;
}

/**
 * Cây trái (mtnode) — đúng 3 cấp khớp security.permission_scope_type:
 * Module (module_code cố định) | Nhóm tài liệu (document_group) | Loại chứng
 * từ (document_type). Click 1 node = chọn đúng 1 scope tại 1 thời điểm.
 *
 * Lưu ý: module_code KHÔNG có quan hệ cha-con thật với document_group trong
 * schema (catalog.document_group không có cột module_code) — nên đây là 2
 * nhánh gốc độc lập trong cùng 1 cây điều hướng, không phải "Module chứa
 * Nhóm tài liệu chứa Loại chứng từ" lồng nhau thật.
 */
export function PermissionScopeTree({ value, onChange }: PermissionScopeTreeProps) {
  const { data: groups, isLoading } = useDocumentCatalogTree();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const selectedKey = value ? scopeSelectionKey(value) : null;

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  return (
    <div className="flex h-full w-detail-panel shrink-0 flex-col border-r border-border-base bg-bg-panel">
      <div className="border-b border-border-base px-4 py-3">
        <p className="text-lg font-semibold text-text-main">Phạm vi quyền</p>
        <p className="text-sm text-text-sub">Chọn 1 mục để xem/cấp quyền</p>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">
        {/* ---- Nhánh 1: Theo Module ---- */}
        <p className="px-2 pb-1 text-sm font-semibold uppercase tracking-wide text-text-sub">
          Theo module
        </p>
        <div className="mb-4 space-y-0.5">
          {PERMISSION_MODULES.map((m) => {
            const key = `module:${m.code}`;
            const isSelected = selectedKey === key;
            return (
              <button
                key={m.code}
                onClick={() =>
                  onChange({ type: "module", moduleCode: m.code, label: m.label })
                }
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-lg transition-colors hover:bg-ocean-100",
                  isSelected && "bg-ocean-700 text-white hover:bg-ocean-700"
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* ---- Nhánh 2: Theo Nhóm tài liệu > Loại chứng từ ---- */}
        <p className="px-2 pb-1 text-sm font-semibold uppercase tracking-wide text-text-sub">
          Theo nhóm tài liệu
        </p>
        {isLoading ? (
          <p className="px-2 py-2 text-sm text-text-sub">Đang tải…</p>
        ) : (
          <div className="space-y-0.5">
            {(groups ?? []).map((g) => {
              const groupKey = `document_group:${g.id}`;
              const isGroupSelected = selectedKey === groupKey;
              const isExpanded = expandedGroups[g.id] ?? false;
              return (
                <div key={g.id}>
                  <div
                    className={cn(
                      "flex items-center gap-1 rounded-md px-1 py-1 hover:bg-ocean-100",
                      isGroupSelected && "bg-ocean-700 text-white hover:bg-ocean-700"
                    )}
                  >
                    <button
                      onClick={() => toggleGroup(g.id)}
                      className="shrink-0 rounded p-0.5 hover:bg-black/10"
                      aria-label={isExpanded ? "Thu gọn" : "Mở rộng"}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() =>
                        onChange({
                          type: "document_group",
                          documentGroupId: g.id,
                          label: g.name,
                        })
                      }
                      className="flex flex-1 items-center gap-2 truncate py-0.5 text-left text-lg"
                    >
                      <Folder className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{g.name}</span>
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="ml-6 space-y-0.5 border-l border-border-base pl-2">
                      {g.document_types.length === 0 ? (
                        <p className="px-2 py-1 text-sm text-text-sub">
                          Chưa có loại chứng từ
                        </p>
                      ) : (
                        g.document_types.map((dt) => {
                          const typeKey = `document_type:${dt.id}`;
                          const isTypeSelected = selectedKey === typeKey;
                          return (
                            <button
                              key={dt.id}
                              onClick={() =>
                                onChange({
                                  type: "document_type",
                                  documentTypeId: dt.id,
                                  label: dt.name,
                                  groupLabel: g.name,
                                })
                              }
                              className={cn(
                                "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-lg transition-colors hover:bg-ocean-100",
                                isTypeSelected &&
                                  "bg-ocean-700 text-white hover:bg-ocean-700"
                              )}
                            >
                              <Layers className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{dt.name}</span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
