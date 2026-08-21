import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEligibleApprovers, useForwardApproval } from '@/hooks/useApprovals';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  approvalId: string;
  documentTypeId: string;
  onForwarded: () => void;
}

/**
 * [Spec_08 §5 #8] Mở modal chọn người khác trong cùng nhóm có quyền approve @
 * document_type_id của item đó → đổi approver_id + ghi approval_history.
 */
export function ForwardModal({ open, onOpenChange, approvalId, documentTypeId, onForwarded }: Props) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const { data: approvers, isLoading } = useEligibleApprovers(open ? documentTypeId : null);
  const forward = useForwardApproval();

  async function handleSubmit() {
    if (!selectedUserId) return;
    await forward.mutateAsync({ approvalId, newApproverId: selectedUserId });
    onOpenChange(false);
    setSelectedUserId(null);
    onForwarded();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent widthClass="max-w-modalSm">
        <DialogHeader>
          <DialogTitle>Chuyển tiếp cho người khác duyệt</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          <p className="text-md text-text-sub">
            Chỉ hiện người có quyền duyệt cho đúng loại chứng từ này.
          </p>
          <Select value={selectedUserId ?? undefined} onValueChange={setSelectedUserId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder={isLoading ? 'Đang tải danh sách…' : 'Chọn người duyệt'} />
            </SelectTrigger>
            <SelectContent>
              {approvers?.length === 0 && (
                <div className="px-3 py-2 text-md text-text-sub">
                  Không tìm thấy người khác có quyền duyệt loại chứng từ này.
                </div>
              )}
              {approvers?.map((a) => (
                <SelectItem key={a.user_id} value={a.user_id}>
                  {a.full_name} · {a.email}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {forward.isError && (
            <p className="rounded-md bg-danger-bg px-3 py-2 text-md text-danger">
              {(forward.error as Error).message}
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button onClick={handleSubmit} disabled={!selectedUserId || forward.isPending}>
            {forward.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Chuyển tiếp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
