# Đặc tả hành vi màn hình: Chi tiết chứng từ
**Nguồn mockup:** `document_management_mockup__8_.html` — `#win2` (SCREEN 2)
**Đối chiếu schema:** `DVP_Database_Schema_v1.1.sql`

> ⚠️ **[ĐÃ CHỐT]** = quyết định cuối cùng sau rà soát với Thảo. File này không còn điểm mở nào.
> Khác với Screen 1, màn này có JS **đã wiring thật** trong mockup (`setDocMode`, `setPane`,
> `ocrPanelSearch`, `toggleOcrSearchBar`) — các hành vi đó giữ nguyên logic, chỉ nối thêm gọi API thật.

---

## 0. Metadata

| | |
|---|---|
| Tên màn hình | Chi tiết chứng từ |
| Route | `/voyages/[voyageId]/documents/[documentId]` |
| Bảng DB liên quan | `docs.document`, `docs.document_version`, `docs.extract_field`, `catalog.extract_field_template`, `catalog.document_type`, `security.app_user` |
| `module_code` | `voyage`, scope chi tiết theo `document_type_id` của document đang xem |
| Vai trò thường dùng | Người phụ trách chứng từ đó (Khai Thác/Kế Toán...), Quản trị hệ thống |
| Độ ưu tiên code | **Cao** |
| Màn hình liên quan | Vào từ: Danh mục chứng từ (click dòng/icon). Điều hướng tới: In ấn (Screen 3) khi bấm "In"; Phê duyệt (Screen 8) khi nộp duyệt (không xử lý duyệt tại đây) |

---

## 1. Mục đích & phạm vi

**User story:** "Là người phụ trách, tôi muốn xem/chỉnh sửa thông tin, trích yếu nội dung, quản lý phiên bản tệp, và tra cứu nội dung OCR của 1 chứng từ cụ thể."

**Trong phạm vi:**
- 3 chế độ: Xem / Thêm mới / Chỉnh sửa (toggle field editable, đã có JS `setDocMode`)
- 4 tab: Thông tin chung, Trích yếu, Phiên bản, Nội dung OCR
- Tải lên phiên bản mới (tự động thành version hiện hành, version cũ chuyển "đã thay thế")
- Xem preview file (PDF/ảnh) bên phải, zoom/xoay/điều hướng trang
- Tìm kiếm nội dung OCR ở 2 nơi: panel trong tab OCR, và overlay trên preview

**KHÔNG thuộc phạm vi màn hình này:**
- Phê duyệt chứng từ → **Phê duyệt tài liệu (Screen 8)**
- In ấn/xuất PDF → **Xem & In (Screen 3)**
- Xem danh sách nhiều chứng từ cùng lúc → **Danh mục chứng từ (Screen 1)**

---

## 2. Data contract

### 2.1 Bảng/cột DB

| Bảng | Cột | Vị trí UI |
|---|---|---|
| `catalog.document_type` | `name`, `group_id`, `mandatory_default` | Tab "Thông tin chung" — nhóm "Phân loại" (readonly, xem mục 6 về lỗi thiết kế field "Tên chứng từ") |
| `docs.document` | `mandatory`, `copies_required`, `status`, `occurred_at`, `expires_at`, `created_at/by`, `updated_at/by` | Tab "Thông tin chung" — nhóm "Thuộc tính" + "Nhật ký" |
| `docs.extract_field` + `catalog.extract_field_template` | `label`/`custom_label`, `value` | Tab "Trích yếu" |
| `docs.document_version` | `version_no`, `file_name`, `file_size_bytes`, `uploaded_by`, `uploaded_at`, `is_current`, `mime_type` | Tab "Phiên bản" |
| `docs.document_version` | `ocr_text`, `ocr_confidence`, `ocr_status` | Tab "Nội dung OCR" |
| `core.vessel`, `core.voyage` | `name`, `voyage_code` | Nhóm "Phân loại" — Tàu/Chuyến (readonly) |

### 2.2 API endpoints — **CẦN TẠO MỚI**

