import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "@/pages/admin/AdminLayout";
import { AdminUsersPage } from "@/pages/admin/AdminUsersPage";
import { AdminGroupsPage } from "@/pages/admin/AdminGroupsPage";
import { AdminPermissionsPage } from "@/pages/admin/AdminPermissionsPage";
import { AdminDocumentCatalogPage } from "@/pages/admin/AdminDocumentCatalogPage";
import { AdminLookupsPage } from "@/pages/admin/AdminLookupsPage";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin/users" replace />} />

      <Route path="/login" element={<LoginPage />} />
      {/* [Ghi chú phạm vi] Dashboard (Screen 5) thuộc nhóm code song song khác —
          route khai báo sẵn theo đúng quy ước, trỏ tới placeholder trong lúc
          chờ ghép code thật. */}
      <Route path="/dashboard" element={<DashboardPage />} />

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="users" replace />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="groups" element={<AdminGroupsPage />} />
        <Route path="permissions" element={<AdminPermissionsPage />} />
        <Route path="document-catalog" element={<AdminDocumentCatalogPage />} />
        <Route path="lookups" element={<AdminLookupsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/admin/users" replace />} />
    </Routes>
  );
}

export default App;
