/**
 * Type định nghĩa khớp các bảng Supabase dùng trong module Chứng từ & Vòng đời chuyến đi.
 * Đối chiếu DVP_Database_Schema_v1.2.sql. Không định nghĩa lại toàn bộ 18 entity —
 * chỉ những bảng/cột thực sự dùng tới ở 5 màn hình thuộc phạm vi project này.
 *
 * Supabase JS v2 hỗ trợ nhiều schema qua `supabase.schema('docs').from('document')`.
 * `Database` dưới đây khai báo lỏng (loose) để không phải generate type đầy đủ 18 bảng x
 * nhiều schema — các hook dùng type domain (DocumentRow, VoyageRow...) để ép kiểu kết quả.
 */

// ---------- ENUM ----------
export type DocumentStatus =
  | "sufficient"
  | "missing"
  | "pending"
  | "overdue"
  | "not_applicable";

export type ClaimStatus =
  | "not_applicable"
  | "processing"
  | "settled"
  | "rejected"
  | "closed";

export type VoyageStatus = "open" | "closed";

export type VesselOperationType = "voyage" | "time_charter" | "bareboat";

export type OcrStatus = "not_required" | "pending" | "processing" | "done" | "failed";

export type StorageProvider = "supabase_storage" | "google_drive" | "s3" | "other";

// ---------- CORE ----------
export interface VesselRow {
  id: string;
  company_id: string;
  name: string;
  code: string;
  is_active: boolean;
}

export interface VoyageRow {
  id: string;
  voyage_no: number;
  vessel_id: string;
  operation_type: VesselOperationType;
  voyage_year: number;
  voyage_code: string;
  voyage_symbol: string | null;
  contract_code: string | null;
  contract_date: string | null;
  operation_code: string | null;
  operator_user_id: string | null;
  department_lookup_value_id: string | null;
  operating_unit: string | null;
  pol_lookup_value_id: string | null;
  pod_lookup_value_id: string | null;
  checked_by: string | null;
  approved_by: string | null;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  status: VoyageStatus;
  closed_at: string | null;
  closed_by: string | null;
  deleted_at: string | null;
  vessel?: VesselRow;
}

// ---------- CATALOG ----------
export interface DocumentGroupRow {
  id: string;
  company_id: string | null;
  name: string;
  icon: string | null;
  display_order: number;
  applies_to: "voyage" | "time_charter" | "both";
  is_active: boolean;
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
  group?: DocumentGroupRow;
}

// ---------- DOCS ----------
export interface DocumentVersionRow {
  id: string;
  document_id: string;
  version_no: number;
  file_name: string;
  file_size_bytes: number | null;
  mime_type: string | null;
  storage_provider: StorageProvider;
  storage_key: string | null;
  external_file_id: string | null;
  external_web_view_link: string | null;
  checksum_sha256: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
  is_current: boolean;
  ocr_status: OcrStatus;
  ocr_text: string | null;
  ocr_confidence: number | null;
  deleted_at: string | null;
  uploaded_by_user?: AppUserRow;
}

export interface ClaimRow {
  id: string;
  document_id: string;
  claim_type: "hull_machinery" | "pi" | "crew";
  status: ClaimStatus;
  incident_type: string | null;
  incident_port_lookup_value_id: string | null;
  incident_date: string | null;
  estimated_damage_amount: number | null;
  estimated_damage_currency_lookup_value_id: string | null;
  surveyor: string | null;
  deleted_at: string | null;
}

// ---------- CATALOG (trích yếu) ----------
export interface ExtractFieldTemplateRow {
  id: string;
  document_type_id: string;
  field_key: string;
  label: string;
  data_type: "text" | "number" | "date" | "currency" | "boolean";
  is_required: boolean;
  display_order: number;
}

export interface ExtractFieldRow {
  id: string;
  document_id: string;
  template_id: string | null;
  custom_label: string | null;
  value: string | null;
  display_order: number;
  updated_at: string;
  updated_by: string | null;
  template?: ExtractFieldTemplateRow | null;
}

// ---------- CATALOG (lookup dùng cho form khiếu nại) ----------
export interface LookupValueRow {
  id: string;
  category_id: string;
  code: string;
  value: string;
  description: string | null;
  display_order: number;
  status: "active" | "inactive";
}

