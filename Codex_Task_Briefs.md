# Task Briefs cho ChatGPT Codex — DVP
**Dùng cùng với:** `AGENTS.md` (đặt ở gốc repo) + toàn bộ file trong `/docs`

---

## Cách dùng tài liệu này

Codex làm việc theo từng **task riêng biệt** (bất đồng bộ, mỗi task ra 1 PR),
không phải hội thoại liên tục — nên **mỗi lần tạo task mới trong Codex, copy
đúng 1 khối "Task N" bên dưới** dán vào ô mô tả task, không dán cả file này.

**Thứ tự khuyến nghị:**
1. Task 0 (Tích hợp) — làm trước tiên, bắt buộc, các task sau phụ thuộc vào task này
2. Task 1-11 (theo từng màn hình) — làm sau, có thể chạy song song vài task
   không phụ thuộc nhau (vd Task 6 và Task 7 độc lập với nhau)
3. Sau khi cả 12 task xong, dùng "Task mẫu — Sửa 1 lỗi cụ thể" (bên dưới)
   cho mọi lỗi phát sinh về sau — không viết lại task brief từ đầu.

⚠️ Task 1-11 bên dưới có phần code MỚI (hoàn thiện theo spec) lẫn code SỬA
LẠI (phần đã có sẵn từ 3 nhóm nhưng chưa đúng spec) — với phần sửa lại,
luôn áp dụng đúng mục "NGUYÊN TẮC SỬA LỖI" trong `AGENTS.md` (khoanh vùng,
không refactor lan man phần code đang chạy đúng).

**Chuẩn bị trước khi bắt đầu (làm 1 lần):**
1. Gộp 3 thư mục `dvp-app`/`dvp-portal`/`dvp-admin` (đã giải nén từ 3 file zip)
   vào 1 repo Git duy nhất (giữ nguyên cấu trúc file, không xoá gì) → push
   lên GitHub.
2. Tạo thư mục `/docs` ở gốc repo, copy toàn bộ 17 file tài liệu (schema,
   design tokens, spec, confirmations, review findings, audit template) vào đó.
3. Copy `AGENTS.md` vào gốc repo (ngang hàng `package.json`).
4. Vào ChatGPT → Codex → kết nối GitHub → chọn đúng repo này → Create environment.
5. Chạy thử: `Summarize the current instructions.` — xác nhận Codex đọc đúng
   `AGENTS.md` trước khi giao task đầu tiên.

---

## Task mẫu — Sửa 1 lỗi cụ thể (dùng lại nhiều lần, khác Task 0-11)

> Task 0-11 dùng để HOÀN THIỆN tính năng theo spec (làm 1 lần/màn). Mẫu dưới
> đây dùng cho SAU NÀY, khi phát hiện bug cụ thể ở màn đã hoàn thiện — điền
> vào 4 chỗ [...] rồi dán làm task mới, KHÔNG cần soạn lại từ đầu.

```
MỤC TIÊU: Sửa đúng 1 lỗi sau, không sửa gì khác ngoài phạm vi lỗi này.

MÔ TẢ LỖI: [Mô tả chính xác: màn hình nào, thao tác nào, kết quả sai là
gì, kết quả đúng phải là gì — càng cụ thể càng tốt, kèm bước tái hiện lỗi
nếu có]

PHẠM VI: Chỉ sửa file(s) trực tiếp gây ra lỗi trên. Đọc kỹ mục "NGUYÊN TẮC
SỬA LỖI" trong AGENTS.md trước khi bắt đầu — đặc biệt: xác định nguyên
nhân gốc trước khi sửa, không refactor/dọn dẹp code khác trong lúc sửa,
diff càng nhỏ càng tốt.

THAM CHIẾU: [Tên file Spec_XX.md liên quan, nếu lỗi là do code sai khác
với spec] — nếu lỗi không liên quan spec (lỗi kỹ thuật thuần tuý, vd
crash/type error), có thể bỏ qua mục này.

KẾT QUẢ CẦN ĐẠT:
- [ ] Đúng hành vi mô tả ở trên, đã tự kiểm tra lại bằng đúng bước tái hiện lỗi
- [ ] 4 lệnh kiểm tra trong AGENTS.md chạy sạch
- [ ] PR description xác nhận: diff chỉ động vào file cần thiết, không kèm
      thay đổi không liên quan; nếu lỗi nằm trong component dùng chung
      (StatusBadge/KpiCard/DataTable/DocumentViewer) đã kiểm tra đủ mọi
      màn hình dùng component đó không bị ảnh hưởng
```

---

