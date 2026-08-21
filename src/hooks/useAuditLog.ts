import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type {
  AuditActionType,
  AuditCategory,
  AuditLogQueryResult,
  AuditUserOption,
  AuditVoyageOption,
} from '@/types/database';
import { AUDIT_CATEGORY_ACTION_TYPES } from '@/types/database';

export interface AuditLogFilters {
  dateFrom: Date;
  dateTo: Date;
  actorId: string | null;
  voyageId: string | null;
  category: AuditCategory;
  objectTypes: string[] | null;
  securityFlaggedOnly: boolean;
  ipAddress: string | null;
}

export const PAGE_SIZE = 20;

function categoryToActionTypes(category: AuditCategory): AuditActionType[] | null {
  if (category === 'all') return null;
  return AUDIT_CATEGORY_ACTION_TYPES[category];
}

export function useCanViewAuditLog() {
  return useQuery({
    queryKey: ['can-view-audit-log'],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc('fn_can_view_audit_log');
      if (error) throw error;
      return !!data;
    },
    staleTime: 5 * 60_000,
  });
}

/** GET /api/audit-log — filter + phân trang bắt buộc (Spec_11 §2.4, §7) */
export function useAuditLogQuery(filters: AuditLogFilters, page: number) {
  return useQuery({
    queryKey: ['audit-log-query', filters, page],
    queryFn: async (): Promise<AuditLogQueryResult> => {
      const { data, error } = await supabase.rpc('fn_audit_log_query', {
        p_date_from: filters.dateFrom.toISOString(),
        p_date_to: filters.dateTo.toISOString(),
        p_actor_id: filters.actorId,
        p_voyage_id: filters.voyageId,
        p_action_types: categoryToActionTypes(filters.category),
        p_object_types: filters.objectTypes,
        p_security_flagged_only: filters.securityFlaggedOnly,
        p_ip_address: filters.ipAddress,
        p_page: page,
        p_page_size: PAGE_SIZE,
      });
      if (error) throw error;
      return data as unknown as AuditLogQueryResult;
    },
    placeholderData: (prev) => prev, // giữ dữ liệu cũ khi chuyển trang, tránh nháy trắng
  });
}

export function useAuditUserOptions(enabled: boolean) {
  return useQuery({
    queryKey: ['audit-user-options'],
    queryFn: async (): Promise<AuditUserOption[]> => {
      const { data, error } = await supabase.rpc('fn_audit_user_options');
      if (error) throw error;
      return (data ?? []) as unknown as AuditUserOption[];
    },
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useAuditVoyageOptions(query: string, enabled: boolean) {
  return useQuery({
    queryKey: ['audit-voyage-options', query],
    queryFn: async (): Promise<AuditVoyageOption[]> => {
      const { data, error } = await supabase.rpc('fn_audit_voyage_options', { p_query: query || null });
      if (error) throw error;
      return (data ?? []) as unknown as AuditVoyageOption[];
    },
    enabled,
    staleTime: 60_000,
  });
}

/**
 * Xuất Excel theo filter hiện tại (Spec_11 §2.4 GET /api/audit-log/export).
 * Không có backend export riêng — gọi lại fn_audit_log_query với page_size lớn
 * (giới hạn an toàn 2.000 dòng/lần xuất) rồi build .xlsx ngay ở client bằng
 * SheetJS, vì toàn bộ dữ liệu đã đi qua đúng permission check + RLS tương đương.
 */
export async function exportAuditLogToExcel(filters: AuditLogFilters): Promise<{ rowCount: number }> {
  const EXPORT_CAP = 2000;
  const { data, error } = await supabase.rpc('fn_audit_log_query', {
    p_date_from: filters.dateFrom.toISOString(),
    p_date_to: filters.dateTo.toISOString(),
    p_actor_id: filters.actorId,
    p_voyage_id: filters.voyageId,
    p_action_types: categoryToActionTypes(filters.category),
    p_object_types: filters.objectTypes,
    p_security_flagged_only: filters.securityFlaggedOnly,
    p_ip_address: filters.ipAddress,
    p_page: 0,
    p_page_size: EXPORT_CAP,
  });
  if (error) throw error;
  const result = data as unknown as AuditLogQueryResult;

  const XLSX = await import('xlsx');
  const sheetRows = result.rows.map((r) => ({
    'Thời gian': new Date(r.occurred_at).toLocaleString('vi-VN'),
    'Người dùng': r.actor_name ?? 'Hệ thống',
    'Hành động': r.action_type,
    'Loại đối tượng': r.object_type ?? '',
    'Đối tượng': r.object_label ?? '',
    'Mô tả': r.description ?? '',
    'Địa chỉ IP': r.ip_address ?? '',
    'Thiết bị': r.device_info ?? '',
    'Cảnh báo bảo mật': r.is_security_flagged ? 'Có' : '',
  }));
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Audit Log');
  const fileName = `audit-log_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);

  return { rowCount: result.rows.length };
}
