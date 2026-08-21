# Đặc tả hành vi màn hình: Danh mục chứng từ chuyến đi
**Nguồn mockup:** `document_management_mockup__8_.html` — `#win1` (SCREEN 1)
**Đối chiếu schema:** `DVP_Database_Schema_v1.1.sql`

> ⚠️ Ký hiệu: **[ĐÃ CHỐT]** = quyết định cuối cùng sau khi rà soát với Thảo (xem `Consolidated_Confirmations.md`). **[GAP SCHEMA]** = đã vá vào schema v1.2. File này không còn điểm mở nào.

---

## 0. Metadata

| | |
|---|---|
| Tên màn hình | Danh mục chứng từ chuyến đi |
| Route (Next.js) | `/voyages/[voyageId]/documents` *(giả định theo convention — xác nhận lại nếu routing thực tế khác)* |
| Bảng DB liên quan | `docs.document`, `docs.document_version`, `catalog.document_type`, `catalog.document_group`, `docs.claim`, `core.voyage`, `core.vessel` |
| `module_code` phân quyền | `voyage` (kèm scope chi tiết theo `document_type_id`/`document_group_id` cho từng hành động trên dòng) |
| Vai trò thường dùng | Khai Thác (tạo/sửa), Kế Toán/Ban Giám Đốc (chỉ xem), Quản trị hệ thống (toàn quyền) |
| Độ ưu tiên code | **Cao** — màn hình trung tâm nhất, entry point sau khi chọn chuyến |
| Màn hình liên quan | Vào từ: Dashboard, cây điều hướng chọn Năm/Tàu/Chuyến. Điều hướng tới: Document Detail (Screen 2) khi xem/sửa 1 chứng từ; Đóng hồ sơ chuyến khi hoàn tất. |

---

## 1. Mục đích & phạm vi

**User story:** "Là Điều phối viên/Khai thác, tôi muốn xem toàn bộ danh sách chứng từ của 1 chuyến đi, nhóm theo loại, biết ngay chứng từ nào thiếu/quá hạn, để xử lý kịp thời trước khi đóng hồ sơ."

**Trong phạm vi màn hình này:**
- Liệt kê chứng từ của 1 chuyến, nhóm theo `document_group` (hoặc theo trạng thái/không nhóm)
- Lọc theo năm/tàu/chuyến/nhóm/trạng thái/bắt buộc, tìm nhanh toàn cục
- Xem nhanh tổng quan (donut trạng thái + KPI: bắt buộc đã đủ, tổng version, dung lượng)
- Chuyển đổi Bảng ⇄ Thẻ
- Điều hướng sang xem/tải/sửa/xem lịch sử từng chứng từ (mở Document Detail)
- Thêm mới 1 dòng document (gán document_type) / xoá dòng document

**KHÔNG thuộc phạm vi màn hình này** (thuộc màn hình khác):
- Upload file thực tế, xem preview nội dung, tìm kiếm OCR toàn văn → **Document Detail (Screen 2)**
- Tạo mới 1 chuyến đi → **Khởi tạo chuyến (Voyage Init)**
- Đóng hồ sơ chuyến → **Đóng hồ sơ chuyến (Voyage Closure)**
- Phê duyệt chứng từ (dù badge "Chờ duyệt" hiển thị ở đây) → **Phê duyệt tài liệu (Screen 8)**, màn này chỉ hiển thị trạng thái, không xử lý duyệt tại chỗ

---

## 2. Data contract

### 2.1 Bảng/cột DB dùng trực tiếp

