import { formatDate, formatNumberVN, formatOperationType } from "@/lib/utils";
import type { AppUserRow, LookupValueRow, VoyageRow } from "@/types/database";
import type { VoyageCargoRow } from "@/hooks/usePrintManifest";

export interface PrintCoverPageProps {
  voyage: VoyageRow;
  vesselName: string | undefined;
  cargo: VoyageCargoRow[];
  ports: LookupValueRow[];
  uoms: LookupValueRow[];
  operatorUser: AppUserRow | undefined;
  checkedByUser: AppUserRow | undefined;
  approvedByUser: AppUserRow | undefined;
  watermarkText?: string;
}

/**
 * <PrintCoverPage> — mẫu HS-02-01, chỉ render nội dung khi in thật (bọc .print-only .print-page
 * ở trang cha). Mã số tài liệu/ngày ban hành/phiên bản mẫu là hằng số cấu hình, KHÔNG phải dữ liệu
 * nghiệp vụ (Spec_03 mục 2.1).
 */
export function PrintCoverPage({
  voyage,
  vesselName,
  cargo,
  ports,
  uoms,
  operatorUser,
  checkedByUser,
  approvedByUser,
  watermarkText,
}: PrintCoverPageProps) {
  const polName = ports.find((p) => p.id === voyage.pol_lookup_value_id)?.value;
  const podName = ports.find((p) => p.id === voyage.pod_lookup_value_id)?.value;
  const route = polName || podName ? `${polName ?? "?"} – ${podName ?? "?"}` : "—";

  return (
    <div className="print-page relative mx-auto flex min-h-[277mm] w-[210mm] flex-col bg-white p-[14mm] text-[12px] text-black">
      {watermarkText && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span className="rotate-[-30deg] select-none whitespace-nowrap text-[64px] font-bold text-black/10">
            {watermarkText}
          </span>
        </div>
      )}

      <header className="mb-6 flex items-start justify-between border-b-2 border-black pb-3">
        <div>
          <div className="text-[14px] font-bold uppercase">Digital Voyage Portal</div>
          <div className="text-[10px] text-neutral-600">Hồ sơ tài liệu chuyến đi</div>
        </div>
        <div className="text-right text-[10px] text-neutral-600">
          <div>Mã số tài liệu: HS-02-01</div>
          <div>Ngày ban hành: 01/01/2026</div>
          <div>Phiên bản mẫu: 1.0</div>
        </div>
      </header>

      <h1 className="mb-6 text-center text-[20px] font-extrabold uppercase">
        Hồ sơ tài liệu chuyến đi
      </h1>

      <table className="mb-6 w-full border-collapse text-[12px]">
        <tbody>
          <CoverRow label="Tên tàu" value={vesselName} />
          <CoverRow label="Mã chuyến" value={voyage.voyage_code} />
          <CoverRow label="Đơn vị khai thác" value={voyage.operating_unit} />
          <CoverRow label="Hình thức khai thác" value={formatOperationType(voyage.operation_type)} />
          <CoverRow
            label="Hàng hoá vận chuyển"
            value={
              cargo.length === 0
                ? "—"
                : cargo
                    .map((c) => {
                      const uom = uoms.find((u) => u.id === c.weight_uom_lookup_value_id)?.code ?? "";
                      return `${c.cargo_description}${c.weight ? ` (${formatNumberVN(c.weight)} ${uom})` : ""}`;
                    })
                    .join("; ")
            }
          />
          <CoverRow label="Tuyến hành trình" value={route} />
          <CoverRow label="Thời gian bắt đầu" value={formatDate(voyage.start_date)} />
          <CoverRow label="Thời gian kết thúc" value={formatDate(voyage.end_date)} />
          <CoverRow label="Khai thác viên" value={operatorUser?.full_name} />
        </tbody>
      </table>

      <div className="mt-auto grid grid-cols-4 gap-4 pt-10 text-center text-[11px]">
        <SignatureBlock title="Người lập" />
        <SignatureBlock title="Người kiểm tra" name={checkedByUser?.full_name} />
        <SignatureBlock title="Khai thác viên" name={operatorUser?.full_name} />
        <SignatureBlock title="Lãnh đạo bộ phận duyệt" name={approvedByUser?.full_name} />
      </div>
    </div>
  );
}

function CoverRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <tr className="border-b border-neutral-300">
      <td className="w-[38%] py-1.5 pr-3 align-top font-semibold text-neutral-700">{label}</td>
      <td className="py-1.5 align-top">{value || "—"}</td>
    </tr>
  );
}

function SignatureBlock({ title, name }: { title: string; name?: string }) {
  return (
    <div className="flex flex-col items-center gap-16">
      <span className="font-semibold">{title}</span>
      <span className="border-t border-black pt-1 text-neutral-600">
        {name ?? "(Ký, ghi rõ họ tên)"}
      </span>
    </div>
  );
}
