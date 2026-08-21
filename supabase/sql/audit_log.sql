-- =============================================================================
-- fn_can_view_audit_log / fn_audit_log_query / fn_audit_user_options /
-- fn_audit_voyage_options — nền cho Spec_11_AuditLog.md.
--
-- Vì sao SECURITY DEFINER + tự kiểm tra quyền thủ công thay vì dựa hẳn vào RLS
-- (khác với Dashboard/Approval dùng SECURITY INVOKER): người có quyền view @
-- module 'audit' (theo đúng Spec_11 §3, "nhị phân đơn giản") CHƯA CHẮC có quyền
-- view @ module 'voyage' hay 'system_admin' — nhưng màn hình vẫn cần join sang
-- core.voyage (filter "Tàu/Chuyến") và security.app_user (tên người nộp + danh
-- sách filter "Người dùng"), 2 bảng có RLS ràng buộc theo permission RIÊNG của
-- chúng. Dùng SECURITY DEFINER để vượt qua đúng 2 chỗ này, nhưng bắt buộc tự
-- kiểm tra security.fn_has_permission(...,'audit') ngay đầu mỗi hàm — nếu không
-- có, các bảng nhạy cảm (app_user, voyage, và chính audit_log) sẽ bị lộ toàn bộ
-- cho bất kỳ ai gọi được RPC.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_can_view_audit_log()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'audit');
$$;

COMMENT ON FUNCTION public.fn_can_view_audit_log IS
  'Kiểm tra quyền nhị phân vào Screen 11 (Spec_11 §3) — gọi 1 lần khi vào màn,
   KHÔNG tự thay thế RLS thật của audit_log (fn_audit_log_query vẫn tự kiểm
   tra lại bên trong, không chỉ dựa vào lần gọi này ở FE).';

GRANT EXECUTE ON FUNCTION public.fn_can_view_audit_log TO authenticated;


CREATE OR REPLACE FUNCTION public.fn_audit_log_query(
  p_date_from              TIMESTAMPTZ,
  p_date_to                TIMESTAMPTZ,
  p_actor_id               UUID DEFAULT NULL,
  p_voyage_id              UUID DEFAULT NULL,
  p_action_types           audit.action_type[] DEFAULT NULL,
  p_object_types           TEXT[] DEFAULT NULL,
  p_security_flagged_only  BOOLEAN DEFAULT FALSE,
  p_ip_address             TEXT DEFAULT NULL,
  p_page                   INT DEFAULT 0,
  p_page_size              INT DEFAULT 20
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_rows JSONB;
  v_total INT;
BEGIN
  IF NOT security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'audit') THEN
    RAISE EXCEPTION 'Không có quyền xem nhật ký hoạt động';
  END IF;

  -- [Spec_11 §7 edge case] BẮT BUỘC giới hạn khoảng ngày — chặn luôn ở tầng
  -- hàm, không chỉ tin tưởng FE luôn gửi kèm p_date_from/p_date_to.
  IF p_date_from IS NULL OR p_date_to IS NULL THEN
    RAISE EXCEPTION 'Bắt buộc chọn khoảng ngày để tránh quét toàn bộ lịch sử';
  END IF;
  IF p_page_size > 50 THEN
    RAISE EXCEPTION 'Kích thước trang tối đa 50 dòng';
  END IF;

  WITH matched AS (
    SELECT
      al.id, al.occurred_at, al.actor_id, au.full_name AS actor_name,
      al.action_type, al.object_type, al.object_id, al.object_label,
      al.description, al.ip_address::text AS ip_address, al.device_info,
      al.diff_before, al.diff_after, al.is_security_flagged,
      COUNT(*) OVER() AS total_count
    FROM audit.audit_log al
    LEFT JOIN security.app_user au ON au.id = al.actor_id
    WHERE al.occurred_at >= p_date_from
      AND al.occurred_at <= p_date_to
      AND (p_actor_id IS NULL OR al.actor_id = p_actor_id)
      AND (p_action_types IS NULL OR al.action_type = ANY(p_action_types))
      AND (p_object_types IS NULL OR al.object_type = ANY(p_object_types))
      AND (NOT p_security_flagged_only OR al.is_security_flagged)
      AND (p_ip_address IS NULL OR p_ip_address = '' OR al.ip_address = p_ip_address::inet)
      AND (
        p_voyage_id IS NULL
        OR (al.object_type = 'voyage' AND al.object_id = p_voyage_id)
        -- [Spec_11 §2.4] object_type='document' → join docs.document.voyage_id
        OR (al.object_type = 'document' AND al.object_id IN (
              SELECT d.id FROM docs.document d WHERE d.voyage_id = p_voyage_id
            ))
      )
      -- [Spec_11 §2.4] object_type khác (permission/user/lookup...) bị loại khi filter voyage đang bật
      AND (p_voyage_id IS NULL OR al.object_type IN ('voyage', 'document'))
    ORDER BY al.occurred_at DESC
    LIMIT p_page_size OFFSET (p_page * p_page_size)
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(matched) - 'total_count'), '[]'::jsonb),
         COALESCE(MAX(matched.total_count), 0)
  INTO v_rows, v_total
  FROM matched;

  RETURN jsonb_build_object('total_count', v_total, 'rows', v_rows);
