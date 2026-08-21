import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Topbar } from "@/components/shared/Topbar";
import Home from "@/pages/Home";
import DocumentCatalog from "@/pages/documents/DocumentCatalog";
import DocumentDetail from "@/pages/documents/DocumentDetail";
import DocumentPrint from "@/pages/documents/DocumentPrint";
import { PlaceholderScreen } from "@/pages/PlaceholderScreen";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-app-shell className="flex h-screen flex-col bg-bg-canvas">
      <Topbar />
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <BrowserRouter>
          <AppLayout>
            <Routes>
              <Route path="/" element={<Home />} />

              {/* Phạm vi project này — Nhóm A: Chứng từ & Vòng đời chuyến đi */}
              <Route path="/voyages/:voyageId/documents" element={<DocumentCatalog />} />
              <Route path="/voyages/:voyageId/documents/:documentId" element={<DocumentDetail />} />
              <Route path="/voyages/:voyageId/print" element={<DocumentPrint />} />
              {/* Khởi tạo chuyến đi (Screen 4) và Đóng hồ sơ chuyến (Screen 10) là MODAL,
                  không có route riêng (đúng Spec_04/Spec_10 mục 0) — mở qua state/dialog từ
                  Home.tsx (nút "+") và DocumentCatalog.tsx (nút "+" trên cây / ribbon "Đóng hồ sơ"). */}

              {/* Route thuộc 2 nhóm song song khác — khai báo trước, ghép code sau */}
              <Route
                path="/dashboard"
                element={
                  <PlaceholderScreen
                    title="Thống kê tổng hợp"
                    note="Screen 5 thuộc nhóm khác — sẽ được ghép vào project sau."
                  />
                }
              />
              <Route
                path="/approval"
                element={
                  <PlaceholderScreen
                    title="Phê duyệt tài liệu"
                    note="Screen 8 thuộc nhóm khác — sẽ được ghép vào project sau."
                  />
                }
              />

              <Route
                path="*"
                element={<PlaceholderScreen title="Không tìm thấy trang" note="Route không tồn tại." />}
              />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
