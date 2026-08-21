# DVP Portal — nhóm "Vận hành, Duyệt & Giám sát"

Phạm vi project này: **Dashboard**, Phê duyệt tài liệu, Trung tâm thông báo, Nhật ký hoạt động
(4 màn hình thuộc 1 trong 3 nhóm được xây song song của Digital Voyage Portal).

Đã code tất cả 4 màn hình thuộc phạm vi project này:
- **Dashboard** (`/dashboard`, Spec_05_Dashboard.md)
- **Phê duyệt tài liệu** (`/approvals`, Spec_08_Approval.md)
- **Trung tâm thông báo** (`/notifications`, Spec_09_Notifications.md)
- **Nhật ký hoạt động** (`/admin/audit-log`, Spec_11_AuditLog.md)

## Cài đặt

```bash
npm install
cp .env.example .env.local   # điền VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev
```

## Cấu hình Supabase (bắt buộc trước khi chạy)

1. **Áp dụng schema**: chạy `DVP_Database_Schema_v1.2.sql` (đã có trong project
   knowledge, không đính kèm lại ở đây) trong Supabase SQL editor nếu DB chưa có.
2. **Chạy các RPC theo đúng thứ tự** trong Supabase SQL editor:
   1. `supabase/sql/dashboard_summary.sql` — nền cho `/dashboard`.
   2. `supabase/sql/approval_queue.sql` — nền cho `/approvals` (queue, chi
      tiết, danh sách người duyệt thay thế).
   3. `supabase/sql/approval_workflow_patches.sql` — **bắt buộc**, vá 1 lỗ hổng
      RLS phát hiện khi code Screen 8 (xem giải thích chi tiết trong file):
      `workflow.approval_history` bật RLS nhưng chỉ có policy SELECT, khiến
      trigger tự ghi lịch sử duyệt (và hành động "Chuyển tiếp") bị chặn ghi
      nếu chạy dưới quyền client thường. File này thêm `SECURITY DEFINER` cho
      trigger có sẵn + 1 hàm `fn_forward_approval` mới, không đổi hành vi
      nghiệp vụ nào đã chốt trong Consolidated_Confirmations.
   4. `supabase/sql/notification_counts.sql` — nền cho `/notifications`
      (RPC đếm số lượng sidebar) **+ patch bắt buộc khác**: `notify.notification`
      thiếu policy DELETE (schema v1.2 chỉ có SELECT/UPDATE), khiến nút "Xoá đã
      đọc" bị RLS chặn — file này thêm policy DELETE cùng điều kiện
      `user_id = auth.uid()` như các policy còn lại của bảng.
   5. `supabase/sql/audit_log.sql` — nền cho `/admin/audit-log` (kiểm tra
      quyền nhị phân, query có phân trang bắt buộc, danh sách filter). 4 hàm
      đều `SECURITY DEFINER` + tự kiểm tra `view@audit` bên trong (khác cách
      làm SECURITY INVOKER của Dashboard/Approval) — vì màn này cần join sang
      `security.app_user` và `core.voyage` mà người xem audit log chưa chắc có
      quyền riêng trên 2 bảng đó; xem giải thích đầy đủ trong file.
3. **Expose các schema nghiệp vụ qua API**: theo mặc định PostgREST/Supabase
   chỉ lộ schema `public`. Vào **Dashboard → Settings → API → Exposed schemas**,
   thêm `core`, `docs`, `catalog`, `workflow`, `notify`, `audit` (frontend gọi
   qua `supabase.schema('core').from('vessel')`...). Sau đó cấp quyền truy cập
   ở mức PostgREST (RLS đã có sẵn ở schema v1.2, đây chỉ là lớp GRANT bắt buộc
   để PostgREST nhận request):
   ```sql
   GRANT USAGE ON SCHEMA core, docs, catalog, workflow, notify TO authenticated;
   GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA core, docs, catalog, workflow, notify TO authenticated;
   GRANT USAGE ON SCHEMA audit TO authenticated;
   GRANT SELECT ON ALL TABLES IN SCHEMA audit TO authenticated; -- ghi chỉ qua audit.fn_write (SECURITY DEFINER)
   ```
   RLS (`security.fn_has_permission`) vẫn là lớp lọc quyền thật sự theo hàng —
   GRANT ở trên chỉ mở cổng, không thay thế RLS.
