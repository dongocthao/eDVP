import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { DashboardSummary, VesselOperationType } from '@/types/database';

export interface DashboardFilters {
  year: number;
  vesselId: string | null;
  operationType: VesselOperationType | null;
}

/**
 * Gọi RPC public.fn_dashboard_summary (xem supabase/sql/dashboard_summary.sql)
 * — 1 lần gọi duy nhất trả về toàn bộ KPI + chart data, khớp Spec_05 §2.3
 * (tránh nhiều round-trip). staleTime 5 phút để giảm tải nếu chậm (§2.1 ktrend).
 */
export function useDashboardSummary(filters: DashboardFilters) {
  return useQuery({
    queryKey: ['dashboard-summary', filters],
    queryFn: async (): Promise<DashboardSummary> => {
      const { data, error } = await supabase.rpc('fn_dashboard_summary', {
        p_year: filters.year,
        p_vessel_id: filters.vesselId,
        p_operation_type: filters.operationType,
      });
      if (error) throw error;
      return data as unknown as DashboardSummary;
    },
    staleTime: 5 * 60_000,
  });
}

export interface VesselOption {
  id: string;
  name: string;
  code: string;
}

export function useVesselOptions() {
  return useQuery({
    queryKey: ['vessel-options'],
    queryFn: async (): Promise<VesselOption[]> => {
      // Bảng nằm ở schema "core" (không phải "public") — cần expose schema này
      // trong Supabase Dashboard > Settings > API > Exposed schemas trước, xem
      // README.md mục "Cấu hình Supabase".
      const { data, error } = await supabase
        .schema('core')
        .from('vessel')
        .select('id, name, code')
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return (data ?? []) as VesselOption[];
    },
    staleTime: 10 * 60_000,
  });
}

/**
 * Tìm voyage 'open' gần nhất (start_date mới nhất) của 1 tàu — dùng khi click
 * dòng "Top tàu thiếu nhiều nhất" (Spec_05 §5 #4). Trả về null nếu tàu không
 * có voyage đang mở, để FE điều hướng sang view liệt kê thay vì mở nhầm.
 */
export async function fetchLatestOpenVoyageForVessel(vesselId: string): Promise<string | null> {
  const { data, error } = await supabase
    .schema('core')
    .from('voyage')
    .select('id')
    .eq('vessel_id', vesselId)
    .eq('status', 'open')
    .is('deleted_at', null)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}
