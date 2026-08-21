import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, RefreshCw, Trash2, Users2 } from "lucide-react";
import { Ribbon } from "@/components/admin/Ribbon";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { GroupFormDialog } from "@/components/admin/GroupFormDialog";
import { DataTable } from "@/components/shared/DataTable";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  useDeleteUserGroupMutation,
  useUserGroupsQuery,
} from "@/hooks/useUserGroups";
import { formatDate } from "@/lib/utils";
import type { UserGroupWithCount } from "@/types/database";

export function AdminGroupsPage() {
  const { data: groups, isLoading, refetch, isFetching } = useUserGroupsQuery();
  const deleteMutation = useDeleteUserGroupMutation();

  const [search, setSearch] = useState("");
  const [showFormDialog, setShowFormDialog] = useState(false);
  const [editingGroup, setEditingGroup] = useState<UserGroupWithCount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserGroupWithCount | null>(null);

  const filteredGroups = useMemo(() => {
    if (!groups) return [];
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) => g.name.toLowerCase().includes(q) || g.code.toLowerCase().includes(q)
    );
  }, [groups, search]);

  const columns = useMemo<ColumnDef<UserGroupWithCount, any>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        header: "Tên nhóm",
        size: 220,
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-text-main">{row.original.name}</p>
            <p className="text-sm text-text-sub">{row.original.code}</p>
          </div>
        ),
      },
      {
        id: "description",
        accessorKey: "description",
        header: "Mô tả",
        size: 320,
        cell: ({ row }) => (
          <span className="text-text-sub">{row.original.description || "—"}</span>
        ),
      },
      {
        id: "member_count",
        accessorKey: "member_count",
        header: "Số thành viên",
        size: 130,
        cell: ({ row }) => (
          <Badge variant="outline" className="gap-1 font-normal">
            <Users2 className="h-3 w-3" />
            {row.original.member_count}
          </Badge>
        ),
      },
      {
        id: "updated_at",
        accessorKey: "updated_at",
        header: "Cập nhật gần nhất",
        size: 140,
        cell: ({ row }) => (
          <span className="text-text-sub">{formatDate(row.original.updated_at)}</span>
        ),
      },
      {
        id: "actions",
        header: "",
        size: 110,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setEditingGroup(row.original);
                setShowFormDialog(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDeleteTarget(row.original)}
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
    <div className="flex min-h-0 flex-1 flex-col">
      <Ribbon
        groups={[
          {
            label: "Nhóm người dùng",
            children: (
              <Button
                size="sm"
                onClick={() => {
                  setEditingGroup(null);
                  setShowFormDialog(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm nhóm
              </Button>
            ),
          },
          {
            label: "Dữ liệu",
            children: (
              <Button
                size="sm"
                variant="outline"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw className={isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
                Làm mới
              </Button>
            ),
          },
        ]}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-text-main">
              Nhóm người dùng
            </h1>
            <p className="text-base text-text-sub">{filteredGroups.length} nhóm</p>
          </div>
          <Input
            placeholder="Tìm theo tên hoặc mã nhóm…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72"
          />
        </div>

        <DataTable
          columns={columns}
          data={filteredGroups}
          isLoading={isLoading}
          emptyMessage="Chưa có nhóm người dùng nào"
        />
      </div>

      <GroupFormDialog
        open={showFormDialog}
        onOpenChange={(open) => {
          setShowFormDialog(open);
          if (!open) setEditingGroup(null);
        }}
        editingGroup={editingGroup}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Xoá nhóm "${deleteTarget?.name}"?`}
        description={
          deleteTarget && deleteTarget.member_count > 0 ? (
            <>
              Nhóm này đang có{" "}
              <strong className="text-danger">{deleteTarget.member_count} thành viên</strong>{" "}
              — xoá nhóm sẽ khiến những người này MẤT toàn bộ quyền được cấp qua
              nhóm này ngay lập tức. Hành động không thể hoàn tác.
            </>
          ) : (
            "Nhóm này hiện không có thành viên nào. Hành động không thể hoàn tác."
          )
        }
        destructive
        confirmLabel="Xoá nhóm"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMutation.mutate(deleteTarget.id, {
            onSuccess: () => setDeleteTarget(null),
          });
        }}
      />
    </div>
  );
}