## Task 0 — Tích hợp 3 bộ mã nguồn thành 1 project thống nhất

```
MỤC TIÊU: Ghép 3 thư mục con hiện có trong repo (đến từ 3 nhóm code song
song, xem /docs/Code_Review_Findings.md để biết bối cảnh) thành 1 project
Vite + React duy nhất, chạy được, build sạch.

PHẠM VI:
1. Đọc /docs/Claude_Execution_Plan.md để biết cấu trúc thư mục ĐÚNG đã quy
   định ban đầu cho 3 nhóm.
2. Audit 4 component dùng chung theo đúng /docs/Component_Audit_Template.md
   — với StatusBadge/KpiCard/DataTable: đã có đề xuất sẵn "dùng bản Nhóm A"
   trong template, làm theo đúng đề xuất đó trừ khi bạn tìm thấy lý do kỹ
   thuật rõ ràng để chọn khác (nếu vậy, ghi rõ lý do trong PR description).
   Với DocumentViewer: dùng bản Nhóm A (đầy đủ), xoá bản rút gọn của Nhóm B,
   sửa lại chỗ gọi trong màn Phê duyệt cho khớp props bản đầy đủ.
3. Gộp toàn bộ pages/ của 3 nhóm vào đúng vị trí theo cấu trúc thư mục chuẩn.
4. Gộp router thành 1 file App.tsx duy nhất, đủ 11 route + 2 modal (Khởi tạo
   chuyến, Đóng hồ sơ chuyến) — danh sách route đúng nằm ở mục 0 (Metadata)
   của từng file /docs/Spec_XX_*.md.
5. Sửa route bị lệch tên đã biết: bỏ stub route "/approval" (Nhóm A khai báo
   sai chính tả), dùng route thật "/approvals" (Nhóm B) — xem
   /docs/Code_Review_Findings.md mục 3.
6. Gộp package.json (dependencies) của 3 nhóm — version lệch nhỏ thì lấy
   version cao hơn, RIÊNG eslint: thống nhất theo version 9 (flat config).
7. Áp dụng patch schema: repo đã có sẵn /docs/DVP_Database_Schema_v1.3.sql
   VÀ file supabase/sql/*.sql do Nhóm B tự viết (approval_workflow_patches.sql,
   notification_counts.sql, audit_log.sql, dashboard_summary.sql) — các patch
   này ĐÃ được gộp vào v1.3, không cần chạy lại riêng, chỉ cần xác nhận không
   trùng lặp.

KHÔNG LÀM: không sửa logic nghiệp vụ bên trong bất kỳ page nào ở bước này
(việc đó thuộc Task 1-11) — Task 0 CHỈ ghép cấu trúc + component dùng chung
cho project build/chạy được.

KẾT QUẢ CẦN ĐẠT (Definition of Done):
- [ ] npm install, npx tsc --noEmit, npx vite build đều chạy sạch
- [ ] Cả 11 route + 2 modal đều điều hướng được (không cần đúng 100% hành vi
      nghiệp vụ ở bước này, chỉ cần không crash/404)
- [ ] Chỉ còn 1 bản StatusBadge/KpiCard/DataTable/DocumentViewer trong
      src/components/shared/, không còn bản trùng lặp ở nơi khác
- [ ] PR description liệt kê rõ mọi quyết định "chọn bản nào" đã đưa ra ở
      bước audit component (mục 2), kể cả khi làm đúng theo đề xuất sẵn có
```

---

## Task 1 — Hoàn thiện màn hình: Danh mục chứng từ chuyến đi

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route
/voyages/:voyageId/documents cho khớp ĐẦY ĐỦ /docs/Spec_01_DocumentCatalog.md.

PHẠM VI: Chỉ sửa file thuộc route này (src/pages/documents/DocumentCatalog*,
component riêng của màn này). KHÔNG động vào src/components/shared/ trừ khi
phát hiện bug ảnh hưởng riêng màn này (nếu vậy, ghi rõ trong PR).

Đọc kỹ /docs/Spec_01_DocumentCatalog.md mục 5 (Bảng hành vi tương tác) —
đối chiếu từng dòng với code thật, sửa/bổ sung phần nào code hiện tại
CHƯA khớp. Đặc biệt chú ý: rule tô màu badge nhóm, đã bỏ tính năng "Lưu
view này" (không được có trong code), bulk-action tải lên hàng loạt.

KHÔNG LÀM: không thêm bộ lọc/nút/cột nào ngoài spec. Không tự làm tính
năng "Lưu view này" dù thấy hợp lý — đã CHỐT BỎ, xem Spec mục cuối.

