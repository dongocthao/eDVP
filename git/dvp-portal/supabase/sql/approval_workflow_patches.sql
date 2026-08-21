-- =============================================================================
-- PATCH phát hiện khi code Screen 8 (Phê duyệt) — CẦN THẢO XÁC NHẬN
-- =============================================================================
-- Vấn đề: workflow.approval_history đã bật RLS (mục 14 schema v1.2) nhưng CHỈ
-- có 1 policy SELECT (p_approval_history_select) — không có policy INSERT nào.
-- Trong khi đó, trigger workflow.fn_trg_log_approval_history() (mục 13.3) tự
-- ghi lịch sử khi approval_request đổi status, nhưng hàm này KHÔNG khai báo
-- SECURITY DEFINER → chạy dưới quyền role đang thao tác (authenticated qua
-- PostgREST/supabase-js), nên bị chính RLS trên approval_history chặn INSERT.
-- Hệ quả thực tế: hành động Duyệt/Yêu cầu bổ sung/Không duyệt (Spec_08 §5
-- #4,#6,#7) từ client sẽ báo lỗi "new row violates row-level security policy
-- for table approval_history" ngay khi UPDATE approval_request, dù người dùng
-- có đủ quyền approve. Cùng lý do, hành động "Chuyển tiếp" (§5 #8) không đổi
-- status nên trigger còn không tự chạy để ghi action='forward' như đã chốt.
--
-- Fix tối thiểu, không đổi hành vi nghiệp vụ nào đã chốt:
--  1) Thêm SECURITY DEFINER cho trigger function ghi lịch sử (đã có sẵn logic
--     đúng, chỉ thiếu quyền thực thi) — theo đúng pattern đã dùng ở
--     audit.fn_write / security.fn_record_login_failure trong cùng file schema.
--  2) Thêm hàm public.fn_forward_approval() (SECURITY DEFINER) xử lý riêng cho
--     "Chuyển tiếp" — tự kiểm tra auth.uid() = approver_id hiện tại + status
--     đang 'pending' (thay cho RLS bị bypass bởi SECURITY DEFINER), rồi mới
--     đổi approver_id + ghi approval_history.action='forward'.
-- =============================================================================

ALTER FUNCTION workflow.fn_trg_log_approval_history() SECURITY DEFINER;

COMMENT ON FUNCTION workflow.fn_trg_log_approval_history IS
  '[PATCH Screen 8] Đổi sang SECURITY DEFINER — approval_history không có
   policy INSERT cho role authenticated, trigger cần quyền ghi vượt RLS để
   tự động log approve/reject/request_revision đúng như thiết kế §13.3.';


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
    RAISE EXCEPTION 'Không tìm thấy yêu cầu duyệt %', p_approval_id;
  END IF;

  -- [Spec_08 §3] "Chuyển tiếp": chỉ người đang là approver_id hiện tại mới
  -- forward được — kiểm tra thủ công vì SECURITY DEFINER bỏ qua RLS.
  IF v_current_approver IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Chỉ người đang phụ trách duyệt mới có thể chuyển tiếp cho người khác';
  END IF;

  IF v_status != 'pending' THEN
    RAISE EXCEPTION 'already_processed';
  END IF;

  IF p_new_approver_id = auth.uid() THEN
    RAISE EXCEPTION 'Không thể chuyển tiếp cho chính mình';
  END IF;

  UPDATE workflow.approval_request
    SET approver_id = p_new_approver_id
    WHERE id = p_approval_id;

  INSERT INTO workflow.approval_history(approval_request_id, actor_id, action, comment)
  VALUES (p_approval_id, auth.uid(), 'forward', NULL);

  RETURN jsonb_build_object('ok', true);
END;
$$;

COMMENT ON FUNCTION public.fn_forward_approval IS
  '[Screen 8 §5 #8] Chuyển tiếp cho người khác duyệt — SECURITY DEFINER vì phải
   tự ghi workflow.approval_history.action=''forward'' (không có policy INSERT
   cho client, xem patch phía trên); tự kiểm tra quyền thủ công thay cho RLS.';

GRANT EXECUTE ON FUNCTION public.fn_forward_approval TO authenticated;
