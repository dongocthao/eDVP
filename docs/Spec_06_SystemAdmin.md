# Đặc tả hành vi màn hình: Quản trị hệ thống
**Nguồn mockup:** `#win6` (SCREEN 6) | **Đối chiếu:** `DVP_Database_Schema_v1.1.sql`
> Màn hình lớn nhất, gồm **5 phân hệ con** (`admin-pane`), chuyển bằng `adminPane()`. Chỉ phân hệ chuyển tab có JS wiring; CRUD bên trong từng phân hệ đều **chưa wiring**, cần định nghĩa đầy đủ.

## 0. Metadata
| | |
|---|---|
| Route | `/admin/users`, `/admin/groups`, `/admin/permissions`, `/admin/document-catalog`, `/admin/lookups` (5 route con, hoặc 1 route `/admin` + tab client-side) |
| Bảng DB | `security.app_user`, `security.user_group`, `security.user_group_member`, `security.permission`, `catalog.document_group`, `catalog.document_type`, `catalog.lookup_category`, `catalog.lookup_value` |
| `module_code` | `system_admin` cho toàn bộ 5 phân hệ (đúng theo RLS đã thiết kế: mọi bảng này chỉ cho phép ghi khi có quyền `edit` @ module `system_admin`) |
| Vai trò | **Chỉ Quản trị hệ thống** |
| Ưu tiên | Cao (không có màn này, không ai quản lý được người dùng/quyền) |

## 1. Mục đích & phạm vi
User story: "Là Quản trị hệ thống, tôi muốn quản lý người dùng, nhóm quyền, ma trận phân quyền chi tiết, danh mục loại chứng từ, và dữ liệu tham chiếu dùng chung, để vận hành toàn bộ hệ thống."

## 2. Data contract & API theo từng phân hệ

### 2.1 Người dùng (`ad1`)
| Field | Cột DB |
|---|---|
| Họ tên, Tài khoản, Email | `security.app_user.full_name/username/email` |
| Nhóm quyền | qua `user_group_member` join `user_group` — **[ĐÃ CHỐT]** user có thể thuộc nhiều nhóm (N-N) — UI hiển thị TẤT CẢ nhóm dạng nhiều chip nhỏ liền nhau, không giới hạn 1 nhóm "chính" |
| Bộ phận | `department_lookup_value_id` |
| Trạng thái | `status` (active/locked) |
| Đăng nhập gần nhất | `last_login_at` |