KẾT QUẢ CẦN ĐẠT: đúng theo checklist "Acceptance criteria / Definition of
Done" ở mục 9 của /docs/Spec_01_DocumentCatalog.md — copy nguyên checklist
đó vào PR description, tick từng dòng đã làm.
```

---

## Task 2 — Hoàn thiện màn hình: Chi tiết chứng từ

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route
/voyages/:voyageId/documents/:documentId cho khớp ĐẦY ĐỦ
/docs/Spec_02_DocumentDetail.md.

PHẠM VI: Chỉ sửa file thuộc route này. Component DocumentViewer dùng bản
đã thống nhất ở Task 0 (src/components/shared/DocumentViewer.tsx) — nếu
cần thêm tính năng cho viewer (zoom/rotate/OCR search), sửa Ở ĐÚNG file đó
(ảnh hưởng cả màn Xem & In lẫn Phê duyệt, ghi rõ trong PR vì đây là sửa
component dùng chung).

⚠️ QUAN TRỌNG NHẤT: xác nhận field "Tên chứng từ" là READONLY VĨNH VIỄN
(xem cảnh báo mục 6 trong spec) — đây là lỗi dễ mắc nhất nếu code theo
đúng mockup gốc mà không đọc kỹ spec.

KHÔNG LÀM: không thêm cơ chế "Chia sẻ" ra ngoài hệ thống (đã chốt chỉ chia
sẻ nội bộ qua notify.notification, xem mục 5 #19 trong spec).

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_02_DocumentDetail.md.
```

---

## Task 3 — Hoàn thiện màn hình: Xem & In tài liệu

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route
/voyages/:voyageId/print cho khớp ĐẦY ĐỦ /docs/Spec_03_DocumentPrint.md.

PHẠM VI: Chỉ sửa file thuộc route này + 2 component template in
(PrintCoverPage, PrintManifestPage nếu đã có, hoặc tạo mới nếu chưa).
TÁI DÙNG DocumentViewer từ src/components/shared/, không tạo viewer riêng.

Đối chiếu đúng field trang bìa với schema v1.3 (operating_unit, pol/pod,
checked_by/approved_by, voyage_cargo) — các field này MỚI có ở v1.3, xác
nhận code đang dùng đúng schema mới, không phải bản cũ.

Cột "C/K/B" trong bảng danh mục = Có/Không/Bỏ, tự tính theo
docs.document.status (xem spec mục 2.2) — KHÔNG phải checkbox tick tay.

KHÔNG LÀM: không thêm dropdown "Máy in" (đã chốt bỏ, dùng window.print()).

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_03_DocumentPrint.md.
```

---

## Task 4 — Hoàn thiện modal: Khởi tạo chuyến đi

```
MỤC TIÊU: Rà soát + hoàn thiện modal Khởi tạo chuyến đi cho khớp ĐẦY ĐỦ
/docs/Spec_04_VoyageInit.md.

PHẠM VI: Chỉ sửa component modal này. Xác nhận field "Phương thức khai
thác" (operation_type) đang đọc/ghi đúng bảng core.voyage (KHÔNG phải
core.vessel — đã chuyển ở schema v1.3, xem Spec mục 2).

Xác nhận: sau khi tạo voyage thành công, KHÔNG cần tự code logic tạo sẵn
document cho các document_type — DB đã có trigger tự làm (schema v1.3),
chỉ cần INSERT vào core.voyage là đủ.

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_04_VoyageInit.md.
```

---

## Task 5 — Hoàn thiện màn hình: Thống kê tổng hợp (Dashboard)

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route /dashboard cho khớp
ĐẦY ĐỦ /docs/Spec_05_Dashboard.md.

PHẠM VI: Chỉ sửa file thuộc route này.

⚠️ Route /vessels/:vesselId/voyages (dùng khi click "Top tàu thiếu nhiều
nhất") CHƯA có màn hình thật — xem /docs/Code_Review_Findings.md mục 3 #2.
KHÔNG tự code màn hình mới cho route này. Nếu code hiện tại đang điều
hướng tới route đó, tạm thời đổi hành vi: điều hướng thẳng tới voyage
đang mở gần nhất của tàu đó (bỏ qua bước trung gian), VÀ ghi rõ trong PR
description mục "Cần xác nhận" rằng đây là workaround tạm, cần chốt lại
hướng xử lý lâu dài.

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_05_Dashboard.md.
```

---

