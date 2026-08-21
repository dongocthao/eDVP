import { useMemo, useState } from "react";
import { Search, Users2, UserRound } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useUserGroupsQuery } from "@/hooks/useUserGroups";
import { useUsersQuery } from "@/hooks/useUsers";
import {
  useAddPermissionTargetMutation,
  useDeletePermissionMutation,
} from "@/hooks/usePermissions";
import type { PermissionRow, PermissionTargetType } from "@/types/database";
import type { PermissionScopeSelection } from "@/types/permissionScope";

interface PermissionTargetPanelProps {
  scope: PermissionScopeSelection | null;
  permissions: PermissionRow[];
}

/**
 * Panel giữa trên — tab "Nhóm người dùng"/"Người dùng cụ thể" (target-panel).
 * Tick chọn target → gọi API tạo ngay 1 dòng permission rỗng (xem
 * useAddPermissionTargetMutation). Bỏ tick 1 target đã có quyền → xoá luôn
 * dòng permission tương ứng (đối xứng với icon "x" ở lưới bên dưới).
 */
export function PermissionTargetPanel({ scope, permissions }: PermissionTargetPanelProps) {
  const [tab, setTab] = useState<PermissionTargetType>("user_group");
  const [search, setSearch] = useState("");

  const { data: groups } = useUserGroupsQuery();
  const { data: users } = useUsersQuery();

  const addMutation = useAddPermissionTargetMutation();
  const deleteMutation = useDeletePermissionMutation(scope);

  const existingGroupIds = useMemo(
    () =>
      new Set(
        permissions
          .filter((p) => p.target_type === "user_group" && p.user_group_id)
          .map((p) => p.user_group_id as string)
      ),
    [permissions]
  );
  const existingUserIds = useMemo(
    () =>
      new Set(
        permissions
          .filter((p) => p.target_type === "user" && p.user_id)
          .map((p) => p.user_id as string)
      ),
    [permissions]
  );

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (groups ?? []).filter((g) => !q || g.name.toLowerCase().includes(q));
  }, [groups, search]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users ?? []).filter(
      (u) => !q || u.full_name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
    );
  }, [users, search]);

  if (!scope) {
    return (
      <div className="flex h-40 items-center justify-center border-b border-border-base bg-bg-panel px-5 text-center text-lg text-text-sub">
        Chọn 1 mục trong cây bên trái để bắt đầu cấp quyền.
      </div>
    );
  }

  const handleToggle = (targetType: PermissionTargetType, targetId: string, checked: boolean) => {
    if (checked) {
      addMutation.mutate({ scope, targetType, targetId });
      return;
    }
    const existing = permissions.find(
      (p) =>
        p.target_type === targetType &&
        (targetType === "user" ? p.user_id === targetId : p.user_group_id === targetId)
    );
    if (existing) deleteMutation.mutate(existing.id);
  };

  return (
    <div className="border-b border-border-base bg-bg-panel px-5 py-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-text-main">
            Cấp quyền cho: <span className="text-ocean-700">{scope.label}</span>
          </p>
          <p className="text-sm text-text-sub">
            {scope.type === "module" && "Phạm vi: toàn bộ module"}
            {scope.type === "document_group" && "Phạm vi: 1 nhóm tài liệu"}
            {scope.type === "document_type" && `Phạm vi: ${scope.groupLabel} → ${scope.label}`}
          </p>
        </div>
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-sub" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm…"
            className="pl-8"
          />
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as PermissionTargetType)}>
        <TabsList>
          <TabsTrigger value="user_group" className="gap-1.5">
            <Users2 className="h-3.5 w-3.5" />
            Nhóm người dùng
          </TabsTrigger>
          <TabsTrigger value="user" className="gap-1.5">
            <UserRound className="h-3.5 w-3.5" />
            Người dùng cụ thể
          </TabsTrigger>
        </TabsList>

        <TabsContent value="user_group">
          <div className="grid max-h-36 grid-cols-3 gap-x-4 gap-y-1.5 overflow-y-auto rounded-md border border-border-base p-3">
            {filteredGroups.length === 0 && (
              <p className="col-span-3 py-2 text-center text-sm text-text-sub">
                Không tìm thấy nhóm nào
              </p>
            )}
            {filteredGroups.map((g) => (
              <label key={g.id} className="flex items-center gap-2 text-lg">
                <Checkbox
                  checked={existingGroupIds.has(g.id)}
                  onCheckedChange={(checked) =>
                    handleToggle("user_group", g.id, checked === true)
                  }
                />
                <span className="truncate">{g.name}</span>
              </label>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="user">
          <div className="grid max-h-36 grid-cols-3 gap-x-4 gap-y-1.5 overflow-y-auto rounded-md border border-border-base p-3">
            {filteredUsers.length === 0 && (
              <p className="col-span-3 py-2 text-center text-sm text-text-sub">
                Không tìm thấy người dùng nào
              </p>
            )}
            {filteredUsers.map((u) => (
              <label key={u.id} className="flex items-center gap-2 text-lg">
                <Checkbox
                  checked={existingUserIds.has(u.id)}
                  onCheckedChange={(checked) => handleToggle("user", u.id, checked === true)}
                />
                <span className="truncate">{u.full_name}</span>
              </label>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
