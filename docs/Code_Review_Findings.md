# Báo cáo rà soát mã nguồn — Nhóm A/B/C
**Ngày:** 16/08/2026 | **File đã kiểm tra:** `dvp-group_A.zip` (dvp-app), `dvp-group_b.zip` (dvp-portal), `dvp-group_c.zip` (dvp-admin)

## Kết luận chung
Chất lượng code **tốt hơn kỳ vọng** — cả 3 nhóm đều tuân thủ đúng cấu trúc thư mục,
tech stack, design tokens (`#006994`, Segoe UI...) theo đúng Master Prompt. Đủ
11/11 màn hình. Đáng chú ý nhất: **Nhóm B không chỉ code UI mà còn phát hiện 2 lỗ
hổng RLS thật trong schema v1.2** khi thử ghép API thật — việc này giúp tôi tìm
tiếp ra **2 lỗi cùng loại khác** khi kiểm thử lại với đúng role `authenticated`
(thay vì superuser như 13 test trước đó). Đã vá đủ cả 4 vào **schema v1.3**,
kiểm thử lại toàn bộ 15 test, PASS 100%.

---

## 1. Độ phủ 11 màn hình — ĐẦY ĐỦ

| Screen | Route | Nhóm | Trạng thái |
|---|---|---|---|
| 1. Danh mục chứng từ | `/voyages/:voyageId/documents` | A | ✅ |
| 2. Chi tiết chứng từ | `/voyages/:voyageId/documents/:documentId` | A | ✅ |
| 3. Xem & In | `/voyages/:voyageId/print` | A | ✅ |
| 4. Khởi tạo chuyến | modal (`VoyageInitModal.tsx`) | A | ✅ |
| 5. Dashboard | `/dashboard` | B | ✅ |
| 6. Quản trị hệ thống (5 phân hệ) | `/admin/users,groups,permissions,document-catalog,lookups` | C | ✅ đủ 5/5 |
| 7. Đăng nhập | `/login` | C | ✅ |
| 8. Phê duyệt | `/approvals` | B | ✅ |
| 9. Trung tâm thông báo | `/notifications` | B | ✅ |
| 10. Đóng hồ sơ chuyến | modal (`VoyageClosureModal.tsx`) | A | ✅ |
| 11. Nhật ký hoạt động | `/admin/audit-log` | B | ✅ |

---

## 2. Schema DB — 4 lỗi thật phát hiện, đã vá vào `DVP_Database_Schema_v1.3.sql`

⚠️ **Dùng bản v1.3, không dùng v1.2 nữa** cho mọi việc từ đây trở đi.

