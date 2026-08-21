-- =============================================================================
-- fn_approval_queue / fn_approval_detail / fn_eligible_approvers
-- Nền cho Spec_08_Approval.md §2.3 (GET /api/approvals/queue, chi tiết item,
-- modal "Chuyển tiếp"). Chạy trong Supabase SQL editor sau dashboard_summary.sql.
--
-- Lý do dùng RPC thay vì PostgREST embedding trực tiếp từ FE: các bảng liên
-- quan nằm rải ở nhiều schema (workflow/docs/catalog/core/security) — embedding
-- FK cross-schema qua supabase-js không ổn định, nên gộp join vào 1 hàm SQL,
-- trả JSON phẳng, dễ dùng ở FE và vẫn tôn trọng RLS (SECURITY INVOKER).
-- =============================================================================

-- ---------- 1) Hàng đợi (tab "Chờ tôi duyệt" / "Lịch sử đã xử lý") ----------
CREATE OR REPLACE FUNCTION public.fn_approval_queue(
  p_tab      TEXT DEFAULT 'mine',   -- 'mine' | 'history'
  p_group_id UUID DEFAULT NULL,
  p_priority docs.document_priority DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_result JSONB;
BEGIN
  SELECT COALESCE(jsonb_agg(t ORDER BY t.sort_at DESC), '[]'::jsonb) INTO v_result
  FROM (
    SELECT
      ar.id AS approval_id,
      ar.document_id,
      ar.document_version_id,
      ar.round,
      mr.max_round AS round_total,
      ar.status,
      ar.submitted_at,
      ar.submitted_by,
      su.full_name AS submitted_by_name,
      ar.decided_at,
      ar.comment,
      d.priority,
      d.sla_due_at,
      dt.id AS document_type_id,
      dt.name AS document_type_name,
      dg.id AS document_group_id,
      dg.name AS document_group_name,
      ve.id AS vessel_id,
      ve.name AS vessel_name,
      v.id AS voyage_id,
      v.voyage_code,
      COALESCE(ar.decided_at, ar.submitted_at) AS sort_at
    FROM workflow.approval_request ar
    JOIN docs.document d ON d.id = ar.document_id
    JOIN catalog.document_type dt ON dt.id = d.document_type_id
    JOIN catalog.document_group dg ON dg.id = dt.group_id
    JOIN core.voyage v ON v.id = d.voyage_id
    JOIN core.vessel ve ON ve.id = v.vessel_id
    LEFT JOIN security.app_user su ON su.id = ar.submitted_by
    LEFT JOIN LATERAL (
      SELECT MAX(ar2.round) AS max_round
      FROM workflow.approval_request ar2
      WHERE ar2.document_id = ar.document_id
    ) mr ON TRUE
    WHERE ar.approver_id = auth.uid()
      AND (
        (p_tab = 'mine' AND ar.status = 'pending')
        OR (p_tab = 'history' AND ar.status != 'pending')
      )
      AND (p_group_id IS NULL OR dg.id = p_group_id)
      AND (p_priority IS NULL OR d.priority = p_priority)
  ) t;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.fn_approval_queue IS
  'Nền cho GET /api/approvals/queue?tab=mine|history (Spec_08 §2.3). SECURITY
   INVOKER — RLS p_approval_request_select vẫn là lớp lọc thật; điều kiện
   approver_id = auth.uid() ở đây chỉ để khớp đúng ngữ nghĩa "hàng đợi của tôi".';

GRANT EXECUTE ON FUNCTION public.fn_approval_queue TO authenticated;


-- ---------- 2) Chi tiết 1 item (preview + claim panel nếu có) ----------
CREATE OR REPLACE FUNCTION public.fn_approval_detail(
  p_approval_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_document_id UUID;
  v_result JSONB;
BEGIN
  SELECT document_id INTO v_document_id FROM workflow.approval_request WHERE id = p_approval_id;
  IF v_document_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'approval_id', ar.id,
    'document_id', ar.document_id,
    'document_version_id', ar.document_version_id,
    'round', ar.round,
    'round_total', mr.max_round,
    'status', ar.status,
    'submitted_at', ar.submitted_at,
    'submitted_by', ar.submitted_by,
    'submitted_by_name', su.full_name,
    'decided_at', ar.decided_at,
    'comment', ar.comment,
    'priority', d.priority,
    'sla_due_at', d.sla_due_at,
    'document_type_id', dt.id,
    'document_type_name', dt.name,
    'document_group_id', dg.id,
    'document_group_name', dg.name,
    'vessel_id', ve.id,
    'vessel_name', ve.name,
    'voyage_id', v.id,
    'voyage_code', v.voyage_code,
    'document_version', (
      SELECT jsonb_build_object(
        'id', dv.id,
        'file_name', dv.file_name,
        'mime_type', dv.mime_type,
        'storage_provider', dv.storage_provider,
        'external_web_view_link', dv.external_web_view_link,
        'storage_key', dv.storage_key,
        'file_size_bytes', dv.file_size_bytes
      )
      FROM docs.document_version dv
      WHERE dv.id = ar.document_version_id
    ),
    'extract_fields', (
      SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', ef.id,
        'label', COALESCE(t.label, ef.custom_label),
        'value', ef.value,
        'display_order', ef.display_order
      ) ORDER BY ef.display_order), '[]'::jsonb)
      FROM docs.extract_field ef
      LEFT JOIN catalog.extract_field_template t ON t.id = ef.template_id
      WHERE ef.document_id = ar.document_id
    ),
    'claim', (
      SELECT jsonb_build_object(
        'claim_type', c.claim_type,
        'status', c.status,
        'incident_type', c.incident_type,
        'incident_date', c.incident_date,
        'estimated_damage_amount', c.estimated_damage_amount,
        'estimated_damage_currency', lv.value,
        'surveyor', c.surveyor
      )
      FROM docs.claim c
      LEFT JOIN catalog.lookup_value lv ON lv.id = c.estimated_damage_currency_lookup_value_id
      WHERE c.document_id = ar.document_id AND c.deleted_at IS NULL
    )
  ) INTO v_result
  FROM workflow.approval_request ar
  JOIN docs.document d ON d.id = ar.document_id
  JOIN catalog.document_type dt ON dt.id = d.document_type_id
  JOIN catalog.document_group dg ON dg.id = dt.group_id
  JOIN core.voyage v ON v.id = d.voyage_id
  JOIN core.vessel ve ON ve.id = v.vessel_id
  LEFT JOIN security.app_user su ON su.id = ar.submitted_by
  LEFT JOIN LATERAL (
    SELECT MAX(ar2.round) AS max_round
    FROM workflow.approval_request ar2
    WHERE ar2.document_id = ar.document_id
  ) mr ON TRUE
  WHERE ar.id = p_approval_id;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.fn_approval_detail IS
  'Chi tiết đầy đủ 1 approval_request cho panel phải Screen 8 (Spec_08 §2.2) —
   document_version cho <DocumentViewer>, extract_field, claim (nếu nhóm Khiếu
   nại). SECURITY INVOKER, RLS p_approval_request_select/p_document_select vẫn
   áp dụng — trả NULL nếu người gọi không có quyền xem.';

