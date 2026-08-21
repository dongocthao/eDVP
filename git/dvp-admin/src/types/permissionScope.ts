// Quy ước module_code dùng trong security.permission — cố định, khớp comment
// ở DVP_Database_Schema_v1.2.sql mục 14: 'voyage','fleet','catalog_admin',
// 'system_admin','audit'. Đây KHÔNG phải dữ liệu trong DB (không có bảng
// catalog cho module) nên khai báo cứng ở đây.
export interface ModuleDef {
  code: string;
  label: string;
}

export const PERMISSION_MODULES: ModuleDef[] = [
  { code: "voyage", label: "Chuyến đi" },
  { code: "fleet", label: "Đội tàu" },
  { code: "catalog_admin", label: "Danh mục" },
  { code: "system_admin", label: "Quản trị hệ thống" },
  { code: "audit", label: "Nhật ký hoạt động" },
];

// Đúng 3 cấp khớp security.permission_scope_type — click 1 node trong cây trái
// = chọn đúng 1 scope tại 1 thời điểm (KHÔNG gộp nhiều scope trong 1 lưới).
export type PermissionScopeSelection =
  | { type: "module"; moduleCode: string; label: string }
  | { type: "document_group"; documentGroupId: string; label: string }
  | {
      type: "document_type";
      documentTypeId: string;
      label: string;
      groupLabel: string;
    };

export function scopeSelectionKey(scope: PermissionScopeSelection): string {
  switch (scope.type) {
    case "module":
      return `module:${scope.moduleCode}`;
    case "document_group":
      return `document_group:${scope.documentGroupId}`;
    case "document_type":
      return `document_type:${scope.documentTypeId}`;
  }
}
