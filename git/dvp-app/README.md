# Digital Voyage Portal — Nhóm A: Chứng từ & Vòng đời chuyến đi

Module quản lý hồ sơ tài liệu chuyến đi. Project này code 5 màn hình:

1. **Danh mục chứng từ chuyến đi** — `/voyages/:voyageId/documents` ✅ đã code đầy đủ
2. **Chi tiết chứng từ** — `/voyages/:voyageId/documents/:documentId` ✅ đã code đầy đủ (bao gồm
   `<DocumentViewer>` dùng chung tại `src/components/shared/DocumentViewer.tsx`)
3. **Xem & In tài liệu** — `/voyages/:voyageId/print?documentId=` ✅ đã code đầy đủ (tái dùng
   `<DocumentViewer>`, 2 template in `<PrintCoverPage>`/`<PrintManifestPage>`)
4. **Khởi tạo chuyến đi** — modal, mở từ nút "+" ở Home hoặc sidebar Danh mục chứng từ ✅
5. **Đóng hồ sơ chuyến** — modal, mở từ ribbon "Đóng hồ sơ" ở Danh mục chứng từ ✅

Cả 5 màn hình trong phạm vi project đã được code đầy đủ.

## Cài đặt

```bash
npm install
cp .env.example .env
# điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào .env
npm run dev
```

## Cấu hình Supabase bắt buộc

App gọi trực tiếp Supabase qua nhiều schema (`core`, `catalog`, `docs`, `security`, `notify`) bằng
`supabase.schema('...').from('...')`. Để PostgREST cho phép truy cập các schema này (ngoài `public`
mặc định), vào **Supabase Dashboard → Project Settings → API → Exposed schemas** và thêm:

```
core, catalog, docs, security, notify, audit, workflow
```

Đồng thời cần bật RLS + policy đúng như `DVP_Database_Schema_v1.2.sql` (đã có sẵn trong schema —
chỉ cần chạy file SQL này trên project Supabase của bạn).

`security.fn_has_permission` được gọi qua RPC (`usePermission` hook) — hàm này nằm trong schema
`security` nên cũng cần được expose như trên.

### Supabase Storage (Screen 2 — upload phiên bản chứng từ)

Schema gốc mặc định `storage_provider='google_drive'`, nhưng project frontend-only này **không có
backend riêng** để xử lý OAuth/service account Google Drive. Vì vậy `useCreateVersion` (trong
`src/hooks/useDocumentDetail.ts`) dùng **Supabase Storage** (`storage_provider='supabase_storage'`)
— vẫn là giá trị hợp lệ trong enum `docs.storage_provider` và thoả `ck_storage_ref`. Cần tạo bucket
trước khi dùng:

```sql
-- Chạy trong SQL Editor của Supabase, hoặc tạo qua Dashboard → Storage
insert into storage.buckets (id, name, public) values ('document-versions', 'document-versions', false);
```

Và thêm policy cho phép user đã đăng nhập upload/đọc (ví dụ đơn giản — nên siết lại theo
`document_type_id` nếu cần đúng theo ma trận phân quyền):

```sql
create policy "authenticated can upload" on storage.objects for insert
  with check (bucket_id = 'document-versions' and auth.uid() is not null);
create policy "authenticated can read" on storage.objects for select
  using (bucket_id = 'document-versions' and auth.uid() is not null);
```

Nếu muốn chuyển sang Google Drive thật sau này, chỉ cần thay phần upload trong
`useCreateVersion` bằng lời gọi tới 1 API backend proxy (đúng như Spec_02 mục 10 đã đề xuất).

## Kiến trúc dữ liệu màn hình 1

`useDocumentCatalogData` (trong `src/hooks/useDocuments.ts`) tải toàn bộ `docs.document` của 1
voyage rồi join client-side với `catalog.document_type`, `catalog.document_group`,
`docs.document_version` (bản hiện hành), `docs.claim` (nhóm Khiếu nại) và `security.app_user`
(người upload) — join client-side để tránh phụ thuộc cú pháp embed PostgREST cross-schema phức
tạp/khó đoán trên các project Supabase khác nhau. Với quy mô ~35–58 chứng từ/chuyến (theo
Spec_01 mục 10), cách này đơn giản và đủ nhanh, không cần phân trang.

## Giản lược có chủ đích (ghi chú lại để nhóm biết)

- **Phân quyền per-row**: RLS đã tự lọc document mà user không có quyền `view` (policy
  `p_document_select`), nên UI không cần check lại `view` per-row. Các nút `edit`/`delete`/`create`/
  `print` ở ribbon dùng permission cấp **module** (`voyage`) để gate nhanh — nếu cần đúng
  per-`document_type_id` như bảng phân quyền mục 3 Spec_01, gọi thêm `usePermission('edit', {
  documentTypeId })` cho từng dòng (đã có sẵn hook, chỉ cần dùng).
- **"Tổng phiên bản"/"Tổng dung lượng" KPI**: tính xấp xỉ từ dữ liệu version hiện hành đã fetch
  (không query toàn bộ lịch sử version) — đủ dùng cho panel tổng quan, ghi rõ trong code comment.
- **"Xuất Excel"**: xuất CSV client-side tạm thời thay cho endpoint backend thật
  (`POST /api/voyages/:id/documents/export-excel` theo Spec_01 mục 2.2, project này không có
  backend riêng).
- **"Tải lên hàng loạt"**: nút đã có trong bulk-action-bar nhưng chưa nối logic map file thật
  (đúng yêu cầu ở tin nhắn giao việc — "nút để đó, chưa cần logic upload thật").
