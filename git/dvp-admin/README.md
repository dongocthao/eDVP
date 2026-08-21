# DVP — Module Quản trị hệ thống & Xác thực

Trang `/admin` (sidebar 5 mục — cả 5 đã code đầy đủ) + màn hình `/login`
(6 sub-view) + `/dashboard` placeholder (thuộc nhóm khác, chỉ để test luồng
đăng nhập end-to-end).

| Route | Trạng thái |
|---|---|
| `/admin/users` | ✅ Đầy đủ |
| `/admin/groups` | ✅ Đầy đủ |
| `/admin/permissions` | ✅ Đầy đủ (ma trận phân quyền, autosave) |
| `/admin/document-catalog` | ✅ Đầy đủ (split-view group/type) |
| `/admin/lookups` | ✅ Đầy đủ (split-view category/value + nhập CSV/Excel) |
| `/login` | ✅ Đầy đủ (6 sub-view) |
| `/dashboard` | Placeholder — Screen 5 thuộc nhóm code khác |

## Chạy thử

```bash
npm install
cp .env.example .env   # điền VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY thật
npm run dev
```

## ⚠️ Việc BẮT BUỘC phải làm trước khi dùng thật: Edge Functions

Client (`anon key`) không có quyền gọi `supabase.auth.admin.*` hay đọc/ghi các
bảng không có RLS policy mở (`security.mfa_backup_code`). Các Edge Function
sau cần deploy với `service_role` key ở phía server:

| Edge Function | Gọi khi nào | Việc cần làm |
|---|---|---|
| `admin-invite-user` | Screen 6 › Thêm người dùng | `inviteUserByEmail()` → insert `app_user` → insert `user_group_member` |
| `admin-reset-password` | Screen 6 › Reset mật khẩu | Gọi Auth Admin API gửi email reset |
| `admin-set-user-lock` | Screen 6 › Khoá/Mở khoá/Xoá | `updateUserById(userId, {ban_duration})` — đồng bộ với cờ DB đã set sẵn ở client |
| `auth-record-login-failure` | Login sai mật khẩu (`/login`) | Tra `email` → `user_id` (cần service_role vì client chưa có session) → gọi `security.fn_record_login_failure(user_id)` → trả `{locked}` |
| `auth-verify-backup-code` | Login › "Dùng mã dự phòng" (`/login`, lv-mfa) | Hash code nhập vào, so khớp `security.mfa_backup_code.code_hash` chưa `used_at`, set `used_at` nếu khớp |

Nếu các Edge Function trên chưa deploy:
- Users/Permissions vẫn dùng được nhưng khoá tài khoản sẽ hiện toast lỗi rõ
  ràng thay vì âm thầm chỉ khoá UI (chủ đích, xem A4).
- Đăng nhập sai sẽ KHÔNG tự khoá sau 5 lần (bị bỏ qua lặng lẽ, xem TODO trong
  `src/hooks/useAuthFlows.ts::recordLoginFailure`) — không chặn luồng đăng
  nhập bình thường.
- "Dùng mã dự phòng" sẽ báo lỗi rõ ràng thay vì false-positive.

`fn_record_login_success` KHÔNG cần Edge Function — gọi RPC trực tiếp từ
client vì hàm này `SECURITY DEFINER` và người dùng đã có session hợp lệ tại
thời điểm gọi.

## Quyết định nghiệp vụ đã áp dụng

**Screen 6 — Quản trị hệ thống** (đối chiếu `Consolidated_Confirmations.md` / `Spec_06`):
- User thuộc nhiều nhóm (N-N) → hiển thị TẤT CẢ dạng chip nhỏ.
- Tạo user dùng `inviteUserByEmail()`, không dùng `createUser()` + mật khẩu ngẫu nhiên.
- Khoá tài khoản bắt buộc đồng bộ Supabase Auth Admin API thật.
- Xoá user/nhóm tài liệu/loại chứng từ = soft-delete, không xoá cứng (tránh vỡ FK).
- Ma trận phân quyền: mỗi (target, scope) tối đa 1 dòng (DB UNIQUE partial
  index) — insert trùng bắt lỗi `23505` và báo "Đã có quyền cho mục này rồi".
- Autosave toàn bộ checkbox trong ma trận phân quyền, debounce ~300ms, không
  có nút "Lưu" riêng.
- Sửa tên `document_type` CHỈ đúng ở `/admin/document-catalog` — Screen 2 (Chi
  tiết chứng từ, thuộc nhóm khác) phải readonly field này.
- Nhập hàng loạt `lookup_value`: lọc trùng (trong file + với DB) ở client
  trước khi ghi, preview rõ trạng thái từng dòng trước khi xác nhận.

**Screen 7 — Đăng nhập** (đối chiếu `Spec_07`):
- Sau `signInWithPassword`/`verifyOtp` thành công → kiểm tra
  `security.app_user.requires_mfa` + `status`; `locked` thì `signOut()` ngay
  và báo lỗi; `requires_mfa=true` thì bắt buộc qua `lv-mfa` trước khi vào
  `/dashboard`.
- Quên mật khẩu chỉ hiện banner thành công, KHÔNG tự chuyển sang `lv-reset`
  (màn đó chỉ vào được qua link thật trong email, bắt sự kiện
  `PASSWORD_RECOVERY` từ `onAuthStateChange`).
- Mật khẩu mới: tối thiểu 8 ký tự + 1 hoa + 1 số (không bắt buộc ký tự đặc biệt).
- Backup code MFA: có UI đầy đủ, verify thật cần Edge Function (xem bảng trên).

## Cấu trúc thư mục

Theo đúng quy ước dùng chung giữa 3 nhóm code song song — xem comment đầu mỗi
file trong `src/components/shared/` cho API cố định của `StatusBadge`,
`KpiCard`, `DataTable`.

`xlsx` và `papaparse` được lazy-load (dynamic `import()`) chỉ khi mở dialog
"Nhập từ CSV/Excel" — không làm phình bundle chính.