**API:**
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/admin/users` | |
| POST | `/api/admin/users` | Tạo user — **[ĐÃ CHỐT, khớp Spec_07]** gọi `supabase.auth.admin.inviteUserByEmail()` (KHÔNG phải `createUser()` với mật khẩu ngẫu nhiên) để Supabase tự gửi email mời kích hoạt, sau đó insert `security.app_user` với cùng `id` trả về |
| PATCH | `/api/admin/users/:id` | Sửa thông tin profile |
| POST | `/api/admin/users/:id/reset-password` | Gọi Supabase Auth Admin API gửi email reset, KHÔNG tự implement logic hash mật khẩu |
| POST | `/api/admin/users/:id/lock` / `/unlock` | **[ĐÃ CHỐT — quan trọng bảo mật]** Phải đồng bộ CẢ 2: (1) set `security.app_user.status='locked'`/`'active'` (khi unlock, reset thêm `failed_login_count=0` — dùng schema v1.2 cơ chế khoá tự động sau 5 lần sai, xem Spec_07), VÀ (2) gọi Supabase Auth Admin API (`auth.admin.updateUserById` với `ban_duration='876000h'` để khoá vô thời hạn, hoặc `'none'` để mở khoá) — nếu chỉ làm (1) mà bỏ qua (2), tài khoản bị khoá vẫn đăng nhập được thật, chỉ app tự ẩn UI. Route handler phải gọi cả 2 API trong cùng 1 transaction nghiệp vụ (nếu 1 bên lỗi, rollback bên kia) |
| DELETE | `/api/admin/users/:id` | **[ĐÃ CHỐT]** Soft-delete — KHÔNG xoá cứng `auth.users` (tránh vỡ FK `created_by`/`updated_by` ở khắp hệ thống). Chuyển `status='locked'` vĩnh viễn + đồng bộ khoá Supabase Auth như trên, không có nút "Xoá" riêng — dùng chung nút "Khoá" |

### 2.2 Nhóm người dùng (`ad2`)
Map `security.user_group` + `user_group_member`. CRUD chuẩn. "Số thành viên" = `COUNT(user_group_member)`.

### 2.3 Ma trận phân quyền (`ad3`) — phân hệ phức tạp nhất, map trực tiếp `security.permission`
| Vùng UI | Map |
|---|---|
| Cây trái (`mtnode`, `data-scope`, `data-level`) | `data-level="module"` → `module_code`; `data-level="group"` → `document_group_id`; `data-level="doc"` → `document_type_id`. Đúng 3 cấp khớp `security.permission_scope_type` |
| "Áp dụng cho tất cả tài liệu con" (checkbox cascade) | `inherit_to_children` |
| Tab "Nhóm người dùng"/"Người dùng cụ thể" (target-panel) | Chọn `target_type='user_group'` hay `'user'` |
| Tick chọn target → thêm vào lưới bên dưới | **[ĐÃ CHỐT]** Gọi API tạo ngay 1 dòng `security.permission` rỗng (toàn bộ `can_*=false`) qua UPSERT, KHÔNG chỉ giữ ở local state — đảm bảo lưới luôn đồng bộ đúng với DB, tránh mất dữ liệu nếu người dùng rời trang giữa chừng |
| Lưới `matrix3` (Xem/Thêm/Sửa/Xoá/In/Duyệt checkbox) | `can_view/create/edit/delete/print/approve` — **[ĐÃ CHỐT]** autosave: mỗi lần tick/bỏ tick 1 checkbox gọi PATCH ngay lập tức (debounce nhẹ ~300ms nếu tick nhiều ô liên tiếp), KHÔNG cần nút "Lưu" riêng — khớp đúng UX mockup (không có nút Lưu ở phân hệ này) |
| Icon "x" cuối dòng lưới | Xoá dòng `security.permission` tương ứng target+scope đó |

⚠️ **Lưu ý quan trọng đối chiếu schema:** `security.permission` yêu cầu đúng 1 `scope_type` (module/document_group/document_type) cho MỖI dòng — nghĩa là 1 user/group muốn có quyền ở NHIỀU scope khác nhau (vd vừa có quyền ở "Tác nghiệp hàng hoá" vừa ở "Khiếu nại") thì cần **2 dòng permission riêng**, mỗi dòng ứng với 1 lần chọn node cây khác nhau. UI hiện tại (chọn 1 scope tại 1 thời điểm qua `scopeText`) đã khớp đúng thiết kế này — **không cần sửa gì**, chỉ cần code đúng: mỗi lần đổi node cây = tải lại lưới `matrix3` tương ứng scope đó, KHÔNG gộp nhiều scope trong 1 lưới.

**API:**
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/admin/permissions?scopeType=&scopeId=` | Lấy toàn bộ permission tại 1 scope |
| PUT | `/api/admin/permissions` | Upsert (tạo/sửa) 1 dòng permission — dùng UPSERT vì DB đã có UNIQUE index chống trùng scope (v1.1 mục 🔴2), tận dụng `ON CONFLICT` |
| DELETE | `/api/admin/permissions/:id` | |

### 2.4 Danh mục nhóm tài liệu (`ad4`)
Map `catalog.document_group` (trái) + `catalog.document_type` (phải, theo nhóm đang chọn). "Áp dụng cho" = `applies_to` enum. CRUD chuẩn, cùng pattern Screen 1 "Thêm mới".
⚠️ Đây chính là nơi **thực sự nên sửa "Tên chứng từ"** (khác với Screen 2 — ở đây sửa tên `document_type` là ĐÚNG vì đây là màn quản trị danh mục dùng chung, không phải sửa nhầm từ 1 document cụ thể như cảnh báo ở Spec Screen 2).