export interface DocumentRow {
  id: string;
  voyage_id: string;
  document_type_id: string;
  mandatory: boolean;
  copies_required: number;
  status: DocumentStatus;
  occurred_at: string | null;
  expires_at: string | null;
  sla_due_at: string | null;
  priority: "urgent" | "normal";
  deleted_at: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  updated_by: string | null;
  // Quan hệ join dùng ở Screen 1 / Screen 2 / Screen 3
  document_type?: DocumentTypeRow;
  current_version?: DocumentVersionRow | null;
  claim?: ClaimRow | null;
}

// ---------- SECURITY ----------
export interface AppUserRow {
  id: string;
  full_name: string;
  username: string;
  email: string;
  status: "active" | "locked";
}

// ---------- Loose Database generic cho supabase-js client ----------
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = any;

// ---------- Derived / computed types dùng riêng ở UI ----------

/** 1 dòng document đã join đủ dữ liệu để render bảng/thẻ ở Screen 1 */
export interface DocumentListItem extends DocumentRow {
  document_type: DocumentTypeRow;
  current_version: DocumentVersionRow | null;
  /** status hiển thị thực tế: nếu nhóm Khiếu nại và có claim -> claim.status ánh xạ, ngược lại document.status */
  effective_status: DocumentStatus | ClaimStatus;
  is_claim_group: boolean;
}

export interface DocumentGroupSummary {
  group: DocumentGroupRow;
  items: DocumentListItem[];
  sufficientCount: number;
  totalCount: number; // mẫu số Y — không tính not_applicable (kể cả nhóm thường lẫn Khiếu nại, theo C1.9/C1.1)
  hasOverdue: boolean;
  hasMissing: boolean;
}

/** Node trong cây điều hướng Năm > Tàu > Chuyến > Nhóm chứng từ */
export interface NavTreeNode {
  id: string;
  label: string;
  count: number;
  type: "year" | "vessel" | "voyage" | "group";
  children?: NavTreeNode[];
}

// ---------- ADMIN / AUTH ----------
export type UserStatus = "active" | "locked";
export type PermissionTargetType = "user" | "user_group";
export type PermissionScopeType = "module" | "document_group" | "document_type";
export type AppliesToType = "voyage" | "time_charter" | "both";

