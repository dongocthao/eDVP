import { useMemo } from "react";
import { Ban, Users2, UserRound, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUserGroupsQuery } from "@/hooks/useUserGroups";
import { useUsersQuery } from "@/hooks/useUsers";
import { usePermissionAutosave } from "@/hooks/usePermissionAutosave";
import {
  useDeletePermissionMutation,
  useUpdatePermissionMutation,
} from "@/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { PermissionActionField, PermissionRow } from "@/types/database";
import type { PermissionScopeSelection } from "@/types/permissionScope";

interface PermissionMatrixGridProps {
  scope: PermissionScopeSelection | null;
  permissions: PermissionRow[];
  isLoading: boolean;
}

const ACTION_COLUMNS: { field: PermissionActionField; label: string }[] = [
  { field: "can_view", label: "Xem" },
  { field: "can_create", label: "Thêm" },
  { field: "can_edit", label: "Sửa" },
  { field: "can_delete", label: "Xoá" },
  { field: "can_print", label: "In" },
  { field: "can_approve", label: "Duyệt" },
];

export function PermissionMatrixGrid({
  scope,
  permissions,
  isLoading,
}: PermissionMatrixGridProps) {
  const { data: groups } = useUserGroupsQuery();
  const { data: users } = useUsersQuery();
  const updateMutation = useUpdatePermissionMutation(scope);
  const deleteMutation = useDeletePermissionMutation(scope);

  const groupNameById = useMemo(
    () => new Map((groups ?? []).map((g) => [g.id, g.name])),
    [groups]
  );
  const userNameById = useMemo(
    () => new Map((users ?? []).map((u) => [u.id, u.full_name])),
    [users]
  );

  // Debounce ~300ms khi tick nhiều ô liên tiếp trên CÙNG 1 dòng — UI đã cập
  // nhật ngay (optimistic, xem useUpdatePermissionMutation), chỉ network gọi
  // trễ lại 1 chút để gộp request.
  const scheduleUpdate = usePermissionAutosave((id, patch) => {
    updateMutation.mutate({ id, patch });
  });

  // "Áp dụng cho tất cả tài liệu con" chỉ có ý nghĩa khi scope là Nhóm tài
  // liệu (áp xuống các Loại chứng từ con) — theo đúng yêu cầu hiển thị.
  const showInheritColumn = scope?.type === "document_group";

  if (!scope) {
    return (
      <div className="flex flex-1 items-center justify-center text-lg text-text-sub">
        Chọn 1 mục trong cây bên trái để xem ma trận phân quyền.
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto p-5">
      <div className="overflow-hidden rounded-lg border border-border-base bg-bg-panel">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="min-w-[220px]">Đối tượng</TableHead>
              {ACTION_COLUMNS.map((col) => (
                <TableHead key={col.field} className="w-16 text-center">
                  {col.label}
                </TableHead>
              ))}
              {showInheritColumn && (
                <TableHead className="w-[170px] text-center">
                  Áp dụng cho tài liệu con
                </TableHead>
              )}
              <TableHead className="w-20 text-center">Từ chối</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={ACTION_COLUMNS.length + (showInheritColumn ? 4 : 3)}
                  className="h-20 text-center text-text-sub"
                >
                  Đang tải…
                </TableCell>
              </TableRow>
            ) : permissions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={ACTION_COLUMNS.length + (showInheritColumn ? 4 : 3)}
                  className="h-20 text-center text-text-sub"
                >
                  Chưa có quyền nào được cấp cho mục này — tick chọn Nhóm người
                  dùng hoặc Người dùng ở panel phía trên để bắt đầu.
                </TableCell>
              </TableRow>
            ) : (
              permissions.map((p) => {
                const targetName =
                  p.target_type === "user_group"
                    ? groupNameById.get(p.user_group_id ?? "") ?? "(nhóm đã xoá)"
                    : userNameById.get(p.user_id ?? "") ?? "(người dùng đã xoá)";

                return (
                  <TableRow key={p.id} className={cn(p.is_denied && "bg-danger-bg/40")}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {p.target_type === "user_group" ? (
                          <Users2 className="h-3.5 w-3.5 shrink-0 text-ocean-700" />
                        ) : (
                          <UserRound className="h-3.5 w-3.5 shrink-0 text-ocean-700" />
                        )}
                        <span className="truncate font-medium text-text-main">
                          {targetName}
                        </span>
                        <Badge variant="outline" className="font-normal">
                          {p.target_type === "user_group" ? "Nhóm" : "Người dùng"}
                        </Badge>
                      </div>
                    </TableCell>

                    {ACTION_COLUMNS.map((col) => (
                      <TableCell key={col.field} className="text-center">
                        <Checkbox
                          checked={p[col.field]}
                          onCheckedChange={(checked) =>
                            scheduleUpdate(p.id, { [col.field]: checked === true })
                          }
                        />
                      </TableCell>
                    ))}

                    {showInheritColumn && (
                      <TableCell className="text-center">
                        <Checkbox
                          checked={p.inherit_to_children}
                          onCheckedChange={(checked) =>
                            scheduleUpdate(p.id, {
                              inherit_to_children: checked === true,
                            })
                          }
                        />
                      </TableCell>
                    )}

                    <TableCell className="text-center">
                      <Checkbox
                        checked={p.is_denied}
                        onCheckedChange={(checked) =>
                          scheduleUpdate(p.id, { is_denied: checked === true })
                        }
                        className="data-[state=checked]:border-danger data-[state=checked]:bg-danger"
                      />
                    </TableCell>

                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteMutation.mutate(p.id)}
                        aria-label="Xoá quyền"
                      >
                        <X className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {permissions.some((p) => p.is_denied) && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-text-sub">
          <Ban className="h-3.5 w-3.5 text-danger" />
          Dòng bôi đỏ = "Từ chối" — quyền bị chặn tuyệt đối dù các checkbox khác
          có bật, đúng theo `is_denied` trong security.permission.
        </p>
      )}
    </div>
  );
}
