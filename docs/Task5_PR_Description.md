# Task 5 — Hoàn thiện màn hình: Thống kê tổng hợp (Dashboard)

## Đã làm
- Rà soát route `/dashboard` theo `docs/Spec_05_Dashboard.md`.
- Xác nhận Dashboard đang dùng 1 RPC tổng hợp `fn_dashboard_summary` cho KPI/chart/table, có cache `staleTime` 5 phút và để RLS lọc ngầm theo quyền thật của user.
- Xác nhận donut dùng nhãn "chứng từ" và đếm theo `docs.document.status`, khớp KPI "Tổng chứng từ lưu trữ".
- Giữ filter có API hỗ trợ hiện tại: Năm, Đội tàu, Loại hình; thay đổi các filter này đổi `queryKey` và refetch `useDashboardSummary`.
- Sửa click "Top tàu có nhiều chứng từ thiếu/quá hạn nhất": không còn điều hướng sang `/vessels/:vesselId/voyages`; mở thẳng voyage `open` gần nhất của tàu đó.
- Nếu tàu không có voyage đang mở, hiển thị thông báo tại bảng thay vì đi vào route chưa có màn thật.

## Cần xác nhận
- Workaround tạm cho "Top tàu thiếu nhiều nhất": vì route `/vessels/:vesselId/voyages` chưa có màn thật, hiện mở thẳng voyage đang mở gần nhất. Cần chốt hướng lâu dài: tiếp tục bỏ route trung gian hay bổ sung màn danh sách chuyến của tàu.
- Filter "Khoảng thời gian" dạng tuỳ chọn chưa mở vì RPC hiện tại chưa có `p_period`/date-range; đang giữ disabled theo ghi chú edge case trong spec.
- Panel "Xuất báo cáo" vẫn cần backend/export endpoint thật để tải Excel/PDF; Task này không mở rộng ngoài checklist mục 9.

## Acceptance criteria / Definition of Done
- [x] Số liệu donut khớp đúng số liệu KPI "Tổng chứng từ" (sau khi sửa nhãn theo mục 2.2)
- [x] Toàn bộ filter hoạt động, refetch đúng

Ghi chú checklist:
- Donut và KPI đều lấy từ cùng RPC `fn_dashboard_summary`, cùng bộ filter `year/vesselId/operationType`.
- Mục filter được tick cho 3 filter đang có API hỗ trợ: Năm, Đội tàu, Loại hình. "Khoảng thời gian tuỳ chọn" chưa có contract backend tương ứng.

## Đã test
- `npm install` — pass, còn audit warning dependency hiện có.
- `npx tsc --noEmit` — pass.
- `npx eslint . --max-warnings=0` — pass.
- `npx vite build` — pass, còn cảnh báo chunk lớn hiện có.
- Route `/dashboard` — HTTP 200.
- Grep Dashboard không còn điều hướng thật tới `/vessels/:vesselId/voyages`; chỉ còn comment workaround.
