import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";

import { ResizablePanel } from "@/components/shared/ResizablePanel";
import { DocumentViewer } from "@/components/shared/DocumentViewer";
import { Toast, type ToastState } from "@/components/shared/Toast";
import { DocumentPickerList } from "@/components/documents/DocumentPickerList";
import {
  PrintOptionsPanel,
  type PrintOptionsState,
} from "@/components/documents/PrintOptionsPanel";
import { PrintCoverPage } from "@/components/documents/PrintCoverPage";
import { PrintManifestPage } from "@/components/documents/PrintManifestPage";
import { PrintSingleDocumentPage } from "@/components/documents/PrintSingleDocumentPage";

import { useVoyage } from "@/hooks/useVoyage";
import { useLookupValues } from "@/hooks/useLookupValues";
import { usePrintManifest, useUserNames, type PrintableItem } from "@/hooks/usePrintManifest";
import { useVersionFileUrl } from "@/hooks/useDocumentDetail";
import { useModulePermission, usePermission } from "@/hooks/usePermission";
import { supabase } from "@/lib/supabase";
import type { AuditActionType } from "@/types/database";

const WATERMARK_LABELS: Record<string, string> = {
  "da-doi-chieu": "ĐÃ ĐỐI CHIẾU",
  "ban-sao": "BẢN SAO",
};

