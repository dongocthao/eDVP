# Task 11 — Hoàn thiện màn hình Nhật ký hoạt động

## Đã làm

- Rà soát route `/admin/audit-log` theo `docs/Spec_11_AuditLog.md`.
- Xác nhận bộ lọc ngày mặc định là 7 ngày gần nhất, không query toàn bộ lịch sử.
- Xác nhận truy vấn audit log dùng RPC `fn_audit_log_query` với `p_page` và `p_page_size = 20`; SQL function có `LIMIT/OFFSET` và chặn page size > 50.
- Bổ sung cột "IP / Thiết bị" vào bảng chính theo data contract mục 2.2.
- Dùng trạng thái selected row của `DataTable` để dòng được click hiển thị rõ trong lúc panel chi tiết cập nhật.
- Xác nhận diff box chỉ render khi `diff_before` hoặc `diff_after` khác `NULL`.

## Cần xác nhận

- Không có.

## Acceptance criteria / Definition of Done

- [x] Filter theo khoảng ngày mặc định giới hạn hợp lý (không query toàn bộ lịch sử)
- [x] Diff box chỉ hiện khi thực sự có dữ liệu thay đổi
- [x] Phân trang hoạt động đúng với bảng đã partition

## Đã test

- [x] `npm install` — pass (npm vẫn báo 5 vulnerabilities có sẵn)
- [x] `npx tsc --noEmit` — pass
- [x] `npx eslint . --max-warnings=0` — pass
- [x] `npx vite build` — pass (Vite vẫn cảnh báo chunk > 500 kB có sẵn)