- **Ô tìm kiếm nhanh toàn cục** (`gsearch`, Spec_01 mục 5 hàng #27, tìm trong `extract_field.value`)
  chưa code ở bản này — không nằm trong "TƯƠNG TÁC CHÍNH" được liệt kê ở tin nhắn giao việc.
- **Upload version (Screen 2)**: hai bước UPDATE (unset `is_current` cũ) rồi INSERT (version mới)
  gọi tuần tự qua PostgREST — KHÔNG atomic tuyệt đối (PostgREST không hỗ trợ transaction đa câu lệnh
  qua REST). Có rollback thủ công nếu bước upload file thất bại. Muốn atomic thật, nên chuyển 2 bước
  này vào 1 Postgres function (RPC) — chưa làm vì không được tự ý thêm schema mới ngoài yêu cầu.
- **DocumentViewer**: PDF hiển thị qua `<iframe>` (không dùng pdf.js), zoom/rotate áp CSS transform
  lên toàn khung xem (không phải zoom gốc của trình duyệt). Overlay kính lúp là thanh tìm kiếm đồng
  bộ với tab OCR — không highlight trực tiếp trên pixel PDF/ảnh (không khả thi nếu không có
  text-layer riêng); phần highlight thật nằm ở tab "Nội dung OCR".
- **Mode "Thêm mới" ở Screen 2**: khi lưu, chỉ tạo `docs.document` + `occurred_at`/`expires_at`
  (nếu có nhập) — trích yếu/khiếu nại để trống, người dùng bấm "Chỉnh sửa" lại sau khi tạo xong để
  bổ sung (tránh 1 lần Lưu phải gọi quá nhiều API tuần tự cho 1 document chưa tồn tại).
- **Cảnh báo mất dữ liệu chưa lưu**: đã bắt `beforeunload` (đóng tab/reload) và confirm khi bấm
  "Huỷ"; CHƯA chặn điều hướng nội bộ qua React Router (vd bấm breadcrumb) khi đang dở dang — cần
  1 router-level navigation blocker (`useBlocker` của React Router v6.20+) nếu muốn đầy đủ 100% như
  Spec_02 mục 7 mô tả.
- **"Xuất PDF gộp hồ sơ" (Screen 3)**: chỉ giả lập trạng thái loading rồi báo toast — CHƯA gộp PDF
  thật. Cần backend tích hợp `pdf-lib`/`pdfkit` theo đúng TODO comment trong
  `src/pages/documents/DocumentPrint.tsx` (`handleExportPdf`) và endpoint
  `POST /api/voyages/:voyageId/print/export-pdf` (Spec_03 mục 2.3).
- **In qua `window.print()` (Screen 3)**: dùng CSS `.print-only`/`.no-print` (xem `src/index.css`)
  thay vì thư viện `react-to-print`. "Số bản in" được hiện thực bằng cách LẶP LẠI toàn bộ nội dung
  in N lần trong DOM (đúng theo mô tả "lặp theo Số bản in" của Spec_03 hàng #10), không dựa vào ô
  "copies" của dialog in trình duyệt. "Trang cụ thể" (radio "Trang") có UI nhưng KHÔNG thật sự giới
  hạn trang khi in — schema không lưu số trang từng file nên không thể cắt trang phía client một
  cách đáng tin cậy; cần pdf.js hoặc xử lý phía backend nếu muốn làm đúng 100%.
- **Watermark động**: overlay text CSS đặt chồng lên từng trang in — áp dụng cho cả 2 template
  (bìa/danh mục) và từng trang chứng từ khi in "Cả hồ sơ chuyến".
- **Khởi tạo chuyến (Screen 4) — `voyage_year`**: schema bắt buộc `core.voyage.voyage_year NOT
  NULL`, nhưng field này KHÔNG có trên form theo đúng danh sách field ở Spec_04 mục 2. Suy ra tự
  động từ năm của `start_date` (hoặc năm hiện tại nếu chưa nhập ngày bắt đầu) — xem comment trong
  `src/hooks/useVoyageInit.ts`. Nếu nghiệp vụ thực tế cần nhập tay, chỉ cần thêm 1 field vào form.
- **Đóng hồ sơ (Screen 10)**: trước khi ghi `voyage_closure_log`, modal `refetch()` lại checklist
  và tính lại `allOk` ngay tại thời điểm bấm xác nhận cuối (tương đương "backend validate lại
  trước khi đóng" — vì project này không có backend riêng để tự làm việc đó ở tầng server).
- **Route "Xem chi tiết →" cho dòng "Không còn chờ duyệt"**: trỏ tới `/approval` (placeholder —
  Screen 8 Phê duyệt tài liệu thuộc nhóm khác, chưa có trong project này).

## Cấu trúc thư mục

Theo đúng quy ước đã thống nhất — xem `src/components/ui`, `src/components/shared`,
`src/components/documents`, `src/pages/documents`, `src/hooks`, `src/lib`, `src/types`.

`src/components/shared/DocumentViewer.tsx` là component **dùng chung giữa các nhóm** — Screen 2
(màn này), Screen 3 (Xem & In, sẽ code sau) và Screen 8 (Phê duyệt, nhóm khác) đều tái dùng nguyên
component này, đúng props tối thiểu `{fileUrl, mimeType, currentPage?, totalPages?, onPageChange?}`
(các props khác là mở rộng tuỳ chọn, có default).
