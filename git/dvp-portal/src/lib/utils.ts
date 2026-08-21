import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Định dạng số nguyên kiểu Việt Nam, vd 12345 -> "12.345" */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(n);
}

/** Định dạng dung lượng file sang GB/MB/KB dễ đọc */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const idx = Math.min(i, units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/** Định dạng % với dấu +/- cho ktrend, vd 0.123 -> "+12.3%" */
export function formatTrend(ratio: number | null | undefined): string | null {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) return null;
  const pct = ratio * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}% so với kỳ trước`;
}

export function formatDateVN(d: string | Date | null | undefined): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

export function formatDateTimeVN(d: string | Date | null | undefined): string {
  if (!d) return '—';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** [Spec_09 §2.2] nhóm thông báo theo Hôm nay/Hôm qua/Tuần trước/Cũ hơn */
export function groupNotificationsByDay<T extends { created_at: string }>(
  items: T[]
): { label: string; items: T[] }[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - 7);

  const groups: Record<string, T[]> = { 'Hôm nay': [], 'Hôm qua': [], 'Tuần trước': [], 'Cũ hơn': [] };
  for (const item of items) {
    const d = new Date(item.created_at);
    if (d >= startOfToday) groups['Hôm nay'].push(item);
    else if (d >= startOfYesterday) groups['Hôm qua'].push(item);
    else if (d >= startOfWeek) groups['Tuần trước'].push(item);
    else groups['Cũ hơn'].push(item);
  }

  return Object.entries(groups)
    .filter(([, arr]) => arr.length > 0)
    .map(([label, arr]) => ({ label, items: arr }));
}

/** So docs.document.sla_due_at với now() — dùng cho chấm/text SLA (Spec_08 §2.1) */
export function formatSla(dueAt: string | null | undefined): {
  text: string;
  isOverdue: boolean;
} | null {
  if (!dueAt) return null;
  const due = new Date(dueAt).getTime();
  const now = Date.now();
  const diffHours = Math.abs(due - now) / 3_600_000;
  const hoursRounded = Math.max(1, Math.round(diffHours));
  if (due < now) {
    return { text: `Quá hạn ${hoursRounded} giờ`, isOverdue: true };
  }
  return { text: `Còn ${hoursRounded} giờ`, isOverdue: false };
}
