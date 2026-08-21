import { useState } from "react";
import { Search, User } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAppUserSearch } from "@/hooks/useAppUserSearch";
import type { AppUserRow } from "@/types/database";

export interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (user: AppUserRow) => Promise<void>;
  isSubmitting?: boolean;
}

/** Modal "Chia sẻ" — chỉ chia sẻ nội bộ qua notify.notification (Spec_02 [ĐÃ CHỐT] #19) */
export function ShareModal({ open, onOpenChange, onConfirm, isSubmitting }: ShareModalProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AppUserRow | null>(null);
  const { data: users = [], isLoading } = useAppUserSearch(query);

  const handleConfirm = async () => {
    if (!selected) return;
    await onConfirm(selected);
    setQuery("");
    setSelected(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent widthClassName="max-w-modal-sm">
        <DialogHeader>
          <DialogTitle>Chia sẻ chứng từ</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-2.5">
          <div className="flex items-center gap-2 rounded-md border border-border-base px-2.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-text-sub" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
              }}
              placeholder="Tìm theo tên, username hoặc email…"
              className="border-none px-0 focus-visible:ring-0"
            />
          </div>

          <div className="flex max-h-60 flex-col gap-1 overflow-auto">
            {query.trim().length < 2 ? (
              <p className="py-4 text-center text-sm text-text-sub">Nhập ít nhất 2 ký tự để tìm</p>
            ) : isLoading ? (
              <p className="py-4 text-center text-sm text-text-sub">Đang tìm…</p>
            ) : users.length === 0 ? (
              <p className="py-4 text-center text-sm text-text-sub">Không tìm thấy người dùng</p>
            ) : (
              users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelected(u)}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-bg-strip",
                    selected?.id === u.id && "bg-ocean-100"
                  )}
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ocean-100 text-ocean-700">
                    <User className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-md font-medium text-text-main">{u.full_name}</div>
                    <div className="truncate text-sm text-text-sub">{u.email}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={!selected || isSubmitting}>
            {isSubmitting ? "Đang gửi…" : `Chia sẻ${selected ? ` với ${selected.full_name}` : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
