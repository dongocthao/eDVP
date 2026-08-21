-- =============================================================================
-- fn_notification_counts — số lượng cho sidebar trái Screen 9 (Spec_09 §2.1)
-- + PATCH phát hiện khi code Screen 9 — CẦN THẢO XÁC NHẬN
-- =============================================================================
-- Vấn đề: notify.notification bật RLS (mục 14 schema v1.2) nhưng chỉ có policy
-- SELECT + UPDATE (p_notification_select, p_notification_update) — KHÔNG có
-- policy DELETE. Nút "Xoá đã đọc" (Spec_09 §5 #4, DELETE /api/notifications/read)
-- cần xoá các dòng is_read=true của chính user đó; với role authenticated qua
-- PostgREST, thao tác DELETE sẽ bị RLS chặn hoàn toàn nếu không có policy này.
-- Fix: thêm 1 policy DELETE cùng điều kiện với SELECT/UPDATE (user_id =
-- auth.uid()) — khớp đúng pattern đã dùng cho các bảng khác trong schema,
-- không cần SECURITY DEFINER vì không có gì nhạy cảm hơn UPDATE đã cho phép.
-- =============================================================================

CREATE POLICY p_notification_delete ON notify.notification
  FOR DELETE USING (user_id = auth.uid());

COMMENT ON POLICY p_notification_delete ON notify.notification IS
  '[PATCH Screen 9] Thiếu ở schema v1.2 — cần cho nút "Xoá đã đọc" (Spec_09 §5 #4).
   User chỉ xoá được thông báo của chính mình, cùng điều kiện với SELECT/UPDATE.';


CREATE OR REPLACE FUNCTION public.fn_notification_counts()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_total INT;
  v_unread INT;
  v_by_type JSONB;
BEGIN
  SELECT COUNT(*), COUNT(*) FILTER (WHERE NOT is_read)
  INTO v_total, v_unread
  FROM notify.notification
  WHERE user_id = auth.uid();

  SELECT COALESCE(
    jsonb_object_agg(t.type, jsonb_build_object('total', t.total, 'unread', t.unread)),
    '{}'::jsonb
  ) INTO v_by_type
  FROM (
    SELECT type, COUNT(*) AS total, COUNT(*) FILTER (WHERE NOT is_read) AS unread
    FROM notify.notification
    WHERE user_id = auth.uid()
    GROUP BY type
  ) t;

  RETURN jsonb_build_object('total', v_total, 'unread', v_unread, 'by_type', v_by_type);
END;
$$;

COMMENT ON FUNCTION public.fn_notification_counts IS
  'Số lượng total/unread theo từng notification.type — nền cho badge số trên
   sidebar trái Screen 9. SECURITY INVOKER, RLS p_notification_select vẫn là
   lớp lọc chính (WHERE user_id = auth.uid() ở đây chỉ để rõ ý).';

GRANT EXECUTE ON FUNCTION public.fn_notification_counts TO authenticated;