| Bảng | Cột | Dùng ở đâu trên UI |
|---|---|---|
| `core.voyage` | `voyage_code`, `vessel_id` | Breadcrumb "Chuyến 05/2026" |
| `core.vessel` | `name` | Breadcrumb "VTC OCEAN 09" |
| `catalog.document_group` | `name`, `icon` | Header nhóm trong bảng/thẻ, node cấp 4 trong cây |
| `catalog.document_type` | `name`, `mandatory_default`, `icon`, `icon_color` | Tên chứng từ, icon+màu icon file |
| `docs.document` | `id`, `mandatory`, `copies_required`, `status`, `sla_due_at`, `deleted_at` | Cột "Bắt buộc" (★/☆), "Số bản", badge "Trạng thái" |
| `docs.document_version` | `version_no`, `is_current`, `uploaded_at`, `uploaded_by` | Cột "Phiên bản" (`ver-pill`), "Cập nhật", "Người cập nhật" |
| `docs.claim` | `status` | **[ĐÃ CHỐT]** Với `document_type` thuộc nhóm Khiếu nại, badge hiển thị theo `claim.status` (không phải `document.status`) — vì với loại chứng từ này, "trạng thái xử lý vụ việc" có ý nghĩa hơn "đã có file hay chưa". Nếu `docs.claim` chưa tồn tại (document vừa tạo, chưa khai báo chi tiết khiếu nại) → fallback về `document.status` thông thường |
| `security.app_user` | `full_name` | "Người cập nhật" — **[ĐÃ CHỐT]** hiển thị `full_name` đầy đủ, KHÔNG viết tắt (bỏ style "Ng. Văn Bình" trong mockup — chỉ nên rút gọn bằng CSS `text-overflow: ellipsis` nếu cột quá hẹp, không tự cắt chuỗi họ tên) |

### 2.2 API endpoints cần có — **CẦN TẠO MỚI TOÀN BỘ**

| Method | Route | Input | Output | Permission |
|---|---|---|---|---|
| GET | `/api/voyages/:voyageId/documents` | query: `groupBy`, `status[]`, `mandatory`, `savedViewId` | list document join document_type/group/current_version/claim | `view` theo từng `document_type_id` |
| GET | `/api/voyages/:voyageId/documents/stats` | — | số liệu donut (đếm theo status) + KPI (tỉ lệ bắt buộc đủ, tổng version, tổng dung lượng) | `view` |
| GET | `/api/nav-tree` | — | cây Năm → Tàu → Chuyến → Nhóm CT kèm count mỗi node | `view` @ module `voyage` |
| POST | `/api/voyages/:voyageId/documents` | `{document_type_id, mandatory?, copies_required?, sla_due_at?}` | document mới tạo | `create` @ document_type_id |
| DELETE | `/api/documents/:id` | — | soft-delete | `delete` @ document_type_id |
| GET | `/api/documents/:id/download` | — | proxy tải file hiện hành (không lộ link Google Drive trực tiếp cho client) | `view` |
| POST | `/api/voyages/:voyageId/documents/export-excel` | filter hiện tại hoặc `ids[]` đã chọn | file Excel | `print` |
| — | Saved views (Lưu view này / dropdown view đã lưu) | | | **[GAP SCHEMA]** chưa có bảng lưu view cá nhân trong v1.1 — nếu giữ tính năng này cần thêm bảng mới, vd `security.saved_view(id, user_id, screen_key, name, filter_json, is_default)` |

---

## 3. Phân quyền chi phối UI

