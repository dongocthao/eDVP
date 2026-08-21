# Task 0 — Tích hợp 3 bộ mã nguồn thành 1 project thống nhất

## Đã làm
- Dựng 1 project Vite + React duy nhất tại root repo (`src/`, `package.json`, `vite.config.ts`, `tailwind.config.ts`).
- Gộp pages/routes của 3 nhóm vào router duy nhất trong `src/App.tsx`.
- Bỏ route sai `/approval`, dùng route thật `/approvals`; sửa link đóng chuyến trỏ về `/approvals`.
- Gộp dependencies 3 nhóm, lấy version cao hơn khi lệch nhỏ; ESLint thống nhất version 9 với flat config.
- Cập nhật GitHub Actions chạy CI ở root project thay vì 3 thư mục `git/dvp-*`.
- Xoá thư mục `incoming/` sau khi đã chuyển toàn bộ nội dung cần thiết vào root.

## Quyết định audit component dùng chung
- `StatusBadge`: dùng bản Nhóm A nghiệp vụ (nguồn thực tế `incoming/group-c/src/components/shared/StatusBadge.tsx`) vì khớp mapping 5 status và có fallback neutral cho status lạ.
- `KpiCard`: dùng bản Nhóm A nghiệp vụ (`incoming/group-c`) và mở rộng tương thích thêm `trendIsNegative` cho Dashboard.
- `DataTable`: dùng bản Nhóm A nghiệp vụ (`incoming/group-c`) vì có hỗ trợ group/collapse cho Screen 1; mở rộng tương thích thêm `rowKey` optional và `isLoading`.
- `DocumentViewer`: dùng bản đầy đủ Nhóm A nghiệp vụ (`incoming/group-c/src/components/shared/DocumentViewer.tsx`); xoá bản rút gọn của Nhóm B trong approvals và sửa `ApprovalDetailPanel` import sang shared viewer.

## Cần xác nhận
- Tên thư mục nguồn thực tế không khớp nhãn nghiệp vụ trong docs: `incoming/group-c` là Documents/Nhóm A, `incoming/group-b` là Operations/Nhóm B, `incoming/group-a` là Admin/Auth/Nhóm C. Đã gộp theo nội dung mã thật.
- `docs/DVP_Database_Schema_v1.3.sql` đã có phần `fn_forward_approval` và `p_notification_delete`, nhưng không thấy các RPC helper như `fn_notification_counts`, `fn_dashboard_summary`, `fn_audit_log_query` trong schema v1.3; các file này vẫn nằm ở `supabase/sql/`. Không sửa schema gốc trong Task 0.
- Route `/vessels/:vesselId/voyages` vẫn giữ placeholder để không vỡ điều hướng từ Dashboard; màn này nằm ngoài 11 spec gốc.

## Đã test
- `npm install` — pass, có audit warning dependency hiện có.
- `npx tsc --noEmit` — pass.
- `npx eslint . --max-warnings=0` — pass.
- `npx vite build` — pass, có cảnh báo chunk lớn do bundle hợp nhất và `xlsx`.