GRANT EXECUTE ON FUNCTION public.fn_approval_detail TO authenticated;


-- ---------- 3) Danh sách người đủ quyền approve @ document_type (modal "Chuyển tiếp") ----------
CREATE OR REPLACE FUNCTION public.fn_eligible_approvers(
  p_document_type_id  UUID,
  p_exclude_user_ids   UUID[] DEFAULT '{}'
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_group_id UUID;
  v_result JSONB;
BEGIN
  SELECT group_id INTO v_group_id FROM catalog.document_type WHERE id = p_document_type_id;

  -- Gộp quyền trực tiếp trên user + quyền qua nhóm (inherit_to_children khi
  -- scope là document_group). Đây là danh sách GẦN ĐÚNG theo section 3 của
  -- Spec_08 ("người khác trong cùng nhóm có quyền approve @ document_type") —
  -- không tái hiện đầy đủ độ ưu tiên "quyền trực tiếp > quyền qua nhóm" của
  -- security.fn_compute_permission (vd 1 user có deny trực tiếp vẫn có thể lọt
  -- vào danh sách qua nhánh nhóm) vì mục đích ở đây chỉ là gợi ý người để
  -- chuyển tiếp — quyền thật sự vẫn được RLS/trigger enforce khi họ thao tác.
  SELECT COALESCE(jsonb_agg(DISTINCT jsonb_build_object(
    'user_id', au.id,
    'full_name', au.full_name,
    'email', au.email
  )), '[]'::jsonb) INTO v_result
  FROM (
    SELECT p.user_id
    FROM security.permission p
    WHERE p.target_type = 'user' AND p.is_denied = FALSE AND p.can_approve = TRUE
      AND (p.document_type_id = p_document_type_id
           OR (p.document_group_id = v_group_id AND p.inherit_to_children))

    UNION

    SELECT m.user_id
    FROM security.permission p
    JOIN security.user_group_member m ON m.group_id = p.user_group_id
    WHERE p.target_type = 'user_group' AND p.is_denied = FALSE AND p.can_approve = TRUE
      AND (p.document_type_id = p_document_type_id
           OR (p.document_group_id = v_group_id AND p.inherit_to_children))
  ) eligible
  JOIN security.app_user au ON au.id = eligible.user_id
  WHERE au.status = 'active'
    AND NOT (eligible.user_id = ANY (p_exclude_user_ids));

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.fn_eligible_approvers IS
  'Danh sách người dùng cho modal "Chuyển tiếp cho người khác duyệt" (Spec_08
   §5 #8) — người có quyền approve @ document_type_id (trực tiếp hoặc qua nhóm
   document_group với inherit_to_children).';

GRANT EXECUTE ON FUNCTION public.fn_eligible_approvers TO authenticated;