| Method | Route | Input | Output | Permission |
|---|---|---|---|---|
| GET | `/api/documents/:id` | — | full detail (document + extract_fields + versions + current version) | `view` |
| PATCH | `/api/documents/:id` | field đã sửa (mode Chỉnh sửa) | document cập nhật | `edit` |
| POST | `/api/voyages/:voyageId/documents` | `{document_type_id, ...}` (mode Thêm mới) | document mới | `create` |
| DELETE | `/api/documents/:id` | — | soft-delete | `delete` |
| POST | `/api/documents/:id/versions` | multipart file | version mới, `is_current=true` | `edit` |
| GET | `/api/documents/:id/versions/:versionId/download` | — | proxy tải file | `view` |
| GET | `/api/documents/:id/versions/compare` | `?v1=&v2=` | **[ĐÃ CHỐT]** trả về 2 version để render side-by-side (xem mục 5, hàng #17 "So sánh") | `view` |
| POST | `/api/documents/:id/extract-fields` | `{custom_label, value}` | field tự do mới | `edit` |

---

## 3. Phân quyền chi phối UI

| Phần tử UI | `action` | Khi KHÔNG có quyền |
|---|---|---|
| Nút "Thêm mới" | `create` @ document_type bất kỳ | Ẩn |
| Nút "Chỉnh sửa" | `edit` @ document_type của document đang xem | Ẩn hẳn (không chỉ disable, vì đây là hành động chính) |
| Nút "Xoá" | `delete` | Ẩn |
| Nút "Thêm phiên bản" / dropzone | `edit` | Ẩn dropzone, hiện text "Bạn không có quyền tải phiên bản mới" |
| Nút "Tải xuống", icon download trên vercard | `view` | Ẩn icon |
| Nút "So sánh" | `view` | Ẩn |
| Nút "In" | `print` | Ẩn |
| Nút "Chia sẻ" | **[ĐÃ CHỐT]** chia sẻ nội bộ qua `notify.notification`, xem mục 5 #19 | — |
| "Thêm đầu mục trích yếu" | `edit` (chỉ hiện khi đang ở mode Chỉnh sửa/Thêm mới, đã đúng theo mockup `mode-locked`) | Ẩn |
| **Toàn bộ nhóm THAO TÁC/GHI DỮ LIỆU/TỆP TIN** | — | Disable toàn bộ nếu `voyage.status='closed'` |

---

## 4. Sơ đồ trạng thái màn hình

| Trạng thái | Điều kiện | UI | Chuyển sang |
|---|---|---|---|
| `loading` | Mount / đổi documentId | Skeleton 2 cột (form trái + preview phải) | `success`, `error` |
| `error` | API lỗi/không có quyền | Thông báo rõ nguyên nhân | `loading` (thử lại) |
| `success` | Có data | Nội dung chính, mode mặc định = **Xem** | `editing`, `adding` |
| `editing` | Bấm "Chỉnh sửa" | Field enable theo `.ef`, `chipToggle`/`addFieldBtn` mở khoá (đã có JS `setDocMode`) | `saving`, `success` (Huỷ) |
| `adding` | Bấm "Thêm mới" | Field trống + enable, tab tự chuyển về "Thông tin chung" (đã có JS) | `saving`, `success` (Huỷ) |
| `saving` | Bấm "Lưu" | Disable nút Lưu/Huỷ, spinner nhỏ trên nút Lưu | `success` (thành công) hoặc `editing`/`adding` (lỗi validate, giữ nguyên field đã nhập) |
| `uploading-version` | Đang tải file version mới | Progress bar trên dropzone, disable dropzone tránh double-upload | `success` (xong) hoặc hiện lỗi giữ nguyên `uploading-version` (thử lại) |
| `ocr-pending` | `ocr_status` của version hiện hành = `pending`/`processing` khi mở tab OCR | Thông báo "Đang xử lý OCR, quay lại sau" thay vì text rỗng | tự chuyển khi `ocr_status='done'` (poll hoặc Realtime) |

---

## 5. Bảng hành vi tương tác

| # | Trigger | Điều kiện | Hệ thống xử lý | Kết quả | Audit? |
|---|---|---|---|---|---|
| 1 | Click "Thêm mới"/"Chỉnh sửa"/"Huỷ" | — | `setDocMode()` — **giữ nguyên logic mockup**: toggle `.ef` disabled, toggle mode-locked, toggle nút Lưu/Huỷ | Badge mode đổi, field enable/disable | Không |
| 2 | Click "Lưu" | Đang ở `editing`/`adding` | **Khác mockup** (mockup hiện chỉ đổi mode, KHÔNG gọi API thật): validate toàn bộ field bắt buộc → gọi PATCH/POST → thành công thì `setDocMode('view')` + toast + refetch; lỗi thì giữ nguyên mode + hiện lỗi field | Toast + data cập nhật | Có — `create`/`update` |
| 3 | Click "Huỷ" | Đang ở `editing`/`adding` và có thay đổi chưa lưu | Confirm dialog "Bạn có thay đổi chưa lưu, huỷ bỏ?" → revert field về giá trị gốc, `setDocMode('view')` | Field về giá trị cũ | Không |
| 4 | Click tab pane (4 tab) | — | `setPane()` — giữ nguyên (đã hoạt động đúng trong mockup) | Đổi nội dung pane | Không |
| 5 | Click "Thêm đầu mục trích yếu" | Mode editing/adding | Thêm 1 dòng `extract_field` trống (`custom_label` + `value` tự nhập) | Dòng mới xuất hiện, focus vào label | Không (log khi Lưu) |
| 6 | Kéo thả / click dropzone (tab Phiên bản) | Có quyền `edit`, voyage `open` | Validate định dạng PDF/JPG/PNG/TIFF + ≤50MB (đúng theo text mockup) → upload → tạo `document_version` mới `is_current=true`, version cũ tự chuyển `is_current=false` | Version mới lên đầu danh sách, tag "Hiện hành" chuyển sang nó | Có — `action_type='upload'` |
| 7 | Click icon eye trên vercard (bất kỳ version) | — | Hiện file version đó ở preview bên phải (không nhất thiết là hiện hành) | Preview đổi nội dung | Không |
| 8 | Click icon download trên vercard hiện hành | — | Tải file version đó | File tải về | Có — `download` |
| 9 | Click icon clock-rotate-left trên vercard cũ | — | **[ĐÃ CHỐT]** coi như trùng chức năng "xem" (mở version đó trong preview) | Preview đổi nội dung | Không |
| 10 | Gõ vào ô tìm kiếm OCR panel (tab Nội dung OCR) | — | **[ĐÃ CHỐT]** KHÁC mockup: làm đầy đủ — tìm TẤT CẢ kết quả khớp trong `ocr_text`, highlight toàn bộ, đếm đúng "X/Y" (không chỉ 1 kết quả đầu như mockup demo) | Highlight tất cả từ khớp, đếm đúng số lượng | Không |
| 11 | Click nút mũi tên `oc-nav` (prev/next) | Có ≥2 kết quả | **[ĐÃ CHỐT]** wiring đầy đủ điều hướng giữa các kết quả, scroll/focus tới kết quả đang chọn (khớp quyết định #10 — tìm tất cả) | Kết quả active đổi, đếm "X/Y" cập nhật | Không |
| 12 | Click icon kính lúp trên preview-toolbar (phải) | — | `toggleOcrSearchBar()` — giữ nguyên, mở/đóng overlay tìm kiếm trên preview | Overlay hiện/ẩn | Không |
| 13 | Gõ vào ô OCR search bar (overlay trên preview) | — | **[ĐÃ CHỐT]** Đồng bộ với ô tìm kiếm ở tab OCR panel (#10) — dùng chung 1 state tìm kiếm, chỉ khác vị trí hiển thị. Gõ ở 1 trong 2 nơi thì nơi kia cũng cập nhật theo (2 UI, 1 nguồn dữ liệu) | Highlight đồng bộ ở cả overlay lẫn panel | Không |
| 14 | Click zoom/fit/rotate/chuyển trang trên preview-toolbar | — | **[MẶC ĐỊNH — không có phản hồi khác]** zoom: nút +/- hoặc slider 50%-200%, bước 25%; rotate: xoay 90°/lần click, tối đa 360° (quay vòng); page nav: mũi tên trái/phải chuyển trang cho file nhiều trang (PDF/TIFF), disable khi chỉ có 1 trang | Preview thay đổi tương ứng | Không |
| 15 | Click "Thêm phiên bản" (ribbon) | Có quyền edit | Chuyển sang tab "Phiên bản" + focus dropzone | Đổi tab | Không |
| 16 | Click "Tải xuống" (ribbon) | — | Tải version hiện hành | File tải về | Có — `download` |
| 17 | Click "So sánh" (ribbon) | ≥2 version | **[ĐÃ CHỐT]** So 2 file cạnh nhau (side-by-side `<DocumentViewer>` × 2, mỗi bên chọn 1 version) — KHÔNG phải so diff trích yếu | Mở view 2 cột | — |
| 18 | Click "In" (ribbon) | — | Điều hướng sang Screen 3 (`/voyages/:id/print?documentId=...`), chứng từ này được chọn sẵn trong danh sách trái | Chuyển màn hình | Không |
| 19 | Click "Chia sẻ" (ribbon) | — | **[ĐÃ CHỐT — bản đầu tối giản]** Chỉ chia sẻ NỘI BỘ: mở picker chọn user khác trong hệ thống → gửi 1 dòng `notify.notification` (type='todo') kèm `related_object_id` trỏ tới document này, KHÔNG xây cơ chế share link ra ngoài hệ thống (không cần bảng mới, tận dụng `notify.notification` sẵn có) | Toast "Đã chia sẻ với [tên]" | Có — `action_type='update'`, mô tả "đã chia sẻ" |
| 20 | Click "Xoá" (ribbon) | Có quyền delete, voyage open | Confirm dialog → soft-delete → điều hướng quay lại Screen 1 | Chuyển màn hình | Có — `delete` |

---

## 6. Quy tắc validate theo field

> ⚠️ **Phát hiện quan trọng khi đối chiếu schema:** trường "Tên chứng từ" trong tab Thông tin chung
> ở mockup là `<input class="ef" disabled value="Vận đơn gốc...">` — khi bật mode Chỉnh sửa, class
> `.ef` sẽ **enable input này thành text tự do có thể sửa**. Điều này **SAI** so với thiết kế DB:
> tên chứng từ nằm ở `catalog.document_type.name`, dùng CHUNG cho mọi document cùng loại trong toàn
> hệ thống — nếu cho sửa trực tiếp ở đây sẽ vô tình đổi tên loại chứng từ cho TẤT CẢ chuyến khác.
> **AI KHÔNG được code theo đúng mockup ở điểm này.** Phải đổi thành 1 trong 2 cách:
> (a) field readonly vĩnh viễn kể cả khi Chỉnh sửa (chỉ đổi được qua đổi `document_type_id` — tức
> thực chất là xoá + tạo lại document khác loại), hoặc
> (b) đổi thành `<select>` chọn `document_type_id` khác (giống style "Thêm mới" ở Screen 1).
> **[ĐÃ CHỐT]** Chọn phương án (a) — readonly vĩnh viễn.

| Field | Bắt buộc khi | Ràng buộc | Message lỗi |
|---|---|---|---|
| `document_type_id` (mode Thêm mới) | Luôn | Chọn từ danh sách có sẵn (dropdown, không nhập tự do) | "Vui lòng chọn loại chứng từ" |
| `occurred_at` | Nếu `mandatory=true` | Ngày hợp lệ | "Vui lòng nhập ngày phát sinh" |
| `expires_at` | Không bắt buộc | Nếu nhập, phải ≥ `occurred_at` | "Ngày hết hạn phải sau ngày phát sinh" |
| `copies_required` | Không bắt buộc | Số nguyên dương | "Số bản phải lớn hơn 0" |
| `extract_field.value` | Theo `is_required` của template | Format theo `data_type` (text/number/date/currency/boolean) | Tương ứng từng loại, vd "Vui lòng nhập số hợp lệ" |
| File upload (dropzone) | Khi thêm version | PDF/JPG/PNG/TIFF, ≤50MB | "Định dạng không hỗ trợ" / "Tệp vượt quá 50MB" |

---

## 7. Case đặc biệt / Edge case

- Version hiện hành bị xoá mềm bởi người khác trong lúc đang xem → preview hiện cảnh báo "Phiên bản đang xem đã bị gỡ bỏ", đề nghị tải lại.
- Upload file trùng checksum với version đã có → **[ĐÃ CHỐT]** Chặn + thông báo rõ ràng ("File này đã tồn tại, trùng với phiên bản vN") — khớp với `uk_document_version_checksum` đã thêm ở schema v1.2. Backend trả lỗi 409, frontend hiện toast lỗi, KHÔNG tạo version mới.
- `ocr_status` chưa `done` khi mở tab OCR → hiện trạng thái xử lý (mục 4), không hiện text rỗng gây hiểu lầm là "không có nội dung".
- Đang ở mode Chỉnh sửa/Thêm mới mà chuyển tab hoặc điều hướng đi nơi khác → cảnh báo mất dữ liệu chưa lưu (`beforeunload` / confirm dialog nội bộ router).
- File nhiều trang (PDF/TIFF multi-page) — mockup mẫu chỉ có 1 trang nên `pagestrip` chỉ có 1 thumbnail — code thật cần render đủ thumbnail theo số trang thật.
- Document thuộc nhóm Khiếu nại (`docs.claim` tồn tại) → **[ĐÃ CHỐT]** có thêm 1 fieldgrp riêng "Thông tin khiếu nại" khi `document_type` thuộc nhóm Khiếu nại, dùng các cột sẵn có ở `docs.claim` (mục C2.9).

---

## 8. Component mapping

| Vùng UI | Component | Ghi chú |
|---|---|---|
| Tab pane | `<Tabs>` (shadcn) | 4 tab |
| Form field readonly/editable | `<FormField mode={view\|edit} />` | Toggle theo `setDocMode` |
| Danh sách version | `<VersionList>` | Component mới |
| Upload | `<FileDropzone>` | Cần xác định luồng: client upload thẳng lên Google Drive (cần xử lý OAuth/service account phía backend) hay qua proxy backend |
| Preview file | `<DocumentViewer>` | **Component mới, phức tạp nhất màn này** — PDF.js cho PDF, `<img>` cho ảnh, cần zoom/rotate/multi-page/OCR-highlight-overlay. Khuyến nghị dùng chung với Screen 3. |
| OCR search box | `<OcrSearchBox>` | Dùng ở cả 2 nơi (panel + overlay) — cân nhắc 1 component chung, 2 vị trí hiển thị |

---

## 9. Acceptance criteria / Definition of Done
- [ ] 3 mode Xem/Thêm mới/Chỉnh sửa hoạt động đúng như JS mockup, cộng thêm gọi API thật khi Lưu
- [ ] Field "Tên chứng từ" đã sửa đúng theo cảnh báo mục 6 (không cho sửa tự do tên document_type)
- [ ] Upload version mới tự động set `is_current`, version cũ chuyển "đã thay thế", `document.status` tự tính lại (đã có trigger DB)
- [ ] OCR search hoạt động đúng theo phương án đã chốt ở #10/#11 (đơn giản hoặc đầy đủ)
- [ ] Toàn bộ nút tuân đúng bảng phân quyền mục 3
- [ ] Cảnh báo mất dữ liệu khi rời trang lúc đang edit
- [x] Toàn bộ điểm cần xác nhận đã được Thảo chốt (xem `Consolidated_Confirmations.md` + mục "Quyết định cuối cùng" trên)

---

## 10. Ghi chú kỹ thuật khác
- Upload lên Google Drive (resumable, tới 50MB) — quyết định kiến trúc: client gọi trực tiếp Google Drive API (cần OAuth per-user hoặc service account share quyền) hay qua backend proxy (đơn giản hơn về bảo mật, nhưng tốn băng thông server).
- OCR chạy async theo `ocr_status` đã thiết kế sẵn ở schema v1.1 — cần polling (interval nhẹ) hoặc Supabase Realtime subscribe `docs.document_version` để tự cập nhật khi OCR xong, không bắt người dùng tự bấm làm mới.
- Form state nên dùng React Hook Form (hoặc tương đương) để track dirty state phục vụ cảnh báo mất dữ liệu (edge case cuối mục 7).

---

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Field "Tên chứng từ": **readonly vĩnh viễn**, đổi loại chỉ qua chọn `document_type_id` khác (mục 6)
2. Icon clock-rotate-left trên vercard cũ: coi như trùng chức năng "xem" (#9)
3. OCR search: làm đầy đủ — tìm TẤT CẢ kết quả + điều hướng prev/next (#10, #11)
4. OCR search overlay trên preview: **đồng bộ** với OCR panel, dùng chung 1 state (#13)
5. Zoom/rotate/page nav: áp dụng theo mặc định mô tả ở #14 (zoom 50-200% bước 25%, rotate 90°/click, page nav mũi tên)
6. "So sánh": **so 2 file cạnh nhau** (side-by-side viewer), không phải so trích yếu (#17)
7. "Chia sẻ": bản đầu chỉ chia sẻ nội bộ qua `notify.notification`, không xây cơ chế share link ra ngoài (#19)
8. Upload trùng checksum: **chặn + thông báo** — đã thêm `uk_document_version_checksum` vào schema v1.2 (mục 7)
9. Có thêm fieldgrp "Thông tin khiếu nại" khi document thuộc nhóm Khiếu nại: **có** — dùng cột sẵn có ở `docs.claim`

## Bổ sung ngoài phạm vi ban đầu (theo yêu cầu — dùng dữ liệu voyage mới ở schema v1.2)
Tab "Thông tin chung" nên hiển thị thêm (readonly) khi liên quan: `core.voyage.checked_by`/`approved_by` nếu document thuộc bước duyệt cấp voyage — thực ra 2 field này chủ yếu phục vụ trang bìa in ấn (Screen 3), không bắt buộc hiện ở Screen 2, chỉ ghi chú để nhất quán nếu cần mở rộng sau.
