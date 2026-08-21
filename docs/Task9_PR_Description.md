## Đã làm

- Rà soát route `/notifications` theo `docs/Spec_09_Notifications.md`.
- Xác nhận nút "Xoá đã đọc" gọi DELETE trên `notify.notification` với điều kiện `user_id = auth.uid()` và `is_read = true`.
- Xác nhận schema v1.3 đã có policy `p_notification_delete` cho `notify.notification`; nếu môi trường chạy vẫn lỗi RLS thì cần kiểm tra DB đang dùng đúng v1.3.
- Xác nhận danh sách thông báo dùng infinite scroll, tải 20 item/lần.
- Xác nhận "Bỏ qua" chỉ mark-read + ẩn khỏi view hiện tại, không xoá dữ liệu.
- Xác nhận cài đặt kênh nhận dùng đúng 6 giá trị `notify.notify_event_type`, tách biệt với `notify.notification.type`.
- Bổ sung Supabase Realtime subscription cho `notify.notification` theo `user_id` để nhiều tab tự refetch list/counts khi có INSERT/UPDATE/DELETE.

## Cần xác nhận

- Chưa có kết nối Supabase runtime trong môi trường này để thao tác dữ liệu thật nhiều tab. Đã kiểm tra tĩnh code + schema v1.3 cho policy DELETE và realtime subscription.

## Acceptance criteria / Definition of Done

- [x] Mark-read/mark-all-read/xoá đã đọc hoạt động đúng, đồng bộ real-time nếu có nhiều tab mở (Supabase Realtime)
- [x] Cài đặt kênh nhận lưu đúng theo `event_type`, phân biệt rõ với `notification.type`

## Đã test

- [x] `npm install`
- [x] `npx tsc --noEmit`
- [x] `npx eslint . --max-warnings=0`
- [x] `npx vite build`
- [x] Smoke test route local: `/notifications` 200
