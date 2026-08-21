import { NavLink } from "react-router-dom";
import {
  Users,
  UsersRound,
  ShieldCheck,
  FolderTree,
  ListTree,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

// Đúng 5 phân hệ con của Screen 6 — ad1..ad5 (xem Spec_06_SystemAdmin.md mục 0).
// Route cho cả 5 mục được khai báo sẵn dù 3 mục cuối (ad3, ad4, ad5) sẽ được
// code chi tiết ở lượt sau — hiện là trang placeholder "Sắp có".
const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { to: "/admin/users", label: "Người dùng", icon: Users },
  { to: "/admin/groups", label: "Nhóm người dùng", icon: UsersRound },
  { to: "/admin/permissions", label: "Ma trận phân quyền", icon: ShieldCheck },
  { to: "/admin/document-catalog", label: "Danh mục nhóm tài liệu", icon: FolderTree },
  { to: "/admin/lookups", label: "Dữ liệu tham chiếu", icon: ListTree },
];

export function AdminSidebar() {
  return (
    <aside className="flex h-full w-sidebar shrink-0 flex-col border-r border-border-base bg-bg-panel">
      <div className="px-5 py-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-text-sub">
          Quản trị hệ thống
        </p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {ADMIN_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-lg font-medium text-text-main transition-colors hover:bg-ocean-100",
                isActive && "bg-ocean-700 text-white hover:bg-ocean-700"
              )
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-border-base px-5 py-3 text-sm text-text-sub">
        Chỉ Quản trị hệ thống mới truy cập được các màn hình này.
      </div>
    </aside>
  );
}
