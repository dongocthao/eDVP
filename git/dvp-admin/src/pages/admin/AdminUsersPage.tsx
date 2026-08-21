import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import {
  KeyRound,
  Lock,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
} from "lucide-react";
import { Ribbon } from "@/components/admin/Ribbon";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { UserFormDialog } from "@/components/admin/UserFormDialog";
import { UserGroupChips } from "@/components/admin/UserGroupChips";
import { DataTable } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  useResetPasswordMutation,
  useSetUserLockMutation,
  useSoftDeleteUserMutation,
  useUsersQuery,
} from "@/hooks/useUsers";
import { useLookupValuesByCategory } from "@/hooks/useLookupValues";
import { formatDateTime, getInitials } from "@/lib/utils";
import type { AppUserWithGroups } from "@/types/database";

export function AdminUsersPage() {
  const { data: users, isLoading, refetch, isFetching } = useUsersQuery();
  const { data: departments } = useLookupValuesByCategory("department");
  const setLockMutation = useSetUserLockMutation();
  const softDeleteMutation = useSoftDeleteUserMutation();
  const resetPasswordMutation = useResetPasswordMutation();

  const [search, setSearch] = useState("");
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [lockTarget, setLockTarget] = useState<AppUserWithGroups | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AppUserWithGroups | null>(null);

  const departmentNameById = useMemo(() => {
    const map = new Map<string, string>();
    (departments ?? []).forEach((d) => map.set(d.id, d.value));
    return map;
  }, [departments]);

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, search]);

  const columns = useMemo<ColumnDef<AppUserWithGroups, any>[]>(
    () => [
      {
        id: "full_name",
        accessorKey: "full_name",
        header: "Họ tên / Tài khoản",
        size: 220,
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="text-sm">
                {getInitials(row.original.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-medium text-text-main">
                {row.original.full_name}
              </p>
              <p className="truncate text-sm text-text-sub">
                @{row.original.username}
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "email",
        accessorKey: "email",
        header: "Email",
        size: 200,
      },
      {
        id: "department",
        header: "Bộ phận",
        size: 160,
        cell: ({ row }) =>
          row.original.department_lookup_value_id
            ? departmentNameById.get(row.original.department_lookup_value_id) ?? "—"
            : "—",
      },
      {
        id: "groups",
        header: "Nhóm quyền",
        size: 240,
        enableSorting: false,
        cell: ({ row }) => <UserGroupChips groups={row.original.groups} />,
      },
      {
        id: "status",
        accessorKey: "status",
        header: "Trạng thái",
        size: 120,
        cell: ({ row }) =>
          row.original.status === "active" ? (
            <Badge variant="success">Đang hoạt động</Badge>
          ) : (
            <Badge variant="danger">Đã khoá</Badge>
          ),
      },
      {
        id: "last_login_at",
        accessorKey: "last_login_at",
        header: "Đăng nhập gần nhất",
        size: 150,
        cell: ({ row }) => (
          <span className="text-text-sub">
            {formatDateTime(row.original.last_login_at)}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        size: 56,
        enableSorting: false,
        cell: ({ row }) => {
          const user = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => resetPasswordMutation.mutate(user.id)}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Reset mật khẩu
                </DropdownMenuItem>
                {user.status === "active" ? (
                  <DropdownMenuItem onClick={() => setLockTarget(user)}>
                    <Lock className="h-3.5 w-3.5" />
                    Khoá tài khoản
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => setLockTarget(user)}>
                    <Unlock className="h-3.5 w-3.5" />
                    Mở khoá tài khoản
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem destructive onClick={() => setDeleteTarget(user)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Xoá người dùng
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [departmentNameById, resetPasswordMutation]
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Ribbon
        groups={[
          {
            label: "Người dùng",
            children: (
              <Button size="sm" onClick={() => setShowInviteDialog(true)}>
                <Plus className="h-3.5 w-3.5" />
                Thêm người dùng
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
            <h1 className="text-2xl font-semibold text-text-main">Người dùng</h1>
            <p className="text-base text-text-sub">
              {filteredUsers.length} người dùng
            </p>
          </div>
          <Input
            placeholder="Tìm theo tên, tài khoản, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72"
          />
        </div>

        <DataTable
          columns={columns}
          data={filteredUsers}
          isLoading={isLoading}
          emptyMessage="Chưa có người dùng nào"
        />
      </div>

      <UserFormDialog open={showInviteDialog} onOpenChange={setShowInviteDialog} />

      <ConfirmDialog
        open={Boolean(lockTarget)}
        onOpenChange={(open) => !open && setLockTarget(null)}
        title={
          lockTarget?.status === "active"
            ? `Khoá tài khoản "${lockTarget?.full_name}"?`
            : `Mở khoá tài khoản "${lockTarget?.full_name}"?`
        }
        description={
          lockTarget?.status === "active"
            ? "Tài khoản sẽ bị vô hiệu hoá đăng nhập thật qua Supabase Auth Admin API (không chỉ ẩn UI), đồng thời set trạng thái trong hệ thống là “Đã khoá”."
            : "Tài khoản sẽ được mở khoá cả ở hệ thống lẫn Supabase Auth, và số lần đăng nhập sai sẽ được reset về 0."
        }
        destructive={lockTarget?.status === "active"}
        confirmLabel={lockTarget?.status === "active" ? "Khoá tài khoản" : "Mở khoá"}
        isLoading={setLockMutation.isPending}
        onConfirm={() => {
          if (!lockTarget) return;
          setLockMutation.mutate(
            { userId: lockTarget.id, lock: lockTarget.status === "active" },
            { onSuccess: () => setLockTarget(null) }
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Xoá người dùng "${deleteTarget?.full_name}"?`}
        description="Đây là soft-delete: tài khoản chuyển sang trạng thái “Đã khoá” vĩnh viễn (không xoá cứng dữ liệu, để không vỡ các tham chiếu created_by/updated_by trong hệ thống). Có thể mở khoá lại sau nếu cần."
        destructive
        confirmLabel="Xoá (soft-delete)"
        isLoading={softDeleteMutation.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          softDeleteMutation.mutateAsync(deleteTarget.id).then(() => setDeleteTarget(null));
        }}
      />
    </div>
  );
}
