// Type định nghĩa khớp các bảng Supabase dùng trong module Quản trị hệ thống & Đăng nhập.
// Đối chiếu DVP_Database_Schema_v1.2.sql. Các schema/bảng CHƯA dùng tới ở phần này
// (docs, workflow, notify, audit, core...) khai báo tối giản dạng generic để giữ
// client Supabase gõ kiểu đúng cú pháp `.schema('xxx').from('yyy')` mà không phải
// định nghĩa lại toàn bộ 18 entity ngay trong project con này.

export type UserStatus = "active" | "locked";
export type PermissionTargetType = "user" | "user_group";
export type PermissionScopeType = "module" | "document_group" | "document_type";
export type AppliesToType = "voyage" | "time_charter" | "both";

// ---- security.app_user ----
export interface AppUserRow {
  id: string;
  full_name: string;
  username: string;
  email: string;
  department_lookup_value_id: string | null;
  status: UserStatus;
  last_login_at: string | null;
  failed_login_count: number;
  last_failed_login_at: string | null;
  requires_mfa: boolean;
  company_id: string | null;
  created_at: string;
  updated_at: string;
}
export type AppUserInsert = Partial<AppUserRow> &
  Pick<AppUserRow, "id" | "full_name" | "username" | "email">;
export type AppUserUpdate = Partial<AppUserRow>;

// ---- security.user_group ----
export interface UserGroupRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}
export type UserGroupInsert = Partial<UserGroupRow> &
  Pick<UserGroupRow, "code" | "name">;
export type UserGroupUpdate = Partial<UserGroupRow>;

// ---- security.user_group_member ----
export interface UserGroupMemberRow {
  user_id: string;
  group_id: string;
  added_at: string;
}
export type UserGroupMemberInsert = UserGroupMemberRow;
export type UserGroupMemberUpdate = Partial<UserGroupMemberRow>;

// ---- catalog.lookup_category ----
export interface LookupCategoryRow {
  id: string;
  code: string;
  name: string;
}

// ---- catalog.lookup_value (dùng để hiển thị tên Bộ phận) ----
export interface LookupValueRow {
  id: string;
  category_id: string;
  code: string;
  value: string;
  description: string | null;
  display_order: number;
  status: "active" | "inactive";
  created_at: string;
  updated_at: string;
}

// ---- Kiểu hợp nhất dùng trong UI: user kèm danh sách nhóm ----
export interface AppUserWithGroups extends AppUserRow {
  groups: Pick<UserGroupRow, "id" | "code" | "name">[];
  department?: Pick<LookupValueRow, "id" | "value"> | null;
}

export interface UserGroupWithCount extends UserGroupRow {
  member_count: number;
}

// ---- catalog.document_group / catalog.document_type (dùng cho cây phân quyền) ----
export interface DocumentGroupRow {
  id: string;
  company_id: string | null;
  name: string;
  icon: string | null;
  display_order: number;
  applies_to: AppliesToType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentTypeRow {
  id: string;
  group_id: string;
  name: string;
  form_code: string | null;
  default_sla_hours: number;
  mandatory_default: boolean;
  copies_required_default: number;
  icon: string | null;
  icon_color: string | null;
  requires_approval: boolean;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ---- security.permission — ma trận phân quyền (Screen 6, phân hệ ad3) ----
export interface PermissionRow {
  id: string;
  target_type: PermissionTargetType;
  user_id: string | null;
  user_group_id: string | null;

  scope_type: PermissionScopeType;
  module_code: string | null;
  document_group_id: string | null;
  document_type_id: string | null;

  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_print: boolean;
  can_approve: boolean;

  inherit_to_children: boolean;
  is_denied: boolean;

  created_at: string;
  created_by: string | null;
}
export type PermissionActionField =
  | "can_view"
  | "can_create"
  | "can_edit"
  | "can_delete"
  | "can_print"
  | "can_approve";

export type PermissionInsert = Pick<
  PermissionRow,
  "target_type" | "scope_type"
> &
  Partial<PermissionRow>;
export type PermissionUpdate = Partial<PermissionRow>;

// ---- Generic fallback cho các bảng/schema chưa cần định nghĩa chi tiết ở project này ----
type GenericTable = {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
};

export interface Database {
  security: {
    Tables: {
      app_user: {
        Row: AppUserRow;
        Insert: AppUserInsert;
        Update: AppUserUpdate;
        Relationships: [];
      };
      user_group: {
        Row: UserGroupRow;
        Insert: UserGroupInsert;
        Update: UserGroupUpdate;
        Relationships: [];
      };
      user_group_member: {
        Row: UserGroupMemberRow;
        Insert: UserGroupMemberInsert;
        Update: UserGroupMemberUpdate;
        Relationships: [];
      };
      permission: {
        Row: PermissionRow;
        Insert: PermissionInsert;
        Update: PermissionUpdate;
        Relationships: [];
      };
      mfa_backup_code: GenericTable;
      effective_permission_cache: GenericTable;
    };
    Views: Record<string, never>;
    Functions: {
      fn_record_login_failure: {
        Args: { p_user_id: string };
        Returns: boolean;
      };
      fn_record_login_success: {
        Args: { p_user_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
  catalog: {
    Tables: {
      lookup_category: {
        Row: LookupCategoryRow;
        Insert: Partial<LookupCategoryRow> & Pick<LookupCategoryRow, "code" | "name">;
        Update: Partial<LookupCategoryRow>;
        Relationships: [];
      };
      lookup_value: {
        Row: LookupValueRow;
        Insert: Partial<LookupValueRow>;
        Update: Partial<LookupValueRow>;
        Relationships: [];
      };
      document_group: {
        Row: DocumentGroupRow;
        Insert: Partial<DocumentGroupRow>;
        Update: Partial<DocumentGroupRow>;
        Relationships: [];
      };
      document_type: {
        Row: DocumentTypeRow;
        Insert: Partial<DocumentTypeRow>;
        Update: Partial<DocumentTypeRow>;
        Relationships: [];
      };
      extract_field_template: GenericTable;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
  public: {
    Tables: Record<string, GenericTable>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
