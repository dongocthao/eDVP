import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Ship, ArrowRight, Plus } from "lucide-react";
import { useNavTree } from "@/hooks/useNavTree";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { VoyageInitModal } from "@/components/documents/VoyageInitModal";

/**
 * Trang chủ tạm thời — chưa thuộc phạm vi 5 màn hình được giao, chỉ để có nơi bắt đầu
 * demo/test cho tới khi Dashboard (Screen 5, nhóm khác) được ghép vào.
 * Liệt kê nhanh các chuyến từ cây điều hướng để chọn vào Danh mục chứng từ, và có nút
 * "+" mở modal Khởi tạo chuyến đi (Screen 4 — không có route riêng, đúng theo Spec_04).
 */
export default function Home() {
  const { tree, isLoading } = useNavTree();
  const navigate = useNavigate();
  const [initOpen, setInitOpen] = useState(false);

  const voyages = tree.flatMap((year) =>
    (year.children ?? []).flatMap((vessel) =>
      (vessel.children ?? []).map((voyage) => ({
        id: voyage.id,
        label: `${vessel.label} — ${voyage.label}`,
        count: voyage.count,
      }))
    )
  );

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col gap-4 p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text-main">Digital Voyage Portal</h1>
          <p className="text-md text-text-sub">Chọn 1 chuyến đi để xem danh mục chứng từ.</p>
        </div>
        <Button variant="primary" onClick={() => setInitOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Khởi tạo chuyến
        </Button>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : voyages.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-base bg-white p-8 text-center text-md text-text-sub">
          Chưa có chuyến đi nào trong hệ thống.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {voyages.map((v) => (
            <button
              key={v.id}
              onClick={() => navigate(`/voyages/${v.id}/documents`)}
              className="flex items-center justify-between rounded-lg border border-border-base bg-white px-4 py-3 text-left hover:border-ocean-500 hover:bg-ocean-100/30"
            >
              <div className="flex items-center gap-2.5">
                <Ship className="h-4 w-4 text-ocean-700" />
                <span className="text-md font-medium text-text-main">{v.label}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-text-sub">
                <span>{v.count} chứng từ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </button>
          ))}
        </div>
      )}
      <VoyageInitModal open={initOpen} onOpenChange={setInitOpen} />
    </div>
  );
}
