import { Outlet, useLocation } from "react-router-dom";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

const BREADCRUMB_BY_PATH: Record<string, string> = {
  "/admin/users": "Người dùng",
  "/admin/groups": "Nhóm người dùng",
  "/admin/permissions": "Ma trận phân quyền",
  "/admin/document-catalog": "Danh mục nhóm tài liệu",
  "/admin/lookups": "Dữ liệu tham chiếu",
};

export function AdminLayout() {
  const location = useLocation();
  const currentLabel = BREADCRUMB_BY_PATH[location.pathname] ?? "Quản trị hệ thống";

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      <AdminTopbar breadcrumb={["Quản trị hệ thống", currentLabel]} />
      <div className="flex min-h-0 flex-1">
        <AdminSidebar />
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-bg-canvas">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
