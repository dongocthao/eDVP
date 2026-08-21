import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Ribbon } from "@/components/admin/Ribbon";
import { PermissionScopeTree } from "@/components/admin/PermissionScopeTree";
import { PermissionTargetPanel } from "@/components/admin/PermissionTargetPanel";
import { PermissionMatrixGrid } from "@/components/admin/PermissionMatrixGrid";
import { Button } from "@/components/ui/button";
import { usePermissionsForScope } from "@/hooks/usePermissions";
import type { PermissionScopeSelection } from "@/types/permissionScope";

/**
 * Screen 6, phân hệ ad3 — Ma trận phân quyền. Layout 3 vùng theo đúng yêu cầu:
 *   1. Cây trái: chọn scope (Module / Nhóm tài liệu / Loại chứng từ)
 *   2. Panel giữa trên: tick target (Nhóm người dùng / Người dùng cụ thể)
 *   3. Lưới bên dưới: ma trận checkbox autosave theo scope đang chọn
 *
 * Không có nút "Lưu" riêng ở phân hệ này — đúng UX mockup (autosave toàn bộ).
 */
export function AdminPermissionsPage() {
  const [scope, setScope] = useState<PermissionScopeSelection | null>(null);
  const {
    data: permissions,
    isLoading,
    isFetching,
    refetch,
  } = usePermissionsForScope(scope);

  return (
    <div className="flex min-h-0 flex-1">
      <PermissionScopeTree value={scope} onChange={setScope} />

      <div className="flex min-h-0 flex-1 flex-col">
        <Ribbon
          groups={[
            {
              label: "Ma trận phân quyền",
              children: (
                <p className="text-lg text-text-sub">
                  Tự động lưu từng thay đổi — không cần nút "Lưu"
                </p>
              ),
            },
            {
              label: "Dữ liệu",
              children: (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => refetch()}
                  disabled={!scope || isFetching}
                >
                  <RefreshCw
                    className={isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                  />
                  Làm mới
                </Button>
              ),
            },
          ]}
        />

        <PermissionTargetPanel scope={scope} permissions={permissions ?? []} />

        <PermissionMatrixGrid
          scope={scope}
          permissions={permissions ?? []}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
}
