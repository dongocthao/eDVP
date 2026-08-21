# Đặc tả hành vi màn hình: Xem & In tài liệu
**Nguồn mockup:** `document_management_mockup__8_.html` — `#win3` (SCREEN 3)
**Đối chiếu schema:** `DVP_Database_Schema_v1.1.sql`

> ⚠️ **[ĐÃ CHỐT]** = quyết định cuối cùng sau rà soát với Thảo. **[GAP SCHEMA]** = đã vá vào schema v1.2 — màn này
> có **nhiều gap schema nhất** trong 3 màn đã làm, vì mẫu in (trang bìa + danh mục) đòi hỏi dữ liệu
> nghiệp vụ (hàng hoá, tuyến hành trình, người duyệt hồ sơ) mà schema v1.1 hiện chưa lưu.

---

## 0. Metadata

| | |
|---|---|
| Tên màn hình | Xem & In tài liệu |
| Route | `/voyages/[voyageId]/print?documentId=` (documentId optional — nếu có, mở sẵn đúng chứng từ đó) |
| Bảng DB liên quan | `docs.document`, `docs.document_version`, `catalog.document_type`, `catalog.document_group`, `core.voyage`, `core.vessel`, `security.app_user` |
| `module_code` | `voyage`, action `print` |
| Vai trò thường dùng | Điều phối viên, Khai Thác — bất kỳ ai có quyền `print` |
| Độ ưu tiên code | **Trung bình** — không phải CRUD lõi nhưng cần cho quy trình giấy tờ thực tế (nộp hồ sơ, lưu trữ) |
| Màn hình liên quan | Vào từ: nút "In" ở Danh mục chứng từ (Screen 1) hoặc Chi tiết chứng từ (Screen 2) |

---

## 1. Mục đích & phạm vi

**User story:** "Là điều phối viên, tôi muốn in 1 chứng từ cụ thể hoặc xuất PDF gộp toàn bộ hồ sơ chuyến theo đúng mẫu biểu công ty (có trang bìa, danh mục checklist, dấu watermark) để lưu trữ hoặc nộp cho các bên liên quan."

**Trong phạm vi:**
- Duyệt/chọn chứng từ cần in từ danh sách bên trái (đã nhóm theo `document_group`)
- Xem trước nội dung (preview) trước khi in
- Cấu hình: máy in, phạm vi in (1 chứng từ / cả hồ sơ), khổ giấy, hướng giấy, số bản, watermark
- In trực tiếp HOẶC xuất PDF gộp cả hồ sơ (kèm trang bìa + danh mục checklist theo mẫu ISO công ty)

**KHÔNG thuộc phạm vi màn hình này:**
- Chỉnh sửa nội dung/trích yếu chứng từ → **Chi tiết chứng từ (Screen 2)**
- Upload version mới → **Chi tiết chứng từ (Screen 2)**

---

## 2. Data contract

### 2.1 Trang bìa hồ sơ chuyến (mẫu `HS-02-01`) — map field

> ✅ Toàn bộ gap ở mục này đã được vá vào **schema v1.2** — xem `DVP_Database_Schema_v1.2.sql` CHANGELOG mục B1-B4.

| Field trên mẫu | Nguồn dữ liệu (v1.2) | Ghi chú |
|---|---|---|
| Tên tàu | `core.vessel.name` | OK |
| Mã chuyến | `core.voyage.voyage_code` (và `voyage_no` nếu cần mã số dễ đọc) | OK |
| Đơn vị khai thác ("VTC SHIPPING HPG") | `core.voyage.operating_unit` **(mới, v1.2)** | Text tự do, nhập khi khởi tạo/sửa voyage |
| Hình thức khai thác | `core.voyage.operation_type` **(đã chuyển từ vessel sang voyage ở v1.2 — 1 tàu có thể đổi phương thức giữa các chuyến)** | Map enum → nhãn tiếng Việt |
| Hàng hoá vận chuyển, Khối lượng | `core.voyage_cargo` **(bảng mới, v1.2)** — `cargo_description`, `weight`, `weight_uom_lookup_value_id` | 1 voyage có thể có nhiều dòng cargo, trang bìa liệt kê hoặc gộp tuỳ độ dài |
| Tuyến hành trình | `core.voyage.pol_lookup_value_id` / `pod_lookup_value_id` **(mới, v1.2)** → join `catalog.lookup_value` category `port` | Hiển thị dạng "[Tên cảng POL] – [Tên cảng POD]" |
| Thời gian bắt đầu/kết thúc | `core.voyage.start_date`/`end_date` | OK |
| Khai thác viên | `core.voyage.operator_user_id` → `security.app_user.full_name` | OK |
| Người kiểm tra, Lãnh đạo bộ phận (chữ ký) | `core.voyage.checked_by` / `approved_by` **(mới, v1.2)** → `security.app_user.full_name` | Chọn trực tiếp trên voyage (phương án đơn giản đã chốt, KHÔNG xây cơ chế duyệt cấp voyage riêng) |
| Mã số tài liệu, Ngày ban hành, Phiên bản mẫu | **KHÔNG phải dữ liệu nghiệp vụ** | Thông tin MẪU BIỂU cố định — lưu như config/constant trong code. Riêng "Số hiệu chứng từ" theo từng loại (mục 2.2) dùng `catalog.document_type.form_code` **(mới, v1.2)** |

