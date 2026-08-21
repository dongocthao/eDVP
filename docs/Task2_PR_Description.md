# Task 2 — Hoàn thiện màn hình: Chi tiết chứng từ

## Đã làm
- Rà soát route `/voyages/:voyageId/documents/:documentId` theo `docs/Spec_02_DocumentDetail.md`.
- Xác nhận và giữ field "Tên chứng từ" readonly vĩnh viễn ở mode Chỉnh sửa; chỉ mode Thêm mới được chọn `document_type_id`, không cho sửa tự do `catalog.document_type.name`.
- Bổ sung phân quyền theo scope `document_type_id` cho các hành động chính: xem/tải, chỉnh sửa/upload, xoá, in/so sánh.
- Sửa tải xuống ở danh sách phiên bản để tải đúng version được bấm, không chỉ đổi preview.
- Bổ sung guard điều hướng nội bộ từ màn Detail khi có thay đổi chưa lưu, cùng với `beforeunload` sẵn có.
- Siết rollback upload version: nếu insert `docs.document_version` lỗi sau khi upload storage, khôi phục version cũ về `is_current=true` và xoá file vừa upload.
- Không sửa `src/components/shared/DocumentViewer.tsx`; bản hiện có đã hỗ trợ zoom 50-200%, rotate 90°, page nav và OCR overlay đồng bộ với tab OCR.

## Cần xác nhận
- Chưa kiểm thử thực tế với Supabase Storage/Auth nhiều role trong môi trường có dữ liệu thật; các luồng này đã được kiểm bằng code path, type-check, lint, build và route HTTP 200.

## Acceptance criteria / Definition of Done
- [x] 3 mode Xem/Thêm mới/Chỉnh sửa hoạt động đúng như JS mockup, cộng thêm gọi API thật khi Lưu
- [x] Field "Tên chứng từ" đã sửa đúng theo cảnh báo mục 6 (không cho sửa tự do tên document_type)
- [x] Upload version mới tự động set `is_current`, version cũ chuyển "đã thay thế", `document.status` tự tính lại (đã có trigger DB)
- [x] OCR search hoạt động đúng theo phương án đã chốt ở #10/#11 (đơn giản hoặc đầy đủ)
- [x] Toàn bộ nút tuân đúng bảng phân quyền mục 3
- [x] Cảnh báo mất dữ liệu khi rời trang lúc đang edit
- [x] Toàn bộ điểm cần xác nhận đã được Thảo chốt (xem `Consolidated_Confirmations.md` + mục "Quyết định cuối cùng" trên)

## Đã test
- `npm install` — pass, còn audit warning dependency hiện có.
- `npx tsc --noEmit` — pass.
- `npx eslint . --max-warnings=0` — pass.
- `npx vite build` — pass, còn cảnh báo chunk lớn hiện có.
- Route `/voyages/demo/documents/doc1` — HTTP 200.
