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
