import {
  Inbox,
  KeyRound,
  LogIn,
  Pencil,
  ShieldAlert,
  Stamp,
  UploadCloud,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { AuditCategory } from '@/types/database';

const CATEGORIES: { key: AuditCategory; label: string; icon: ReactNode }[] = [
  { key: 'all', label: 'Tất cả', icon: <Inbox className="h-4 w-4" /> },
  { key: 'login', label: 'Đăng nhập / Đăng xuất', icon: <LogIn className="h-4 w-4" /> },
  { key: 'crud', label: 'Tạo / Sửa / Xoá dữ liệu', icon: <Pencil className="h-4 w-4" /> },
  { key: 'transfer', label: 'Tải lên / Tải xuống', icon: <UploadCloud className="h-4 w-4" /> },
  { key: 'approval', label: 'Phê duyệt', icon: <Stamp className="h-4 w-4" /> },
  { key: 'permission', label: 'Phân quyền & người dùng', icon: <KeyRound className="h-4 w-4" /> },
  { key: 'security', label: 'Cảnh báo bảo mật', icon: <ShieldAlert className="h-4 w-4" /> },
];

interface Props {
  selected: AuditCategory;
  onSelect: (category: AuditCategory) => void;
}

export function AuditCategorySidebar({ selected, onSelect }: Props) {
  return (
    <nav className="flex w-[230px] shrink-0 flex-col gap-0.5 border-r border-border-base bg-bg-panel p-3">
      {CATEGORIES.map((cat) => (
        <button
          key={cat.key}
          onClick={() => onSelect(cat.key)}
          className={cn(
            'flex items-center gap-2 rounded-md px-3 py-2 text-left text-md font-medium text-text-main transition-colors hover:bg-bg-strip',
            selected === cat.key && 'bg-ocean-100 text-ocean-900'
          )}
        >
          {cat.icon}
          {cat.label}
        </button>
      ))}
    </nav>
  );
}
