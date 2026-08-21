# Đặc tả hành vi màn hình: Trung tâm thông báo
**Nguồn mockup:** `#win9` (SCREEN 9) | **Đối chiếu:** `DVP_Database_Schema_v1.1.sql`
> Map trực tiếp `notify.notification` + `notify.notification_setting`. JS mockup wired cho local UI (mark-read, filter category) nhưng chưa gọi API.

## 0. Metadata
| | |
|---|---|
| Route | `/notifications` |
| Bảng DB | `notify.notification`, `notify.notification_setting` |
| `module_code` | Không cần quyền đặc biệt — mỗi user chỉ thấy thông báo của chính mình (RLS `user_id = auth.uid()`) |
| Ưu tiên | Trung bình-Cao |

## 1. Mục đích & phạm vi
User story: "Là người dùng, tôi muốn xem tất cả thông báo liên quan tới công việc của mình (cần duyệt, sắp hết hạn, kết quả xử lý...), đánh dấu đã đọc, và cấu hình kênh nhận (in-app/email) theo từng loại sự kiện."

## 2. Data contract

### 2.1 Danh mục (notif-cats) — map `notify.notification.type`
| UI category | `notification_type` enum |
|---|---|
| Chờ tôi duyệt | `approval` |
| Cảnh báo SLA / hạn chót | `sla` |
| Kết quả xử lý | `result` |
| Nhắc việc | `todo` |
| Hệ thống | `system` |

Khớp đủ 5/5 giá trị enum hiện có — **không cần sửa schema**.

### 2.2 Item thông báo
| Field UI | Cột DB |
|---|---|
| Icon, tiêu đề, mô tả | `type` (quyết định icon), `title`, `description` |
| Thời gian | `created_at` (nhóm theo ngày: Hôm nay/Hôm qua/Tuần trước — tính client-side hoặc query param) |
| Chấm chưa đọc | `is_read = false` |
| Nút hành động ("Xem & duyệt", "Xem danh mục") | `related_object_type` + `related_object_id` → điều hướng đúng route tương ứng (Screen 8 nếu type='approval', Screen 1 nếu liên quan document/voyage) |

### 2.3 API — CẦN TẠO MỚI
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/notifications?category=&page=` | |
| PATCH | `/api/notifications/:id/read` | |
| POST | `/api/notifications/mark-all-read` | |
| DELETE | `/api/notifications/read` | Xoá toàn bộ đã đọc (nút "Xoá đã đọc") |
| GET | `/api/notification-settings` | |
| PATCH | `/api/notification-settings` | Update `channel_in_app`/`channel_email` theo `event_type` |

⚠️ **Lưu ý:** `notify.notification_setting.event_type` dùng enum `notify_event_type` (6 giá trị: `doc_needs_approval, sla_overdue, sla_upcoming, approval_result, voyage_close_reminder, system`) — **khác** với `notification.type` (5 giá trị ở mục 2.1). Đây là 2 khái niệm khác nhau: `type` = loại hiển thị của 1 thông báo cụ thể; `event_type` = loại **sự kiện nguồn phát sinh** thông báo (cấu hình kênh nhận). Mockup panel cài đặt liệt kê đúng 6 dòng khớp 6 `event_type` — **khớp đúng, không cần sửa**, chỉ cần code phân biệt rõ 2 khái niệm này, không nhầm lẫn khi implement.

## 3. Phân quyền
Không cần permission scope — RLS tự giới hạn theo `user_id = auth.uid()`.

## 4. State machine
`loading`/`success`/`error`/`empty` (không có thông báo nào) theo chuẩn.

## 5. Bảng hành vi tương tác
| # | Trigger | Xử lý | Kết quả |
|---|---|---|---|
| 1 | Click item (không phải nút hành động) | Đánh dấu đã đọc (PATCH), giữ nguyên logic mockup bỏ class `unread` | Chấm chưa đọc biến mất |
| 2 | Click category trái | Filter theo `type` tương ứng, refetch hoặc filter client nếu đã có đủ data | Danh sách lọc |
| 3 | Click "Đánh dấu đã đọc" (ribbon) | Gọi `mark-all-read` | Toàn bộ chấm chưa đọc biến mất |
| 4 | Click "Xoá đã đọc" | Confirm → gọi DELETE | Item đã đọc biến mất khỏi danh sách |
| 5 | Click "Cài đặt thông báo" | `toggleNotifSettings()` giữ nguyên | Panel phải hiện/ẩn |
| 6 | Toggle switch trong panel cài đặt | Gọi PATCH ngay khi đổi (autosave, không cần nút Lưu riêng — khớp UX toggle switch chuẩn) | Lưu ngay |
| 7 | Click nút hành động trong item (vd "Xem & duyệt") | Điều hướng theo `related_object_type/id` (mục 2.2), đồng thời đánh dấu đã đọc | Chuyển màn hình |
| 8 | Click "Bỏ qua" (chỉ có ở 1 vài item mẫu) | **[ĐÃ CHỐT]** Tương đương đánh dấu đã đọc (PATCH `is_read=true`) + ẩn khỏi view mặc định "Chưa đọc"/"Tất cả" đang lọc — KHÔNG xoá dữ liệu, vẫn xem lại được nếu chọn category gốc của nó hoặc bỏ filter | — |

## 6. Validate
Không có input cần validate ngoài toggle switch.

## 7. Edge case
- Notification trỏ tới `related_object_id` đã bị xoá (vd document đã bị xoá mềm) → click vào vẫn hiện thông báo lỗi rõ ràng "Nội dung này không còn tồn tại", không crash.
- Số lượng thông báo rất lớn theo thời gian → **[ĐÃ CHỐT]** infinite scroll, load 20 item/lần, trigger load thêm khi cuộn tới cuối danh sách.

## 8. Component mapping
`<NotificationList>`, `<NotificationSettingsPanel>`, `<ToggleSwitch>`.

## 9. DoD
- [ ] Mark-read/mark-all-read/xoá đã đọc hoạt động đúng, đồng bộ real-time nếu có nhiều tab mở (Supabase Realtime)
- [ ] Cài đặt kênh nhận lưu đúng theo `event_type`, phân biệt rõ với `notification.type`

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. "Bỏ qua": tương đương đánh dấu đã đọc + ẩn khỏi view mặc định, không xoá dữ liệu (mục 5 #8)
2. Phân trang: infinite scroll, 20 item/lần (mục 7)
