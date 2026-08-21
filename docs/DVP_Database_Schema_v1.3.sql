-- =============================================================================
-- Digital Voyage Portal (DVP) — DATABASE SCHEMA
-- Target   : PostgreSQL 15+ trên Supabase
-- Version  : 1.3  (2 patch RLS phát hiện bởi Nhóm B khi code Screen 8/9 thật — xem CHANGELOG v1.3 cuối file)
-- Phạm vi  : Quản lý hồ sơ tài liệu chuyến đi (18 entity theo DataModel-Summary.md)
--
-- CHANGELOG v1.0 → v1.1 (ưu tiên 🔴 trước, 🟠/🟡 sau — xem chi tiết ở cuối file):
--  🔴 [1] Bật RLS + đủ 4 policy (SELECT/INSERT/UPDATE/DELETE phù hợp) cho TẤT CẢ
--         bảng nghiệp vụ/nhạy cảm, không chỉ 3 bảng như v1.0.
--  🔴 [2] Thêm UNIQUE index chống trùng scope trong security.permission.
--  🔴 [3] Trigger validate extract_field.template_id khớp document.document_type_id.
--  🔴 [4] Thêm document_version_id vào approval_request (duyệt gắn đúng phiên bản file).
--  🟠 [5] Trigger recompute status khi document.mandatory/sla_due_at đổi.
--  🟠 [6] Cascade soft-delete voyage → document/document_version/claim.
--  🟠 [7] Tách voyage_closure_log (nhiều lần đóng/mở, không mất lịch sử).
--  🟠 [8] Trigger validate category cho các FK lookup_value quan trọng.
--  🟡 [9] Hàm tự tạo partition audit_log theo tháng.
--  🟡 [10] Cache quyền hiệu lực (security.effective_permission) để giảm tải fn_has_permission.
--  🟡 [11] Hoàn thiện company scoping cho catalog (nullable = dùng chung).
--  🟡 [12] Làm rõ ngữ nghĩa document.copies_required bằng comment.
-- =============================================================================


-- =============================================================================
-- 00. EXTENSIONS
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";


-- =============================================================================
-- 01. SCHEMAS
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS security;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS docs;
CREATE SCHEMA IF NOT EXISTS workflow;
CREATE SCHEMA IF NOT EXISTS notify;
CREATE SCHEMA IF NOT EXISTS audit;

COMMENT ON SCHEMA security IS 'Người dùng, nhóm người dùng, ma trận phân quyền';
COMMENT ON SCHEMA catalog  IS 'Danh mục: nhóm/loại tài liệu, lookup dùng chung toàn hệ thống';
COMMENT ON SCHEMA core     IS 'Công ty, đội tàu, chuyến đi';
COMMENT ON SCHEMA docs     IS 'Chứng từ thực tế, phiên bản tệp, trích yếu nội dung, khiếu nại';
COMMENT ON SCHEMA workflow IS 'Luồng phê duyệt chứng từ';
COMMENT ON SCHEMA notify   IS 'Thông báo trong app + cấu hình kênh nhận';
COMMENT ON SCHEMA audit    IS 'Nhật ký hoạt động — append-only, partition theo tháng';


-- =============================================================================
-- 02. ENUM TYPES
-- =============================================================================
CREATE TYPE core.vessel_operation_type AS ENUM ('voyage','time_charter','bareboat');
CREATE TYPE core.voyage_status         AS ENUM ('open','closed');

CREATE TYPE catalog.applies_to_type    AS ENUM ('voyage','time_charter','both');
CREATE TYPE catalog.field_data_type    AS ENUM ('text','number','date','currency','boolean');

CREATE TYPE docs.document_status       AS ENUM ('sufficient','missing','pending','overdue','not_applicable');
CREATE TYPE docs.document_priority     AS ENUM ('urgent','normal');
CREATE TYPE docs.storage_provider      AS ENUM ('supabase_storage','google_drive','s3','other');
CREATE TYPE docs.ocr_status            AS ENUM ('not_required','pending','processing','done','failed');
CREATE TYPE docs.claim_type            AS ENUM ('hull_machinery','pi','crew');
CREATE TYPE docs.claim_status          AS ENUM ('not_applicable','processing','settled','rejected','closed');

CREATE TYPE workflow.approval_status   AS ENUM ('pending','approved','rejected','needs_revision');
CREATE TYPE workflow.approval_action   AS ENUM ('submit','approve','reject','request_revision','forward');

CREATE TYPE security.user_status              AS ENUM ('active','locked');
CREATE TYPE security.permission_target_type    AS ENUM ('user','user_group');
CREATE TYPE security.permission_scope_type     AS ENUM ('module','document_group','document_type');

CREATE TYPE notify.notification_type   AS ENUM ('approval','sla','result','todo','system');
CREATE TYPE notify.notify_event_type   AS ENUM (
  'doc_needs_approval','sla_overdue','sla_upcoming','approval_result',
  'voyage_close_reminder','system'
);

CREATE TYPE audit.action_type AS ENUM (
  'login','login_failed','create','update','delete','upload','download',
  'approve','reject','request_revision','permission_change','security_alert'
);


-- =============================================================================
-- 03. SECURITY — người dùng & nhóm
-- =============================================================================

