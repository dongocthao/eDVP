export interface PrintSingleDocumentPageProps {
  title: string;
  fileUrl: string | null;
  mimeType: string | null;
}

/** Trang in 1 chứng từ — render phẳng nội dung file, không có toolbar/zoom (khác DocumentViewer) */
export function PrintSingleDocumentPage({ title, fileUrl, mimeType }: PrintSingleDocumentPageProps) {
  const isImage = !!mimeType && mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";

  return (
    <div className="print-page mx-auto flex min-h-[277mm] w-[210mm] flex-col bg-white p-[10mm] text-black">
      <div className="mb-2 border-b border-black pb-1.5 text-[11px] font-semibold">{title}</div>
      <div className="flex flex-1 items-center justify-center">
        {!fileUrl ? (
          <span className="text-[11px] text-neutral-500">Không có tệp để in</span>
        ) : isPdf ? (
          <iframe title={title} src={fileUrl} className="h-[250mm] w-full border-0" />
        ) : isImage ? (
          // eslint-disable-next-line jsx-a11y/img-redundant-alt
          <img src={fileUrl} alt={title} className="max-h-[250mm] max-w-full object-contain" />
        ) : (
          <span className="text-[11px] text-neutral-500">Không thể in định dạng này</span>
        )}
      </div>
    </div>
  );
}