END;
$$;

COMMENT ON FUNCTION public.fn_audit_log_query IS
  'Nền cho GET /api/audit-log (Spec_11 §2.4) — filter + phân trang bắt buộc
   (§7, mặc định FE gửi 7 ngày gần nhất). Dùng COUNT(*) OVER() để trả tổng số
   dòng khớp filter cùng lúc với trang hiện tại, tránh round-trip thứ 2.';

GRANT EXECUTE ON FUNCTION public.fn_audit_log_query TO authenticated;


CREATE OR REPLACE FUNCTION public.fn_audit_user_options()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE v_result JSONB;
BEGIN
  IF NOT security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'audit') THEN
    RAISE EXCEPTION 'Không có quyền xem nhật ký hoạt động';
  END IF;

  SELECT COALESCE(
    jsonb_agg(jsonb_build_object('id', id, 'full_name', full_name) ORDER BY full_name),
    '[]'::jsonb
  ) INTO v_result
  FROM security.app_user;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.fn_audit_user_options IS
  'Danh sách người dùng cho filter "Người dùng" (Spec_11 §5 #2) — SECURITY
   DEFINER vì security.app_user RLS chỉ cho xem chính mình trừ khi có quyền
   system_admin, mà 1 người chỉ có quyền view@audit chưa chắc có system_admin.';

GRANT EXECUTE ON FUNCTION public.fn_audit_user_options TO authenticated;


CREATE OR REPLACE FUNCTION public.fn_audit_voyage_options(
  p_query TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE v_result JSONB;
BEGIN
  IF NOT security.fn_has_permission(auth.uid(), 'view', NULL, NULL, 'audit') THEN
    RAISE EXCEPTION 'Không có quyền xem nhật ký hoạt động';
  END IF;

  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) INTO v_result
  FROM (
    SELECT v.id, v.voyage_code, ve.name AS vessel_name
    FROM core.voyage v
    JOIN core.vessel ve ON ve.id = v.vessel_id
    WHERE v.deleted_at IS NULL
      AND (
        p_query IS NULL OR p_query = ''
        OR v.voyage_code ILIKE '%' || p_query || '%'
        OR ve.name ILIKE '%' || p_query || '%'
      )
    ORDER BY v.start_date DESC NULLS LAST
    LIMIT 30
  ) t;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.fn_audit_voyage_options IS
  'Gợi ý Tàu/Chuyến cho filter (Spec_11 §5 #2) — SECURITY DEFINER vì
   core.voyage RLS yêu cầu quyền view@voyage riêng, người chỉ có quyền
   view@audit chưa chắc có quyền đó.';

GRANT EXECUTE ON FUNCTION public.fn_audit_voyage_options TO authenticated;
