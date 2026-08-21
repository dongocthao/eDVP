import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Eye,
  EyeOff,
  FolderOpen,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Ribbon } from "@/components/admin/Ribbon";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { DocumentGroupFormDialog } from "@/components/admin/DocumentGroupFormDialog";
import { DocumentTypeFormDialog } from "@/components/admin/DocumentTypeFormDialog";
import { DataTable } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useDocumentGroupsQuery,
  useDocumentTypesQuery,
  useSoftDeleteDocumentGroupMutation,
  useSoftDeleteDocumentTypeMutation,
} from "@/hooks/useDocumentCatalogAdmin";
import { cn } from "@/lib/utils";
import type { DocumentGroupRow, DocumentTypeRow } from "@/types/database";

const APPLIES_TO_LABEL: Record<string, string> = {
  voyage: "Chuyến",
  time_charter: "Cho thuê định hạn",
  both: "Cả hai",
};

export function AdminDocumentCatalogPage() {
  const { data: groups, isLoading: groupsLoading, refetch: refetchGroups } =
    useDocumentGroupsQuery();
  const softDeleteGroup = useSoftDeleteDocumentGroupMutation();

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [showInactiveGroups, setShowInactiveGroups] = useState(false);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [editingGroup, setEditingGroup] = useState<DocumentGroupRow | null>(null);
  const [hideGroupTarget, setHideGroupTarget] = useState<DocumentGroupRow | null>(null);

  const visibleGroups = useMemo(() => {
    if (!groups) return [];
    return showInactiveGroups ? groups : groups.filter((g) => g.is_active);
  }, [groups, showInactiveGroups]);

  const selectedGroup = useMemo(
    () => (groups ?? []).find((g) => g.id === selectedGroupId) ?? null,
    [groups, selectedGroupId]
  );

  const {
    data: types,
    isLoading: typesLoading,
    isFetching: typesFetching,
    refetch: refetchTypes,
  } = useDocumentTypesQuery(selectedGroupId);
  const softDeleteType = useSoftDeleteDocumentTypeMutation(selectedGroupId);

  const [showTypeForm, setShowTypeForm] = useState(false);
  const [editingType, setEditingType] = useState<DocumentTypeRow | null>(null);
  const [hideTypeTarget, setHideTypeTarget] = useState<DocumentTypeRow | null>(null);

  const typeColumns = useMemo<ColumnDef<DocumentTypeRow, any>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        header: "Tên chứng từ",
        size: 240,
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-text-main">{row.original.name}</p>
            {row.original.form_code && (
              <p className="text-sm text-text-sub">{row.original.form_code}</p>
            )}
          </div>
        ),
      },
      {
        id: "default_sla_hours",
        accessorKey: "default_sla_hours",
        header: "SLA mặc định",
        size: 110,
        cell: ({ row }) => `${row.original.default_sla_hours} giờ`,
      },
      {
        id: "copies_required_default",
        accessorKey: "copies_required_default",
        header: "Số bản mặc định",
        size: 120,
      },
      {
        id: "mandatory_default",
        accessorKey: "mandatory_default",
        header: "Bắt buộc",
        size: 100,
        cell: ({ row }) =>
          row.original.mandatory_default ? (
            <Badge variant="warning">Bắt buộc</Badge>
          ) : (
            <span className="text-text-sub">Tuỳ chọn</span>
          ),
      },
      {
        id: "requires_approval",
        accessorKey: "requires_approval",
        header: "Yêu cầu duyệt",
        size: 110,
        cell: ({ row }) =>
          row.original.requires_approval ? (
            <Badge variant="info">Có</Badge>
          ) : (
            <span className="text-text-sub">Không</span>
          ),
      },
      {
        id: "is_active",
        accessorKey: "is_active",
        header: "Trạng thái",
        size: 100,
        cell: ({ row }) =>
          row.original.is_active ? (
            <Badge variant="success">Đang dùng</Badge>
          ) : (
            <Badge variant="neutral">Đã ẩn</Badge>
          ),
      },
      {
        id: "actions",
        header: "",
        size: 90,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setEditingType(row.original);
                setShowTypeForm(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setHideTypeTarget(row.original)}
            >
              {row.original.is_active ? (
                <EyeOff className="h-3.5 w-3.5 text-danger" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-success" />
              )}
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="flex min-h-0 flex-1">
      {/* ---- Vùng trái: catalog.document_group ---- */}
      <div className="flex h-full w-detail-panel shrink-0 flex-col border-r border-border-base bg-bg-panel">
        <div className="flex items-center justify-between border-b border-border-base px-4 py-3">
          <div>
            <p className="text-lg font-semibold text-text-main">Nhóm tài liệu</p>
            <p className="text-sm text-text-sub">{visibleGroups.length} nhóm</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingGroup(null);
              setShowGroupForm(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>

        <label className="flex items-center gap-2 border-b border-border-base px-4 py-2 text-sm text-text-sub">
          <input
            type="checkbox"
            checked={showInactiveGroups}
            onChange={(e) => setShowInactiveGroups(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border-strong"
          />
          Hiện cả nhóm đã ẩn
        </label>

        <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {groupsLoading ? (
            <p className="px-2 py-3 text-sm text-text-sub">Đang tải…</p>
          ) : visibleGroups.length === 0 ? (
            <p className="px-2 py-3 text-sm text-text-sub">Chưa có nhóm tài liệu nào</p>
          ) : (
            visibleGroups.map((g) => {
              const isSelected = g.id === selectedGroupId;
              return (
                <div
                  key={g.id}
                  className={cn(
                    "group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-ocean-100",
                    isSelected && "bg-ocean-700 text-white hover:bg-ocean-700",
                    !g.is_active && "opacity-60"
                  )}
                >
                  <button
                    onClick={() => setSelectedGroupId(g.id)}
                    className="flex flex-1 items-center gap-2 truncate px-1.5 py-1 text-left text-lg"
                  >
                    <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{g.name}</span>
                    {!g.is_active && (
                      <Badge variant="neutral" className="ml-1 shrink-0 font-normal">
                        Đã ẩn
                      </Badge>
                    )}
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-6 w-6 shrink-0",
                      isSelected ? "hover:bg-ocean-800" : "opacity-0 group-hover:opacity-100"
                    )}
                    onClick={() => {
                      setEditingGroup(g);
                      setShowGroupForm(true);
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-6 w-6 shrink-0",
                      isSelected ? "hover:bg-ocean-800" : "opacity-0 group-hover:opacity-100"
                    )}
                    onClick={() => setHideGroupTarget(g)}
                  >
                    {g.is_active ? (
                      <Trash2 className="h-3 w-3 text-danger" />
                    ) : (
                      <Eye className="h-3 w-3 text-success" />
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ---- Vùng phải: catalog.document_type theo nhóm đang chọn ---- */}
      <div className="flex min-h-0 flex-1 flex-col">
        <Ribbon
          groups={[
            {
              label: "Loại chứng từ",
              children: (
                <Button
                  size="sm"
                  disabled={!selectedGroupId}
                  onClick={() => {
                    setEditingType(null);
                    setShowTypeForm(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm loại chứng từ
                </Button>
              ),
            },
            {
              label: "Dữ liệu",
              children: (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    refetchGroups();
                    refetchTypes();
                  }}
                  disabled={typesFetching}
                >
                  <RefreshCw
                    className={typesFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                  />
                  Làm mới
                </Button>
              ),
            },
          ]}
        />

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          {selectedGroup ? (
            <>
              <div>
                <h1 className="text-2xl font-semibold text-text-main">
                  {selectedGroup.name}
                </h1>
                <p className="text-base text-text-sub">
                  Áp dụng cho: {APPLIES_TO_LABEL[selectedGroup.applies_to]} ·{" "}
                  {(types ?? []).length} loại chứng từ
                </p>
              </div>
              <DataTable
                columns={typeColumns}
                data={types ?? []}
                isLoading={typesLoading}
                emptyMessage="Nhóm này chưa có loại chứng từ nào"
              />
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-lg text-text-sub">
              Chọn 1 nhóm tài liệu bên trái để xem/quản lý các loại chứng từ.
            </div>
          )}
        </div>
      </div>

      <DocumentGroupFormDialog
        open={showGroupForm}
        onOpenChange={(open) => {
          setShowGroupForm(open);
          if (!open) setEditingGroup(null);
        }}
        editingGroup={editingGroup}
      />

      {selectedGroupId && (
        <DocumentTypeFormDialog
          open={showTypeForm}
          onOpenChange={(open) => {
            setShowTypeForm(open);
            if (!open) setEditingType(null);
          }}
          groupId={selectedGroupId}
          editingType={editingType}
        />
      )}

      <ConfirmDialog
        open={Boolean(hideGroupTarget)}
        onOpenChange={(open) => !open && setHideGroupTarget(null)}
        title={
          hideGroupTarget?.is_active
            ? `Ẩn nhóm "${hideGroupTarget?.name}"?`
            : `Bật lại nhóm "${hideGroupTarget?.name}"?`
        }
        description={
          hideGroupTarget?.is_active
            ? "Đây là soft-delete (is_active=false), không xoá cứng — tránh vỡ tham chiếu từ các loại chứng từ/hồ sơ đã dùng nhóm này. Có thể bật lại bất cứ lúc nào."
            : "Nhóm sẽ hiển thị trở lại trong danh sách và có thể chọn dùng bình thường."
        }
        destructive={hideGroupTarget?.is_active}
        confirmLabel={hideGroupTarget?.is_active ? "Ẩn nhóm" : "Bật lại"}
        isLoading={softDeleteGroup.isPending}
        onConfirm={() => {
          if (!hideGroupTarget) return;
          softDeleteGroup.mutate(
            { id: hideGroupTarget.id, isActive: !hideGroupTarget.is_active },
            { onSuccess: () => setHideGroupTarget(null) }
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(hideTypeTarget)}
        onOpenChange={(open) => !open && setHideTypeTarget(null)}
        title={
          hideTypeTarget?.is_active
            ? `Ẩn loại chứng từ "${hideTypeTarget?.name}"?`
            : `Bật lại loại chứng từ "${hideTypeTarget?.name}"?`
        }
        description={
          hideTypeTarget?.is_active
            ? "Đây là soft-delete (is_active=false) — KHÔNG xoá cứng vì docs.document đang tham chiếu document_type_id sẽ vỡ FK nếu xoá thật. Chuyến đi mới sẽ không còn thấy loại chứng từ này, nhưng dữ liệu cũ vẫn giữ nguyên."
            : "Loại chứng từ sẽ xuất hiện trở lại khi khởi tạo chuyến mới."
        }
        destructive={hideTypeTarget?.is_active}
        confirmLabel={hideTypeTarget?.is_active ? "Ẩn loại chứng từ" : "Bật lại"}
        isLoading={softDeleteType.isPending}
        onConfirm={() => {
          if (!hideTypeTarget) return;
          softDeleteType.mutate(
            { id: hideTypeTarget.id, isActive: !hideTypeTarget.is_active },
            { onSuccess: () => setHideTypeTarget(null) }
          );
        }}
      />
    </div>
  );
}
