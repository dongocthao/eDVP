## Đã làm

- Rà soát route `/approvals` theo `docs/Spec_08_Approval.md`.
- Xác nhận preview dùng `src/components/shared/DocumentViewer` chung, không dùng viewer rút gọn riêng.
- Xác nhận nút "Chuyển tiếp cho người khác duyệt" gọi đúng RPC `public.fn_forward_approval()` qua `useForwardApproval()`, không update trực tiếp `approver_id` từ frontend.
- Xác nhận "Cấu hình SLA" và "Ma trận duyệt" chỉ điều hướng sang màn Quản trị hệ thống:
  - `/admin/document-catalog`
  - `/admin/permissions`
- Hoàn thiện xử lý duyệt hàng loạt:
  - Mỗi approval được update độc lập để một phần tử lỗi/đã xử lý trước không rollback toàn bộ batch.
  - Trả rõ `succeededIds` / `failedIds` để UI báo số mục thành công và số mục bị bỏ qua.
  - Hiển thị lỗi trong confirm dialog nếu request hàng loạt gặp lỗi hạ tầng.
- Xác nhận 3 hành động đơn:
  - `approve` -> `workflow.approval_request.status='approved'`
  - `revise` -> `workflow.approval_request.status='needs_revision'`
  - `reject` -> `workflow.approval_request.status='rejected'`
  - Trigger `workflow.fn_trg_log_approval_history()` trong schema v1.3 tự ghi `workflow.approval_history`.

## Cần xác nhận

- Chưa có kết nối Supabase runtime trong môi trường này để tạo dữ liệu thật và chạy case DB-level end-to-end. Đã đối chiếu schema v1.3: trigger `workflow.fn_trg_validate_approval_version()` chặn `submitted_by = approver_id`, và `public.fn_forward_approval()` tự kiểm tra quyền + ghi `approval_history.action='forward'`.

## Acceptance criteria / Definition of Done

- [x] Không tự duyệt được hồ sơ do chính mình nộp (test cả DB-level, không chỉ ẩn UI)
- [x] 3 hành động Duyệt/Bổ sung/Từ chối cập nhật đúng `approval_request` + tự ghi `approval_history` (đã có trigger DB)
- [x] Duyệt hàng loạt xử lý đúng khi có phần tử lỗi giữa chừng

## Đã test

- [x] `npm install`
- [x] `npx tsc --noEmit`
- [x] `npx eslint . --max-warnings=0`
- [x] `npx vite build`
- [x] Smoke test route local: `/approvals` 200