### 2.2 Danh mục tài liệu chuyến (checklist) — map field

| Cột trên mẫu | Nguồn dữ liệu |
|---|---|
| TT, Tên chứng từ | `catalog.document_type.name` join `catalog.document_group` (liệt kê **TẤT CẢ** document_type đang active, kể cả loại chưa phát sinh document nào trong chuyến này — nay luôn có sẵn nhờ trigger tự-tạo document ở schema v1.2) |
| Số hiệu chứng từ | `catalog.document_type.form_code` **(mới, v1.2)** |
| Cột "C", "K", "B" | **[ĐÃ CHỐT]** = "**C**ó / **K**hông / **B**ỏ" — trạng thái chứng từ tại thời điểm in, tick đúng 1 trong 3 cột cho mỗi dòng document_type: **Có** = `docs.document.status='sufficient'` (đã có file hiện hành); **Không** = `status IN ('missing','overdue','pending')` (chưa có/chưa đủ); **Bỏ** = `status='not_applicable'` (không phát sinh/bỏ qua với chuyến này). Tick tự động tính theo `status` hiện tại, KHÔNG phải checkbox tick tay khi in. |
| Số bản | `docs.document.copies_required` (nếu document đã tồn tại) hoặc `catalog.document_type.copies_required_default` (nếu chưa phát sinh) |

### 2.3 API endpoints — **CẦN TẠO MỚI**

| Method | Route | Input | Output | Permission |
|---|---|---|---|---|
| GET | `/api/voyages/:voyageId/print-manifest` | — | toàn bộ dữ liệu trang bìa + danh mục (nhiều bảng join) | `print` @ module `voyage` |
| GET | `/api/documents/:id/print-preview` | — | dữ liệu 1 chứng từ cụ thể để render preview in | `print` @ document_type_id |
| POST | `/api/voyages/:voyageId/print/export-pdf` | `{documentIds?: [], includeCover: bool, includeManifest: bool, watermark?}` | file PDF gộp | `print` — xem quy tắc mục 3 |
| — | Ghi log in ấn | | | **[ĐÃ CHỐT]** Có — mỗi lần in/xuất ghi 1 dòng `audit.audit_log`, `action_type='update'`, mô tả rõ "đã in/xuất PDF chứng từ X" hoặc "đã xuất PDF gộp hồ sơ chuyến Y" |

---

## 3. Phân quyền chi phối UI

| Phần tử UI | `action` | Scope | Khi KHÔNG có quyền |
|---|---|---|---|
| Vào được màn hình | `print` | module `voyage` | Chặn truy cập route |
| 1 chứng từ trong danh sách trái | `print` | `document_type_id` của dòng đó | Ẩn khỏi danh sách (không hiện để chọn) |
| Nút "In chứng từ" | `print` | `document_type_id` của chứng từ đang xem | Disable |
| Nút "Xuất PDF gộp hồ sơ" | `print` | **[ĐÃ CHỐT]** Chỉ cần `print` @ module `voyage` để vào được chức năng — chứng từ nào thiếu quyền `print` riêng thì **tự động loại trừ** khỏi bản PDF gộp (không chặn toàn bộ), liệt kê rõ trong log/thông báo sau khi xuất | — |

---

## 4. Sơ đồ trạng thái màn hình

| Trạng thái | Điều kiện | UI | Chuyển sang |
|---|---|---|---|
| `loading` | Mount | Skeleton danh sách trái + preview | `success`, `error` |
| `error` | Không tải được manifest | Thông báo lỗi | `loading` (thử lại) |
| `success` | Có data, chọn sẵn document đầu tiên (hoặc theo `?documentId=`) | Nội dung chính | `printing`, `exporting` |
| `printing` | Bấm "In chứng từ" | Disable nút, tránh double-click; nếu dùng `window.print()` thì trạng thái này chỉ tồn tại rất ngắn | `success` |
| `exporting` | Bấm "Xuất PDF gộp hồ sơ" | Progress bar/spinner (có thể mất vài giây với hồ sơ nhiều chứng từ), disable nút | `success` (tải file xong) hoặc `export-error` |
| `export-error` | Lỗi khi gộp PDF (vd 1 file gốc hỏng/thiếu) | Thông báo rõ **chứng từ nào** gây lỗi, cho phép loại trừ và thử lại | `exporting` (thử lại) |

