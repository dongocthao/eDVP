// Khớp DVP_Database_Schema_v1.2.sql — chỉ khai báo các bảng/enum cần dùng bởi
// 4 màn hình thuộc phạm vi project này (Dashboard, Phê duyệt, Thông báo, Audit Log).

export type VoyageStatus = 'open' | 'closed';
export type VesselOperationType = 'voyage' | 'time_charter' | 'bareboat';
export type DocumentStatus = 'sufficient' | 'missing' | 'pending' | 'overdue' | 'not_applicable';
export type DocumentPriority = 'urgent' | 'normal';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'needs_revision';
export type ApprovalAction = 'submit' | 'approve' | 'reject' | 'request_revision' | 'forward';
export type NotificationType = 'approval' | 'sla' | 'result' | 'todo' | 'system';
export type NotifyEventType =
  | 'doc_needs_approval'
  | 'sla_overdue'
  | 'sla_upcoming'
  | 'approval_result'
  | 'voyage_close_reminder'
  | 'system';
export type AuditActionType =
  | 'login'
  | 'login_failed'
  | 'create'
  | 'update'
  | 'delete'
  | 'upload'
  | 'download'
  | 'approve'
  | 'reject'
  | 'request_revision'
  | 'permission_change'
  | 'security_alert';

export interface Vessel {
  id: string;
  company_id: string;
  name: string;
  code: string;
  is_active: boolean;
}

export interface Voyage {
  id: string;
  voyage_no: number;
  vessel_id: string;
  operation_type: VesselOperationType;
  voyage_year: number;
  voyage_code: string;
  operator_user_id: string | null;
  start_date: string | null;
  end_date: string | null;
  status: VoyageStatus;
  created_at: string;
  deleted_at: string | null;
}

export interface DocumentType {
  id: string;
  group_id: string;
  name: string;
  form_code: string | null;
  default_sla_hours: number;
  requires_approval: boolean;
}

export interface DocumentGroup {
  id: string;
  name: string;
  icon: string | null;
}

export interface DocumentRow {
  id: string;
  voyage_id: string;
  document_type_id: string;
  mandatory: boolean;
  copies_required: number;
  status: DocumentStatus;
  sla_due_at: string | null;
  priority: DocumentPriority;
  deleted_at: string | null;
}

export interface DocumentVersion {
  id: string;
  document_id: string;
  version_no: number;
  file_name: string;
  file_size_bytes: number | null;
  is_current: boolean;
  uploaded_at: string;
  deleted_at: string | null;
}

export interface ApprovalRequest {
  id: string;
  document_id: string;
  document_version_id: string;
  submitted_by: string | null;
  submitted_at: string;
  round: number;
  status: ApprovalStatus;
  approver_id: string | null;
  decided_at: string | null;
  comment: string | null;
}