### 2.5 Dữ liệu tham chiếu (`ad5`)
Map `catalog.lookup_category` (trái) + `catalog.lookup_value` (phải, theo category đang chọn). CRUD chuẩn.
**[ĐÃ CHỐT]** Có thêm chức năng **nhập hàng loạt qua CSV/Excel** cho `catalog.lookup_value` (áp dụng chung cho mọi category, không riêng "Cảng biển") — form: chọn category đích, tải file mẫu, upload file, preview trước khi xác nhận import, báo lỗi dòng nào trùng `code` trong cùng category.

## 3. Phân quyền chi phối UI
Toàn bộ màn hình chỉ hiện/dùng được khi có `edit` @ module `system_admin`. Không có phân quyền cấp field trong nội bộ màn này (khác các màn khác) vì đây chính là nơi CẤU HÌNH quyền — không tự áp quyền lồng nhau.

## 4. State machine
Mỗi phân hệ độc lập: `loading`/`success`/`error`/`saving` theo pattern chuẩn.

## 5. Bảng hành vi tương tác (tóm tắt các điểm chính, không lặp lại pattern CRUD cơ bản đã nêu ở Screen 1)
| # | Trigger | Xử lý |
|---|---|---|
| 1 | Click item cây trái (ad3) | Đổi `scopeText`, tải lại lưới `matrix3` theo scope mới |
| 2 | Tick checkbox trong `target-panel` | **[ĐÃ CHỐT]** Tạo ngay permission rỗng qua API (không chỉ local) |
| 3 | Tick checkbox hành động trong lưới | **[ĐÃ CHỐT]** Autosave — PATCH ngay khi tick, debounce nhẹ nếu tick nhiều ô |
| 4 | Click "Reset mật khẩu" (ad1) | Gọi Supabase Auth Admin API, KHÔNG tự sinh password |
| 5 | Click "Khoá" (ad1) | **[ĐÃ CHỐT]** Đồng bộ cả `security.app_user.status` VÀ Supabase Auth Admin API (xem mục 2.1) |
| 6 | Nhập file CSV/Excel trong phân hệ Dữ liệu tham chiếu | **[ĐÃ CHỐT]** Preview trước, xác nhận mới ghi, báo lỗi rõ dòng nào trùng `code` |

## 6. Validate
Theo từng phân hệ, chuẩn CRUD (unique code, required field).

## 7. Edge case
- Xoá 1 `document_type` đang có `docs.document` tham chiếu → **chặn xoá cứng** (đề xuất soft-delete `is_active=false` thay vì DELETE, vì FK từ `docs.document` sẽ lỗi nếu xoá cứng).
- Xoá `user_group` đang có thành viên → cảnh báo rõ số người sẽ mất quyền, confirm trước khi xoá.

## 8. Component mapping
`<AdminSidebar>`, `<DataTable>` tái dùng, `<PermissionMatrixGrid>` (component mới, phức tạp nhất toàn hệ thống — nên tách riêng thành module lớn).

## 9. DoD
- [ ] Reset mật khẩu / Khoá tài khoản đồng bộ đúng với Supabase Auth, không chỉ set cờ DB
- [ ] Ma trận phân quyền lưu đúng, không tạo trùng dòng nhờ UNIQUE index đã có ở DB
- [ ] Import CSV/Excel cho lookup_value hoạt động đúng, báo lỗi rõ dòng trùng

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. User thuộc nhiều nhóm: hiển thị TẤT CẢ dạng nhiều chip nhỏ (mục 2.1)
2. Khoá tài khoản: **bắt buộc** đồng bộ Supabase Auth Admin API thật, không chỉ set cờ DB — điểm bảo mật quan trọng nhất màn này (mục 2.1)
3. Xoá user: soft-delete (chuyển `status='locked'` vĩnh viễn), không xoá cứng (mục 2.1)
4. Ma trận phân quyền: autosave từng checkbox, không có nút Lưu riêng (mục 2.3)
5. Tick target-panel: tạo permission rỗng ngay qua API, không giữ local (mục 5 #2)
6. Nhập hàng loạt lookup: có, dạng import CSV/Excel áp dụng chung mọi category (mục 2.5)