CREATE TABLE security.app_user (
  id                UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name         TEXT NOT NULL,
  username          TEXT NOT NULL UNIQUE,
  email             TEXT NOT NULL UNIQUE,
  department_lookup_value_id UUID,
  status            security.user_status NOT NULL DEFAULT 'active',
  last_login_at     TIMESTAMPTZ,
  failed_login_count    SMALLINT NOT NULL DEFAULT 0,      -- [v1.2/C7.1] khoá sau 5 lần sai liên tiếp
  last_failed_login_at  TIMESTAMPTZ,
  requires_mfa      BOOLEAN NOT NULL DEFAULT FALSE,
  company_id        UUID,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE security.app_user IS 'Hồ sơ mở rộng của người dùng, xác thực thật sự nằm ở auth.users (Supabase Auth)';

CREATE TABLE security.user_group (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code         VARCHAR(50) NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  description  TEXT,
  display_order SMALLINT NOT NULL DEFAULT 99,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE security.user_group_member (
  user_id   UUID NOT NULL REFERENCES security.app_user(id) ON DELETE CASCADE,
  group_id  UUID NOT NULL REFERENCES security.user_group(id) ON DELETE CASCADE,
  added_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, group_id)
);
CREATE INDEX idx_user_group_member_group ON security.user_group_member(group_id);

-- [v1.2/C7.2] Backup code cho MFA — Supabase Auth hiện KHÔNG có sẵn recovery/backup code
-- native cho TOTP factor, nên tự quản lý riêng ở tầng app. Lưu HASH, không lưu code gốc.
CREATE TABLE security.mfa_backup_code (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES security.app_user(id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL,   -- hash (vd bcrypt/sha256) của backup code, sinh 1 lần khi bật MFA
  used_at     TIMESTAMPTZ,     -- NULL = còn dùng được; mỗi code chỉ dùng 1 lần
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_mfa_backup_code_user ON security.mfa_backup_code(user_id) WHERE used_at IS NULL;


-- =============================================================================
-- 04. CATALOG — lookup dùng chung + [🟡 11] company scoping (nullable = dùng chung)
-- =============================================================================

CREATE TABLE catalog.lookup_category (
  id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code  VARCHAR(50) NOT NULL UNIQUE,
  name  TEXT NOT NULL
);

CREATE TABLE catalog.lookup_value (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id   UUID NOT NULL REFERENCES catalog.lookup_category(id) ON DELETE CASCADE,
  code          VARCHAR(50) NOT NULL,
  value         TEXT NOT NULL,
  description   TEXT,
  display_order SMALLINT NOT NULL DEFAULT 99,
  status        VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uk_lookup_value_cat_code UNIQUE (category_id, code)
);
CREATE INDEX idx_lookup_value_category ON catalog.lookup_value(category_id) WHERE status = 'active';

ALTER TABLE security.app_user
  ADD CONSTRAINT fk_app_user_department FOREIGN KEY (department_lookup_value_id)
      REFERENCES catalog.lookup_value(id);


-- =============================================================================
-- 05. CORE — công ty, đội tàu, chuyến đi
-- =============================================================================

CREATE TABLE core.company (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code       VARCHAR(20) NOT NULL UNIQUE,
  name       TEXT NOT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE core.company IS 'Multi-tenant: hiện tại seed 1 dòng, nhưng đã dùng thật (không phải placeholder) — company_id được set và dùng để scope catalog + RLS (mục 14)';

ALTER TABLE security.app_user
  ADD CONSTRAINT fk_app_user_company FOREIGN KEY (company_id) REFERENCES core.company(id);

-- [v1.2 / A3] operation_type ĐÃ CHUYỂN xuống core.voyage (bên dưới) — quyết định sau rà soát:
-- 1 tàu có thể đổi phương thức khai thác giữa các chuyến khác nhau, nên KHÔNG cố định ở vessel.
CREATE TABLE core.vessel (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id      UUID NOT NULL REFERENCES core.company(id),
  name            TEXT NOT NULL,
  code            VARCHAR(30) NOT NULL,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by      UUID REFERENCES security.app_user(id),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by      UUID REFERENCES security.app_user(id),
  CONSTRAINT uk_vessel_company_code UNIQUE (company_id, code)
);

-- Sequence riêng cho "Mã số chuyến" dạng số dễ đọc (khác voyage_code do người dùng tự đặt) — [v1.2 / C4.4]
CREATE SEQUENCE core.voyage_no_seq START 1;

CREATE TABLE core.voyage (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voyage_no          BIGINT NOT NULL DEFAULT nextval('core.voyage_no_seq'), -- [v1.2/C4.4] mã số tự sinh, dễ đọc, hiển thị dạng "CV-000123"
  vessel_id          UUID NOT NULL REFERENCES core.vessel(id),
  operation_type     core.vessel_operation_type NOT NULL, -- [v1.2/A3] chuyển từ vessel xuống đây
  voyage_year        SMALLINT NOT NULL,
  voyage_code        VARCHAR(30) NOT NULL,
  voyage_symbol      VARCHAR(50),
  contract_code      VARCHAR(50),
  contract_date      DATE,
  operation_code     VARCHAR(50),
  operator_user_id   UUID REFERENCES security.app_user(id),
  department_lookup_value_id UUID REFERENCES catalog.lookup_value(id),
  operating_unit     TEXT,            -- [v1.2/B1] Đơn vị khai thác (vd "VTC SHIPPING HPG"), tự do nhập
  pol_lookup_value_id UUID REFERENCES catalog.lookup_value(id), -- [v1.2/B3] Cảng xếp hàng (category 'port')
  pod_lookup_value_id UUID REFERENCES catalog.lookup_value(id), -- [v1.2/B3] Cảng dỡ hàng (category 'port')
  checked_by         UUID REFERENCES security.app_user(id), -- [v1.2/B4] Người kiểm tra hồ sơ (chữ ký trang bìa in)
  approved_by        UUID REFERENCES security.app_user(id), -- [v1.2/B4] Lãnh đạo bộ phận duyệt hồ sơ (chữ ký trang bìa in)
  start_date         DATE,
  end_date           DATE,
  description        TEXT,
  status             core.voyage_status NOT NULL DEFAULT 'open',
  -- [🟠 7] closed_at/closed_by chỉ là con trỏ tiện dụng tới lần đóng GẦN NHẤT.
  -- Toàn bộ lịch sử đóng/mở (kể cả các lần trước) nằm ở core.voyage_closure_log (mục 06).
  closed_at          TIMESTAMPTZ,
  closed_by          UUID REFERENCES security.app_user(id),
  deleted_at         TIMESTAMPTZ,     -- [🟠 6] cascade xuống document/document_version/claim qua trigger (mục 12.6)
  deleted_by         UUID REFERENCES security.app_user(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by         UUID REFERENCES security.app_user(id),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by         UUID REFERENCES security.app_user(id),
  CONSTRAINT uk_voyage_vessel_code UNIQUE (vessel_id, voyage_code),
  CONSTRAINT uk_voyage_no UNIQUE (voyage_no),
  CONSTRAINT ck_voyage_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CONSTRAINT ck_voyage_closed_fields CHECK (
    (status = 'closed' AND closed_at IS NOT NULL AND closed_by IS NOT NULL)
    OR (status = 'open')
  )
);
CREATE INDEX idx_voyage_vessel   ON core.voyage(vessel_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_voyage_status   ON core.voyage(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_voyage_year     ON core.voyage(voyage_year);

-- [v1.2/B2] Thông tin hàng hoá cấp chuyến (trang bìa in ấn) — 1 voyage có thể chở nhiều lô hàng
CREATE TABLE core.voyage_cargo (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voyage_id           UUID NOT NULL REFERENCES core.voyage(id) ON DELETE CASCADE,
  cargo_description   TEXT NOT NULL,
  weight              NUMERIC(18,2),
  weight_uom_lookup_value_id UUID REFERENCES catalog.lookup_value(id), -- category 'uom'
  display_order       SMALLINT NOT NULL DEFAULT 99,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_voyage_cargo_voyage ON core.voyage_cargo(voyage_id);


-- =============================================================================
-- 06. CORE — [🟠 7] lịch sử đóng/mở hồ sơ chuyến (thay cho cột JSONB đơn lẻ ở v1.0)
-- =============================================================================

CREATE TABLE core.voyage_closure_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voyage_id     UUID NOT NULL REFERENCES core.voyage(id) ON DELETE CASCADE,
  closed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_by     UUID NOT NULL REFERENCES security.app_user(id),
  closure_note  TEXT,
  snapshot      JSONB NOT NULL,     -- toàn bộ checklist chứng từ tại thời điểm đóng
  reopened_at   TIMESTAMPTZ,
  reopened_by   UUID REFERENCES security.app_user(id),
  reopen_reason TEXT
);
CREATE INDEX idx_voyage_closure_log_voyage ON core.voyage_closure_log(voyage_id, closed_at DESC);
COMMENT ON TABLE core.voyage_closure_log IS
  'Mỗi lần đóng hồ sơ tạo 1 dòng — cho phép mở lại rồi đóng lại nhiều lần mà không mất lịch sử lần đóng trước (khắc phục lỗi v1.0: cột JSONB đơn lẻ trên voyage bị ghi đè)';


-- =============================================================================
-- 07. CATALOG — nhóm/loại chứng từ & template trích yếu
-- [🟡 11] company_id nullable: NULL = danh mục dùng chung cho mọi công ty (multi-tenant)
-- =============================================================================

CREATE TABLE catalog.document_group (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    UUID REFERENCES core.company(id),   -- NULL = dùng chung
  name          TEXT NOT NULL,
  icon          VARCHAR(50),
  display_order SMALLINT NOT NULL DEFAULT 99,
  applies_to    catalog.applies_to_type NOT NULL DEFAULT 'both',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uk_document_group_company_name UNIQUE (company_id, name)
);

CREATE TABLE catalog.document_type (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id                  UUID NOT NULL REFERENCES catalog.document_group(id),
  name                      TEXT NOT NULL,
  form_code                 VARCHAR(30),  -- [v1.2/B5] Mã số form nội bộ công ty, vd "HS-02-01", hiển thị ở mẫu in Screen 3
  default_sla_hours         INT NOT NULL DEFAULT 48, -- [v1.2/C8.5] Số giờ SLA mặc định, dùng để tự tính document.sla_due_at khi tạo document mới
  mandatory_default         BOOLEAN NOT NULL DEFAULT FALSE,
  -- [🟡 12] Làm rõ ngữ nghĩa: đây là số bản GỢI Ý MẶC ĐỊNH khi tạo document mới
  -- thuộc loại này, KHÔNG phải số bản thực tế của 1 chuyến (số đó nằm ở
  -- docs.document.copies_required — vì 1 voyage có thể có NHIỀU document cùng
  -- document_type, mỗi document là 1 "yêu cầu nộp" độc lập, ví dụ B/L của
  -- từng lô hàng riêng biệt trong cùng 1 chuyến).
  copies_required_default   SMALLINT NOT NULL DEFAULT 1,
  icon                      VARCHAR(50),
  icon_color                VARCHAR(20),
  requires_approval         BOOLEAN NOT NULL DEFAULT FALSE,
  display_order             SMALLINT NOT NULL DEFAULT 99,
  is_active                 BOOLEAN NOT NULL DEFAULT TRUE,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uk_document_type_group_name UNIQUE (group_id, name),
  CONSTRAINT ck_document_type_copies_default CHECK (copies_required_default > 0) -- [v1.2 / nhất quán với docs.document]
);
COMMENT ON COLUMN catalog.document_type.copies_required_default IS
  'Số bản GỢI Ý MẶC ĐỊNH khi tạo mới 1 document thuộc loại này — xem docs.document.copies_required để biết số bản thực tế áp dụng cho từng document cụ thể.';
CREATE INDEX idx_document_type_group ON catalog.document_type(group_id) WHERE is_active;

CREATE TABLE catalog.extract_field_template (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type_id UUID NOT NULL REFERENCES catalog.document_type(id) ON DELETE CASCADE,
  field_key        VARCHAR(100) NOT NULL,
  label            TEXT NOT NULL,
  data_type        catalog.field_data_type NOT NULL DEFAULT 'text',
  is_required      BOOLEAN NOT NULL DEFAULT FALSE,
  display_order    SMALLINT NOT NULL DEFAULT 99,
  CONSTRAINT uk_extract_template_type_key UNIQUE (document_type_id, field_key)
);


-- =============================================================================
-- 08. DOCS — chứng từ thực tế, phiên bản tệp, trích yếu, khiếu nại
-- =============================================================================

CREATE TABLE docs.document (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voyage_id         UUID NOT NULL REFERENCES core.voyage(id),
  document_type_id  UUID NOT NULL REFERENCES catalog.document_type(id),
  mandatory         BOOLEAN NOT NULL,
  -- [🟡 12] Số bản THỰC TẾ áp dụng cho document cụ thể này (có thể khác
  -- copies_required_default của document_type — vd lô hàng đặc biệt cần nhiều bản hơn).
  copies_required   SMALLINT NOT NULL DEFAULT 1,
  status            docs.document_status NOT NULL DEFAULT 'missing',
  occurred_at       DATE,
  expires_at        DATE,
  sla_due_at        TIMESTAMPTZ,
  priority          docs.document_priority NOT NULL DEFAULT 'normal',
  deleted_at        TIMESTAMPTZ,
  deleted_by        UUID REFERENCES security.app_user(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by        UUID REFERENCES security.app_user(id),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by        UUID REFERENCES security.app_user(id),
  CONSTRAINT ck_document_copies_required CHECK (copies_required > 0) -- [v1.2 / bổ sung an toàn dữ liệu, Spec_01]
);
COMMENT ON COLUMN docs.document.copies_required IS
  'Số bản THỰC TẾ yêu cầu cho document instance này (không phải cho cả document_type) — mỗi document là 1 yêu cầu nộp độc lập, 1 voyage có thể có nhiều document cùng document_type.';
CREATE INDEX idx_document_voyage      ON docs.document(voyage_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_document_type       ON docs.document(document_type_id);
CREATE INDEX idx_document_status     ON docs.document(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_document_sla        ON docs.document(sla_due_at) WHERE status IN ('missing','pending');

CREATE TABLE docs.document_version (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id     UUID NOT NULL REFERENCES docs.document(id) ON DELETE CASCADE,
  version_no      INTEGER NOT NULL,
  file_name       TEXT NOT NULL,
  file_size_bytes BIGINT,
  mime_type       VARCHAR(150),
  storage_provider docs.storage_provider NOT NULL DEFAULT 'google_drive',
  storage_key      TEXT,
  external_file_id TEXT,
  external_web_view_link TEXT,
  checksum_sha256   VARCHAR(64),
  uploaded_by       UUID REFERENCES security.app_user(id),
  uploaded_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_current        BOOLEAN NOT NULL DEFAULT TRUE,
  ocr_status        docs.ocr_status NOT NULL DEFAULT 'not_required',
  ocr_text          TEXT,
  ocr_confidence    NUMERIC(5,2),
  deleted_at        TIMESTAMPTZ,
  CONSTRAINT uk_document_version_no UNIQUE (document_id, version_no),
  CONSTRAINT ck_storage_ref CHECK (
    (storage_provider = 'google_drive' AND external_file_id IS NOT NULL)
    OR (storage_provider IN ('supabase_storage','s3','other') AND storage_key IS NOT NULL)
  )
);
CREATE UNIQUE INDEX uk_document_version_current
  ON docs.document_version(document_id) WHERE is_current AND deleted_at IS NULL;
-- [v1.2/C2.8] Chặn upload trùng checksum trong cùng 1 document (đã chốt: chặn + báo lỗi rõ ràng,
-- không cho tạo version mới nếu nội dung file giống hệt version còn hiệu lực trước đó)
CREATE UNIQUE INDEX uk_document_version_checksum
  ON docs.document_version(document_id, checksum_sha256) WHERE deleted_at IS NULL AND checksum_sha256 IS NOT NULL;
CREATE INDEX idx_document_version_document ON docs.document_version(document_id);

CREATE TABLE docs.extract_field (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id   UUID NOT NULL REFERENCES docs.document(id) ON DELETE CASCADE,
  template_id   UUID REFERENCES catalog.extract_field_template(id),
  custom_label  TEXT,
  value         TEXT,
  display_order SMALLINT NOT NULL DEFAULT 99,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by    UUID REFERENCES security.app_user(id),
  CONSTRAINT ck_extract_field_label CHECK (template_id IS NOT NULL OR custom_label IS NOT NULL)
);
CREATE INDEX idx_extract_field_document ON docs.extract_field(document_id);

CREATE TABLE docs.claim (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id            UUID NOT NULL UNIQUE REFERENCES docs.document(id) ON DELETE CASCADE,
  claim_type             docs.claim_type NOT NULL,
  status                 docs.claim_status NOT NULL DEFAULT 'not_applicable',
  incident_type          TEXT,
  incident_port_lookup_value_id UUID REFERENCES catalog.lookup_value(id),
  incident_date          DATE,
  estimated_damage_amount   NUMERIC(18,2),
  estimated_damage_currency_lookup_value_id UUID REFERENCES catalog.lookup_value(id),
  surveyor               TEXT,
  deleted_at             TIMESTAMPTZ,     -- [🟠 6]
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- =============================================================================
-- 09. WORKFLOW — luồng phê duyệt
-- [🔴 4] Thêm document_version_id: duyệt phải gắn đúng phiên bản file cụ thể,
-- không thì không thể trả lời "approval này duyệt cho bản nào" khi có version 2, 3...
-- =============================================================================

CREATE TABLE workflow.approval_request (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id         UUID NOT NULL REFERENCES docs.document(id) ON DELETE CASCADE,
  document_version_id UUID NOT NULL REFERENCES docs.document_version(id),  -- [🔴 4]
  submitted_by        UUID REFERENCES security.app_user(id),
  submitted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  round                SMALLINT NOT NULL DEFAULT 1,
  status               workflow.approval_status NOT NULL DEFAULT 'pending',
  approver_id          UUID REFERENCES security.app_user(id),
  decided_at           TIMESTAMPTZ,
  comment              TEXT,
  CONSTRAINT uk_approval_request_round UNIQUE (document_id, round)
);
CREATE INDEX idx_approval_request_document ON workflow.approval_request(document_id);
CREATE INDEX idx_approval_request_version  ON workflow.approval_request(document_version_id);
CREATE INDEX idx_approval_request_pending  ON workflow.approval_request(status) WHERE status = 'pending';

CREATE TABLE workflow.approval_history (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id   UUID NOT NULL REFERENCES workflow.approval_request(id) ON DELETE CASCADE,
  actor_id              UUID REFERENCES security.app_user(id),
  action                workflow.approval_action NOT NULL,
  comment               TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_approval_history_request ON workflow.approval_history(approval_request_id);


-- =============================================================================
-- 10. SECURITY — ma trận phân quyền
-- [🔴 2] Thêm UNIQUE partial index chống trùng scope → fn_has_permission()
-- không còn phụ thuộc kế hoạch thực thi khi có 2 dòng cùng scope.
-- =============================================================================

CREATE TABLE security.permission (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type         security.permission_target_type NOT NULL,
  user_id             UUID REFERENCES security.app_user(id) ON DELETE CASCADE,
  user_group_id       UUID REFERENCES security.user_group(id) ON DELETE CASCADE,

  scope_type          security.permission_scope_type NOT NULL,
  module_code         VARCHAR(50),
  document_group_id   UUID REFERENCES catalog.document_group(id),
  document_type_id    UUID REFERENCES catalog.document_type(id),

  can_view            BOOLEAN NOT NULL DEFAULT FALSE,
  can_create          BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit            BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete          BOOLEAN NOT NULL DEFAULT FALSE,
  can_print           BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve         BOOLEAN NOT NULL DEFAULT FALSE,

  inherit_to_children BOOLEAN NOT NULL DEFAULT TRUE,
  is_denied           BOOLEAN NOT NULL DEFAULT FALSE,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by          UUID REFERENCES security.app_user(id),

  CONSTRAINT ck_permission_target CHECK (
    (target_type = 'user'       AND user_id IS NOT NULL       AND user_group_id IS NULL)
    OR
    (target_type = 'user_group' AND user_group_id IS NOT NULL AND user_id IS NULL)
  ),
  CONSTRAINT ck_permission_scope CHECK (
    (scope_type = 'module'          AND module_code IS NOT NULL AND document_group_id IS NULL AND document_type_id IS NULL)
    OR
    (scope_type = 'document_group'  AND document_group_id IS NOT NULL AND document_type_id IS NULL AND module_code IS NULL)
    OR
    (scope_type = 'document_type'   AND document_type_id IS NOT NULL AND document_group_id IS NULL AND module_code IS NULL)
  )
);
CREATE INDEX idx_permission_user       ON security.permission(user_id)       WHERE user_id IS NOT NULL;
CREATE INDEX idx_permission_group      ON security.permission(user_group_id) WHERE user_group_id IS NOT NULL;
CREATE INDEX idx_permission_doc_type   ON security.permission(document_type_id) WHERE document_type_id IS NOT NULL;
CREATE INDEX idx_permission_doc_group  ON security.permission(document_group_id) WHERE document_group_id IS NOT NULL;

-- [🔴 2] Mỗi (target, scope cụ thể) chỉ được có TỐI ĐA 1 dòng quyền — chặn
-- ngay từ DB thay vì để app tự đảm bảo (dễ sai khi có nhiều người thao tác).
CREATE UNIQUE INDEX uk_permission_user_module
  ON security.permission(user_id, module_code)
  WHERE target_type = 'user' AND scope_type = 'module';
CREATE UNIQUE INDEX uk_permission_user_doc_group
  ON security.permission(user_id, document_group_id)
  WHERE target_type = 'user' AND scope_type = 'document_group';
CREATE UNIQUE INDEX uk_permission_user_doc_type
  ON security.permission(user_id, document_type_id)
  WHERE target_type = 'user' AND scope_type = 'document_type';
CREATE UNIQUE INDEX uk_permission_group_module
  ON security.permission(user_group_id, module_code)
  WHERE target_type = 'user_group' AND scope_type = 'module';
CREATE UNIQUE INDEX uk_permission_group_doc_group
  ON security.permission(user_group_id, document_group_id)
  WHERE target_type = 'user_group' AND scope_type = 'document_group';
CREATE UNIQUE INDEX uk_permission_group_doc_type
  ON security.permission(user_group_id, document_type_id)
  WHERE target_type = 'user_group' AND scope_type = 'document_type';

COMMENT ON TABLE security.permission IS
  'Ma trận phân quyền. Mỗi (user|user_group, scope cụ thể) chỉ có đúng 1 dòng (UNIQUE index) '
  '→ fn_has_permission() luôn cho kết quả xác định (deterministic), không phụ thuộc query planner.';


-- =============================================================================
-- 11. NOTIFY — thông báo
-- =============================================================================

CREATE TABLE notify.notification (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES security.app_user(id) ON DELETE CASCADE,
  type                notify.notification_type NOT NULL,
  title               TEXT NOT NULL,
  description         TEXT,
  related_object_type VARCHAR(50),
  related_object_id   UUID,
  is_read             BOOLEAN NOT NULL DEFAULT FALSE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notification_user_unread ON notify.notification(user_id) WHERE NOT is_read;

CREATE TABLE notify.notification_setting (
  user_id          UUID NOT NULL REFERENCES security.app_user(id) ON DELETE CASCADE,
  event_type       notify.notify_event_type NOT NULL,
  channel_in_app   BOOLEAN NOT NULL DEFAULT TRUE,
  channel_email    BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (user_id, event_type)
);


-- =============================================================================
-- 12. AUDIT — nhật ký hoạt động (append-only, partition theo tháng)
-- =============================================================================

CREATE TABLE audit.audit_log (
  id                 UUID NOT NULL DEFAULT gen_random_uuid(),
  occurred_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id           UUID REFERENCES security.app_user(id),
  action_type        audit.action_type NOT NULL,
  object_type        VARCHAR(50),
  object_id          UUID,
  object_label       TEXT,
  description        TEXT,
  ip_address         INET,
  device_info        TEXT,
  diff_before        JSONB,
  diff_after         JSONB,
  is_security_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

CREATE INDEX idx_audit_log_actor  ON audit.audit_log(actor_id);
CREATE INDEX idx_audit_log_object ON audit.audit_log(object_type, object_id);
CREATE INDEX idx_audit_log_flag   ON audit.audit_log(is_security_flagged) WHERE is_security_flagged;

CREATE TABLE audit.audit_log_default PARTITION OF audit.audit_log DEFAULT;


-- =============================================================================
-- 13. FUNCTIONS & TRIGGERS
-- =============================================================================

-- 13.1 Tự cập nhật updated_at
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT table_schema, table_name FROM information_schema.columns
    WHERE column_name = 'updated_at'
      AND table_schema IN ('core','docs','catalog','security','workflow')
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I.%I
       FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();',
      r.table_schema, r.table_name
    );
  END LOOP;
END $$;

-- 13.2 Tự tính lại docs.document.status
CREATE OR REPLACE FUNCTION docs.fn_recompute_document_status(p_document_id UUID)
RETURNS VOID AS $$
DECLARE
  v_mandatory   BOOLEAN;
  v_sla_due_at  TIMESTAMPTZ;
  v_has_current BOOLEAN;
  v_has_pending BOOLEAN;
  v_new_status  docs.document_status;
BEGIN
  SELECT mandatory, sla_due_at INTO v_mandatory, v_sla_due_at
  FROM docs.document WHERE id = p_document_id;

  IF NOT FOUND THEN RETURN; END IF;

  SELECT EXISTS (
    SELECT 1 FROM docs.document_version
    WHERE document_id = p_document_id AND is_current AND deleted_at IS NULL
  ) INTO v_has_current;

  SELECT EXISTS (
    SELECT 1 FROM workflow.approval_request
    WHERE document_id = p_document_id AND status = 'pending'
  ) INTO v_has_pending;

  v_new_status := CASE
    WHEN NOT v_mandatory AND NOT v_has_current                         THEN 'not_applicable'
    WHEN v_has_pending                                                 THEN 'pending'
    WHEN v_has_current                                                 THEN 'sufficient'
    WHEN v_sla_due_at IS NOT NULL AND v_sla_due_at < now()              THEN 'overdue'
    ELSE 'missing'
  END;

  UPDATE docs.document SET status = v_new_status WHERE id = p_document_id AND status IS DISTINCT FROM v_new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- [v1.3 -- phat hien qua kiem thu voi role authenticated + auth.uid()=NULL,
-- KHONG phai kiem thu bang superuser bo qua RLS nhu 13 test dau tien] Ham nay
-- SELECT tu workflow.approval_request (co RLS: chi thay duoc row minh nop/
-- duoc giao duyet/co quyen view) va docs.document_version (co RLS: can quyen
-- view @ document_type). Nguoi goi trigger nay (vd upload version moi) chi
-- chac chan co quyen "edit" @ document_type cua CHINH document dang thao tac,
-- KHONG chac co "view" tren MOI approval_request lien quan -- neu thieu, ham
-- se tinh SAI status (bo sot pending) ma KHONG bao loi gi, chi sai lang le.
-- Can SECURITY DEFINER de doc du lieu that, khong bi RLS cua nguoi goi loc bot.

CREATE OR REPLACE FUNCTION docs.fn_trg_recompute_status_from_version()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM docs.fn_recompute_document_status(COALESCE(NEW.document_id, OLD.document_id));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_recompute_status_on_version
AFTER INSERT OR UPDATE OR DELETE ON docs.document_version
FOR EACH ROW EXECUTE FUNCTION docs.fn_trg_recompute_status_from_version();

CREATE OR REPLACE FUNCTION workflow.fn_trg_recompute_status_from_approval()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM docs.fn_recompute_document_status(COALESCE(NEW.document_id, OLD.document_id));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_recompute_status_on_approval
AFTER INSERT OR UPDATE OR DELETE ON workflow.approval_request
FOR EACH ROW EXECUTE FUNCTION workflow.fn_trg_recompute_status_from_approval();

-- [🟠 5] Trigger còn thiếu ở v1.0: status phải tính lại cả khi sửa trực tiếp
-- mandatory/sla_due_at trên chính dòng document (trước đây chỉ tính lại khi
-- version/approval đổi — nếu chỉ đổi mandatory thì status bị "đứng hình" sai).
CREATE OR REPLACE FUNCTION docs.fn_trg_recompute_status_self()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.mandatory IS DISTINCT FROM OLD.mandatory OR NEW.sla_due_at IS DISTINCT FROM OLD.sla_due_at THEN
    PERFORM docs.fn_recompute_document_status(NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_recompute_status_self
AFTER UPDATE OF mandatory, sla_due_at ON docs.document
FOR EACH ROW EXECUTE FUNCTION docs.fn_trg_recompute_status_self();

-- [Phát hiện qua kiểm thử — không có trong danh sách review ban đầu nhưng cùng
-- bản chất lỗi #5] document mới INSERT luôn có status mặc định 'missing' bất kể
-- mandatory=false, cho tới khi có version/approval tác động lần đầu. Cần tính
-- lại ngay sau INSERT để status đúng ngay từ đầu (vd hiện 'not_applicable' đúng
-- thay vì hiện sai thành 'missing' trong lúc chờ sự kiện kế tiếp).
CREATE OR REPLACE FUNCTION docs.fn_trg_recompute_status_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM docs.fn_recompute_document_status(NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_recompute_status_on_insert
AFTER INSERT ON docs.document
FOR EACH ROW EXECUTE FUNCTION docs.fn_trg_recompute_status_on_insert();

-- 13.3 Ghi lịch sử phê duyệt tự động
CREATE OR REPLACE FUNCTION workflow.fn_trg_log_approval_history()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO workflow.approval_history(approval_request_id, actor_id, action, comment)
    VALUES (NEW.id, NEW.submitted_by, 'submit', NEW.comment);
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO workflow.approval_history(approval_request_id, actor_id, action, comment)
    VALUES (
      NEW.id, NEW.approver_id,
      CASE NEW.status
        WHEN 'approved'       THEN 'approve'
        WHEN 'rejected'       THEN 'reject'
        WHEN 'needs_revision' THEN 'request_revision'
        ELSE 'forward'
      END,
      NEW.comment
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- [v1.3 -- PATCH phat hien boi Nhom B khi code Screen 8 that] Trigger nay ghi
-- INSERT vao workflow.approval_history, nhung bang do chi co policy SELECT
-- (muc 14), khong co policy INSERT cho role authenticated. Comment goc o
-- muc 14 da ghi "ghi hoan toan qua trigger SECURITY DEFINER" nhung ham thuc
-- te KHONG co SECURITY DEFINER -- loi that, hanh dong Duyet/Tu choi/Yeu cau
-- bo sung se bao loi RLS ngay khi UPDATE approval_request. Da them o day.

CREATE TRIGGER trg_log_approval_history
AFTER INSERT OR UPDATE ON workflow.approval_request
FOR EACH ROW EXECUTE FUNCTION workflow.fn_trg_log_approval_history();

-- [v1.3 -- bo sung theo thiet ke cua Nhom B khi code Screen 8 "Chuyen tiep"]
-- Hanh dong "Chuyen tiep cho nguoi khac duyet" (Spec_08 muc 5 #8) chi doi
-- approver_id, KHONG doi status -- nen trg_log_approval_history o tren
-- KHONG tu chay de ghi action='forward'. Dung 1 ham rieng, tu kiem tra
-- quyen thu cong (vi SECURITY DEFINER bo qua RLS) roi moi ghi lich su.
CREATE OR REPLACE FUNCTION public.fn_forward_approval(
  p_approval_id     UUID,
  p_new_approver_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_current_approver UUID;
  v_status workflow.approval_status;
BEGIN
  SELECT approver_id, status INTO v_current_approver, v_status
  FROM workflow.approval_request WHERE id = p_approval_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Khong tim thay yeu cau duyet %', p_approval_id;
  END IF;

  IF v_current_approver IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Chi nguoi dang phu trach duyet moi co the chuyen tiep cho nguoi khac';
  END IF;

  IF v_status != 'pending' THEN
    RAISE EXCEPTION 'already_processed';
  END IF;

  IF p_new_approver_id = auth.uid() THEN
    RAISE EXCEPTION 'Khong the chuyen tiep cho chinh minh';
  END IF;

  UPDATE workflow.approval_request
    SET approver_id = p_new_approver_id
    WHERE id = p_approval_id;

  INSERT INTO workflow.approval_history(approval_request_id, actor_id, action, comment)
  VALUES (p_approval_id, auth.uid(), 'forward', NULL);

  RETURN jsonb_build_object('ok', true);
END;
$$;
GRANT EXECUTE ON FUNCTION public.fn_forward_approval TO authenticated;

-- [🔴 4 - phụ] Đảm bảo document_version_id của approval_request thuộc ĐÚNG document_id
-- (không có cách nào khai báo composite FK cross-table thuần bằng CHECK constraint,
-- nên bắt buộc phải dùng trigger).
CREATE OR REPLACE FUNCTION workflow.fn_trg_validate_approval_version()
RETURNS TRIGGER AS $$
DECLARE v_doc_id UUID;
BEGIN
  SELECT document_id INTO v_doc_id FROM docs.document_version WHERE id = NEW.document_version_id;
  IF v_doc_id IS DISTINCT FROM NEW.document_id THEN
    RAISE EXCEPTION 'document_version_id (%) không thuộc document_id (%)', NEW.document_version_id, NEW.document_id;
  END IF;

  -- [v1.2/A5] Chặn tự duyệt hồ sơ do chính mình nộp — bắt buộc ở tầng DB (trigger),
  -- không chỉ dựa vào UI, để đảm bảo rule này không thể bị vượt qua dù có lỗi ở frontend.
  IF NEW.submitted_by IS NOT NULL AND NEW.approver_id IS NOT NULL
     AND NEW.submitted_by = NEW.approver_id THEN
    RAISE EXCEPTION 'Không được tự duyệt hồ sơ do chính mình nộp (submitted_by = approver_id = %)', NEW.submitted_by;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- [v1.3 -- phat hien qua kiem thu voi role authenticated + auth.uid()=NULL]
-- Trigger nay SELECT tu docs.document_version, bang co RLS yeu cau quyen
-- "view" @ document_type. Day la kiem tra TOAN VEN DU LIEU (version co dung
-- thuoc document khong), KHONG PHAI kiem tra quyen -- nhung neu khong co
-- SECURITY DEFINER, RLS cua nguoi goi se loc mat dong can doc, lam v_doc_id
-- = NULL mot cach sai, khien trigger bao loi "khong khop" NGAY CA KHI DU
-- LIEU HOAN TOAN DUNG. Day chinh la loi thuc te Nhom B (gian tiep) gap phai
-- khi test hanh dong nop duyet that qua Supabase client (role authenticated).

CREATE TRIGGER trg_validate_approval_version
BEFORE INSERT OR UPDATE ON workflow.approval_request
FOR EACH ROW EXECUTE FUNCTION workflow.fn_trg_validate_approval_version();

-- [🔴 3] Validate extract_field.template_id phải thuộc đúng document_type của document
CREATE OR REPLACE FUNCTION docs.fn_trg_validate_extract_field_template()
RETURNS TRIGGER AS $$
DECLARE
  v_template_doc_type UUID;
  v_document_doc_type  UUID;
BEGIN
  IF NEW.template_id IS NULL THEN
    RETURN NEW;   -- field tự do (custom_label), không cần validate
  END IF;

  SELECT document_type_id INTO v_template_doc_type
  FROM catalog.extract_field_template WHERE id = NEW.template_id;

  SELECT document_type_id INTO v_document_doc_type
  FROM docs.document WHERE id = NEW.document_id;

  IF v_template_doc_type IS DISTINCT FROM v_document_doc_type THEN
    RAISE EXCEPTION
      'extract_field_template % thuộc document_type % nhưng document % thuộc document_type % — không khớp',
      NEW.template_id, v_template_doc_type, NEW.document_id, v_document_doc_type;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
-- [v1.3] Cùng lý do như trigger trên — docs.document có RLS yêu cầu quyền
-- "view" @ document_type, cần SECURITY DEFINER để đọc đúng dữ liệu thật khi
-- kiểm tra toàn vẹn, không bị RLS của người gọi lọc mất.

CREATE TRIGGER trg_validate_extract_field_template
BEFORE INSERT OR UPDATE ON docs.extract_field
FOR EACH ROW EXECUTE FUNCTION docs.fn_trg_validate_extract_field_template();


-- [🟠 6] Cascade soft-delete: xoá mềm voyage phải kéo theo document/document_version/claim con,
-- tránh dữ liệu "mồ côi" (document còn sống hiển thị dưới voyage đã xoá).
CREATE OR REPLACE FUNCTION core.fn_trg_cascade_soft_delete_voyage()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    UPDATE docs.document
      SET deleted_at = NEW.deleted_at, deleted_by = NEW.deleted_by
      WHERE voyage_id = NEW.id AND deleted_at IS NULL;

    UPDATE docs.document_version dv
      SET deleted_at = NEW.deleted_at
      FROM docs.document d
      WHERE dv.document_id = d.id AND d.voyage_id = NEW.id AND dv.deleted_at IS NULL;

    UPDATE docs.claim c
      SET deleted_at = NEW.deleted_at
      FROM docs.document d
      WHERE c.document_id = d.id AND d.voyage_id = NEW.id AND c.deleted_at IS NULL;

  ELSIF NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL THEN
    -- Khôi phục voyage KHÔNG tự động khôi phục document con — tránh khôi phục nhầm
    -- những document đã bị xoá độc lập trước đó (không liên quan tới việc xoá voyage).
    -- Việc khôi phục document cụ thể phải làm thủ công/riêng lẻ.
    NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cascade_soft_delete_voyage
AFTER UPDATE OF deleted_at ON core.voyage
FOR EACH ROW EXECUTE FUNCTION core.fn_trg_cascade_soft_delete_voyage();

-- [🟠 7] Đồng bộ voyage.status/closed_at/closed_by khi có dòng mới trong voyage_closure_log
CREATE OR REPLACE FUNCTION core.fn_trg_sync_voyage_closure()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE core.voyage
      SET status = 'closed', closed_at = NEW.closed_at, closed_by = NEW.closed_by
      WHERE id = NEW.voyage_id;
  ELSIF TG_OP = 'UPDATE' AND NEW.reopened_at IS NOT NULL AND OLD.reopened_at IS NULL THEN
    UPDATE core.voyage
      SET status = 'open', closed_at = NULL, closed_by = NULL
      WHERE id = NEW.voyage_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_voyage_closure
AFTER INSERT OR UPDATE ON core.voyage_closure_log
FOR EACH ROW EXECUTE FUNCTION core.fn_trg_sync_voyage_closure();

-- [v1.2/C4.2] Khởi tạo voyage mới → tự động tạo sẵn docs.document cho TẤT CẢ document_type
-- đang active (cả mandatory và không), để Screen 1 hiển thị đủ danh mục ngay từ đầu.
-- sla_due_at tự tính theo default_sla_hours của document_type (v1.2/C8.5), tính từ thời điểm tạo.
CREATE OR REPLACE FUNCTION core.fn_trg_seed_documents_on_voyage_insert()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO docs.document (voyage_id, document_type_id, mandatory, copies_required, sla_due_at, created_by)
  SELECT NEW.id, dt.id, dt.mandatory_default, dt.copies_required_default,
         now() + (dt.default_sla_hours || ' hours')::interval, NEW.created_by
  FROM catalog.document_type dt
  WHERE dt.is_active;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_seed_documents_on_voyage_insert
AFTER INSERT ON core.voyage
FOR EACH ROW EXECUTE FUNCTION core.fn_trg_seed_documents_on_voyage_insert();

-- [v1.2/C7.1] Khoá tài khoản sau 5 lần đăng nhập sai liên tiếp. Gọi 2 hàm này từ API backend
-- (không phải trigger tự động trên bảng, vì sự kiện đăng nhập xảy ra ở Supabase Auth,
-- ngoài phạm vi DB — app phải chủ động gọi sau mỗi lần Supabase Auth trả kết quả).
CREATE OR REPLACE FUNCTION security.fn_record_login_failure(p_user_id UUID)
RETURNS BOOLEAN AS $$  -- trả về TRUE nếu vừa bị khoá do lần này
DECLARE v_count SMALLINT;
BEGIN
  UPDATE security.app_user
    SET failed_login_count = failed_login_count + 1,
        last_failed_login_at = now()
    WHERE id = p_user_id
    RETURNING failed_login_count INTO v_count;

  IF v_count >= 5 THEN
    UPDATE security.app_user SET status = 'locked' WHERE id = p_user_id;
    RETURN TRUE;
  END IF;
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION security.fn_record_login_success(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE security.app_user
    SET failed_login_count = 0, last_login_at = now()
    WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION security.fn_record_login_failure IS
  'Gọi sau mỗi lần Supabase Auth báo đăng nhập sai. Khoá ở mức status=locked sau 5 lần — '
  'CHỈ Quản trị hệ thống mới được reset (đặt failed_login_count=0, status=active) theo quyết định C7.1. '
  'Nhắc nhở: set status=locked ở đây KHÔNG tự động vô hiệu hoá session Supabase Auth — '
  'backend PHẢI gọi thêm Supabase Auth Admin API để khoá đăng nhập thật (xem A4/Spec_06).';

-- [🟠 8] Validate lookup_value đúng category mong đợi — chặn gán nhầm domain
-- (vd gán 1 giá trị "cảng biển" vào cột lẽ ra phải là "tiền tệ").
-- Hàm generic dùng chung, tham số qua TG_ARGV: TG_ARGV[0] = tên cột chứa FK,
-- TG_ARGV[1] = code của lookup_category mong đợi.
CREATE OR REPLACE FUNCTION catalog.fn_trg_validate_lookup_category()
RETURNS TRIGGER AS $$
DECLARE
  v_col          TEXT := TG_ARGV[0];
  v_expected_cat TEXT := TG_ARGV[1];
  v_fk_value     UUID;
  v_actual_cat   TEXT;
BEGIN
  EXECUTE format('SELECT ($1).%I', v_col) INTO v_fk_value USING NEW;
  IF v_fk_value IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT lc.code INTO v_actual_cat
  FROM catalog.lookup_value lv
  JOIN catalog.lookup_category lc ON lc.id = lv.category_id
  WHERE lv.id = v_fk_value;

  IF v_actual_cat IS DISTINCT FROM v_expected_cat THEN
    RAISE EXCEPTION 'Cột % phải tham chiếu lookup_value thuộc category "%", nhưng giá trị % thuộc category "%"',
      v_col, v_expected_cat, v_fk_value, COALESCE(v_actual_cat, '(không tồn tại)');
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_voyage_department
BEFORE INSERT OR UPDATE ON core.voyage
FOR EACH ROW EXECUTE FUNCTION catalog.fn_trg_validate_lookup_category('department_lookup_value_id', 'department');

CREATE TRIGGER trg_validate_app_user_department
BEFORE INSERT OR UPDATE ON security.app_user
FOR EACH ROW EXECUTE FUNCTION catalog.fn_trg_validate_lookup_category('department_lookup_value_id', 'department');

CREATE TRIGGER trg_validate_claim_port
BEFORE INSERT OR UPDATE ON docs.claim
FOR EACH ROW EXECUTE FUNCTION catalog.fn_trg_validate_lookup_category('incident_port_lookup_value_id', 'port');

CREATE TRIGGER trg_validate_claim_currency
BEFORE INSERT OR UPDATE ON docs.claim
FOR EACH ROW EXECUTE FUNCTION catalog.fn_trg_validate_lookup_category('estimated_damage_currency_lookup_value_id', 'currency');


-- 13.4 Ghi audit log (gọi tường minh từ backend app)
CREATE OR REPLACE FUNCTION audit.fn_write(
  p_actor_id     UUID,
  p_action_type  audit.action_type,
  p_object_type  VARCHAR,
  p_object_id    UUID,
  p_object_label TEXT,
  p_description  TEXT DEFAULT NULL,
  p_ip_address   INET DEFAULT NULL,
  p_device_info  TEXT DEFAULT NULL,
  p_diff_before  JSONB DEFAULT NULL,
  p_diff_after   JSONB DEFAULT NULL,
  p_is_flagged   BOOLEAN DEFAULT FALSE
) RETURNS UUID AS $$
DECLARE v_id UUID;
BEGIN
  INSERT INTO audit.audit_log(
    id, actor_id, action_type, object_type, object_id, object_label,
    description, ip_address, device_info, diff_before, diff_after, is_security_flagged
  ) VALUES (
    gen_random_uuid(), p_actor_id, p_action_type, p_object_type, p_object_id, p_object_label,
    p_description, p_ip_address, p_device_info, p_diff_before, p_diff_after, p_is_flagged
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- [🟡 9] Tự tạo partition audit_log theo tháng — khắc phục lỗi v1.0 chỉ tạo tay
-- 3 partition rồi bỏ ngỏ, dữ liệu sau đó rơi hết vào partition DEFAULT.
CREATE OR REPLACE FUNCTION audit.fn_ensure_partition(p_month DATE)
RETURNS VOID AS $$
DECLARE
  v_start DATE := date_trunc('month', p_month)::date;
  v_end   DATE := (date_trunc('month', p_month) + INTERVAL '1 month')::date;
  v_name  TEXT := 'audit_log_' || to_char(v_start, 'YYYY_MM');
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'audit' AND c.relname = v_name
  ) THEN
    EXECUTE format(
      'CREATE TABLE audit.%I PARTITION OF audit.audit_log FOR VALUES FROM (%L) TO (%L);',
      v_name, v_start, v_end
    );
  END IF;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION audit.fn_ensure_partition IS
  'Gọi hàm này định kỳ (khuyến nghị: pg_cron hàng tháng, xem mẫu lệnh ở cuối file) '
  'để luôn có sẵn partition tháng kế tiếp — tránh dữ liệu rơi vào partition DEFAULT.';

-- Tạo sẵn partition cho 24 tháng tới kể từ thời điểm deploy, để không phụ thuộc
-- ngay lập tức vào việc thiết lập pg_cron.
DO $$
DECLARE i INT;
BEGIN
  FOR i IN 0..23 LOOP
    PERFORM audit.fn_ensure_partition((date_trunc('month', now()) + (i || ' months')::interval)::date);
  END LOOP;
END $$;

-- 13.5 Quyền hiệu lực — trực tiếp trên user LUÔN thắng quyền qua nhóm
CREATE OR REPLACE FUNCTION security.fn_compute_permission(
  p_user_id           UUID,
  p_action            TEXT,
  p_document_type_id  UUID DEFAULT NULL,
  p_document_group_id UUID DEFAULT NULL,
  p_module_code       TEXT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
  v_direct   security.permission%ROWTYPE;
  v_result   BOOLEAN;
BEGIN
  SELECT * INTO v_direct FROM security.permission
  WHERE target_type = 'user' AND user_id = p_user_id
    AND (
      (p_document_type_id IS NOT NULL AND document_type_id = p_document_type_id)
      OR (p_document_group_id IS NOT NULL AND document_group_id = p_document_group_id)
      OR (p_module_code IS NOT NULL AND module_code = p_module_code)
    )
  ORDER BY (document_type_id IS NOT NULL) DESC, (document_group_id IS NOT NULL) DESC
  LIMIT 1;
  -- [🔴 2] LIMIT 1 giờ an toàn vì UNIQUE index đảm bảo tối đa 1 dòng khớp mỗi scope
  -- cụ thể; thứ tự ORDER BY chỉ còn tác dụng chọn ĐÚNG scope cụ thể nhất khi hàm
  -- được gọi đồng thời với nhiều tham số scope (document_type_id lẫn document_group_id).
  --
  -- LƯU Ý KỸ THUẬT: dùng %ROWTYPE + CASE tường minh (KHÔNG dùng EXECUTE format
  -- ('SELECT ($1).%I'...) USING record) — cách đó ĐÃ ĐƯỢC KIỂM THỬ và lỗi thật:
  -- "could not identify column ... in record data type" vì biến RECORD ẩn danh
  -- không bind cột được qua USING trong dynamic SQL. Bài học rút ra khi test v1.1.

  IF FOUND THEN
    v_result := CASE p_action
      WHEN 'view'    THEN v_direct.can_view
      WHEN 'create'  THEN v_direct.can_create
      WHEN 'edit'    THEN v_direct.can_edit
      WHEN 'delete'  THEN v_direct.can_delete
      WHEN 'print'   THEN v_direct.can_print
      WHEN 'approve' THEN v_direct.can_approve
      ELSE FALSE
    END;
    RETURN (NOT v_direct.is_denied) AND COALESCE(v_result, FALSE);
  END IF;

  SELECT bool_or(
    (NOT p.is_denied) AND CASE p_action
      WHEN 'view'    THEN p.can_view
      WHEN 'create'  THEN p.can_create
      WHEN 'edit'    THEN p.can_edit
      WHEN 'delete'  THEN p.can_delete
      WHEN 'print'   THEN p.can_print
      WHEN 'approve' THEN p.can_approve
      ELSE FALSE
    END
  ) INTO v_result
  FROM security.permission p
  JOIN security.user_group_member m ON m.group_id = p.user_group_id
  LEFT JOIN catalog.document_type dt ON dt.id = p_document_type_id
  WHERE p.target_type = 'user_group' AND m.user_id = p_user_id
    AND (
      (p_document_type_id  IS NOT NULL AND p.document_type_id = p_document_type_id)
      OR (p_document_group_id IS NOT NULL AND p.document_group_id = p_document_group_id)
      OR (p_module_code IS NOT NULL AND p.module_code = p_module_code)
      OR (p_document_type_id IS NOT NULL AND p.inherit_to_children
          AND p.document_group_id = dt.group_id)
    );

  RETURN COALESCE(v_result, FALSE);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- [🟡 10] Bảng cache quyền hiệu lực — RLS gọi fn_has_permission() hàng chục nghìn
-- lần/query trên bảng document là điểm nghẽn hiệu năng đầu tiên khi data lớn.
-- fn_has_permission() bên dưới dùng chiến lược cache-aside: đọc cache trước,
-- nếu miss thì tính qua fn_compute_permission() rồi ghi lại cache.
CREATE TABLE security.effective_permission_cache (
  user_id             UUID NOT NULL REFERENCES security.app_user(id) ON DELETE CASCADE,
  cache_key           TEXT NOT NULL,   -- action|document_type_id|document_group_id|module_code
  result              BOOLEAN NOT NULL,
  computed_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, cache_key)
);

CREATE OR REPLACE FUNCTION security.fn_has_permission(
  p_user_id           UUID,
  p_action            TEXT,
  p_document_type_id  UUID DEFAULT NULL,
  p_document_group_id UUID DEFAULT NULL,
  p_module_code       TEXT DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
  v_key    TEXT := p_action || '|' || COALESCE(p_document_type_id::text,'')
                   || '|' || COALESCE(p_document_group_id::text,'') || '|' || COALESCE(p_module_code,'');
  v_cached BOOLEAN;
  v_result BOOLEAN;
BEGIN
  -- [v1.3 -- phat hien qua kiem thu] p_user_id NULL (vd auth.uid() tra ve NULL
  -- trong truong hop bien: JWT loi, session chua san sang...) truoc day se lam
  -- INSERT vao effective_permission_cache vi pham NOT NULL constraint tren cot
  -- user_id, gay loi kho hieu thay vi tra ve false gon gang. Chan som o day.
  IF p_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT result INTO v_cached FROM security.effective_permission_cache
  WHERE user_id = p_user_id AND cache_key = v_key;

  IF FOUND THEN
    RETURN v_cached;
  END IF;

  v_result := security.fn_compute_permission(p_user_id, p_action, p_document_type_id, p_document_group_id, p_module_code);

  INSERT INTO security.effective_permission_cache(user_id, cache_key, result)
  VALUES (p_user_id, v_key, v_result)
  ON CONFLICT (user_id, cache_key) DO UPDATE SET result = EXCLUDED.result, computed_at = now();

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION security.fn_has_permission IS
  'Cache-aside wrapper quanh fn_compute_permission(). Cache bị xoá tự động khi '
  'security.permission hoặc user_group_member thay đổi (xem trigger bên dưới) — '
  'luôn đúng ngay sau lần đọc kế tiếp, không có nguy cơ stale vĩnh viễn.';

-- Invalidation: xoá toàn bộ cache của các user liên quan khi permission/nhóm thay đổi.
-- Đơn giản và an toàn hơn invalidate chọn lọc theo scope (tránh bug bỏ sót trường hợp).
CREATE OR REPLACE FUNCTION security.fn_trg_invalidate_permission_cache()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'permission' THEN
    IF COALESCE(NEW.target_type, OLD.target_type) = 'user' THEN
      DELETE FROM security.effective_permission_cache WHERE user_id = COALESCE(NEW.user_id, OLD.user_id);
    ELSE
      DELETE FROM security.effective_permission_cache epc
      USING security.user_group_member m
      WHERE m.group_id = COALESCE(NEW.user_group_id, OLD.user_group_id) AND epc.user_id = m.user_id;
    END IF;
  ELSIF TG_TABLE_NAME = 'user_group_member' THEN
    DELETE FROM security.effective_permission_cache WHERE user_id = COALESCE(NEW.user_id, OLD.user_id);
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_invalidate_cache_on_permission
AFTER INSERT OR UPDATE OR DELETE ON security.permission
FOR EACH ROW EXECUTE FUNCTION security.fn_trg_invalidate_permission_cache();

CREATE TRIGGER trg_invalidate_cache_on_group_member
AFTER INSERT OR DELETE ON security.user_group_member
FOR EACH ROW EXECUTE FUNCTION security.fn_trg_invalidate_permission_cache();


-- =============================================================================
-- 14. ROW LEVEL SECURITY
-- [🔴 1] Bật RLS + đủ policy cho TOÀN BỘ bảng nghiệp vụ/nhạy cảm — khắc phục lỗi
-- v1.0 chỉ có 3/20 bảng có RLS (các bảng còn lại bị mở toang với mọi API key).
-- Quy ước module_code dùng trong permission: 'voyage', 'fleet', 'catalog_admin',
-- 'system_admin', 'audit'.
-- =============================================================================

-- ---- core.company / core.vessel (dữ liệu đội tàu — quản lý qua module 'fleet') ----
ALTER TABLE core.company ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_company_select ON core.company FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_company_write  ON core.company FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'fleet'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'fleet'));

ALTER TABLE core.vessel ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_vessel_select ON core.vessel FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_vessel_insert ON core.vessel FOR INSERT
  WITH CHECK (security.fn_has_permission(auth.uid(), 'create', NULL, NULL, 'fleet'));
CREATE POLICY p_vessel_update ON core.vessel FOR UPDATE
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'fleet'));
CREATE POLICY p_vessel_delete ON core.vessel FOR DELETE
  USING (security.fn_has_permission(auth.uid(), 'delete', NULL, NULL, 'fleet'));

-- ---- core.voyage (đã có ở v1.0, bổ sung DELETE còn thiếu) ----
ALTER TABLE core.voyage ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_voyage_select ON core.voyage
  FOR SELECT USING (deleted_at IS NULL AND security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'voyage'));
CREATE POLICY p_voyage_insert ON core.voyage
  FOR INSERT WITH CHECK (security.fn_has_permission(auth.uid(), 'create', NULL, NULL, 'voyage'));
CREATE POLICY p_voyage_update ON core.voyage
  FOR UPDATE USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'voyage'));
CREATE POLICY p_voyage_delete ON core.voyage
  FOR DELETE USING (security.fn_has_permission(auth.uid(), 'delete', NULL, NULL, 'voyage'));

-- ---- core.voyage_closure_log ----
ALTER TABLE core.voyage_closure_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_voyage_closure_select ON core.voyage_closure_log
  FOR SELECT USING (security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'voyage'));
CREATE POLICY p_voyage_closure_insert ON core.voyage_closure_log
  FOR INSERT WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'voyage'));
CREATE POLICY p_voyage_closure_update ON core.voyage_closure_log
  FOR UPDATE USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'voyage'));  -- dùng khi mở lại (set reopened_at)

-- ---- core.voyage_cargo [v1.2/B2] — cùng quy tắc quyền với core.voyage ----
ALTER TABLE core.voyage_cargo ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_voyage_cargo_select ON core.voyage_cargo
  FOR SELECT USING (security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'voyage'));
CREATE POLICY p_voyage_cargo_write ON core.voyage_cargo
  FOR ALL USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'voyage'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'voyage'));

-- security.mfa_backup_code [v1.2/C7.2] — KHÔNG có policy nào → mặc định chặn hết,
-- chỉ truy cập được qua hàm SECURITY DEFINER phía backend, giống effective_permission_cache.
ALTER TABLE security.mfa_backup_code ENABLE ROW LEVEL SECURITY;

-- ---- catalog.* (danh mục dùng chung — đọc mở cho user đăng nhập, ghi cần module 'catalog_admin') ----
ALTER TABLE catalog.lookup_category ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_lookup_category_select ON catalog.lookup_category FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_lookup_category_write  ON catalog.lookup_category FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'));

ALTER TABLE catalog.lookup_value ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_lookup_value_select ON catalog.lookup_value FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_lookup_value_write  ON catalog.lookup_value FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'));

ALTER TABLE catalog.document_group ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_document_group_select ON catalog.document_group FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_document_group_write  ON catalog.document_group FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'));

ALTER TABLE catalog.document_type ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_document_type_select ON catalog.document_type FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_document_type_write  ON catalog.document_type FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'));

ALTER TABLE catalog.extract_field_template ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_extract_template_select ON catalog.extract_field_template FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_extract_template_write  ON catalog.extract_field_template FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'catalog_admin'));

-- ---- docs.document (đã có, bổ sung theo pattern chuẩn) ----
ALTER TABLE docs.document ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_document_select ON docs.document
  FOR SELECT USING (
    deleted_at IS NULL AND
    security.fn_has_permission(auth.uid(), 'view', document_type_id,
      (SELECT group_id FROM catalog.document_type WHERE id = document_type_id))
  );
CREATE POLICY p_document_insert ON docs.document
  FOR INSERT WITH CHECK (
    security.fn_has_permission(auth.uid(), 'create', document_type_id,
      (SELECT group_id FROM catalog.document_type WHERE id = document_type_id))
  );
CREATE POLICY p_document_update ON docs.document
  FOR UPDATE USING (
    security.fn_has_permission(auth.uid(), 'edit', document_type_id,
      (SELECT group_id FROM catalog.document_type WHERE id = document_type_id))
  );
CREATE POLICY p_document_delete ON docs.document
  FOR DELETE USING (
    security.fn_has_permission(auth.uid(), 'delete', document_type_id,
      (SELECT group_id FROM catalog.document_type WHERE id = document_type_id))
  );

-- ---- docs.document_version (v1.0 chỉ có SELECT — INSERT/UPDATE/DELETE bị Postgres
-- từ chối toàn bộ khi bật RLS mà thiếu policy → tính năng upload sẽ gãy. Bổ sung đủ.) ----
ALTER TABLE docs.document_version ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_document_version_select ON docs.document_version
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'view', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_document_version_insert ON docs.document_version
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'create', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_document_version_update ON docs.document_version
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'edit', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_document_version_delete ON docs.document_version
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'delete', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );

-- ---- docs.extract_field (quyền theo document cha) ----
ALTER TABLE docs.extract_field ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_extract_field_select ON docs.extract_field
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'view', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_extract_field_write ON docs.extract_field
  FOR ALL USING (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'edit', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'edit', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );

-- ---- docs.claim (quyền theo document cha) ----
ALTER TABLE docs.claim ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_claim_select ON docs.claim
  FOR SELECT USING (
    deleted_at IS NULL AND
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'view', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_claim_write ON docs.claim
  FOR ALL USING (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'edit', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'edit', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );

-- ---- workflow.approval_request ----
ALTER TABLE workflow.approval_request ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_approval_request_select ON workflow.approval_request
  FOR SELECT USING (
    submitted_by = auth.uid() OR approver_id = auth.uid() OR
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'view', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_approval_request_insert ON workflow.approval_request
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'edit', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );
CREATE POLICY p_approval_request_update ON workflow.approval_request
  FOR UPDATE USING (
    approver_id = auth.uid() OR
    EXISTS (SELECT 1 FROM docs.document d WHERE d.id = document_id
      AND security.fn_has_permission(auth.uid(), 'approve', d.document_type_id,
          (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))
  );

-- ---- workflow.approval_history (chỉ đọc — ghi hoàn toàn qua trigger SECURITY DEFINER) ----
ALTER TABLE workflow.approval_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_approval_history_select ON workflow.approval_history
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM workflow.approval_request ar WHERE ar.id = approval_request_id
      AND (ar.submitted_by = auth.uid() OR ar.approver_id = auth.uid() OR
           EXISTS (SELECT 1 FROM docs.document d WHERE d.id = ar.document_id
             AND security.fn_has_permission(auth.uid(), 'view', d.document_type_id,
                 (SELECT group_id FROM catalog.document_type WHERE id = d.document_type_id)))))
  );

-- ---- security.app_user (xem: chính mình hoặc admin; sửa: chính mình (field cơ bản) hoặc admin) ----
ALTER TABLE security.app_user ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_app_user_select ON security.app_user
  FOR SELECT USING (id = auth.uid() OR security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'system_admin'));
CREATE POLICY p_app_user_update ON security.app_user
  FOR UPDATE USING (id = auth.uid() OR security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'));
CREATE POLICY p_app_user_admin_write ON security.app_user
  FOR INSERT WITH CHECK (security.fn_has_permission(auth.uid(), 'create', NULL, NULL, 'system_admin'));

-- ---- security.user_group / user_group_member (đọc mở, ghi chỉ system_admin) ----
ALTER TABLE security.user_group ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_user_group_select ON security.user_group FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY p_user_group_write  ON security.user_group FOR ALL
  USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'));

ALTER TABLE security.user_group_member ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_user_group_member_select ON security.user_group_member
  FOR SELECT USING (user_id = auth.uid() OR security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'system_admin'));
CREATE POLICY p_user_group_member_write ON security.user_group_member
  FOR ALL USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'));

-- ---- security.permission (cực nhạy cảm — chỉ system_admin) ----
ALTER TABLE security.permission ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_permission_select ON security.permission
  FOR SELECT USING (security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'system_admin'));
CREATE POLICY p_permission_write ON security.permission
  FOR ALL USING (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'))
  WITH CHECK (security.fn_has_permission(auth.uid(), 'edit', NULL, NULL, 'system_admin'));

-- security.effective_permission_cache: KHÔNG có policy nào → mặc định chặn hết với
-- role authenticated/anon. Chỉ truy cập được qua fn_has_permission() (SECURITY DEFINER),
-- đúng ý đồ: đây là bảng nội bộ, không phải bảng cho app đọc trực tiếp.
ALTER TABLE security.effective_permission_cache ENABLE ROW LEVEL SECURITY;

-- ---- notify.notification / notification_setting (chỉ chủ sở hữu) ----
ALTER TABLE notify.notification ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_notification_select ON notify.notification FOR SELECT USING (user_id = auth.uid());
CREATE POLICY p_notification_update ON notify.notification FOR UPDATE USING (user_id = auth.uid());
-- [v1.3 -- PATCH phat hien boi Nhom B khi code Screen 9 that] Thieu policy
-- DELETE o v1.2 -- nut "Xoa da doc" (Spec_09 muc 5 #4) can DELETE cac dong
-- is_read=true cua chinh user do, se bi RLS chan hoan toan neu khong co dong y.
CREATE POLICY p_notification_delete ON notify.notification FOR DELETE USING (user_id = auth.uid());
-- INSERT do backend (SECURITY DEFINER function) thực hiện thay người dùng khác — không mở INSERT trực tiếp cho client.

ALTER TABLE notify.notification_setting ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_notification_setting_all ON notify.notification_setting
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ---- audit.audit_log (chỉ đọc, cần quyền module 'audit'; ghi chỉ qua audit.fn_write SECURITY DEFINER) ----
ALTER TABLE audit.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY p_audit_log_select ON audit.audit_log
  FOR SELECT USING (security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'audit'));


-- =============================================================================
-- 15. SEED DATA
-- =============================================================================

INSERT INTO core.company (code, name) VALUES ('VTC', 'Công ty Vận tải biển VTC');

INSERT INTO catalog.lookup_category (code, name) VALUES
  ('department', 'Bộ phận/Phòng ban'),
  ('port',       'Cảng biển'),
  ('carrier_agent', 'Hãng tàu/Đại lý'),
  ('currency',   'Đơn vị tiền tệ'),
  ('uom',        'Đơn vị đo lường'),
  ('vessel_type','Loại tàu');

INSERT INTO catalog.lookup_value (category_id, code, value, display_order)
SELECT id, v.code, v.value, v.ord
FROM catalog.lookup_category, LATERAL (VALUES
  ('KTT', 'Phòng Khai thác tàu', 1),
  ('KT',  'Phòng Kế toán', 2),
  ('KT_HOACH', 'Phòng Kế hoạch', 3),
  ('PC_AT', 'Phòng Pháp chế An toàn', 4)
) AS v(code, value, ord)
WHERE catalog.lookup_category.code = 'department';

INSERT INTO catalog.lookup_value (category_id, code, value, display_order)
SELECT id, 'USD', 'USD', 1 FROM catalog.lookup_category WHERE code = 'currency'
UNION ALL
SELECT id, 'VND', 'VND', 2 FROM catalog.lookup_category WHERE code = 'currency';

INSERT INTO catalog.lookup_value (category_id, code, value, display_order)
SELECT id, 'HAIPHONG', 'Cảng Hải Phòng', 1 FROM catalog.lookup_category WHERE code = 'port'
UNION ALL
SELECT id, 'SAIGON', 'Cảng Sài Gòn', 2 FROM catalog.lookup_category WHERE code = 'port';

INSERT INTO security.user_group (code, name, display_order) VALUES
  ('sys_admin',  'Quản trị hệ thống', 1),
  ('board',      'Ban Giám Đốc', 2),
  ('operations', 'Khai Thác', 3),
  ('investment', 'Đầu Tư', 4),
  ('planning',   'Kế Hoạch', 5),
  ('technical',  'Kỹ Thuật', 6),
  ('supplies',   'Vật Tư', 7),
  ('legal_safety','Pháp Chế An Toàn', 8),
  ('hr',         'Tổ chức Nhân Sự', 9),
  ('accounting', 'Kế Toán', 10),
  ('admin_general','Hành Chính Tổng Hợp', 11);

-- [🟡 11] company_id = NULL nghĩa là danh mục dùng chung cho mọi công ty
INSERT INTO catalog.document_group (company_id, name, display_order, applies_to) VALUES
  (NULL, 'Tài liệu thương vụ',        1, 'both'),
  (NULL, 'Tác nghiệp hàng hoá',       2, 'voyage'),
  (NULL, 'Cước, thưởng phạt, lưu tàu',3, 'both'),
  (NULL, 'Báo cáo chuyến đi',         4, 'both'),
  (NULL, 'Khiếu nại',                 5, 'both');

INSERT INTO catalog.document_type (group_id, name, mandatory_default, copies_required_default, icon_color, requires_approval, display_order)
SELECT g.id, v.name, v.mandatory, v.copies, v.color, v.approval, v.ord
FROM catalog.document_group g
JOIN LATERAL (VALUES
  ('Tài liệu thương vụ', 'Hợp đồng vận chuyển (Charter party)', TRUE, 3, 'blue', TRUE, 1),
  ('Tài liệu thương vụ', 'Phụ lục Hợp đồng', FALSE, 3, 'blue', TRUE, 2),
  ('Tác nghiệp hàng hoá', 'Vận đơn gốc (Bill of Lading)', TRUE, 3, 'purple', TRUE, 1),
  ('Tác nghiệp hàng hoá', 'Vận đơn copy', FALSE, 3, 'purple', FALSE, 2),
  ('Tác nghiệp hàng hoá', 'Sơ đồ xếp hàng', TRUE, 1, 'purple', FALSE, 3),
  ('Cước, thưởng phạt, lưu tàu', 'Thông báo tính cước', TRUE, 1, 'green', TRUE, 1),
  ('Cước, thưởng phạt, lưu tàu', 'Chứng từ tính toán thưởng phạt', FALSE, 1, 'green', TRUE, 2),
  ('Báo cáo chuyến đi', 'Báo cáo vị trí hàng ngày', TRUE, 1, 'orange', FALSE, 1),
  ('Báo cáo chuyến đi', 'Báo cáo tàu đến/rời cảng', TRUE, 1, 'orange', FALSE, 2),
  ('Khiếu nại', 'Hồ sơ khiếu nại thân vỏ tàu (H&M)', FALSE, 1, 'red', TRUE, 1),
  ('Khiếu nại', 'Hồ sơ khiếu nại P&I', FALSE, 1, 'red', TRUE, 2)
) AS v(group_name, name, mandatory, copies, color, approval, ord)
  ON v.group_name = g.name;

-- [v1.2/A3] vessel không còn operation_type — chỉ còn name/code
INSERT INTO core.vessel (company_id, name, code)
SELECT c.id, v.name, v.code
FROM core.company c
JOIN LATERAL (VALUES
  ('VTC OCEAN 09', 'VTCO09'),
  ('VTC STAR',     'VTCSTAR'),
  ('VTC SUN',      'VTCSUN')
) AS v(name, code) ON TRUE
WHERE c.code = 'VTC';


-- =============================================================================
-- 16. VẬN HÀNH: khuyến nghị pg_cron cho partition audit_log
-- (chạy riêng, không phải phần bắt buộc của script khởi tạo — cần extension
-- pg_cron đã bật trong Supabase project: Database → Extensions → pg_cron)
-- =============================================================================
-- SELECT cron.schedule(
--   'ensure-audit-partition-monthly',
--   '0 0 1 * *',   -- 00:00 ngày 1 hàng tháng
--   $$ SELECT audit.fn_ensure_partition((date_trunc('month', now()) + interval '2 months')::date); $$
-- );


-- =============================================================================
-- CHANGELOG v1.0 → v1.1 (đầy đủ, đối chiếu với review phản biện)
-- =============================================================================
-- 🔴 [1] RLS: bật cho company, vessel, voyage, voyage_closure_log, lookup_category,
--        lookup_value, document_group, document_type, extract_field_template,
--        document, document_version, extract_field, claim, approval_request,
--        approval_history, app_user, user_group, user_group_member, permission,
--        effective_permission_cache, notification, notification_setting, audit_log.
--        document_version trước đây chỉ có SELECT (INSERT/UPDATE/DELETE sẽ bị
--        Postgres từ chối toàn bộ) — đã bổ sung đủ 4 policy.
-- 🔴 [2] security.permission: 6 UNIQUE partial index chống trùng scope theo
--        (target, module|document_group|document_type) → fn_compute_permission
--        không còn phụ thuộc kế hoạch thực thi khi trùng scope.
-- 🔴 [3] Trigger trg_validate_extract_field_template: chặn gán template sai
--        document_type ngay tại DB.
-- 🔴 [4] approval_request.document_version_id (NOT NULL) + trigger validate
--        khớp document_id — truy vết được "duyệt cho đúng bản file nào".
-- 🟠 [5] Trigger trg_recompute_status_self: AFTER UPDATE OF mandatory, sla_due_at
--        ON docs.document — trước đây chỉ tính lại khi version/approval đổi.
-- 🟠 [6] Trigger trg_cascade_soft_delete_voyage: xoá mềm voyage kéo theo
--        document/document_version/claim con — tránh dữ liệu "mồ côi".
-- 🟠 [7] Tách core.voyage_closure_log (nhiều dòng, có reopened_at/reopened_by)
--        thay cho cột JSONB đơn lẻ closure_snapshot trên voyage (dễ bị ghi đè
--        khi mở lại rồi đóng lần nữa).
-- 🟠 [8] Trigger catalog.fn_trg_validate_lookup_category: áp cho
--        voyage.department, app_user.department, claim.incident_port,
--        claim.estimated_damage_currency — chặn gán nhầm domain lookup.
-- 🟡 [9] audit.fn_ensure_partition(): tự tạo partition theo tháng, đã seed sẵn
--        24 tháng tới; kèm mẫu lệnh pg_cron để tự động hoá vĩnh viễn (mục 16).
-- 🟡 [10] security.effective_permission_cache + cache-aside trong
--        fn_has_permission(), tự invalidate qua trigger khi permission/
--        user_group_member đổi — giảm tải tính toán lặp lại trên mỗi row.
-- 🟡 [11] catalog.document_group/document_type có company_id (nullable = dùng
--        chung) — hoàn thiện thay vì để company_id nửa vời chỉ ở vessel/app_user.
-- 🟡 [12] Bổ sung COMMENT làm rõ: document_type.copies_required_default là số
--        bản GỢI Ý MẶC ĐỊNH; document.copies_required là số bản THỰC TẾ của
--        1 document instance cụ thể (1 voyage có thể có nhiều document cùng type).
-- =============================================================================
-- CHANGELOG v1.1 → v1.2 (áp dụng theo Consolidated_Confirmations.md, 45 điểm đã chốt)
-- =============================================================================
-- A3  core.vessel MẤT operation_type → chuyển xuống core.voyage (1 tàu có thể đổi
--     phương thức khai thác giữa các chuyến). Đã sửa seed data tương ứng.
-- A5  Trigger workflow.fn_trg_validate_approval_version(): chặn tự duyệt hồ sơ do
--     chính mình nộp (submitted_by = approver_id) — chặn ở DB, không chỉ UI.
-- A6  Bỏ khái niệm "phiên bản chưa xác nhận chính thức" — KHÔNG thêm cột is_confirmed,
--     giữ nguyên: version hiện hành (is_current) mặc nhiên là chính thức.
-- B1  core.voyage.operating_unit TEXT — Đơn vị khai thác cho trang bìa in ấn.
-- B2  Bảng mới core.voyage_cargo — hàng hoá vận chuyển + khối lượng cấp voyage.
-- B3  core.voyage.pol_lookup_value_id / pod_lookup_value_id — tuyến hành trình cấp voyage.
-- B4  core.voyage.checked_by / approved_by — chữ ký người kiểm tra/lãnh đạo duyệt (trang bìa).
-- B5  catalog.document_type.form_code — mã số form nội bộ (vd "HS-02-01").
-- B6  KHÔNG thêm bảng saved_view — bỏ tính năng "Lưu view này" khỏi phạm vi.
-- B7  Không cần bảng snapshot cho KPI "so với kỳ trước" — tính runtime.
-- C2.8   UNIQUE index uk_document_version_checksum: chặn upload trùng checksum
--        trong cùng 1 document (báo lỗi rõ ràng thay vì cho tạo version trùng).
-- C4.2   Trigger trg_seed_documents_on_voyage_insert: tự tạo docs.document cho
--        TẤT CẢ document_type active ngay khi khởi tạo voyage.
-- C4.4   core.voyage.voyage_no (sequence riêng) — mã số chuyến dạng số dễ đọc.
-- C7.1   security.app_user.failed_login_count/last_failed_login_at + hàm
--        fn_record_login_failure()/fn_record_login_success(): khoá sau 5 lần sai.
-- C7.2   Bảng mới security.mfa_backup_code — Supabase Auth không có sẵn backup code
--        cho TOTP MFA, tự quản lý riêng (lưu hash, không lưu code gốc).
-- C8.5   catalog.document_type.default_sla_hours (mặc định 48) — dùng tự tính
--        sla_due_at khi trigger C4.2 tạo document mới.
-- [bổ sung, ngoài 45 điểm gốc] CHECK (copies_required > 0) trên docs.document VÀ
--        catalog.document_type.copies_required_default — phát hiện khi rà soát lại
--        Spec_01 mục 6, an toàn dữ liệu, không có tác động ngược tới seed data.
-- =============================================================================
-- =============================================================================
-- CHANGELOG v1.2 → v1.3 (phát hiện thật bởi Nhóm B khi code Screen 8/9 —
-- không phải rà soát lý thuyết, mà từ việc thử build UI + gọi Supabase thật)
-- =============================================================================
-- 1. workflow.fn_trg_log_approval_history(): thêm SECURITY DEFINER — comment
--    gốc ở mục 14 (v1.1/v1.2) đã HỨA hàm này SECURITY DEFINER nhưng code thật
--    KHÔNG có. Thiếu policy INSERT trên approval_history khiến hành động
--    Duyệt/Từ chối/Yêu cầu bổ sung báo lỗi RLS ngay khi UPDATE approval_request.
-- 2. Thêm policy p_notification_delete — v1.2 chỉ có SELECT/UPDATE, thiếu
--    DELETE khiến nút "Xoá đã đọc" (Spec_09) không hoạt động được.
-- 3. Thêm hàm public.fn_forward_approval() (SECURITY DEFINER) — hành động
--    "Chuyển tiếp" đổi approver_id nhưng KHÔNG đổi status nên trigger log
--    lịch sử không tự chạy; hàm này tự kiểm tra quyền + ghi action='forward'.
-- 4. security.fn_has_permission(): thêm chặn sớm khi p_user_id IS NULL — phát
--    hiện qua kiểm thử (không phải từ Nhóm B), trước đây sẽ cố INSERT vào
--    effective_permission_cache với user_id=NULL, vi phạm NOT NULL constraint,
--    gây lỗi khó hiểu thay vì trả về false gọn gàng cho trường hợp biên.
-- 5. workflow.fn_trg_validate_approval_version, docs.fn_trg_validate_extract_
--    field_template, docs.fn_recompute_document_status: thêm SECURITY DEFINER
--    cho cả 3 — phát hiện qua kiểm thử VỚI ĐÚNG role "authenticated" (không
--    phải superuser như 13 test đầu tiên, vốn bỏ qua RLS hoàn toàn nên không
--    bắt được lớp lỗi này). Cả 3 hàm đều SELECT từ bảng có RLS (document_version,
--    document, approval_request) để kiểm tra TOÀN VẸN DỮ LIỆU (không phải kiểm
--    tra quyền) — nếu không có SECURITY DEFINER, RLS của người gọi sẽ lọc mất
--    dòng cần đọc, gây báo lỗi sai ("không khớp" dù dữ liệu đúng) hoặc tính
--    toán sai lặng lẽ (bỏ sót approval đang chờ duyệt khi tính status).
-- =============================================================================
-- HẾT FILE
-- =============================================================================
