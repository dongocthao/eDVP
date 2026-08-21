import { useMemo, useState } from "react";
import { UploadCloud } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import type { DocumentListItem } from "@/types/database";

export interface BulkUploadMapping {
  file: File;
  documentId: string;
}

export interface BulkUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documents: DocumentListItem[];
  onSubmit: (mappings: BulkUploadMapping[]) => Promise<void>;
}

function normalizeName(value: string) {
  return value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function guessDocumentId(file: File, documents: DocumentListItem[]) {
  const fileName = normalizeName(file.name);
  return (
    documents.find((doc) => fileName.includes(normalizeName(doc.document_type.name)))?.id ??
    documents[0]?.id ??
    ""
  );
}

export function BulkUploadDialog({
  open,
  onOpenChange,
  documents,
  onSubmit,
}: BulkUploadDialogProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [mappingByFile, setMappingByFile] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const mappedRows = useMemo(
    () =>
      files.map((file) => ({
        file,
        documentId: mappingByFile[file.name] ?? guessDocumentId(file, documents),
      })),
    [files, mappingByFile, documents]
  );

  const reset = () => {
    setFiles([]);
    setMappingByFile({});
    setIsSubmitting(false);
  };

  const handleFiles = (fileList: FileList | null) => {
    const nextFiles = Array.from(fileList ?? []);
    setFiles(nextFiles);
    setMappingByFile(
      Object.fromEntries(nextFiles.map((file) => [file.name, guessDocumentId(file, documents)]))
    );
  };

  const handleSubmit = async () => {
    if (mappedRows.length === 0 || mappedRows.some((row) => !row.documentId)) return;
    setIsSubmitting(true);
    await onSubmit(mappedRows);
    reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        onOpenChange(value);
        if (!value) reset();
      }}
    >
      <DialogContent widthClassName="max-w-modal-lg">
        <DialogHeader>
          <DialogTitle>Tải lên hàng loạt</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <label
            className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong bg-white px-4 py-5 text-center hover:border-ocean-600"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              handleFiles(event.dataTransfer.files);
            }}
          >
            <UploadCloud className="h-7 w-7 text-ocean-700" />
            <span className="text-md font-medium text-text-main">
              Kéo-thả nhiều file hoặc bấm để chọn
            </span>
            <span className="text-sm text-text-sub">
              Hệ thống tự gợi ý mapping theo tên file, cần xác nhận trước khi lưu.
            </span>
            <input
              type="file"
              multiple
              className="sr-only"
              onChange={(event) => handleFiles(event.target.files)}
            />
          </label>

          {mappedRows.length > 0 && (
            <div className="max-h-72 overflow-auto rounded-md border border-border-base">
              <table className="w-full text-left text-md">
                <thead className="sticky top-0 bg-bg-strip text-sm text-text-sub">
                  <tr>
                    <th className="px-3 py-2 font-medium">File</th>
                    <th className="px-3 py-2 font-medium">Gán vào chứng từ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-base bg-white">
                  {mappedRows.map((row) => (
                    <tr key={row.file.name}>
                      <td className="max-w-72 truncate px-3 py-2 text-text-main">
                        {row.file.name}
                      </td>
                      <td className="px-3 py-2">
                        <Select
                          value={row.documentId}
                          onValueChange={(documentId) =>
                            setMappingByFile((previous) => ({
                              ...previous,
                              [row.file.name]: documentId,
                            }))
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Chọn chứng từ" />
                          </SelectTrigger>
                          <SelectContent>
                            {documents.map((doc) => (
                              <SelectItem key={doc.id} value={doc.id}>
                                {doc.document_type.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={mappedRows.length === 0 || mappedRows.some((row) => !row.documentId) || isSubmitting}
          >
            {isSubmitting ? "Đang xử lý…" : "Xác nhận mapping"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