| Phần tử UI | `action` kiểm tra | Scope | Khi KHÔNG có quyền |
|---|---|---|---|
| Nút "Thêm mới" | `create` | bất kỳ `document_type_id` nào trong chuyến | Ẩn hẳn nếu không có quyền create ở bất kỳ loại nào |
| Icon cloud-arrow-up dòng "Thiếu" | `edit` *(document đã tồn tại, chỉ thiếu version — không phải `create`)* | `document_type_id` của dòng | Ẩn icon đó trên dòng |
| Nút "Sửa" (ribbon) | `edit` | `document_type_id` dòng đang chọn | Disable nếu chưa chọn dòng; disable nếu không có quyền |
| Nút "Xoá" (ribbon) | `delete` | `document_type_id` dòng đang chọn | Disable nếu chưa chọn dòng hoặc không có quyền; disable toàn bộ nếu voyage đã `closed` |
| Icon lịch sử / nút "Lịch sử" | `view` | đi kèm quyền view, không cần quyền riêng | — |
| Icon eye / nút "Xem" | `view` | `document_type_id` dòng | Ẩn dòng đó khỏi danh sách hoàn toàn (đã lọc từ API — RLS `p_document_select` tự động) |
| Icon download | `view` | `document_type_id` dòng | Ẩn icon |
| Nút "In" / "Xuất Excel" | `print` | module `voyage` (toàn bộ) hoặc `document_type_id` (từng dòng) | Ẩn nút |
| Icon bell (nhắc nhở) dòng thiếu | `edit` | `document_type_id` dòng | **[ĐÃ CHỐT]** nhắc `operator_user_id` của voyage (mục C1.7) |
| Nút "Thống kê" | `view` | dùng chung quyền view danh sách | — |
| **Toàn bộ nhóm CHỈNH SỬA + DỮ LIỆU** | — | — | **Disable toàn bộ nếu `voyage.status = 'closed'`** (chỉ đọc, đúng rule đã thống nhất ở Đóng hồ sơ chuyến) |

---

## 4. Sơ đồ trạng thái màn hình

| Trạng thái | Điều kiện vào | UI | Chuyển sang |
|---|---|---|---|
| `loading` | Mount lần đầu / đổi voyage đang chọn trên cây | Skeleton cho bảng + donut + KPI (không spinner toàn màn hình nếu chỉ đổi filter, giữ data cũ mờ đi) | `success`, `error`, `empty` |
| `empty` | Fetch xong, voyage chưa có document nào | Empty state "Chưa có chứng từ nào" + CTA "Khởi tạo danh mục theo mẫu" *(nếu có tính năng auto-tạo theo document_type mandatory khi init voyage)* | `loading` khi đổi filter |
| `error` | API lỗi / RLS từ chối | Thông báo phân biệt rõ: lỗi mạng vs "Bạn không có quyền xem chứng từ của chuyến này" | `loading` (nút thử lại) |
| `success` | Có data | Nội dung chính (bảng/thẻ + donut + KPI) | `loading` (refetch), `partial-error` |
| `partial-error` | Bảng tải được nhưng `/stats` lỗi (hoặc ngược lại) | Bảng hiển thị bình thường, panel thống kê hiện banner lỗi nhỏ thay vì che cả màn hình | `success` |
| `readonly-closed` | `voyage.status='closed'` | Banner cố định đầu trang "Hồ sơ đã đóng — chỉ đọc", toàn bộ nút sửa/xoá/thêm disable | — (chỉ Quản trị hệ thống mở lại mới thoát trạng thái này) |

---

## 5. Bảng hành vi tương tác

