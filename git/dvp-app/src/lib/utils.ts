import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Định dạng ngày giờ kiểu VN, vd "16/08/2026 09:41" */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Định dạng ngày kiểu VN, vd "16/08/2026" */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/** Định dạng dung lượng file, vd 1536000 -> "1.5 MB" */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const idx = Math.min(i, units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/** Mã số chuyến dễ đọc — voyage_no (BIGINT) -> "CV-000123" */
export function formatVoyageNo(voyageNo: number | string | null | undefined): string {
  if (voyageNo === null || voyageNo === undefined) return "—";
  return `CV-${String(voyageNo).padStart(6, "0")}`;
}

/** Tính SHA-256 checksum của 1 file — dùng để chặn upload trùng version (Spec_02 mục 7, C2.8) */
export async function computeSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const ALLOWED_VERSION_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/tiff",
];
export const MAX_VERSION_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

/** Map enum core.vessel_operation_type -> nhãn tiếng Việt (Spec_03 mục 2.1) */
export function formatOperationType(type: string | null | undefined): string {
  switch (type) {
    case "voyage":
      return "Chuyến (Voyage)";
    case "time_charter":
      return "Cho thuê định hạn (Time charter)";
    case "bareboat":
      return "Cho thuê tàu trần (Bareboat)";
    default:
      return "—";
  }
}

/** Định dạng số có phân tách hàng nghìn kiểu VN, vd 1234.5 -> "1.234,5" */
export function formatNumberVN(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("vi-VN");
}
