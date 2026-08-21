import { useState } from 'react';
import { CheckCheck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { useBulkDecideApproval } from '@/hooks/useApprovals';

interface Props {
  checkedIds: string[];
  onDone: (result: { succeededIds: string[]; failedIds: string[] }) => void;
}

/** [Spec_08 §5 #3] Duyệt hàng loạt — confirm dialog → bulk-decide, báo rõ phần lỗi nếu có */
export function BulkActionBar({ checkedIds, onDone }: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bulkDecide = useBulkDecideApproval();

  if (checkedIds.length === 0) return null;

  async function handleConfirm() {
    setError(null);
    try {
      const result = await bulkDecide.mutateAsync({ approvalIds: checkedIds, action: 'approve' });
      setConfirmOpen(false);
      onDone(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể duyệt hàng loạt.');
    }
  }

  return (
    <>
      <div className="flex items-center justify-between border-t border-border-base bg-ocean-100 px-4 py-3">
        <span className="text-md font-medium text-ocean-900">Đã chọn {checkedIds.length} mục</span>
        <Button size="sm" onClick={() => setConfirmOpen(true)}>
          <CheckCheck className="h-4 w-4" />
          Duyệt hàng loạt
        </Button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent widthClass="max-w-modalSm">
          <DialogHeader>
            <DialogTitle>Xác nhận duyệt hàng loạt</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p className="text-md text-text-main">
              Bạn sắp duyệt <strong>{checkedIds.length}</strong> chứng từ đã chọn. Hành động này
              không thể hoàn tác.
            </p>
            {error && (
              <p className="mt-3 rounded-md bg-danger-bg px-3 py-2 text-md text-danger">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Huỷ
            </Button>
            <Button onClick={handleConfirm} disabled={bulkDecide.isPending}>
              {bulkDecide.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Xác nhận duyệt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