export interface AppUserRow {
  department_lookup_value_id?: string | null;
  last_login_at?: string | null;
  failed_login_count?: number;
  last_failed_login_at?: string | null;
  requires_mfa?: boolean;
  company_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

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

export type UserGroupInsert = Partial<UserGroupRow> & Pick<UserGroupRow, "code" | "name">;
export type UserGroupUpdate = Partial<UserGroupRow>;

export interface UserGroupMemberRow {
  user_id: string;
  group_id: string;
  added_at: string;
}

export interface LookupCategoryRow {
  id: string;
  code: string;
  name: string;
}

export interface LookupValueRow {
  created_at?: string;
  updated_at?: string;
}

export interface DocumentGroupRow {
  created_at?: string;
  updated_at?: string;
}

export type DocumentGroup = DocumentGroupRow;

export interface DocumentTypeRow {
  created_at?: string;
  updated_at?: string;
}

export interface AppUserWithGroups extends AppUserRow {
  groups: Pick<UserGroupRow, "id" | "code" | "name">[];
  department?: Pick<LookupValueRow, "id" | "value"> | null;
}

export interface UserGroupWithCount extends UserGroupRow {
  member_count: number;
}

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

export type PermissionInsert = Pick<PermissionRow, "target_type" | "scope_type"> &
  Partial<PermissionRow>;
export type PermissionUpdate = Partial<PermissionRow>;

// ---------- OPERATIONS ----------
export type DocumentPriority = "urgent" | "normal";
export type ApprovalStatus = "pending" | "approved" | "rejected" | "needs_revision";
export type ApprovalAction = "submit" | "approve" | "reject" | "request_revision" | "forward";
export type ApprovalDecideAction = "approve" | "reject" | "revise";
export type NotificationType = "approval" | "sla" | "result" | "todo" | "system";
export type NotifyEventType =
  | "doc_needs_approval"
  | "sla_overdue"
  | "sla_upcoming"
  | "approval_result"
  | "voyage_close_reminder"
  | "system";
export type AuditActionType =
  | "login"
  | "login_failed"
  | "create"
  | "update"
  | "delete"
  | "upload"
  | "download"
  | "approve"
  | "reject"
  | "request_revision"
  | "permission_change"
  | "security_alert";

export interface ApprovalQueueItem {
  approval_id: string;
  document_id: string;
  document_version_id: string;
  round: number;
  round_total: number;
  status: ApprovalStatus;
  submitted_at: string;
  submitted_by: string | null;
  submitted_by_name: string | null;
  decided_at: string | null;
  comment: string | null;
  priority: DocumentPriority;
  sla_due_at: string | null;
  document_type_id: string;
  document_type_name: string;
  document_group_id: string;
  document_group_name: string;
  vessel_id: string;
  vessel_name: string;
  voyage_id: string;
  voyage_code: string;
}

export interface ExtractFieldDetail {
  id: string;
  label: string;
  value: string | null;
  display_order: number;
}

export interface ClaimDetail {
  claim_type: "hull_machinery" | "pi" | "crew";
  status: string;
  incident_type: string | null;
  incident_date: string | null;
  estimated_damage_amount: number | null;
  estimated_damage_currency: string | null;
  surveyor: string | null;
}

export interface ApprovalDetail extends ApprovalQueueItem {
  document_version: {
    id: string;
    file_name: string;
    mime_type: string | null;
    storage_provider: string;
    external_web_view_link: string | null;
    storage_key: string | null;
    file_size_bytes: number | null;
  } | null;
  extract_fields: ExtractFieldDetail[];
  claim: ClaimDetail | null;
}

export interface EligibleApprover {
  user_id: string;
  full_name: string;
  email: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  description: string | null;
  related_object_type: string | null;
  related_object_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationSetting {
  user_id: string;
  event_type: NotifyEventType;
  channel_in_app: boolean;
  channel_email: boolean;
}

export type NotificationCategory = "all" | "unread" | NotificationType;

export interface NotificationCounts {
  total: number;
  unread: number;
  by_type: Record<NotificationType, { total: number; unread: number }>;
}

export interface DashboardSummary {
  kpis: {
    total_voyages: number;
    total_voyages_trend: number | null;
    total_documents: number;
    total_documents_trend: number | null;
    sufficient_ratio: number;
    overdue_documents: number;
    overdue_documents_trend: number | null;
    storage_bytes: number;
  };
  monthly_voyages: { month: string; count: number }[];
  document_status_donut: { status: DocumentStatus; count: number }[];
  top_vessels: { vessel_id: string; vessel_name: string; missing_overdue_count: number }[];
  urgent_voyages: {
    voyage_id: string;
    voyage_code: string;
    vessel_id: string;
    vessel_name: string;
    end_date: string | null;
    days_remaining: number;
    missing_count: number;
    priority_score: number;
    priority_level: "high" | "medium" | "low";
  }[];
}

export type AuditCategory =
  | "all"
  | "login"
  | "crud"
  | "transfer"
  | "approval"
  | "permission"
  | "security";

export const AUDIT_CATEGORY_ACTION_TYPES: Record<
  Exclude<AuditCategory, "all">,
  AuditActionType[]
> = {
  login: ["login", "login_failed"],
  crud: ["create", "update", "delete"],
  transfer: ["upload", "download"],
  approval: ["approve", "reject", "request_revision"],
  permission: ["permission_change"],
  security: ["security_alert"],
};

export interface AuditLogRow {
  id: string;
  occurred_at: string;
  actor_id: string | null;
  actor_name: string | null;
  action_type: AuditActionType;
  object_type: string | null;
  object_id: string | null;
  object_label: string | null;
  description: string | null;
  ip_address: string | null;
  device_info: string | null;
  diff_before: Record<string, unknown> | null;
  diff_after: Record<string, unknown> | null;
  is_security_flagged: boolean;
}

export interface AuditLogQueryResult {
  total_count: number;
  rows: AuditLogRow[];
}

export interface AuditUserOption {
  id: string;
  full_name: string;
}

export interface AuditVoyageOption {
  id: string;
  voyage_code: string;
  vessel_name: string;
}
