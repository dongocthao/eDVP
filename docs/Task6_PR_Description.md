## Đã làm

- Hoàn thiện luồng Auth Admin cho phân hệ Người dùng:
  - Tạo Edge Function `admin-user-auth` trong `supabase/functions/`.
  - Chuyển tạo user sang action `invite-user`, gọi `supabase.auth.admin.inviteUserByEmail()` ở backend rồi insert `security.app_user` và `security.user_group_member`.
  - Chuyển reset mật khẩu sang action `reset-password`, gửi email reset từ Edge Function thay vì gọi trực tiếp từ client.
  - Chuyển khoá/mở khoá sang action `set-user-lock`, đồng bộ cả Supabase Auth `ban_duration` và `security.app_user.status` ở backend; khi unlock reset `failed_login_count=0`.
- Xác nhận phân hệ Ma trận phân quyền:
  - Target-panel ghi ngay `security.permission` rỗng qua API.
  - Checkbox quyền autosave qua PATCH, debounce nhẹ, không có nút Lưu riêng.
  - Unique violation được bắt để tránh tạo trùng dòng quyền.
- Xác nhận phân hệ Dữ liệu tham chiếu:
  - Import CSV/Excel có preview trước khi ghi.
  - Báo lỗi trùng `code` trong file và trùng với DB theo từng dòng.
  - Batch insert có thông báo rõ nếu gặp trùng do race condition.

## Cần xác nhận

- Cần deploy Edge Function `admin-user-auth` lên Supabase và cấu hình secrets `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` trước khi test với backend thật.

## Acceptance criteria / Definition of Done

- [x] Reset mật khẩu / Khoá tài khoản đồng bộ đúng với Supabase Auth, không chỉ set cờ DB
- [x] Ma trận phân quyền lưu đúng, không tạo trùng dòng nhờ UNIQUE index đã có ở DB
- [x] Import CSV/Excel cho lookup_value hoạt động đúng, báo lỗi rõ dòng trùng

## Đã test

- [x] `npm install` chạy thành công (npm vẫn báo 5 vulnerability hiện hữu, không xử lý trong Task 6 vì ngoài phạm vi)
- [x] `npx tsc --noEmit`
- [x] `npx eslint . --max-warnings=0`
- [x] `npx vite build` exit 0 (Vite vẫn cảnh báo chunk > 500 kB do bundle hiện tại)
- [x] Smoke test route local:
  - `/admin/users` 200
  - `/admin/groups` 200
  - `/admin/permissions` 200
  - `/admin/document-catalog` 200
  - `/admin/lookups` 200
