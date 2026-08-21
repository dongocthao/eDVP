import { Ship } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface AdminTopbarProps {
  breadcrumb: string[];
}

// [ĐÃ CHỐT — quy ước layout] Topbar cố định cao 52px, nền ocean-900: logo/tên hệ
// thống bên trái, breadcrumb ở giữa, avatar+tên người dùng bên phải.
export function AdminTopbar({ breadcrumb }: AdminTopbarProps) {
  return (
    <header className="flex h-topbar shrink-0 items-center justify-between bg-ocean-900 px-5 text-white">
      <div className="flex items-center gap-2.5">
        <Ship className="h-5 w-5 text-ocean-100" />
        <span className="text-lg font-semibold tracking-wide">
          Digital Voyage Portal
        </span>
      </div>
      <div className="hidden items-center gap-1.5 text-base text-ocean-100 md:flex">
        {breadcrumb.map((crumb, idx) => (
          <span key={crumb} className="flex items-center gap-1.5">
            {idx > 0 && <span className="text-ocean-600">/</span>}
            <span className={idx === breadcrumb.length - 1 ? "text-white" : ""}>
              {crumb}
            </span>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-2.5">
        <div className="hidden text-right sm:block">
          <p className="text-lg font-medium leading-tight">Trần Văn Thảo</p>
          <p className="text-sm leading-tight text-ocean-100">Quản trị hệ thống</p>
        </div>
        <Avatar>
          <AvatarFallback>TT</AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
