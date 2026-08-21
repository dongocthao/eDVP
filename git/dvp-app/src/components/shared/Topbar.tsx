import { Anchor, Bell, ChevronDown } from "lucide-react";

/**
 * Topbar cố định trên cùng — 52px, nền ocean-900, theo layout tổng thể đã thống nhất.
 * Breadcrumb chi tiết theo từng voyage/document được mỗi trang tự render bên dưới
 * (đã có sẵn ở DocumentCatalog) để tránh trùng lặp logic ở đây.
 */
export function Topbar() {
  return (
    <header className="flex h-topbar shrink-0 items-center justify-between bg-ocean-900 px-4 text-white no-print">
      <div className="flex items-center gap-2">
        <Anchor className="h-5 w-5 text-accentCyan" />
        <span className="text-lg font-semibold tracking-wide">Digital Voyage Portal</span>
      </div>

      <div className="flex items-center gap-4">
        <button className="relative rounded-md p-1.5 hover:bg-white/10" title="Thông báo">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-danger" />
        </button>
        <button className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-white/10">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-ocean-500 text-sm font-semibold">
            ND
          </div>
          <span className="text-md">Người dùng</span>
          <ChevronDown className="h-3 w-3 text-white/70" />
        </button>
      </div>
    </header>
  );
}
