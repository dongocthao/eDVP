# Đặc tả hành vi màn hình: Đăng nhập hệ thống
**Nguồn mockup:** `#win7` (SCREEN 7) | **Đối chiếu:** `DVP_Database_Schema_v1.1.sql`
> Màn hình có **6 sub-view** chuyển bằng `showLoginView()` (đã wired đầy đủ trong mockup cho việc CHUYỂN VIEW, nhưng KHÔNG có validate/gọi API thật). Nên map trực tiếp lên **Supabase Auth** thay vì tự xây cơ chế auth riêng.

## 0. Metadata
| | |
|---|---|
| Route | `/login` |
| Bảng DB | `auth.users` (Supabase Auth), `security.app_user` |
| Ưu tiên | Cao |
| Vai trò | Tất cả (chưa đăng nhập) |

## 1. Mục đích & phạm vi
User story: "Là người dùng, tôi muốn đăng nhập bằng mật khẩu hoặc OTP/Magic Link, và xác thực 2 lớp nếu là Quản trị hệ thống, để truy cập hệ thống an toàn."

## 2. Data contract — map trực tiếp Supabase Auth, KHÔNG tự xây

| Sub-view | Supabase Auth API tương ứng |
|---|---|
| `lv-password` (đăng nhập mật khẩu) | `supabase.auth.signInWithPassword({email, password})` |
| `lv-otp-request` → Magic Link | `supabase.auth.signInWithOtp({email})` (`shouldCreateUser: false`) |
| `lv-otp-request` → OTP 6 số | `supabase.auth.signInWithOtp({email})` cùng API, khác cách gửi (email chứa OTP thay vì link) |
| `lv-otp-sent` (nhập OTP) | `supabase.auth.verifyOtp({email, token, type:'email'})` |
| `lv-mfa` (TOTP bắt buộc cho Admin) | `supabase.auth.mfa.challenge()` + `supabase.auth.mfa.verify()` — Supabase có sẵn MFA TOTP factor, **không tự xây** |
| `lv-forgot` (quên mật khẩu) | `supabase.auth.resetPasswordForEmail(email)` |
| `lv-reset` (đặt mật khẩu mới) | `supabase.auth.updateUser({password})` |

⚠️ **Quyết định kiến trúc quan trọng:** field `requires_mfa` đã có sẵn trong `security.app_user` để đánh dấu tài khoản nào bắt buộc MFA. Logic cần: sau khi `signInWithPassword` thành công, **kiểm tra `security.app_user.requires_mfa`** của user đó — nếu `true`, bắt buộc chuyển sang `lv-mfa` trước khi cấp session đầy đủ; nếu `false`, cho qua thẳng. Đây là logic ứng dụng cần code thêm, Supabase Auth không tự biết field này.

**[ĐÃ CHỐT — schema v1.2]** Cơ chế khoá tài khoản sau đăng nhập sai và backup code MFA đã có sẵn hạ tầng DB:
- `security.app_user.failed_login_count`/`last_failed_login_at` + hàm `security.fn_record_login_failure(user_id)`/`fn_record_login_success(user_id)` — khoá tự động sau **5 lần sai liên tiếp** (không phải 3 như gợi ý trong mockup Screen 11), chỉ Quản trị hệ thống mở lại được (qua Screen 6, xem Spec_06 mục 2.1)
- Bảng `security.mfa_backup_code(user_id, code_hash, used_at)` — Supabase Auth **không có sẵn** backup code cho TOTP MFA nên tự quản lý riêng, lưu hash (bcrypt/sha256), mỗi code dùng 1 lần

## 3. Phân quyền
Không áp dụng (trước khi đăng nhập).

## 4. Sơ đồ trạng thái (khác các màn khác — đây là luồng nhiều bước, không phải state đơn giản)
```
lv-password ──(login OK, requires_mfa=false)──────────────→ vào hệ thống
lv-password ──(login OK, requires_mfa=true)───────────────→ lv-mfa ──(TOTP đúng)──→ vào hệ thống
lv-password ──(sai mật khẩu)──────────────────────────────→ lv-password (hiện lỗi inline)
lv-password ──(quên mật khẩu)─────────────────────────────→ lv-forgot ──→ lv-reset (qua link email, KHÔNG qua "Xem demo" như mockup)
lv-otp-request ──(gửi OTP)────────────────────────────────→ lv-otp-sent ──(nhập đúng OTP)──→ vào hệ thống (hoặc lv-mfa nếu admin)
```

