import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Topbar } from "@/components/shared/Topbar";
import Home from "@/pages/Home";
import DocumentCatalog from "@/pages/documents/DocumentCatalog";
import DocumentDetail from "@/pages/documents/DocumentDetail";
import DocumentPrint from "@/pages/documents/DocumentPrint";
import DashboardPage from "@/pages/dashboard/Dashboard";
import ApprovalsPage from "@/pages/approvals/Approvals";
import NotificationsPage from "@/pages/notifications/Notifications";
import AuditLogPage from "@/pages/audit/AuditLog";
import { AdminLayout } from "@/pages/admin/AdminLayout";
import { AdminUsersPage } from "@/pages/admin/AdminUsersPage";
import { AdminGroupsPage } from "@/pages/admin/AdminGroupsPage";
import { AdminPermissionsPage } from "@/pages/admin/AdminPermissionsPage";
import { AdminDocumentCatalogPage } from "@/pages/admin/AdminDocumentCatalogPage";
import { AdminLookupsPage } from "@/pages/admin/AdminLookupsPage";
import { LoginPage } from "@/pages/LoginPage";
import { PlaceholderScreen } from "@/pages/PlaceholderScreen";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function DocumentShell({ children }: { children: ReactNode }) {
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
          <Routes>
            <Route
              path="/"
              element={
                <DocumentShell>
                  <Home />
                </DocumentShell>
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />

            <Route
              path="/voyages/:voyageId/documents"
              element={
                <DocumentShell>
                  <DocumentCatalog />
                </DocumentShell>
              }
            />
            <Route
              path="/voyages/:voyageId/documents/:documentId"
              element={
                <DocumentShell>
                  <DocumentDetail />
                </DocumentShell>
              }
            />
            <Route
              path="/voyages/:voyageId/print"
              element={
                <DocumentShell>
                  <DocumentPrint />
                </DocumentShell>
              }
            />

            <Route path="/approvals" element={<ApprovalsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />

            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="users" replace />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="groups" element={<AdminGroupsPage />} />
              <Route path="permissions" element={<AdminPermissionsPage />} />
              <Route path="document-catalog" element={<AdminDocumentCatalogPage />} />
              <Route path="lookups" element={<AdminLookupsPage />} />
            </Route>
            <Route path="/admin/audit-log" element={<AuditLogPage />} />

            <Route
              path="/vessels/:vesselId/voyages"
              element={
                <PlaceholderScreen
                  title="Danh sách chuyến của tàu"
                  note="Route này được giữ để không vỡ điều hướng từ Dashboard; màn hình chi tiết nằm ngoài Task 0."
                />
              }
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