4. **Bucket Storage**: `useDocumentFileUrl` (dùng ở Screen 8) giả định bucket
   tên `documents` cho `storage_provider='supabase_storage'` — đổi lại trong
   `src/hooks/useDocumentFileUrl.ts` nếu tên bucket thật khác.

## Đã hoàn thành — Dashboard (`/dashboard`)

- 5 `<KpiCard>`: tổng chuyến/năm, tổng chứng từ, % hồ sơ đủ mandatory, chứng từ
  quá hạn, dung lượng lưu trữ — kèm `trend` so với kỳ trước (năm liền trước),
  tự ẩn khi mẫu số kỳ trước = 0 (edge case §7).
- Bar chart "chuyến khởi tạo theo tháng" + Donut "tỷ lệ **chứng từ** theo trạng
  thái" (đã đổi nhãn từ "hồ sơ" theo quyết định đã chốt).
- Bảng "Top tàu thiếu/quá hạn nhiều nhất" — click dòng → tìm voyage `open` gần
  nhất của tàu đó (`start_date` mới nhất); nếu không có, điều hướng sang view
  liệt kê voyage của tàu (`/vessels/:vesselId/voyages`, thuộc nhóm khác).
- Bảng "Chuyến cần xử lý gấp" (top 10 theo `priority_score`, phân 3 mức
  Cao/TB/Thấp theo percentile) — click dòng → `/voyages/:voyageId/documents`.
- Filter Năm/Đội tàu/Loại hình refetch qua react-query; "Khoảng thời gian" giữ
  placeholder disabled đúng edge case đã ghi trong spec (UI date-range thật
  chưa được thiết kế).
- Panel "Xuất báo cáo" (Excel/PDF × KPI tổng hợp/chi tiết voyage) — UI đầy đủ,
  gọi API export để ở dạng `TODO` vì `POST /api/dashboard/export-report` chưa
  có backend thật; báo lỗi rõ ràng thay vì im lặng.
- Toàn bộ số liệu lọc ngầm theo quyền thật của user qua RLS (không có ngoại lệ
  cho Ban Giám Đốc) — vì RPC chạy `SECURITY INVOKER`.

## Đã hoàn thành — Phê duyệt tài liệu (`/approvals`)

- 2 tab "Chờ tôi duyệt"/"Lịch sử đã xử lý" (`workflow.approval_request` lọc
  theo `approver_id = auth.uid()`, qua RPC `fn_approval_queue`).
- Filter Nhóm/Ưu tiên phía trên hàng đợi; checkbox mỗi item (chỉ tab "mine")
  cho Duyệt hàng loạt.
- Panel phải: `<DocumentViewer>` bản đơn giản đúng props `{fileUrl, mimeType}`
  (sẽ thay bằng bản chuẩn Screen 2/3 khi ghép code), panel phụ Khiếu nại nếu
  document thuộc nhóm đó, meta grid (người nộp/ngày nộp/ưu tiên/lần nộp X/Y,
  SLA), textarea ý kiến, 3 nút Duyệt/Yêu cầu bổ sung/Không duyệt.
- Validate: ý kiến bắt buộc cho "Yêu cầu bổ sung"/"Không duyệt", không bắt
  buộc cho "Duyệt".
- Chặn tự duyệt hoàn toàn ở DB trigger (`workflow.fn_trg_validate_approval_version`)
  — lỗi tiếng Việt từ trigger hiển thị trực tiếp lên UI thay vì crash.
- Duyệt hàng loạt + quyết định đơn lẻ đều dùng update có điều kiện
  `.eq('status','pending')` để tự phát hiện item đã bị người khác xử lý trước
  đó (edge case §7) — báo rõ số lượng thành công/bỏ qua, không chặn phần còn lại.
