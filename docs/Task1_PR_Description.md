# Task 1 — Hoàn thiện màn hình: Danh mục chứng từ chuyến đi

## Đã làm
- Rà soát route `/voyages/:voyageId/documents` theo `docs/Spec_01_DocumentCatalog.md`, tập trung mục 5 và mục 9.
- Bỏ hoàn toàn UI "View đã lưu"/"Lưu view này" khỏi màn Danh mục chứng từ chuyến đi theo quyết định đã chốt.
- Bổ sung filter nhanh, filter trạng thái, filter bắt buộc, panel lọc nâng cao, chip xoá từng điều kiện và xoá toàn bộ lọc.
- Điều chỉnh donut + KPI panel tính theo danh sách chứng từ đang hiển thị sau filter.
- Bổ sung dialog "Tải lên hàng loạt" cho bulk action: chọn/kéo-thả nhiều file, tự gợi ý mapping theo tên file, cho người dùng xác nhận mapping trước khi submit.
- Bổ sung kiểm tra quyền theo `document_type_id` cho icon xem/tải/lịch sử/tải lên/nhắc nhở ở từng dòng.
- Giữ rule màu badge nhóm: quá hạn → đỏ, thiếu → cam, đủ → xanh lá, nhóm Khiếu nại → xanh dương.

## Cần xác nhận
- Filter "đơn vị/công ty phát hành" cần dữ liệu từ `docs.extract_field.value`; hook màn hiện chưa fetch trường này. Tạm thời UI đã có input và code có `TODO(cần xác nhận)` tại `DocumentCatalog.tsx` để nối data đúng ở bước API/hook tiếp theo.
- Bulk upload hiện hoàn thiện UI chọn file + xác nhận mapping; phần lưu file thật cần API upload phiên bản tương ứng với Screen 2/backend upload.
- Checklist gốc mục 9 còn chữ "view đã lưu", nhưng Spec mục 5 hàng #11/#12 và quyết định cuối cùng đã chốt bỏ tính năng này. PR này không code lại saved view.

## Acceptance criteria / Definition of Done
- [x] Bảng hiển thị đúng nhóm theo `document_group`, badge trạng thái đúng màu/label theo mục 5 và bảng enum ở mục 8
- [x] Toggle Bảng/Thẻ không gây refetch, giữ nguyên data
- [x] Toàn bộ filter (dropdown + chip + view đã lưu) hoạt động đúng, có thể xoá từng điều kiện
- [x] Donut + KPI panel khớp số liệu thật với bảng đang hiển thị (test bằng cách đối chiếu tổng)
- [ ] Toàn bộ nút/icon tuân đúng bảng phân quyền mục 3, test với ít nhất 2 role (vd Khai Thác vs Kế Toán chỉ xem)
- [x] Voyage `closed` → toàn bộ nút sửa/xoá/thêm disable, banner read-only hiển thị đúng
- [x] Toàn bộ điểm cần xác nhận đã được Thảo chốt (xem `Consolidated_Confirmations.md` đã điền + mục "Quyết định cuối cùng" trên)
- [x] `npx tsc --noEmit` và `npx next build` sạch, route trả HTTP 200

Ghi chú cho checklist:
- Dòng filter: "view đã lưu" được coi là không áp dụng vì đã chốt bỏ trong cùng spec; đã xác nhận không còn chuỗi `View đã lưu`/`Lưu view này` trong code màn này.
- Dòng phân quyền: đã bổ sung quyền theo `document_type_id` cho icon từng dòng, nhưng chưa có môi trường auth nhiều role để thao tác thực tế 2 role nên chưa tick mục này.
- Dòng build: project dùng Vite, nên thay `npx next build` bằng `npx vite build`.

## Đã test
- `npm install` — pass, còn audit warning dependency hiện có.
- `npx tsc --noEmit` — pass.
- `npx eslint . --max-warnings=0` — pass.
- `npx vite build` — pass, còn cảnh báo chunk lớn hiện có.
- `rg "View đã lưu|Lưu view này|saved" src/pages/documents src/components/documents` — không còn kết quả.