export interface AppUser {
  id: string;
  full_name: string;
  username: string;
  email: string;
  status: 'active' | 'locked';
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

export interface AuditLog {
  id: string;
  occurred_at: string;
  actor_id: string | null;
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

// =============================================================================
// Screen 8 — Phê duyệt tài liệu (Spec_08_Approval.md)
// =============================================================================

export type ApprovalDecideAction = 'approve' | 'reject' | 'revise';

/** 1 dòng trong hàng đợi — trả về từ RPC public.fn_approval_queue */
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
  claim_type: 'hull_machinery' | 'pi' | 'crew';
  status: string;
  incident_type: string | null;
  incident_date: string | null;
  estimated_damage_amount: number | null;
  estimated_damage_currency: string | null;
  surveyor: string | null;
}

/** Chi tiết đầy đủ 1 item — trả về từ RPC public.fn_approval_detail */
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

// =============================================================================
// Screen 11 — Nhật ký hoạt động (Spec_11_AuditLog.md)
// =============================================================================

/** Category sidebar trái — gộp 12 action_type thành 6 nhóm hiển thị + 'all' (không lọc) */
export type AuditCategory = 'all' | 'login' | 'crud' | 'transfer' | 'approval' | 'permission' | 'security';

export const AUDIT_CATEGORY_ACTION_TYPES: Record<Exclude<AuditCategory, 'all'>, AuditActionType[]> = {
  login: ['login', 'login_failed'],
  crud: ['create', 'update', 'delete'],
  transfer: ['upload', 'download'],
  approval: ['approve', 'reject', 'request_revision'],
  permission: ['permission_change'],
  security: ['security_alert'],
};

/** 1 dòng — trả về từ RPC public.fn_audit_log_query */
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

// =============================================================================
// Screen 9 — Trung tâm thông báo (Spec_09_Notifications.md)
// =============================================================================

/** Category lọc bên sidebar trái — 'all'/'unread' là filter đặc biệt, còn lại khớp notification.type */
export type NotificationCategory = 'all' | 'unread' | NotificationType;

/** Kết quả RPC public.fn_notification_counts — số lượng cho từng mục sidebar */
export interface NotificationCounts {
  total: number;
  unread: number;
  by_type: Record<NotificationType, { total: number; unread: number }>;
}

/** Kết quả trả về từ RPC public.fn_dashboard_summary — xem supabase/sql/dashboard_summary.sql */
export interface DashboardSummary {
  kpis: {
    total_voyages: number;
    total_voyages_trend: number | null;
    total_documents: number;
    total_documents_trend: number | null;
    sufficient_ratio: number; // 0..1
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
    priority_level: 'high' | 'medium' | 'low';
  }[];
}

// Placeholder tối giản để supabase-js generic type-check được — không liệt kê
// đủ mọi bảng/view, chỉ phần dùng qua supabase.schema(...).from(...)/.rpc(...)
// trực tiếp trong app. Mở rộng dần khi các màn hình khác cần thêm bảng.
export interface Database {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: {
      fn_dashboard_summary: {
        Args: {
          p_year: number | null;
          p_vessel_id: string | null;
          p_operation_type: VesselOperationType | null;
        };
        Returns: DashboardSummary;
      };
      fn_approval_queue: {
        Args: {
          p_tab: 'mine' | 'history';
          p_group_id: string | null;
          p_priority: DocumentPriority | null;
        };
        Returns: ApprovalQueueItem[];
      };
      fn_approval_detail: {
        Args: { p_approval_id: string };
        Returns: ApprovalDetail | null;
      };
      fn_eligible_approvers: {
        Args: { p_document_type_id: string; p_exclude_user_ids: string[] };
        Returns: EligibleApprover[];
      };
      fn_forward_approval: {
        Args: { p_approval_id: string; p_new_approver_id: string };
        Returns: { ok: boolean };
      };
      fn_notification_counts: {
        Args: Record<string, never>;
        Returns: NotificationCounts;
      };
      fn_can_view_audit_log: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      fn_audit_log_query: {
        Args: {
          p_date_from: string;
          p_date_to: string;
          p_actor_id: string | null;
          p_voyage_id: string | null;
          p_action_types: AuditActionType[] | null;
          p_object_types: string[] | null;
          p_security_flagged_only: boolean;
          p_ip_address: string | null;
          p_page: number;
          p_page_size: number;
        };
        Returns: AuditLogQueryResult;
      };
      fn_audit_user_options: {
        Args: Record<string, never>;
        Returns: AuditUserOption[];
      };
      fn_audit_voyage_options: {
        Args: { p_query: string | null };
        Returns: AuditVoyageOption[];
      };
    };
  };
  core: {
    Tables: {
      vessel: {
        Row: Vessel;
        Insert: Partial<Vessel>;
        Update: Partial<Vessel>;
      };
      voyage: {
        Row: Voyage;
        Insert: Partial<Voyage>;
        Update: Partial<Voyage>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
  workflow: {
    Tables: {
      approval_request: {
        Row: ApprovalRequest;
        Insert: Partial<ApprovalRequest>;
        Update: Partial<ApprovalRequest>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
  catalog: {
    Tables: {
      document_group: {
        Row: DocumentGroup;
        Insert: Partial<DocumentGroup>;
        Update: Partial<DocumentGroup>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
  docs: {
    Tables: {
      document: {
        Row: DocumentRow;
        Insert: Partial<DocumentRow>;
        Update: Partial<DocumentRow>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
  notify: {
    Tables: {
      notification: {
        Row: Notification;
        Insert: Partial<Notification>;
        Update: Partial<Notification>;
      };
      notification_setting: {
        Row: NotificationSetting;
        Insert: Partial<NotificationSetting>;
        Update: Partial<NotificationSetting>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}
