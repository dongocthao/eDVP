import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { DocumentViewer } from "@/components/shared/DocumentViewer";
import { useVersionFileUrl } from "@/hooks/useDocumentDetail";
import type { DocumentVersionRow } from "@/types/database";

export interface CompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  versions: DocumentVersionRow[];
  defaultLeftId?: string;
  defaultRightId?: string;
}

/** "So sánh" — side-by-side 2 <DocumentViewer>, KHÔNG phải so trích yếu (Spec_02 [ĐÃ CHỐT] #17) */
export function CompareModal({
  open,
  onOpenChange,
  versions,
  defaultLeftId,
  defaultRightId,
}: CompareModalProps) {
  const [leftId, setLeftId] = useState(defaultLeftId ?? versions[0]?.id);
  const [rightId, setRightId] = useState(defaultRightId ?? versions[1]?.id);

  const left = versions.find((v) => v.id === leftId) ?? null;
  const right = versions.find((v) => v.id === rightId) ?? null;
  const { data: leftUrl } = useVersionFileUrl(left);
  const { data: rightUrl } = useVersionFileUrl(right);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent widthClassName="max-w-[95vw]" className="h-[85vh]">
        <DialogHeader>
          <DialogTitle>So sánh phiên bản</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex h-[calc(85vh-56px)] flex-col gap-2 overflow-hidden">
          <div className="grid grid-cols-2 gap-3">
            <VersionSelect versions={versions} value={leftId} onChange={setLeftId} />
            <VersionSelect versions={versions} value={rightId} onChange={setRightId} />
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
            <DocumentViewer
              fileUrl={leftUrl ?? null}
              mimeType={left?.mime_type ?? null}
              title={left ? `v${left.version_no} — ${left.file_name}` : undefined}
            />
            <DocumentViewer
              fileUrl={rightUrl ?? null}
              mimeType={right?.mime_type ?? null}
              title={right ? `v${right.version_no} — ${right.file_name}` : undefined}
            />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function VersionSelect({
  versions,
  value,
  onChange,
}: {
  versions: DocumentVersionRow[];
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder="— Chọn phiên bản —" />
      </SelectTrigger>
      <SelectContent>
        {versions.map((v) => (
          <SelectItem key={v.id} value={v.id}>
            v{v.version_no} — {v.file_name} {v.is_current ? "(Hiện hành)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
