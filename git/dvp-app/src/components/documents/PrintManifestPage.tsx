import type { DocumentStatus } from "@/types/database";
import type { ManifestRow } from "@/hooks/usePrintManifest";

export interface PrintManifestPageProps {
  voyageCode: string | undefined;
  rows: ManifestRow[];
  watermarkText?: string;
}

/** Tick "C" (Có) / "K" (Không) / "B" (Bỏ) tự động theo docs.document.status — Spec_03 mục 2.2, [ĐÃ CHỐT] */
function tickFor(status: DocumentStatus): "C" | "K" | "B" {
  if (status === "sufficient") return "C";
  if (status === "not_applicable") return "B";
  return "K"; // missing | overdue | pending
}

/** <PrintManifestPage> — mẫu danh mục checklist, liệt kê TẤT CẢ document_type active */
export function PrintManifestPage({ voyageCode, rows, watermarkText }: PrintManifestPageProps) {
  let counter = 0;
  return (
    <div className="print-page relative mx-auto flex min-h-[277mm] w-[210mm] flex-col bg-white p-[14mm] text-[11px] text-black">
      {watermarkText && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span className="rotate-[-30deg] select-none whitespace-nowrap text-[64px] font-bold text-black/10">
            {watermarkText}
          </span>
        </div>
      )}

      <header className="mb-4 flex items-start justify-between border-b-2 border-black pb-3">
        <div>
          <div className="text-[14px] font-bold uppercase">Danh mục tài liệu chuyến đi</div>
          <div className="text-[10px] text-neutral-600">Chuyến: {voyageCode ?? "—"}</div>
        </div>
        <div className="text-right text-[10px] text-neutral-600">
          <div>Mã số tài liệu: HS-02-01</div>
          <div>Ngày ban hành: 01/01/2026</div>
        </div>
      </header>

      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="border-b-2 border-black">
            <th className="w-[6%] py-1.5 text-left font-semibold">TT</th>
            <th className="w-[38%] py-1.5 text-left font-semibold">Tên chứng từ</th>
            <th className="w-[14%] py-1.5 text-left font-semibold">Số hiệu</th>
            <th className="w-[8%] py-1.5 text-center font-semibold">C</th>
            <th className="w-[8%] py-1.5 text-center font-semibold">K</th>
            <th className="w-[8%] py-1.5 text-center font-semibold">B</th>
            <th className="w-[10%] py-1.5 text-center font-semibold">Số bản</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            counter += 1;
            const tick = tickFor(row.status);
            return (
              <tr key={row.documentType.id} className="border-b border-neutral-300">
                <td className="py-1.5">{counter}</td>
                <td className="py-1.5">{row.documentType.name}</td>
                <td className="py-1.5">{row.documentType.form_code ?? "—"}</td>
                <td className="py-1.5 text-center">{tick === "C" ? "✓" : ""}</td>
                <td className="py-1.5 text-center">{tick === "K" ? "✓" : ""}</td>
                <td className="py-1.5 text-center">{tick === "B" ? "✓" : ""}</td>
                <td className="py-1.5 text-center">{row.copiesRequired}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p className="mt-3 text-[10px] text-neutral-600">
        Ghi chú: C = Có (đã đủ chứng từ) · K = Không (chưa có/chưa đủ) · B = Bỏ (không phát sinh với
        chuyến này). Tick tự động tính theo trạng thái hệ thống tại thời điểm in.
      </p>
    </div>
  );
}