- "Chuyển tiếp cho người khác duyệt" → modal chọn người có quyền `approve`
  đúng `document_type_id` (RPC `fn_eligible_approvers`), qua RPC
  `fn_forward_approval` (SECURITY DEFINER, tự kiểm tra quyền thủ công vì bỏ
  qua RLS — xem `approval_workflow_patches.sql`).
- "Cấu hình SLA" / "Ma trận duyệt" điều hướng sang `/admin/document-catalog`
  và `/admin/permissions` (thuộc Screen 6, nhóm khác — đã khai báo route).
- **Phát hiện khi build**: `workflow.approval_history` thiếu policy INSERT cho
  RLS, khiến cả log tự động (approve/reject/revise) lẫn "forward" bị chặn ghi
  nếu chạy dưới quyền client thường — đã vá trong
  `supabase/sql/approval_workflow_patches.sql`, cần Thảo xác nhận thêm.

## Đã hoàn thành — Trung tâm thông báo (`/notifications`)

- Sidebar trái 7 mục (Tất cả/Chưa đọc/5 category theo `notification.type`) kèm
  badge số lượng chưa đọc, qua RPC `fn_notification_counts`.
- Danh sách giữa: nhóm theo Hôm nay/Hôm qua/Tuần trước/Cũ hơn (client-side),
  infinite scroll 20 item/lần bằng `IntersectionObserver` (đúng §7 đã chốt).
- Click item → mark read; nút hành động trong item → điều hướng theo
  `related_object_type/id` (approval → `/approvals`; voyage → route trực
  tiếp; **document** → tự tra `voyage_id` trước vì route đích cần voyageId,
  không có sẵn trong notification) + mark read; nếu object đã bị xoá →
  banner lỗi rõ ràng thay vì crash (edge case §7).
- "Bỏ qua": mark read + ẩn khỏi view "Tất cả"/"Chưa đọc" hiện tại — **lưu ý**:
  schema không có cột lưu trạng thái "đã bỏ qua" nên phần ẩn-khỏi-view này xử
  lý session-only ở client (mất khi tải lại trang); phần mark-read thì lưu
  DB vĩnh viễn như bình thường. Cần Thảo xác nhận nếu muốn hành vi này bền
  vững qua các phiên (sẽ cần thêm cột schema).
- Ribbon: "Đánh dấu đã đọc" (mark-all), "Xoá đã đọc" (confirm dialog trước),
  "Cài đặt thông báo" (toggle panel phải).
- Panel cài đặt: đúng 6 dòng theo `notify_event_type` (KHÁC 5 giá trị
  `notification.type` dùng cho sidebar/icon) — 2 toggle Trong app/Email mỗi
  dòng, autosave ngay khi đổi qua upsert.
- **Phát hiện khi build**: `notify.notification` thiếu policy RLS DELETE —
  đã vá trong `supabase/sql/notification_counts.sql`.

## Đã hoàn thành — Nhật ký hoạt động (`/admin/audit-log`)

- Permission gate nhị phân đúng §3 đã chốt: gọi `fn_can_view_audit_log()` khi
  vào màn, hiện màn hình "Không có quyền" rõ ràng nếu không có `view@audit`
  (không phân cấp phạm vi phức tạp).
- Sidebar 6 category gộp đúng 12/12 `action_type` (Spec_11 §2.1) + "Tất cả".
- Filter bar: khoảng ngày (mặc định 7 ngày gần nhất, **enforce ở cả BE lẫn
  FE** — RPC từ chối nếu thiếu ngày), người dùng, Tàu/Chuyến (combobox tìm
  kiếm), "Lọc nâng cao" (object_type multi-select, chỉ cảnh báo bảo mật, IP
  cụ thể — object_type là danh sách suy đoán từ kiến trúc hệ thống, cần Thảo
  xác nhận khi có dữ liệu thật).
