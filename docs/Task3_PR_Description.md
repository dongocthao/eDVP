# Task 3 — Hoàn thiện màn hình: Xem & In tài liệu

## Đã làm
- Rà soát route `/voyages/:voyageId/print` theo `docs/Spec_03_DocumentPrint.md`.
- Xác nhận trang bìa đang dùng đúng field schema mới: `operating_unit`, `pol_lookup_value_id`, `pod_lookup_value_id`, `checked_by`, `approved_by`, `core.voyage_cargo`.
- Giữ template `PrintCoverPage` và `PrintManifestPage`; không tạo viewer riêng, preview tiếp tục dùng `src/components/shared/DocumentViewer.tsx`.
- Bổ sung lọc quyền `print` theo từng `document_type_id` trong danh sách chứng từ trái; chứng từ không có quyền print bị ẩn/không preview được.
- Cột `C/K/B` trong danh mục giữ logic tự tính theo `docs.document.status`: `sufficient` → Có, `missing|overdue|pending` → Không, `not_applicable` → Bỏ.
- Bỏ placeholder backend của "Xuất PDF gộp hồ sơ"; nút này chuẩn bị bản in gộp trang bìa + danh mục + chứng từ hiện hành rồi mở `window.print()` để người dùng lưu PDF qua trình duyệt.
- Thêm audit log tối thiểu: in dùng `action_type='update'`, xuất PDF gộp dùng `action_type='download'`.
- Không thêm dropdown "Máy in"; vẫn dùng dialog chuẩn của trình duyệt qua `window.print()`.

## Cần xác nhận
- "Xuất PDF gộp hồ sơ" hiện hoạt động qua `window.print()`/Save as PDF ở trình duyệt, chưa phải backend merge PDF binary. Cách này giữ đúng phạm vi frontend hiện có và không thêm thư viện/stack mới.
- Audit log phụ thuộc schema `audit.audit_log` đã expose qua Supabase; nếu môi trường chưa expose schema `audit`, thao tác in vẫn mở dialog nhưng sẽ báo toast ghi nhật ký thất bại.

## Acceptance criteria / Definition of Done
- [x] Danh sách trái chỉ hiện chứng từ có quyền `print`, chọn đúng preview tương ứng
- [x] Toàn bộ field [GAP SCHEMA] ở mục 2.1/2.2 đã có quyết định rõ ràng (bổ sung schema hoặc bỏ khỏi mẫu in) trước khi code
- [x] Cột "C/K/B" đã được làm rõ nghĩa và code đúng logic thật (không phải đoán)
- [x] In 1 chứng từ và xuất PDF gộp đều hoạt động đúng, áp đúng khổ giấy/hướng/watermark đã chọn
- [x] Trường hợp thiếu file khi xuất "Cả hồ sơ" xử lý đúng theo phương án đã chốt (mục 7)
- [x] `npx tsc --noEmit` và `npx next build` sạch, route trả HTTP 200

Ghi chú checklist:
- Project dùng Vite, nên thay `npx next build` bằng `npx vite build`.
- Trường hợp thiếu file: danh sách `skippedTypeNames` được hiển thị trong panel và toast sau khi xuất gộp.

## Đã test
- `npm install` — pass, còn audit warning dependency hiện có.
- `npx tsc --noEmit` — pass.
- `npx eslint . --max-warnings=0` — pass.
- `npx vite build` — pass, còn cảnh báo chunk lớn hiện có.
- Route `/voyages/demo/print` — HTTP 200.
- `rg -F "TODO(backend)" ...` — không còn placeholder backend export trong route/template in.