## 5. Bảng hành vi tương tác
| # | Trigger | Điều kiện | Xử lý thật (khác mockup) | Kết quả |
|---|---|---|---|---|
| 1 | Click "Đăng nhập" (lv-password) | — | Gọi `signInWithPassword`; **KHÁC mockup** (mockup chuyển thẳng sang `lv-mfa` không điều kiện) — chỉ chuyển `lv-mfa` nếu `requires_mfa=true`, ngược lại vào thẳng hệ thống | Điều hướng theo kết quả thật, không phải luôn qua MFA |
| 2 | Sai mật khẩu | — | Hiện lỗi inline dưới field, KHÔNG chuyển view | Toast/inline lỗi "Email hoặc mật khẩu không đúng" |
| 3 | Đăng nhập sai liên tiếp | Đủ 5 lần liên tiếp | **[ĐÃ CHỐT]** Sau mỗi lần Supabase Auth báo sai, backend gọi `security.fn_record_login_failure(user_id)` — hàm tự khoá (`status='locked'`) khi chạm mốc 5 lần, trả về `TRUE` để backend biết mà hiện thông báo phù hợp ("Tài khoản đã bị khoá do đăng nhập sai quá 5 lần, liên hệ Quản trị hệ thống"). Đăng nhập đúng gọi `fn_record_login_success()` để reset về 0. Chỉ Quản trị hệ thống mở lại được (Screen 6) | Ghi `audit.action_type='login_failed'` mỗi lần; tới lần 5 tài khoản `locked` |
| 4 | Click "Gửi liên kết/mã đăng nhập" (lv-otp-request) | — | Gọi `signInWithOtp` | Chuyển `lv-otp-sent` |
| 5 | Nhập đủ 6 ô OTP | — | Auto-focus ô kế tiếp khi nhập (giữ hành vi UX chuẩn OTP input); khi đủ 6 số → tự động gọi `verifyOtp` (không cần bấm nút riêng) | Điều hướng theo kết quả |
| 6 | Click "Gửi lại mã" | Sau khi hết đếm ngược 47s | Gọi lại `signInWithOtp` | Reset đếm ngược |
| 7 | Nhập đủ 6 ô TOTP (lv-mfa) | Auto-submit tương tự #5 | Gọi `mfa.verify()` | Vào hệ thống hoặc lỗi "Mã không đúng" |
| 8 | Click "Dùng mã dự phòng (Backup code)" | Còn ≥1 backup code chưa dùng (`used_at IS NULL`) | **[ĐÃ CHỐT]** Xác nhận: Supabase Auth không có sẵn backup code cho TOTP → dùng bảng `security.mfa_backup_code` (schema v1.2). Nhập code → backend hash và so với `code_hash` chưa `used_at`, khớp thì set `used_at=now()` + cấp session, sai thì báo lỗi. Khi bật MFA lần đầu, sinh sẵn 10 backup code 1 lần, hiện cho user lưu lại (chỉ hiện 1 LẦN DUY NHẤT lúc tạo, không xem lại được sau đó) | Vào hệ thống hoặc lỗi "Mã không đúng/đã dùng" |
| 9 | Click "Gửi liên kết đặt lại mật khẩu" (lv-forgot) | — | Gọi `resetPasswordForEmail` | Hiện banner thành công, **KHÔNG** tự chuyển sang `lv-reset` như mockup (mockup có link "Xem demo màn hình đặt mật khẩu mới" chỉ để demo — thực tế `lv-reset` chỉ nên vào được qua link trong email, có token hợp lệ) |
| 10 | Vào `lv-reset` qua link email | Token hợp lệ trong URL | Supabase tự xử lý session tạm từ token | Cho phép nhập mật khẩu mới |
| 11 | Click "Cập nhật mật khẩu" (lv-reset) | 2 field khớp nhau, đủ độ mạnh | Gọi `updateUser({password})` | Điều hướng vào hệ thống hoặc về `lv-password` |

## 6. Validate
| Field | Ràng buộc |
|---|---|
| Email | Định dạng email hợp lệ |
| Mật khẩu mới | **[ĐÃ CHỐT]** Tối thiểu 8 ký tự, bắt buộc có ít nhất 1 chữ hoa + 1 chữ số (không bắt buộc ký tự đặc biệt — cân bằng giữa an toàn và trải nghiệm nhập liệu), hiển thị độ mạnh qua `pwd-strength` theo thời gian thực |
| Xác nhận mật khẩu | Phải khớp mật khẩu mới |
| OTP/TOTP | Đúng 6 chữ số |

## 7. Edge case
- Link reset password hết hạn → hiện thông báo rõ, cho phép gửi lại từ `lv-forgot`.
- User bị `status='locked'` cố đăng nhập → chặn ngay ở bước kiểm tra sau khi Supabase Auth xác thực thành công (Supabase Auth có thể vẫn cho qua vì không biết field `status` riêng của app — cần check thêm ở tầng app trước khi cấp session đầy đủ, giống cảnh báo ở Spec Screen 6 mục 2.1).
- Tài khoản chưa từng đăng nhập (mới được Admin tạo) → **[ĐÃ CHỐT]** có luồng "Kích hoạt tài khoản lần đầu" riêng: khi Admin tạo user ở Screen 6, gọi `supabase.auth.admin.inviteUserByEmail()` thay vì `createUser()` với mật khẩu ngẫu nhiên — Supabase tự gửi email mời kèm link, user click vào link sẽ được đưa thẳng tới `lv-reset` (đặt mật khẩu lần đầu) thay vì `lv-password`.

## 8. Component mapping
`<OtpInput>` (6 ô, auto-focus, auto-submit), `<PasswordStrengthMeter>`, còn lại dùng form component chuẩn.

## 9. DoD
- [ ] Toàn bộ luồng nối đúng Supabase Auth thật (không phải demo chuyển view như mockup)
- [ ] `requires_mfa` được kiểm tra đúng sau khi password/OTP xác thực thành công
- [ ] Khoá tài khoản chặn được đăng nhập thật (không chỉ chặn UI)

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Khoá tài khoản: sau **5 lần sai liên tiếp**, dùng hàm `fn_record_login_failure`/`fn_record_login_success` (schema v1.2), chỉ Quản trị hệ thống mở lại (mục 5 #3)
2. Backup code MFA: Supabase không hỗ trợ sẵn → bảng `security.mfa_backup_code` riêng, sinh 10 code lúc bật MFA, hiện 1 lần duy nhất (mục 5 #8)
3. Độ mạnh mật khẩu: tối thiểu 8 ký tự + 1 hoa + 1 số (mục 6)
4. Có luồng "Kích hoạt tài khoản lần đầu": dùng `inviteUserByEmail()`, dẫn thẳng tới `lv-reset` (mục 7)