export default function DocumentPrint() {
  const { voyageId } = useParams<{ voyageId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialDocId = searchParams.get("documentId") ?? undefined;

  const { data: voyage } = useVoyage(voyageId);
  const { data: canPrint = false } = useModulePermission("print");
  const {
    printableItems,
    manifestRows,
    cargo,
    skippedTypeNames,
    isLoading,
    isError,
    refetch,
  } = usePrintManifest(voyageId);
  const { data: ports = [] } = useLookupValues("port");
  const { data: uoms = [] } = useLookupValues("uom");
  const { data: userMap } = useUserNames([
    voyage?.operator_user_id,
    voyage?.checked_by,
    voyage?.approved_by,
  ]);

  const [selectedId, setSelectedId] = useState<string | undefined>(initialDocId);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [exporting, setExporting] = useState(false);
  const [printIntent, setPrintIntent] = useState<"single" | "all">("single");
  const [options, setOptions] = useState<PrintOptionsState>({
    scope: "single",
    pageScope: "all",
    pageRange: "",
    copies: 1,
    paperSize: "A4",
    orientation: "portrait",
    watermark: "none",
    watermarkCustomText: "",
  });

  // Chọn sẵn document đầu tiên (hoặc theo ?documentId=) khi data tải xong
  useEffect(() => {
    if (printableItems.length === 0) return;
    if (selectedId && printableItems.some((i) => i.document.id === selectedId)) return;
    setSelectedId(printableItems[0].document.id);
  }, [printableItems, selectedId]);

  const selectedItem: PrintableItem | undefined = printableItems.find(
    (i) => i.document.id === selectedId
  );
  const { data: canPrintSelected = false } = usePermission("print", {
    documentTypeId: selectedItem?.documentType.id,
  });
  const visibleSelectedItem = canPrintSelected ? selectedItem : undefined;
  const { data: previewUrl } = useVersionFileUrl(visibleSelectedItem?.currentVersion ?? null);

  const patchOptions = (patch: Partial<PrintOptionsState>) =>
    setOptions((prev) => ({ ...prev, ...patch }));

  const watermarkText =
    options.watermark === "none"
      ? undefined
      : options.watermark === "custom"
      ? options.watermarkCustomText || undefined
      : WATERMARK_LABELS[options.watermark];

  const logPrintEvent = async (
    actionType: AuditActionType,
    description: string,
    scope: "single" | "all" = options.scope
  ) => {
    const { data: userData } = await supabase.auth.getUser();
    await supabase.schema("audit").from("audit_log").insert({
      actor_id: userData.user?.id ?? null,
      action_type: actionType,
      object_type: scope === "single" ? "document" : "voyage",
      object_id: scope === "single" ? visibleSelectedItem?.document.id ?? null : voyageId ?? null,
      object_label:
        scope === "single"
          ? visibleSelectedItem?.documentType.name ?? null
          : voyage?.voyage_code ?? null,
      description,
    });
  };

  const handlePrint = async () => {
    setPrintIntent(options.scope);
    window.print();
    try {
      await logPrintEvent(
        "update",
        options.scope === "single"
          ? `Đã in chứng từ ${visibleSelectedItem?.documentType.name ?? ""}`
          : `Đã in hồ sơ chuyến ${voyage?.voyage_code ?? ""}`
      );
    } catch {
      setToast({ message: "Đã mở hộp thoại in, nhưng ghi nhật ký in thất bại." });
    }
  };

  const handleExportPdf = async () => {
    setExporting(true);
    setPrintIntent("all");
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    window.print();
    try {
      await logPrintEvent("download", `Đã xuất PDF gộp hồ sơ chuyến ${voyage?.voyage_code ?? ""}`, "all");
    } catch {
      setToast({ message: "Đã mở hộp thoại xuất PDF, nhưng ghi nhật ký xuất thất bại." });
    }
    setExporting(false);
    setToast({
      message:
        skippedTypeNames.length > 0
          ? `Đã mở hộp thoại in/xuất PDF. Đã bỏ qua ${skippedTypeNames.length} chứng từ thiếu tệp.`
          : "Đã mở hộp thoại in/xuất PDF gộp hồ sơ.",
    });
  };

  // ---- Nội dung sẽ hiện khi in thật (.print-only), lặp lại theo "Số bản in" ----
  const printUnit = useMemo(() => {
    if (printIntent === "all" && voyage) {
      return (
        <>
          <PrintCoverPage
            voyage={voyage}
            vesselName={voyage.vessel?.name}
            cargo={cargo}
            ports={ports}
            uoms={uoms}
            operatorUser={userMap?.get(voyage.operator_user_id ?? "")}
            checkedByUser={userMap?.get(voyage.checked_by ?? "")}
            approvedByUser={userMap?.get(voyage.approved_by ?? "")}
            watermarkText={watermarkText}
          />
          <PrintManifestPage voyageCode={voyage.voyage_code} rows={manifestRows} watermarkText={watermarkText} />
          {printableItems.map((item) => (
            <PrintSingleDocumentPageWithUrl key={item.document.id} item={item} watermarkText={watermarkText} />
          ))}
        </>
      );
    }
    if (visibleSelectedItem) {
      return (
        <PrintSingleDocumentPage
          title={`${visibleSelectedItem.documentType.name} — v${visibleSelectedItem.currentVersion.version_no}`}
          fileUrl={previewUrl ?? null}
          mimeType={visibleSelectedItem.currentVersion.mime_type}
        />
      );
    }
    return null;
  }, [
    printIntent,
    voyage,
    cargo,
    ports,
    uoms,
    userMap,
    manifestRows,
    printableItems,
    visibleSelectedItem,
    previewUrl,
    watermarkText,
  ]);

  const copiesArray = Array.from({ length: Math.max(1, options.copies) });

  if (!canPrint) {
    return (
      <div className="flex h-full items-center justify-center text-md text-text-sub">
        Bạn không có quyền truy cập màn hình này.
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-text-sub">
        <p>Không tải được dữ liệu in ấn — kiểm tra kết nối hoặc quyền truy cập.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-ocean-700 px-3 py-1.5 text-md text-white hover:bg-ocean-800"
        >
          Thử lại
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Style động cho khổ giấy/hướng — chỉ có tác dụng khi in thật */}
      <style>{`@media print { @page { size: ${options.paperSize} ${options.orientation}; } }`}</style>

      <div className="no-print flex h-full flex-col">
        <div className="flex items-center gap-1.5 border-b border-border-base bg-white px-4 py-2 text-md text-text-sub">
          <button onClick={() => navigate(`/voyages/${voyageId}/documents`)} className="hover:underline">
            Chứng từ chuyến đi
          </button>
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-text-main">{voyage?.voyage_code ?? "…"}</span>
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-text-main">Xem & In tài liệu</span>
        </div>

        {isLoading ? (
          <div className="flex flex-1 items-center justify-center text-md text-text-sub">Đang tải…</div>
        ) : printableItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-md text-text-sub">
            <p>Chưa có chứng từ nào có tệp để xem/in.</p>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <ResizablePanel min={190} max={420} defaultWidth={260} className="border-r bg-white">
              <DocumentPickerList items={printableItems} selectedId={selectedId} onSelect={(i) => setSelectedId(i.document.id)} />
            </ResizablePanel>

            <div className="min-w-0 flex-1 p-3">
              <DocumentViewer
                fileUrl={previewUrl ?? null}
                mimeType={visibleSelectedItem?.currentVersion.mime_type ?? null}
                title={
                  visibleSelectedItem
                    ? `${visibleSelectedItem.documentType.name} — v${visibleSelectedItem.currentVersion.version_no}`
                    : undefined
                }
                className="h-full"
              />
            </div>

            <div className="w-detail-panel shrink-0 border-l border-border-base bg-white">
              <PrintOptionsPanel
                options={options}
                onChange={patchOptions}
                selectedItem={visibleSelectedItem}
                skippedTypeNames={skippedTypeNames}
                onPrint={handlePrint}
                onExportPdf={handleExportPdf}
                exporting={exporting}
                totalPagesOfSelected={1}
              />
            </div>
          </div>
        )}
      </div>

      {/* Chỉ hiện khi in thật (window.print()) — xem .print-only trong index.css */}
      <div className="print-only">
        {copiesArray.map((_, i) => (
          <div key={i}>{printUnit}</div>
        ))}
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

function PrintSingleDocumentPageWithUrl({
  item,
  watermarkText,
}: {
  item: PrintableItem;
  watermarkText?: string;
}) {
  const { data: url } = useVersionFileUrl(item.currentVersion);
  return (
    <div className="relative">
      <PrintSingleDocumentPage
        title={`${item.documentType.name} — v${item.currentVersion.version_no}`}
        fileUrl={url ?? null}
        mimeType={item.currentVersion.mime_type}
      />
      {watermarkText && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span className="rotate-[-30deg] select-none whitespace-nowrap text-[64px] font-bold text-black/10">
            {watermarkText}
          </span>
        </div>
      )}
    </div>
  );
}
