## Đã làm

- Hoàn thiện luồng khoá tài khoản sau đăng nhập sai:
  - Tạo Edge Function `auth-record-login-failure` trong `supabase/functions/`.
  - Khi `signInWithPassword` thất bại, client gọi Edge Function để tra user theo email bằng `service_role`, gọi `security.fn_record_login_failure(user_id)`, và nếu DB trả `locked=true` thì đồng bộ khoá thật Supabase Auth bằng `auth.admin.updateUserById(..., { ban_duration: "876000h" })`.
- Hoàn thiện luồng đăng nhập thành công:
  - Sau password/OTP xác thực thành công, vẫn kiểm tra `security.app_user.status` và `requires_mfa`.
  - Nếu `status='locked'`, sign out ngay và chặn vào hệ thống.
  - Nếu `requires_mfa=true`, chuyển sang `lv-mfa` và chỉ vào `/dashboard` sau khi TOTP verify thành công.
  - Nếu không cần MFA, điều hướng thẳng `/dashboard`.
  - Gọi `security.fn_record_login_success(user_id)` sau khi primary auth thành công và tài khoản không bị khoá để reset `failed_login_count`.
- Xác nhận 6 sub-view `/login` đang nối Supabase Auth thật:
  - `lv-password`: `signInWithPassword`
  - `lv-otp-request`: `signInWithOtp({ shouldCreateUser: false })`
  - `lv-otp-sent`: `verifyOtp({ type: "email" })`
  - `lv-mfa`: `mfa.challenge()` + `mfa.verify()`
  - `lv-forgot`: `resetPasswordForEmail`
  - `lv-reset`: `updateUser({ password })`

## Cần xác nhận

- Edge Function `auth-record-login-failure` là endpoint pre-login nên không thể dựa vào session người dùng; cần deploy kèm rate limit/CAPTCHA/gateway protection phù hợp để tránh bị gọi trực tiếp nhằm tăng `failed_login_count` theo email.
- Luồng backup code MFA hiện còn phụ thuộc quyết định backend chưa đủ rõ: `security.mfa_backup_code.code_hash` chấp nhận bcrypt hay sha256, và backup code sẽ nâng session/AAL thế nào sau khi khớp. Chưa sửa schema hoặc tự chọn thuật toán trong Task 7.

## Acceptance criteria / Definition of Done

- [x] Toàn bộ luồng nối đúng Supabase Auth thật (không phải demo chuyển view như mockup)
- [x] `requires_mfa` được kiểm tra đúng sau khi password/OTP xác thực thành công
- [x] Khoá tài khoản chặn được đăng nhập thật (không chỉ chặn UI)

## Đã test

- [x] `npm install`
- [x] `npx tsc --noEmit`
- [x] `npx eslint . --max-warnings=0`
- [x] `npx vite build`
- [x] Smoke test route local: `/login` 200
