# Task 4 — Hoàn thiện modal: Khởi tạo chuyến đi

## Đã làm
- Rà soát modal `VoyageInitModal` theo `docs/Spec_04_VoyageInit.md`.
- Xác nhận field "Phương thức khai thác" đang ghi vào `core.voyage.operation_type`, không đọc/ghi `core.vessel`.
- Giữ luồng tạo voyage chỉ INSERT vào `core.voyage`; không tự code seed `docs.document`/`document_type` ở frontend vì schema v1.3 đã có trigger DB tự tạo danh mục chứng từ.
- Bổ sung kiểm tra quyền `create` module `voyage` cho nút Lưu.
- Bổ sung validate sớm trùng `voyage_code` theo `vessel_id` khi blur field "Ký hiệu chuyến".
- Sửa hành vi "Thoát": đóng modal, không reset form; "Huỷ" vẫn reset form và giữ modal mở theo spec.

## Cần xác nhận
- Không có.

## Acceptance criteria / Definition of Done
- [x] Field "Phương thức khai thác" đã quyết định vị trí đúng (vessel hay voyage) trước khi code
- [x] Voyage tạo xong tự động có danh mục chứng từ theo quyết định ở mục 2

Ghi chú checklist:
- `operation_type` được submit qua `useCreateVoyage()` vào `core.voyage.operation_type`.
- Không có query ghi `docs.document` trong `VoyageInitModal`/`useVoyageInit`; trigger `trg_seed_documents_on_voyage_insert` của DB xử lý seed chứng từ.

## Đã test
- `npm install` — pass, còn audit warning dependency hiện có.
- `npx tsc --noEmit` — pass.
- `npx eslint . --max-warnings=0` — pass.
- `npx vite build` — pass, còn cảnh báo chunk lớn hiện có.
- Route mở màn danh mục có modal entry `/voyages/demo/documents` — HTTP 200.
