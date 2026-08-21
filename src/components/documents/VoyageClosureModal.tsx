import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, XCircle, ArrowRight, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Toast, type ToastState } from "@/components/shared/Toast";
import { useClosureChecklist, useCloseVoyage, computeClosureChecklist } from "@/hooks/useVoyageClosure";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { cn } from "@/lib/utils";

export interface VoyageClosureModalProps {
  voyageId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Modal "Đóng hồ sơ chuyến" — checklist 4 điều kiện, Spec_10 mục 2.1/5 */
export function VoyageClosureModal({ voyageId, open, onOpenChange }: VoyageClosureModalProps) {
  const navigate = useNavigate();
  const { checklist, isLoading, refetch } = useClosureChecklist(open ? voyageId : undefined);
  const { data: currentUser } = useCurrentUser();
  const closeVoyage = useCloseVoyage(voyageId);

  const [note, setNote] = useState("");
  const [finalConfirmOpen, setFinalConfirmOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const isClosing = closeVoyage.isPending;

  const handleLinkClick = (linkTo: string) => {
    onOpenChange(false);
    navigate(linkTo);
  };

  const handleConfirmClose = async () => {
    // Backend luôn validate lại checklist trước khi thực sự đóng — không tin trạng thái nút
    // ở client vì có thể đã stale (Spec_10 mục 7). Ở đây refetch lại ngay trước khi ghi.
    const fresh = await refetch();
    if (!fresh.data) {
      setFinalConfirmOpen(false);
      setToast({ message: "Không tải được checklist mới nhất, vui lòng thử lại" });
      return;
    }
    const freshChecklist = computeClosureChecklist(voyageId, fresh.data);
    if (!freshChecklist.allOk) {
      setFinalConfirmOpen(false);
      setToast({ message: "Điều kiện đã thay đổi, vui lòng kiểm tra lại checklist" });
      return;
    }
    try {
      await closeVoyage.mutateAsync({
        closedBy: currentUser?.id ?? "",
        note,
        snapshot: freshChecklist,
      });
      setFinalConfirmOpen(false);
      onOpenChange(false);
      setToast({ message: "Đã đóng hồ sơ chuyến — chuyển sang chế độ chỉ đọc" });
      navigate(`/voyages/${voyageId}/documents`);
    } catch {
      setFinalConfirmOpen(false);
      setToast({ message: "Đóng hồ sơ thất bại, vui lòng thử lại" });
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent widthClassName="max-w-modal-md">
          <DialogHeader>
            <DialogTitle>Đóng hồ sơ chuyến</DialogTitle>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-3">
            {isLoading || !checklist ? (
              <p className="py-6 text-center text-md text-text-sub">Đang kiểm tra điều kiện…</p>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  {checklist.items.map((item) => (
                    <div
                      key={item.key}
                      className={cn(
                        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5",
                        item.ok ? "border-success/30 bg-success-bg/50" : "border-danger/30 bg-danger-bg/50"
                      )}
                    >
                      {item.ok ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-md font-medium text-text-main">{item.label}</div>
                        <div className={cn("text-sm", item.ok ? "text-success" : "text-danger")}>
                          {item.detail}
                        </div>
                      </div>
                      {!item.ok && (
                        <button
                          onClick={() => handleLinkClick(item.linkTo)}
                          className="flex shrink-0 items-center gap-0.5 text-sm font-medium text-ocean-700 hover:underline"
                        >
                          {item.key === "pending_approval" ? "Xem trong Phê duyệt" : "Xem chi tiết"}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className="mb-1 block text-md font-medium text-text-main">
                    Ghi chú đóng hồ sơ
                  </label>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="Tuỳ chọn…"
                    className="w-full rounded-md border border-border-base bg-white px-2.5 py-1.5 text-md text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean-600"
                  />
                </div>

                {!checklist.allOk && (
                  <div className="flex items-start gap-2 rounded-md bg-warning-bg px-2.5 py-2 text-sm text-warning">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>Cần xử lý hết các điều kiện chưa đạt ở trên trước khi có thể đóng hồ sơ.</span>
                  </div>
                )}
              </>
            )}
          </DialogBody>

          <DialogFooter>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button
              variant="primary"
              onClick={() => setFinalConfirmOpen(true)}
              disabled={!checklist?.allOk || isLoading || isClosing}
              title={
                !checklist?.allOk
                  ? "Chỉ có thể đóng hồ sơ khi cả 4 điều kiện đã đạt"
                  : "Đóng hồ sơ chuyến"
              }
            >
              Đóng hồ sơ chuyến
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={finalConfirmOpen}
        onOpenChange={setFinalConfirmOpen}
        title="Xác nhận đóng hồ sơ chuyến"
        description="Đây là hành động khó đảo ngược — hồ sơ sẽ chuyển sang chế độ chỉ đọc. Chỉ Quản trị hệ thống mới có thể mở lại. Bạn có chắc chắn?"
        confirmLabel="Đóng hồ sơ"
        destructive
        onConfirm={handleConfirmClose}
        isLoading={isClosing}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