## Task 6 — Hoàn thiện màn hình: Quản trị hệ thống

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của 5 route con /admin/users,
/admin/groups, /admin/permissions, /admin/document-catalog, /admin/lookups
cho khớp ĐẦY ĐỦ /docs/Spec_06_SystemAdmin.md.

PHẠM VI: Chỉ sửa file thuộc 5 route này.

⚠️ QUAN TRỌNG BẢO MẬT: xác nhận "Khoá tài khoản"/"Reset mật khẩu" gọi đúng
Supabase Auth Admin API (qua Edge Function, KHÔNG gọi trực tiếp từ client
vì cần service_role) — xem cảnh báo mục 2.1 trong spec. Nếu Edge Function
chưa tồn tại trong repo, tạo mới trong supabase/functions/, KHÔNG cố gọi
Admin API thẳng từ frontend.

Ma trận phân quyền (/admin/permissions): xác nhận autosave từng checkbox
(không có nút Lưu riêng), tick target-panel tạo permission rỗng ngay qua
API (không giữ local state).

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_06_SystemAdmin.md.
```

---

## Task 7 — Hoàn thiện màn hình: Đăng nhập

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route /login (6 sub-view)
cho khớp ĐẦY ĐỦ /docs/Spec_07_Login.md.

PHẠM VI: Chỉ sửa file thuộc route này.

Xác nhận logic: sau khi signInWithPassword/verifyOtp thành công, có kiểm
tra security.app_user.requires_mfa để quyết định có bắt buộc qua bước MFA
hay không (xem spec mục 2). Xác nhận cơ chế khoá sau 5 lần đăng nhập sai
gọi đúng 2 hàm DB security.fn_record_login_failure/success (đã có sẵn ở
schema v1.3).

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_07_Login.md.
```

---

## Task 8 — Hoàn thiện màn hình: Phê duyệt tài liệu

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route /approvals cho khớp
ĐẦY ĐỦ /docs/Spec_08_Approval.md.

PHẠM VI: Chỉ sửa file thuộc route này. DocumentViewer dùng bản dùng chung
đã thống nhất ở Task 0 (không dùng bản rút gọn cũ nữa).

Xác nhận nút "Chuyển tiếp" gọi đúng hàm public.fn_forward_approval() đã
có sẵn ở schema v1.3 (KHÔNG tự viết logic UPDATE approver_id trực tiếp từ
frontend — hàm RPC này đã tự kiểm tra quyền + ghi lịch sử đúng cách).

KHÔNG LÀM: không tự code UI riêng cho "Cấu hình SLA"/"Ma trận duyệt" — cả
2 đã chốt điều hướng sang màn Quản trị hệ thống (Task 6), xem spec mục 5
#10, #11.

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_08_Approval.md.
```

---

## Task 9 — Hoàn thiện màn hình: Trung tâm thông báo

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route /notifications cho
khớp ĐẦY ĐỦ /docs/Spec_09_Notifications.md.

PHẠM VI: Chỉ sửa file thuộc route này.

Xác nhận nút "Xoá đã đọc" hoạt động được — cần policy DELETE trên
notify.notification (đã vá ở schema v1.3, xem Code_Review_Findings.md).
Nếu vẫn lỗi RLS, kiểm tra lại đang chạy đúng schema v1.3 chưa.

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_09_Notifications.md.
```

---

## Task 10 — Hoàn thiện modal: Đóng hồ sơ chuyến

```
MỤC TIÊU: Rà soát + hoàn thiện modal Đóng hồ sơ chuyến cho khớp ĐẦY ĐỦ
/docs/Spec_10_VoyageClosure.md.

PHẠM VI: Chỉ sửa component modal này.

Checklist đóng hồ sơ CHỈ có 4 điều kiện (đã bỏ dòng "phiên bản chưa xác
nhận chính thức" — xem spec mục 2.1). Nếu code hiện tại có 5 dòng, xoá bớt
dòng thứ 5.

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_10_VoyageClosure.md.
```

---

## Task 11 — Hoàn thiện màn hình: Nhật ký hoạt động

```
MỤC TIÊU: Rà soát + hoàn thiện code hiện có của route /admin/audit-log cho
khớp ĐẦY ĐỦ /docs/Spec_11_AuditLog.md.

PHẠM VI: Chỉ sửa file thuộc route này.

Xác nhận có PHÂN TRANG (20-50 dòng/trang) — audit_log là bảng lớn tăng
liên tục, KHÔNG được load hết 1 lần. Mặc định lọc 7 ngày gần nhất.

KẾT QUẢ CẦN ĐẠT: theo checklist mục 9 của /docs/Spec_11_AuditLog.md.
```
