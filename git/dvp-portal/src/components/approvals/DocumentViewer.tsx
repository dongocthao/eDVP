import { FileWarning, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface DocumentViewerProps {
  fileUrl: string | null;
  mimeType: string | null;
  fileName?: string;
}

/**
 * Bản đơn giản của <DocumentViewer>, đúng props {fileUrl, mimeType} đã thống
 * nhất với 2 nhóm còn lại (component chuẩn thật sự thuộc Screen 2/3, sẽ thay
 * thế bản này khi ghép code — xem Spec_08 §2.2: "Dùng <DocumentViewer> chung
 * cho MỌI loại document, KHÔNG tách logic riêng cho claim").
 */
export function DocumentViewer({ fileUrl, mimeType, fileName }: DocumentViewerProps) {
  if (!fileUrl) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-bg-strip text-text-sub">
        <FileWarning className="h-8 w-8" />
        <p className="text-md">Không có file để xem trước</p>
      </div>
    );
  }

  const isPdf = mimeType === 'application/pdf';
  const isImage = mimeType?.startsWith('image/');

  return (
    <div className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-md border border-border-base bg-bg-strip">
      <div className="flex items-center justify-between border-b border-border-base bg-bg-panel px-3 py-2">
        <span className="truncate text-sm text-text-sub">{fileName ?? 'Xem trước tài liệu'}</span>
        <Button asChild size="sm" variant="ghost">
          <a href={fileUrl} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
            Mở trong tab mới
          </a>
        </Button>
      </div>
      <div className="flex-1">
        {isPdf ? (
          <iframe title={fileName ?? 'preview'} src={fileUrl} className="h-full min-h-[420px] w-full" />
        ) : isImage ? (
          <img src={fileUrl} alt={fileName ?? 'preview'} className="mx-auto max-h-[500px] object-contain" />
        ) : (
          <div className="flex h-full min-h-[420px] items-center justify-center text-text-sub">
            Định dạng này chưa hỗ trợ xem trước — dùng "Mở trong tab mới".
          </div>
        )}
      </div>
    </div>
  );
}
