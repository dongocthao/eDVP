import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { NavTreeNode } from "@/types/database";

interface VoyageForTree {
  id: string;
  voyage_code: string;
  voyage_year: number;
  vessel_id: string;
  vessel: { id: string; name: string } | null;
}

interface DocCountRow {
  voyage_id: string;
}

/**
 * Cây Năm → Tàu → Chuyến, kèm count = số document (chưa xoá mềm) mỗi chuyến.
 * Nhánh cấp 4 "Nhóm chứng từ" của CHUYẾN ĐANG XEM được ghép thêm ở page component
 * (từ data đã fetch của useDocumentCatalog) để tránh query trùng lặp.
 *
 * Ghi chú: Spec_01 mục 2.2 đề xuất 1 API riêng `/api/nav-tree` cho hiệu năng tốt hơn ở
 * quy mô lớn — bản này query trực tiếp Supabase theo đúng yêu cầu "đọc từ bảng đã có sẵn".
 */
export function useNavTree() {
  const voyagesQuery = useQuery({
    queryKey: ["nav-tree", "voyages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("core")
        .from("voyage")
        .select("id, voyage_code, voyage_year, vessel_id, vessel:vessel_id(id, name)")
        .is("deleted_at", null)
        .order("voyage_year", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as VoyageForTree[];
    },
  });

  const countsQuery = useQuery({
    queryKey: ["nav-tree", "doc-counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("docs")
        .from("document")
        .select("voyage_id")
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as DocCountRow[];
    },
  });

  const tree = useMemo<NavTreeNode[]>(() => {
    const voyages = voyagesQuery.data ?? [];
    const counts = countsQuery.data ?? [];

    const countByVoyage = new Map<string, number>();
    for (const row of counts) {
      countByVoyage.set(row.voyage_id, (countByVoyage.get(row.voyage_id) ?? 0) + 1);
    }

    const byYear = new Map<number, Map<string, { name: string; voyages: VoyageForTree[] }>>();
    for (const v of voyages) {
      if (!byYear.has(v.voyage_year)) byYear.set(v.voyage_year, new Map());
      const vesselMap = byYear.get(v.voyage_year)!;
      const vesselName = v.vessel?.name ?? "(Không rõ tàu)";
      if (!vesselMap.has(v.vessel_id)) vesselMap.set(v.vessel_id, { name: vesselName, voyages: [] });
      vesselMap.get(v.vessel_id)!.voyages.push(v);
    }

    const years = Array.from(byYear.keys()).sort((a, b) => b - a);

    return years.map((year) => {
      const vesselMap = byYear.get(year)!;
      const vesselNodes: NavTreeNode[] = Array.from(vesselMap.entries()).map(
        ([vesselId, { name, voyages: vs }]) => {
          const voyageNodes: NavTreeNode[] = vs.map((v) => ({
            id: v.id,
            label: v.voyage_code,
            count: countByVoyage.get(v.id) ?? 0,
            type: "voyage",
          }));
          return {
            id: `vessel-${vesselId}`,
            label: name,
            count: voyageNodes.reduce((sum, n) => sum + n.count, 0),
            type: "vessel",
            children: voyageNodes,
          };
        }
      );
      return {
        id: `year-${year}`,
        label: `Năm ${year}`,
        count: vesselNodes.reduce((sum, n) => sum + n.count, 0),
        type: "year",
        children: vesselNodes,
      };
    });
  }, [voyagesQuery.data, countsQuery.data]);

  return {
    tree,
    isLoading: voyagesQuery.isLoading || countsQuery.isLoading,
    isError: voyagesQuery.isError || countsQuery.isError,
  };
}