| # | Nguồn phát hiện | Vấn đề | Vá |
|---|---|---|---|
| 1 | Nhóm B (Screen 8) | `workflow.approval_history` không có policy INSERT; trigger ghi lịch sử không phải `SECURITY DEFINER` dù comment cũ hứa vậy → Duyệt/Từ chối/Yêu cầu bổ sung báo lỗi RLS | Thêm `SECURITY DEFINER` |
| 2 | Nhóm B (Screen 9) | `notify.notification` thiếu policy DELETE → nút "Xoá đã đọc" không chạy được | Thêm `p_notification_delete` |
| 3 | Nhóm B (Screen 8, thiết kế thêm) | Hành động "Chuyển tiếp" đổi `approver_id` nhưng không đổi `status` nên trigger log không tự chạy | Thêm hàm `public.fn_forward_approval()` (SECURITY DEFINER, tự kiểm tra quyền) |
| 4 | Tôi (kiểm thử sâu hơn, gợi ý từ phát hiện #1) | 3 hàm kiểm tra toàn vẹn dữ liệu (`fn_trg_validate_approval_version`, `fn_trg_validate_extract_field_template`, `fn_recompute_document_status`) đọc bảng có RLS mà không phải `SECURITY DEFINER` → RLS của người gọi lọc mất dữ liệu, gây báo lỗi sai hoặc tính toán sai lặng lẽ | Thêm `SECURITY DEFINER` cho cả 3 |

**Bài học quy trình quan trọng:** 13 test tôi viết trước đó (khi làm schema v1.1/v1.2)
đều chạy dưới quyền `postgres` (superuser) — **bỏ qua hoàn toàn RLS**. Toàn bộ lớp
lỗi #1, #3, #4 ở trên **không thể phát hiện được** bằng cách test đó, chỉ lộ ra khi
Nhóm B thử gọi qua Supabase client thật (role `authenticated`, đúng RLS). Đã bổ
sung cách test dưới `SET LOCAL ROLE authenticated` + giả lập `auth.uid()` cho các
lần kiểm thử sau này.

---

## 3. Các điểm cần thống nhất khi ghép code (không phải lỗi, chỉ là khác biệt cần chọn 1 bản)

| # | Vấn đề | Chi tiết | Đề xuất xử lý |
|---|---|---|---|
| 1 | Route `/approval` (A, stub) vs `/approvals` (B, thật) | A khai báo route tạm thời sai chính tả so với route thật B đã build | Xoá stub route của A khi ghép, dùng route thật `/approvals` của B — A không có `navigate()` nào trỏ tới route sai này nên không phá gì |
| 2 | `/vessels/:vesselId/voyages` — route B khai báo (theo đúng quyết định C5.5 "Top tàu thiếu nhiều nhất") nhưng **chưa từng có trong 11 spec gốc** | Không nhóm nào build màn hình thật cho route này | **Cần quyết định:** (a) bỏ bớt, đơn giản hoá C5.5 thành luôn điều hướng tới voyage gần nhất bất kể trạng thái, hoặc (b) bổ sung 1 màn hình nhỏ "Danh sách chuyến của 1 tàu" — nếu chọn (b), đây là phạm vi MỚI ngoài 11 spec ban đầu |
| 3 | Nhóm A dùng CSV (`exportCsv`) cho "Xuất Excel", Nhóm B/C dùng thư viện `xlsx` thật | Không đồng nhất định dạng file xuất ra | Đề xuất thống nhất theo `xlsx` (2/3 nhóm đã dùng, tạo file `.xlsx` thật thay vì `.csv`) |
| 4 | Cấu trúc thư mục `pages/` của B đặt theo tên route (`approvals/`, `audit/`, `dashboard/`, `notifications/`) thay vì gộp chung `pages/operations/` như Master Prompt quy định | Lệch quy ước nhẹ | Không ảnh hưởng chức năng, có thể giữ nguyên khi ghép (cấu trúc con vẫn rõ ràng) hoặc gộp lại cho khớp quy ước — không bắt buộc sửa |
| 5 | `eslint` version 8 (A, B) vs 9 (C) | ESLint 9 dùng flat config khác hẳn `.eslintrc` | Cần thống nhật 1 phiên bản khi gộp `package.json`, đề xuất theo ESLint 9 (mới hơn) và viết lại config theo flat config format |

---

## 4. Component dùng chung — đối chiếu 3 bản thật (audit sơ bộ)

Đã xác nhận **cả 4 component rủi ro cao đều tồn tại đủ ở các nhóm cần dùng**:
`StatusBadge`/`KpiCard`/`DataTable` có mặt ở cả A, B, C; `DocumentViewer` có ở A
(bản đầy đủ) và B (`src/components/approvals/DocumentViewer.tsx`, bản rút gọn
theo đúng dặn dò Master Prompt). Việc so sánh **chi tiết logic bên trong từng
file** (props thực tế, cách xử lý edge case) cần làm ở chat tích hợp — xem file
`Component_Audit_Template.md` đã cập nhật.

---

## 5. Khuyến nghị cho chat tích hợp tiếp theo

1. Dùng `DVP_Database_Schema_v1.3.sql` (không phải v1.2) để tạo/cập nhật Supabase project.
2. Nếu Supabase project hiện tại đã chạy v1.2 rồi, chỉ cần chạy riêng phần
   **CHANGELOG v1.2 → v1.3** (5 thay đổi liệt kê ở cuối file v1.3) dưới dạng
   migration bổ sung, không cần chạy lại từ đầu.
3. Quyết định trước điểm #2 ở mục 3 (route `/vessels/:vesselId/voyages`) —
   đây là gap phạm vi thật, không phải lỗi kỹ thuật, cần Thảo chốt hướng.
4. Ưu tiên audit kỹ `DataTable` và `DocumentViewer` trước (theo đúng cảnh báo
   rủi ro cao nhất đã ghi trong `Component_Audit_Template.md`).