---

## 5. Bảng hành vi tương tác

| # | Trigger | Điều kiện | Hệ thống xử lý | Kết quả | Audit? |
|---|---|---|---|---|---|
| 1 | Click item trong danh sách trái | — | `selectDoc()` — giữ nguyên logic mockup: đổi preview canvas, cập nhật title/badge/page-info trên `viewer-ribbon` | Preview đổi nội dung | Không |
| 2 | Gõ vào ô "Lọc chứng từ" (trái) | — | Lọc danh sách theo tên, debounce ~300ms, client-side (data đã tải hết vì 1 hồ sơ không quá nhiều chứng từ) | Danh sách lọc | Không |
| 3 | Click tab "In ấn"/"Thông tin" (phải) | — | `setPane3()` — giữ nguyên | Đổi nội dung panel phải | Không |
| 4 | ~~Đổi dropdown "Máy in"~~ | — | **[ĐÃ CHỐT — BỎ]** Dùng `window.print()` chuẩn trình duyệt, trình duyệt tự hiện dialog chọn máy in của OS. **AI KHÔNG code dropdown "Máy in"** khi chuyển từ mockup sang code thật — bỏ hẳn field này khỏi form tuỳ chọn in | — | — |
| 5 | Chọn radio "Phạm vi in" (Chứng từ này / Cả hồ sơ chuyến) | — | Đổi nội dung sẽ được đưa vào bản in/xuất | Preview có thể đổi để phản ánh phạm vi (hoặc giữ nguyên, chỉ ảnh hưởng lúc in) | Không |
| 6 | Chọn radio "Trang" (Tất cả / Trang cụ thể) | Chứng từ có nhiều trang | Giới hạn phạm vi trang khi in | — | Không |
| 7 | Bấm +/- "Số bản in" | — | Tăng giảm, min=1, **[ĐÃ CHỐT]** không giới hạn max | Số hiển thị đổi | Không |
| 8 | Đổi "Khổ giấy"/"Hướng" | — | Ảnh hưởng CSS `@page` khi in (`size: A4 portrait/landscape`) | Preview có thể đổi tỉ lệ tương ứng | Không |
| 9 | Đổi "Đóng dấu watermark" | — | Overlay watermark text lên preview VÀ lên bản in thật — **làm động** (mockup hiện chỉ có 1 watermark tĩnh "ĐÃ ĐỐI CHIẾU" hard-code trong HTML mẫu) | Preview cập nhật watermark | Không |
| 10 | Click "In chứng từ" | — | `window.print()` (đã chốt bỏ dropdown máy in ở #4) với CSS `@media print` riêng (ẩn toolbar/sidebar, chỉ giữ nội dung `doc-page`), áp khổ giấy/hướng/watermark đã chọn, lặp theo "Số bản in" (không giới hạn) | Dialog in của trình duyệt mở ra | Có — `action_type='update'`, mô tả "đã in chứng từ X" |
| 11 | Click "Xuất PDF gộp hồ sơ" | — | Gọi API export-pdf → backend merge: trang bìa (tự sinh từ template) + trang danh mục checklist (tự sinh) + toàn bộ file chứng từ hiện hành (convert ảnh→PDF nếu cần) → trả file .pdf | Tải file .pdf về máy | Có — `download` |
| 12 | Kéo splitter 3a/3b | — | Resize panel trái/phải (đã có `makeResizable` trong mockup, giữ nguyên) | Panel đổi width | Không |
| 13 | Click zoom/rotate/page-nav trên `viewer-ribbon` | — | **Chưa wiring trong mockup** — dùng chung logic với Screen 2 (`<DocumentViewer>`), xem spec Screen 2 mục 5 hàng #14 | Preview thay đổi | Không |

---

## 6. Quy tắc validate theo field

| Field | Điều kiện | Ràng buộc | Message lỗi |
|---|---|---|---|
| "Trang" (khi chọn "Trang cụ thể") | Bắt buộc nếu chọn radio này | Định dạng số/range hợp lệ (vd `1-3,5`), nằm trong tổng số trang thật của file | "Phạm vi trang không hợp lệ" |
| "Số bản in" | Luôn | Số nguyên 1–50 | "Số bản phải từ 1 đến 50" |

---

## 7. Case đặc biệt / Edge case

- Chứng từ chưa có version (status=`missing`) → không có nội dung để in — ẩn khỏi danh sách trái hoặc hiện disabled kèm ghi chú "Chưa có tệp, không thể in".
- Chọn "Cả hồ sơ chuyến" nhưng có chứng từ đang thiếu file → **[ĐÃ CHỐT]** tự động bỏ qua, liệt kê rõ đã bỏ qua chứng từ nào trong thông báo sau khi xuất xong, không chặn toàn bộ.
- File version hiện hành là ảnh (JPG/PNG/TIFF) thay vì PDF → cần convert sang PDF khi gộp (thư viện xử lý ảnh→PDF phía backend, vd `pdf-lib` + `sharp`).
- Hồ sơ có rất nhiều chứng từ lặp (vd Báo cáo vị trí hàng ngày × 30 bản) → PDF gộp có thể rất nặng — cân nhắc cho phép loại trừ theo `document_group` khi xuất (checkbox chọn nhóm nào đưa vào bản gộp) thay vì luôn gộp tuyệt đối tất cả.
- Cột "C/K/B" trong danh mục — **[ĐÃ CHỐT]** tính toán động theo `docs.document.status` (Có/Không/Bỏ, xem mục 2.2), KHÔNG phải checkbox tick tay khi in.

---

## 8. Component mapping

| Vùng UI | Component | Ghi chú |
|---|---|---|
| Danh sách chứng từ trái | `<DocumentPickerList>` | Component mới |
| Preview | `<DocumentViewer>` | **Dùng chung với Screen 2** — tránh code 2 viewer riêng biệt |
| Form tuỳ chọn in | `<PrintOptionsPanel>` | Component mới |
| Trang bìa | `<PrintTemplateCoverPage>` | Tách riêng khỏi UI thường, tối ưu cho `@media print`, nhận data qua props (không tự fetch) |
| Trang danh mục checklist | `<PrintTemplateManifest>` | Tương tự — tách riêng, dễ chỉnh khi công ty đổi mẫu biểu |

---

## 9. Acceptance criteria / Definition of Done
- [ ] Danh sách trái chỉ hiện chứng từ có quyền `print`, chọn đúng preview tương ứng
- [ ] Toàn bộ field [GAP SCHEMA] ở mục 2.1/2.2 đã có quyết định rõ ràng (bổ sung schema hoặc bỏ khỏi mẫu in) trước khi code
- [ ] Cột "C/K/B" đã được làm rõ nghĩa và code đúng logic thật (không phải đoán)
- [ ] In 1 chứng từ và xuất PDF gộp đều hoạt động đúng, áp đúng khổ giấy/hướng/watermark đã chọn
- [ ] Trường hợp thiếu file khi xuất "Cả hồ sơ" xử lý đúng theo phương án đã chốt (mục 7)
- [ ] `npx tsc --noEmit` và `npx next build` sạch, route trả HTTP 200

---

## 10. Ghi chú kỹ thuật khác
- `@media print` CSS cần thiết kế riêng, kỹ lưỡng: ẩn hoàn toàn ribbon/sidebar/toolbar khi in thật qua `window.print()`, chỉ giữ nội dung `doc-page`.
- Thư viện đề xuất: `react-to-print` (in trực tiếp qua trình duyệt) cho hành vi "In chứng từ"; `pdf-lib` hoặc `pdfkit` phía backend cho "Xuất PDF gộp hồ sơ" (cần merge nhiều PDF + convert ảnh + tự sinh trang bìa/danh mục).
- Trang bìa + danh mục là **mẫu biểu cố định theo ISO công ty** (mã `HS-02-01`) — nên tách thành template/config riêng (constant hoặc bảng `catalog.print_template` nếu công ty có nhiều mẫu và hay đổi), không hard-code lẫn trong logic component chính.

---

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Cột "C/K/B" = Có/Không/Bỏ, tự tính theo `docs.document.status` (mục 2.2)
2. Tất cả gap schema (đơn vị khai thác, cargo, tuyến hành trình, người kiểm tra/duyệt, form_code) đã vá vào **schema v1.2** (mục 2.1, 2.2)
3. Có ghi `audit.audit_log` mỗi lần in/xuất (mục 2.3)
4. "Xuất PDF gộp hồ sơ": tự loại trừ chứng từ thiếu quyền, không chặn toàn bộ (mục 3)
5. Bỏ hẳn dropdown "Máy in", dùng `window.print()` (mục 5 #4)
6. "Số bản in": không giới hạn (mục 5 #7)
7. "Cả hồ sơ chuyến" thiếu file: bỏ qua + liệt kê rõ, không chặn (mục 7)
