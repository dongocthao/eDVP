import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { List, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { Ribbon } from "@/components/admin/Ribbon";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { LookupCategoryFormDialog } from "@/components/admin/LookupCategoryFormDialog";
import { LookupValueFormDialog } from "@/components/admin/LookupValueFormDialog";
import { ImportLookupValuesDialog } from "@/components/admin/ImportLookupValuesDialog";
import { DataTable } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useDeleteLookupCategoryMutation,
  useDeleteLookupValueMutation,
  useLookupCategoriesQuery,
  useLookupValuesQuery,
} from "@/hooks/useLookupValuesAdmin";
import { cn } from "@/lib/utils";
import type { LookupCategoryRow, LookupValueRow } from "@/types/database";

export function AdminLookupsPage() {
  const { data: categories, isLoading: categoriesLoading, refetch: refetchCategories } =
    useLookupCategoriesQuery();
  const deleteCategoryMutation = useDeleteLookupCategoryMutation();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<LookupCategoryRow | null>(null);
  const [deleteCategoryTarget, setDeleteCategoryTarget] = useState<LookupCategoryRow | null>(
    null
  );

  const selectedCategory = useMemo(
    () => (categories ?? []).find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );

  const {
    data: values,
    isLoading: valuesLoading,
    isFetching: valuesFetching,
    refetch: refetchValues,
  } = useLookupValuesQuery(selectedCategoryId);
  const deleteValueMutation = useDeleteLookupValueMutation(selectedCategoryId);

  const [showValueForm, setShowValueForm] = useState(false);
  const [editingValue, setEditingValue] = useState<LookupValueRow | null>(null);
  const [deleteValueTarget, setDeleteValueTarget] = useState<LookupValueRow | null>(null);
  const [showImportDialog, setShowImportDialog] = useState(false);

  const valueColumns = useMemo<ColumnDef<LookupValueRow, any>[]>(
    () => [
      {
        id: "code",
        accessorKey: "code",
        header: "Mã",
        size: 140,
        cell: ({ row }) => <span className="font-medium">{row.original.code}</span>,
      },
      {
        id: "value",
        accessorKey: "value",
        header: "Giá trị hiển thị",
        size: 220,
      },
      {
        id: "description",
        accessorKey: "description",
        header: "Mô tả",
        size: 260,
        cell: ({ row }) => (
          <span className="text-text-sub">{row.original.description || "—"}</span>
        ),
      },
      {
        id: "display_order",
        accessorKey: "display_order",
        header: "Thứ tự",
        size: 80,
      },
      {
        id: "status",
        accessorKey: "status",
        header: "Trạng thái",
        size: 110,
        cell: ({ row }) =>
          row.original.status === "active" ? (
            <Badge variant="success">Đang dùng</Badge>
          ) : (
            <Badge variant="neutral">Ngừng dùng</Badge>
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
                setEditingValue(row.original);
                setShowValueForm(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDeleteValueTarget(row.original)}
            >
              <Trash2 className="h-3.5 w-3.5 text-danger" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="flex min-h-0 flex-1">
      {/* ---- Vùng trái: catalog.lookup_category ---- */}
      <div className="flex h-full w-detail-panel shrink-0 flex-col border-r border-border-base bg-bg-panel">
        <div className="flex items-center justify-between border-b border-border-base px-4 py-3">
          <div>
            <p className="text-lg font-semibold text-text-main">Danh mục</p>
            <p className="text-sm text-text-sub">{(categories ?? []).length} danh mục</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditingCategory(null);
              setShowCategoryForm(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
          {categoriesLoading ? (
            <p className="px-2 py-3 text-sm text-text-sub">Đang tải…</p>
          ) : (categories ?? []).length === 0 ? (
            <p className="px-2 py-3 text-sm text-text-sub">Chưa có danh mục nào</p>
          ) : (
            (categories ?? []).map((c) => {
              const isSelected = c.id === selectedCategoryId;
              return (
                <div
                  key={c.id}
                  className={cn(
                    "group flex items-center gap-1 rounded-md px-1 py-1 hover:bg-ocean-100",
                    isSelected && "bg-ocean-700 text-white hover:bg-ocean-700"
                  )}
                >
                  <button
                    onClick={() => setSelectedCategoryId(c.id)}
                    className="flex flex-1 items-center gap-2 truncate px-1.5 py-1 text-left text-lg"
                  >
                    <List className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{c.name}</span>
                    <span
                      className={cn(
                        "shrink-0 text-sm",
                        isSelected ? "text-ocean-100" : "text-text-sub"
                      )}
                    >
                      {c.code}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-6 w-6 shrink-0",
                      isSelected ? "hover:bg-ocean-800" : "opacity-0 group-hover:opacity-100"
                    )}
                    onClick={() => {
                      setEditingCategory(c);
                      setShowCategoryForm(true);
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
                    onClick={() => setDeleteCategoryTarget(c)}
                  >
                    <Trash2 className="h-3 w-3 text-danger" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ---- Vùng phải: catalog.lookup_value theo danh mục đang chọn ---- */}
      <div className="flex min-h-0 flex-1 flex-col">
        <Ribbon
          groups={[
            {
              label: "Giá trị",
              children: (
                <Button
                  size="sm"
                  disabled={!selectedCategoryId}
                  onClick={() => {
                    setEditingValue(null);
                    setShowValueForm(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm giá trị
                </Button>
              ),
            },
            {
              label: "Nhập hàng loạt",
              children: (
                <Button size="sm" variant="outline" onClick={() => setShowImportDialog(true)}>
                  <Upload className="h-3.5 w-3.5" />
                  Nhập từ CSV/Excel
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
                    refetchCategories();
                    refetchValues();
                  }}
                  disabled={valuesFetching}
                >
                  <RefreshCw
                    className={valuesFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                  />
                  Làm mới
                </Button>
              ),
            },
          ]}
        />

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          {selectedCategory ? (
            <>
              <div>
                <h1 className="text-2xl font-semibold text-text-main">
                  {selectedCategory.name}
                </h1>
                <p className="text-base text-text-sub">
                  Mã danh mục: {selectedCategory.code} · {(values ?? []).length} giá trị
                </p>
              </div>
              <DataTable
                columns={valueColumns}
                data={values ?? []}
                isLoading={valuesLoading}
                emptyMessage="Danh mục này chưa có giá trị nào"
              />
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-lg text-text-sub">
              Chọn 1 danh mục bên trái để xem/quản lý các giá trị.
            </div>
          )}
        </div>
      </div>

      <LookupCategoryFormDialog
        open={showCategoryForm}
        onOpenChange={(open) => {
          setShowCategoryForm(open);
          if (!open) setEditingCategory(null);
        }}
        editingCategory={editingCategory}
      />

      {selectedCategoryId && (
        <LookupValueFormDialog
          open={showValueForm}
          onOpenChange={(open) => {
            setShowValueForm(open);
            if (!open) setEditingValue(null);
          }}
          categoryId={selectedCategoryId}
          editingValue={editingValue}
        />
      )}

      <ImportLookupValuesDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        categories={categories ?? []}
        defaultCategoryId={selectedCategoryId}
      />

      <ConfirmDialog
        open={Boolean(deleteCategoryTarget)}
        onOpenChange={(open) => !open && setDeleteCategoryTarget(null)}
        title={`Xoá danh mục "${deleteCategoryTarget?.name}"?`}
        description="Xoá danh mục sẽ XOÁ CASCADE toàn bộ giá trị bên trong danh mục này (FK ON DELETE CASCADE). Hành động không thể hoàn tác."
        destructive
        confirmLabel="Xoá danh mục"
        isLoading={deleteCategoryMutation.isPending}
        onConfirm={() => {
          if (!deleteCategoryTarget) return;
          deleteCategoryMutation.mutate(deleteCategoryTarget.id, {
            onSuccess: () => {
              if (selectedCategoryId === deleteCategoryTarget.id) {
                setSelectedCategoryId(null);
              }
              setDeleteCategoryTarget(null);
            },
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteValueTarget)}
        onOpenChange={(open) => !open && setDeleteValueTarget(null)}
        title={`Xoá giá trị "${deleteValueTarget?.value}"?`}
        description="Hành động không thể hoàn tác. Nếu giá trị này đang được tham chiếu ở nơi khác trong hệ thống, thao tác sẽ bị chặn và báo lỗi rõ ràng."
        destructive
        confirmLabel="Xoá giá trị"
        isLoading={deleteValueMutation.isPending}
        onConfirm={() => {
          if (!deleteValueTarget) return;
          deleteValueMutation.mutate(deleteValueTarget.id, {
            onSuccess: () => setDeleteValueTarget(null),
          });
        }}
      />
    </div>
  );
}
