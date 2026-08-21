import { Navigate, Route, Routes } from 'react-router-dom';
import DashboardPage from '@/pages/dashboard/Dashboard';
import ApprovalsPage from '@/pages/approvals/Approvals';
import NotificationsPage from '@/pages/notifications/Notifications';
import AuditLogPage from '@/pages/audit/AuditLog';

/**
 * Route "cứng" cho các màn hình CHƯA thuộc phạm vi project này (Screen 1, 2, 3...
 * do 2 nhóm song song đảm nhiệm). Khai báo trước để điều hướng không vỡ, sẽ được
 * ghép thật khi hợp nhất code.
 */
function PendingIntegrationPage({ label }: { label: string }) {
  return (
    <div className="flex h-screen items-center justify-center bg-bg-canvas">
      <div className="rounded-lg border border-border-base bg-bg-panel px-8 py-6 text-center shadow-sm">
        <p className="text-lg font-semibold text-text-main">{label}</p>
        <p className="mt-1 text-sm text-text-sub">
          Màn hình này thuộc nhóm khác, sẽ được ghép vào khi ráp nối 3 project.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* ---- Phạm vi project này: Vận hành, Duyệt & Giám sát ---- */}
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/approvals" element={<ApprovalsPage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/admin/audit-log" element={<AuditLogPage />} />

      {/* ---- Điều hướng chéo sang nhóm khác (Screen 1/2/3/6) ---- */}
      <Route
        path="/voyages/:voyageId/documents"
        element={<PendingIntegrationPage label="Danh mục chứng từ chuyến đi (Screen 1)" />}
      />
      <Route
        path="/vessels/:vesselId/voyages"
        element={
          <PendingIntegrationPage label="Danh sách chuyến của tàu (tàu không có voyage đang mở)" />
        }
      />
      <Route
        path="/admin/document-catalog"
        element={<PendingIntegrationPage label="Danh mục nhóm tài liệu — Cấu hình SLA (Screen 6)" />}
      />
      <Route
        path="/admin/permissions"
        element={<PendingIntegrationPage label="Ma trận phân quyền (Screen 6)" />}
      />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