- Filter theo voyage đúng logic đã chốt §2.4: `object_type='voyage'` so trực
  tiếp `object_id`; `object_type='document'` join `docs.document.voyage_id`;
  các `object_type` khác bị loại khi filter voyage đang bật.
- Bảng chính dùng `<DataTable>` dùng chung, phân trang bắt buộc 20 dòng/trang
  (không load hết), icon cảnh báo bảo mật cạnh cột Thời gian.
- Panel chi tiết phải: diff box before/after side-by-side, chỉ hiện khi có
  dữ liệu khác NULL.
- "Xuất Excel": không có backend export riêng nên gọi lại RPC filter hiện tại
  với giới hạn an toàn 2.000 dòng, build `.xlsx` bằng SheetJS ngay ở client
  (đã thêm dependency `xlsx`), tải file trực tiếp — không phải TODO placeholder.
- **Phát hiện khi build**: không có gap RLS mới (khác Screen 8/9) — nhưng 3/4
  RPC phải dùng `SECURITY DEFINER` (không phải `SECURITY INVOKER` như các màn
  khác) vì cần join sang `security.app_user`/`core.voyage`, 2 bảng có RLS yêu
  cầu quyền RIÊNG mà 1 người chỉ có `view@audit` chưa chắc có — mỗi hàm tự
  kiểm tra `view@audit` thủ công ngay đầu để không vô tình lộ dữ liệu.

## Cấu trúc thư mục

Xem quy ước đầy đủ trong prompt gốc — tóm tắt phần đã dùng:

```
src/
  components/
    ui/                shadcn-style primitives (button, card, select, dialog, tabs, checkbox, textarea, switch, skeleton)
    shared/             StatusBadge, KpiCard, DataTable — API dùng chung 3 nhóm
    dashboard/          FilterBar, ExportPanel, 2 chart, 2 table riêng của Dashboard
    approvals/          DocumentViewer, ClaimPanel, ApprovalQueueList, QueueFilterBar,
                        BulkActionBar, ForwardModal, ApprovalDetailPanel
    notifications/      CategorySidebar, NotificationItem, NotificationList,
                        NotificationSettingsPanel
    audit/              AuditCategorySidebar, AuditFilterBar, AdvancedFilterPanel,
                        AuditLogTable, AuditDetailPanel
  pages/
    dashboard/Dashboard.tsx
    approvals/Approvals.tsx
    notifications/Notifications.tsx
    audit/AuditLog.tsx
  hooks/
    useDashboardSummary.ts, useApprovals.ts, useCurrentUser.ts, useDocumentFileUrl.ts,
    useNotifications.ts, useNotificationNavigation.ts, useInfiniteScrollSentinel.ts,
    useAuditLog.ts
  lib/{supabase,utils}.ts
  types/database.ts
supabase/sql/
  dashboard_summary.sql
  approval_queue.sql
  approval_workflow_patches.sql
  notification_counts.sql
  audit_log.sql
```

## Tổng hợp các điểm cần Thảo xác nhận (phát hiện trong lúc build, không có trong spec gốc)

1. **`workflow.approval_history` thiếu policy INSERT** — vá trong
   `approval_workflow_patches.sql` (SECURITY DEFINER cho trigger có sẵn).
2. **`notify.notification` thiếu policy DELETE** — vá trong
   `notification_counts.sql`.
3. **Bucket Supabase Storage** cho file chứng từ giả định tên `documents` —
   đổi lại trong `src/hooks/useDocumentFileUrl.ts` nếu khác.
4. **Danh sách `object_type`** ở "Lọc nâng cao" Screen 11 là suy đoán từ kiến
   trúc hệ thống (schema không liệt kê enum cố định) — cần đối chiếu với dữ
   liệu audit log thật.
5. **"Bỏ qua" ở Screen 9** chỉ ẩn khỏi view session hiện tại (không có cột
   schema lưu trạng thái này) — nêu rõ nếu cần bền vững qua các phiên.