| # | Trigger | Điều kiện | Hệ thống xử lý | Kết quả hiển thị | Audit log? |
|---|---|---|---|---|---|
| 1 | Click tab "Cây thư mục" / "View đã lưu" | — | Đổi nội dung sidebar (client-side, không refetch) | Tab active đổi | Không |
| 2 | Click node cây (Năm/Tàu/Chuyến/Nhóm CT) | — | Highlight `.sel`; nếu đổi sang **Chuyến khác** → điều hướng route mới `/voyages/[voyageId2]/documents`; nếu chọn **Nhóm CT** con → chỉ scroll/filter bảng tới nhóm đó, không đổi route | Bảng lọc/scroll theo scope chọn | Không |
| 3 | Tick checkbox "Loại hình khai thác" (Voyage/Time charter/Bareboat) | — | **[ĐÃ CHỐT]** Lọc thêm theo `core.voyage.operation_type` (đã chuyển xuống voyage ở schema v1.2) — áp dụng ở cấp cây (ẩn/hiện nhánh voyage), không ảnh hưởng bảng đang xem 1 voyage cụ thể | Ẩn/hiện nhánh voyage trong cây | Không |
| 4 | Kéo splitter sidebar | — | Resize 190–420px (giữ nguyên hành vi mockup, `min:190,max:420`) | Sidebar đổi width | Không |
| 5 | Đổi dropdown filter chip (Năm NV/Tàu/Chuyến/Nhóm CT) | — | Refetch `/documents` với filter mới | Bảng cập nhật, `reccount` cập nhật | Không |
| 6 | Click "✕" trên chip tagged (vd "Trạng thái: Thiếu") | — | Xoá điều kiện lọc đó khỏi query, refetch | Chip biến mất, bảng cập nhật | Không |
| 7 | Click "Lọc nâng cao" | — | **[ĐÃ CHỐT]** Mở panel với các field: (a) khoảng thời gian phát sinh (`occurred_at` from/to), (b) loại chứng từ cụ thể (multi-select `document_type_id`, vd "Hoá đơn", "Vận đơn"), (c) đơn vị/công ty phát hành (tìm trong `docs.extract_field.value` theo field liên quan, vd tên hãng tàu/đại lý trên B/L) — mục (c) cần tra theo `extract_field` nên chậm hơn 2 mục kia, cân nhắc index riêng nếu chậm | Mở panel, áp filter khi bấm "Áp dụng" | Không |
| 8 | Click "Xoá lọc" | — | Reset toàn bộ filter về mặc định của "View đã lưu" đang active | Bảng về trạng thái mặc định | Không |
| 9 | Click toggle "Bảng"/"Thẻ" | — | Đổi CSS display, **KHÔNG refetch** (dùng data đã có) | Layout đổi Bảng ⇄ Thẻ | Không |
| 10 | Đổi dropdown "Nhóm theo" | — | Nếu đổi giữa Nhóm CT/Trạng thái/Không nhóm và data đã đủ field → nhóm lại phía client; nếu cần thêm field chưa fetch → refetch | Bảng nhóm lại theo tiêu chí mới | Không |
| 11 | ~~Chọn "View đã lưu" (dropdown ★)~~ | — | **[ĐÃ CHỐT — BỎ]** Tính năng "View đã lưu"/"Lưu view này" bị loại khỏi phạm vi bản đầu. **AI KHÔNG code 2 hàng #11, #12 này** — bỏ luôn dropdown "★ View đã lưu" khỏi toolrow khi chuyển từ mockup sang code thật, chỉ giữ lại "Nhóm theo" | — | — |
| 12 | ~~Click "Lưu view này"~~ | — | **[ĐÃ CHỐT — BỎ]** xem hàng #11 | — | — |
| 13 | Tick checkbox 1 dòng / checkbox header (chọn tất cả trong nhóm hiện hiển thị) | — | **[ĐÃ CHỐT]** Có bulk-action-bar, dùng cho 2 việc: (a) "Xuất Excel"/"In" chỉ theo dòng đã chọn, (b) **"Tải lên hàng loạt"** — mở dialog cho phép kéo-thả nhiều file cùng lúc, hệ thống tự map từng file vào đúng dòng document đã chọn theo thứ tự hoặc theo tên file khớp gần đúng tên document_type (cần UI xác nhận mapping trước khi submit, tránh gán nhầm file cho sai chứng từ). KHÔNG dùng bulk cho xoá (giữ xoá từng dòng qua Document Detail, rủi ro cao nếu xoá hàng loạt) | Bulk toolbar hiện khi có ≥1 dòng được chọn | Có — mỗi file upload ghi 1 dòng `action_type='upload'` |
| 14 | Click header nhóm (grp-row) | — | **[ĐÃ CHỐT]** Có tính năng thu gọn/mở rộng nhóm (mục C1.3) | Nhóm thu gọn/mở rộng, lưu trạng thái collapse trong localStorage hoặc session | Không |
| 15 | Click tên chứng từ hoặc icon "Xem" (dòng có file) | Có version hiện hành | Điều hướng `/voyages/:id/documents/:docId` (Document Detail), mở tab Xem | Chuyển màn hình | Có — `action_type='view'`... *(thực ra "view" không có trong `audit.action_type` hiện tại — xem Ghi chú cuối)* |
| 16 | Click icon download | Có version hiện hành | Gọi `/api/documents/:id/download`, trả file qua proxy backend (không lộ link Drive) | Tải file về máy | Có — `action_type='download'` |
| 17 | Click icon lịch sử (clock-rotate-left) | — | Điều hướng Document Detail, mở thẳng tab "Phiên bản" | Chuyển màn hình | Không |
| 18 | Click icon cloud-arrow-up (dòng thiếu/quá hạn) | Có quyền `edit` | Điều hướng Document Detail, mở thẳng tab Tải lên (dropzone active) | Chuyển màn hình | Không |
| 19 | Click icon bell (dòng thiếu) | Có quyền `edit` | Gửi 1 dòng vào `notify.notification` cho `operator_user_id` của voyage (đã chốt, xem mục 3) | Toast "Đã gửi nhắc nhở" | Có — `action_type='update'`, mô tả "gửi nhắc nhở" |
| 20 | Click "Thêm mới" | Có quyền `create` ở ≥1 document_type, voyage đang `open` | Mở modal chọn `document_type` (lọc theo nhóm đang xem nếu có), nhập `mandatory`/`copies_required`/`sla_due_at` tuỳ chọn | Dòng mới thêm vào bảng, toast xác nhận | Có — `action_type='create'` |
| 21 | Click "Sửa" | Đã chọn đúng 1 dòng, có quyền `edit`, voyage `open` | **[ĐÃ CHỐT]** điều hướng sang Document Detail (mục C1.5), tránh trùng lặp logic với Screen 2 | Chuyển màn hình | — |
| 22 | Click "Xoá" | Đã chọn ≥1 dòng, có quyền `delete`, voyage `open` | Confirm dialog rõ ràng ("Xoá N chứng từ đã chọn?") → gọi DELETE cho từng id | Dòng biến mất khỏi bảng (optimistic), toast + nút Undo 5s | Có — `action_type='delete'` |
| 23 | Click "Làm mới" | — | Refetch `/documents` + `/documents/stats` + cây (nếu count có thể đổi) | Toàn bộ nội dung cập nhật | Không |
| 24 | Click "Thống kê" | — | **[ĐÃ CHỐT]** điều hướng sang Dashboard (Screen 5), mục C1.6 | Chuyển màn hình | Không |
| 25 | Click "Xuất Excel" | — | Xuất theo filter hiện tại, hoặc theo dòng đã tick nếu có (xem #13) | Tải file .xlsx | Có — `action_type='download'` |
| 26 | Click "In" | — | Mở print-preview trình duyệt hoặc trang in riêng của danh sách đang lọc | Mở dialog in | Không |
| 27 | Gõ vào ô tìm kiếm nhanh (topbar `gsearch`) | — | Debounce 300ms, tìm theo tên chứng từ / số vận đơn / số hợp đồng trong `docs.extract_field.value` + `catalog.document_type.name` | Bảng lọc realtime theo từ khoá | Không |

> **⚠️ Lưu ý quan trọng phát hiện khi đối chiếu schema:** `audit.action_type` hiện tại (v1.1) **không có** giá trị `'view'` (chỉ có `login, login_failed, create, update, delete, upload, download, approve, reject, request_revision, permission_change, security_alert`). Nếu muốn ghi log mỗi lần xem chứng từ (hàng #15), cần bổ sung `'view'` vào enum này trước — **đây là thay đổi schema, không phải lỗi UI**, cần quyết định có thực sự cần audit log hành vi "xem" hay không (thường ERP chỉ audit các hành vi thay đổi dữ liệu, không audit view để tránh phình bảng log).

---

## 6. Quy tắc validate theo field (modal "Thêm mới")

| Field | Bắt buộc khi nào | Ràng buộc | Message lỗi | Phụ thuộc |
|---|---|---|---|---|
| `document_type_id` | Luôn | Phải thuộc `document_group` đang active của công ty | "Vui lòng chọn loại chứng từ" | — |
| `mandatory` | Không bắt buộc nhập | Mặc định = `document_type.mandatory_default` | — | `document_type_id` |
| `copies_required` | Không bắt buộc | Số nguyên dương — **[ĐÃ CHỐT]** thêm `CHECK (copies_required > 0)` vào schema v1.2 (bổ sung ngoài 45 điểm gốc, an toàn dữ liệu) | "Số bản phải lớn hơn 0" | — |
| `sla_due_at` | Không bắt buộc | **[ĐÃ CHỐT]** Cho phép đặt SLA trong quá khứ (phục vụ nhập bù dữ liệu cũ), không validate ràng buộc ≥ hôm nay | — | — |

---

## 7. Case đặc biệt / Edge case

- **Voyage bị đóng/xoá mềm giữa lúc đang xem màn hình** (real-time từ người khác) → banner cảnh báo xuất hiện ngay, không cần reload trang, toàn bộ nút chuyển read-only ngay lập tức (dùng Supabase Realtime subscribe `core.voyage`).
- **`copies_required` > 1 nhưng chỉ có 1 version hiện hành** → **[ĐÃ CHỐT — mục C1.8]** giữ nguyên: `status` chỉ dựa vào "có version hiện hành hay không", KHÔNG kiểm tra số lượng khớp `copies_required` — field này chỉ mang tính thông tin tham khảo.
- **Document thuộc nhóm Khiếu nại nhưng chưa có bản ghi `docs.claim`** (row tồn tại ở `docs.document` nhưng chưa tạo `claim`) → badge nên hiển thị gì? Đề xuất fallback về `document.status` thông thường cho tới khi `claim` được tạo.
- **2 người cùng sửa 1 document** → dùng optimistic locking đơn giản: so `updated_at` gửi kèm request PATCH, nếu lệch với DB → báo lỗi "Dữ liệu đã bị người khác cập nhật, vui lòng tải lại".
- **Nhóm toàn bộ "Không phát sinh"** (vd Khiếu nại thường 2/3 dòng không phát sinh) → không tính vào mẫu số "X/Y đủ" hay có tính? Mockup "1/3 phát sinh" cho thấy mẫu số Y = tổng số dòng kể cả not_applicable — cần xác nhận đây có đúng ý muốn không (khác cách tính "đủ" của nhóm thường, nơi Y có thể loại trừ not_applicable).

---

## 8. Component mapping

| Vùng UI | Component tái dùng | Ghi chú |
|---|---|---|
| Bảng grouped | `<DataTable>` custom group-by rows | Cần hỗ trợ group header row riêng (không phải row thường), sticky header |
| Badge trạng thái | `<StatusBadge status={...} />` | Map: `sufficient`→success/"Đủ", `missing`→warning/"Thiếu", `overdue`→danger/"Quá hạn", `pending`→info/"Chờ duyệt", `not_applicable`→neutral/"Không phát sinh" |
| Cây điều hướng | `<NavTree>` | Đã có pattern tương tự ở Screen 8 (`matrixTree`) — cân nhắc dùng chung 1 component `<TreeView>` cho cả 2 màn |
| Sidebar resizable | `<ResizablePanel min={190} max={420}>` | Giữ đúng UX kéo-thả như mockup |
| View toggle Bảng/Thẻ | `<ViewToggle>` | |
| Donut chart | `recharts` `<PieChart>` | Map màu đúng theo `--success/--warning/--danger/--info` token |
| KPI box | `<KpiCard icon label value>` | |
| Filter chip bar | **CẦN COMPONENT MỚI** `<FilterChipBar>` | Chưa có sẵn trong `src/components/ui/`, hỗ trợ chip xoá được (`tagged` + nút ✕) |
| Card view | **CẦN COMPONENT MỚI** `<DocumentCard>` | |

---

## 9. Acceptance criteria / Definition of Done
- [ ] Bảng hiển thị đúng nhóm theo `document_group`, badge trạng thái đúng màu/label theo mục 5 và bảng enum ở mục 8
- [ ] Toggle Bảng/Thẻ không gây refetch, giữ nguyên data
- [ ] Toàn bộ filter (dropdown + chip + view đã lưu) hoạt động đúng, có thể xoá từng điều kiện
- [ ] Donut + KPI panel khớp số liệu thật với bảng đang hiển thị (test bằng cách đối chiếu tổng)
- [ ] Toàn bộ nút/icon tuân đúng bảng phân quyền mục 3, test với ít nhất 2 role (vd Khai Thác vs Kế Toán chỉ xem)
- [ ] Voyage `closed` → toàn bộ nút sửa/xoá/thêm disable, banner read-only hiển thị đúng
- [x] Toàn bộ điểm cần xác nhận đã được Thảo chốt (xem `Consolidated_Confirmations.md` đã điền + mục "Quyết định cuối cùng" trên)
- [ ] `npx tsc --noEmit` và `npx next build` sạch, route trả HTTP 200

---

## 10. Ghi chú kỹ thuật khác
- **Realtime:** subscribe `docs.document` + `docs.document_version` theo `voyage_id` (qua Supabase Realtime) để badge tự cập nhật khi người khác duyệt/upload — tránh người dùng phải bấm "Làm mới" thủ công.
- **Optimistic UI:** áp dụng cho xoá dòng (ẩn ngay, rollback + toast lỗi nếu API fail); KHÔNG áp dụng optimistic cho "Thêm mới" (chờ server trả `id` thật vì cần cho điều hướng tiếp).
- **Phân trang:** theo mockup 1 chuyến có ~35–58 chứng từ → **không cần phân trang**, load hết 1 lần, group ở client. Nếu số lượng thực tế lớn hơn nhiều (vd Báo cáo vị trí hàng ngày có thể lên hàng trăm dòng theo thời gian) → cân nhắc lại.
- **Cache (React Query/SWR):** key `['documents', voyageId, filters]`, invalidate khi có mutation (create/delete) hoặc Realtime event.

---

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Rule tô màu badge nhóm: có ≥1 "Quá hạn" → đỏ; có "Thiếu" không "Quá hạn" → cam; 100% đủ → xanh lá; nhóm Khiếu nại → xanh dương trung tính
2. Panel "Lọc nâng cao": khoảng ngày phát sinh + loại chứng từ cụ thể + đơn vị/công ty phát hành (xem hàng #7)
3. Có tính năng thu gọn/mở rộng từng nhóm (mặc định áp dụng, không có phản hồi khác nên giữ đề xuất)
4. Có bulk-action: Xuất Excel/In theo dòng chọn + **Tải lên hàng loạt nhiều phiên bản cùng lúc** (xem hàng #13)
5. Nút "Sửa": điều hướng sang Document Detail
6. Nút "Thống kê": điều hướng sang Dashboard (Screen 5)
7. Icon "bell": nhắc `operator_user_id` của voyage (không cần thêm field mới)
8. `copies_required` KHÔNG đưa vào công thức tính `status`, giữ nguyên chỉ mang tính tham khảo
9. Badge nhóm Khiếu nại: mẫu số Y KHÔNG gồm document `not_applicable`
10. KHÔNG audit log hành vi "xem"
11. Tính năng "Lưu view này": **BỎ khỏi phạm vi bản đầu** — xem hàng #11, #12 (đã gạch bỏ trong bảng tương tác)
