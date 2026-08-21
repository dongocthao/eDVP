# AGENTS.md — Digital Voyage Portal (DVP)

## Dự án
Ứng dụng nội bộ quản lý hồ sơ tài liệu chuyến đi cho công ty vận tải biển.
11 màn hình, đã có mã nguồn khởi tạo từ 3 nhóm code song song, đang trong
giai đoạn tích hợp + hoàn thiện.

## Tech stack (bắt buộc, không đổi khác)
React + TypeScript + Vite, Tailwind CSS + shadcn/ui, react-router-dom v6,
@tanstack/react-query, @tanstack/react-table, react-hook-form + zod,
recharts, lucide-react, Supabase (Postgres + Auth + RLS).

## Tài liệu tham chiếu bắt buộc đọc trước khi làm bất kỳ task nào
Toàn bộ nằm trong `/docs`:
- `DVP_Database_Schema_v1.3.sql` — schema DB chuẩn, MỌI câu query/RLS phải khớp đúng
- `DesignTokens.json` — màu/spacing/font chuẩn, không tự bịa giá trị khác
- `Consolidated_Confirmations.md` — các quyết định nghiệp vụ đã chốt
- `Spec_01_*.md` → `Spec_11_*.md` — đặc tả CHI TIẾT từng màn hình (mục đích,
  data contract, hành vi tương tác, validate, Definition of Done)
- `Code_Review_Findings.md` — các điểm đã biết cần thống nhất giữa 3 bộ code cũ
- `Component_Audit_Template.md` — component dùng chung nào giữ bản nào làm chuẩn

## Lệnh bắt buộc chạy trước khi coi 1 task hoàn thành
```
npm install
npx tsc --noEmit
npx eslint . --max-warnings=0
npx vite build
```
Task chỉ được coi là xong khi cả 4 lệnh trên chạy sạch, không lỗi/warning mới.

## QUY TẮC PHẠM VI — QUAN TRỌNG NHẤT, ĐỌC KỸ
1. **Chỉ code đúng những gì được mô tả trong task hiện tại + file spec được
   tham chiếu.** Không tự thêm field, nút, trang, hay tính năng nào KHÔNG có
   trong spec, dù có vẻ "hợp lý nên có". Ý tưởng hay ho ngoài phạm vi → ghi
   vào phần "Đề xuất" cuối PR description, KHÔNG tự code.
2. **Nếu spec không rõ ràng hoặc thiếu thông tin cần để code đúng** → DỪNG
   LẠI, ghi rõ câu hỏi trong PR description (mục "Cần xác nhận"), chọn 1
   phương án tạm thời hợp lý nhất để code tiếp NHƯNG đánh dấu rõ ràng
   `// TODO(cần xác nhận):` tại đúng chỗ code đó — không im lặng tự quyết.
3. **Không sửa file/component ngoài phạm vi task** trừ khi bắt buộc phải sửa
   để task chạy đúng (vd sửa 1 export bị thiếu ở component dùng chung) — nếu
   phải sửa, ghi rõ lý do trong PR description.
4. **Không đổi tech stack, không thêm thư viện mới** ngoài danh sách ở trên
   trừ khi task yêu cầu rõ ràng.
5. **Không tự sửa schema DB** (`DVP_Database_Schema_v1.3.sql`) — nếu task cần
   thay đổi DB, viết migration riêng trong `supabase/sql/`, KHÔNG sửa trực
   tiếp file schema gốc, và phải nêu rõ trong PR description để duyệt riêng.
6. Mỗi task = 1 PR riêng, phạm vi hẹp, dễ review — không gộp nhiều task
   không liên quan vào 1 PR.

## Component dùng chung — BẮT BUỘC tái sử dụng, không viết lại
`src/components/shared/`: `StatusBadge`, `KpiCard`, `DataTable`,
`DocumentViewer`. Xem `Component_Audit_Template.md` để biết bản nào đang là
chuẩn. Nếu cần sửa hành vi 1 trong 4 component này, sửa Ở ĐÚNG 1 nơi
(`src/components/shared/`), không tạo bản sao cục bộ trong `pages/`.

## NGUYÊN TẮC SỬA LỖI — khoanh vùng, không lan man
Áp dụng riêng cho mọi task dạng "sửa lỗi" (khác với task "hoàn thiện tính
năng mới" ở trên):
1. **Xác định đúng nguyên nhân gốc trước khi sửa** — không thêm workaround
   che triệu chứng ở chỗ khác nếu gốc lỗi nằm ở 1 chỗ cụ thể.
2. **Chỉ thay đổi đúng dòng/hàm/component thực sự gây ra lỗi.** Không nhân
   tiện refactor, đổi tên biến, format lại, hay "dọn dẹp" code khác đang
   chạy tốt trong cùng file — kể cả khi thấy code đó chưa đẹp.
3. **Diff càng nhỏ càng tốt** so với mô tả lỗi. Nếu PR sửa nhiều file hơn
   mức hợp lý cho 1 lỗi đơn lẻ, tự xem lại có đang lan phạm vi không.
4. **Phát hiện lỗi khác** trong lúc sửa (không phải lỗi đang được giao) →
   ghi vào PR description mục "Phát hiện thêm (chưa sửa)", KHÔNG tự sửa
   luôn trong cùng PR — báo cáo để xử lý ở task riêng.
5. Sau khi sửa, chạy đủ 4 lệnh kiểm tra (mục trên) — không chỉ để bắt lỗi
   mới, mà còn để xác nhận **các màn hình/chức năng KHÁC không bị ảnh
   hưởng ngoài ý muốn** bởi thay đổi vừa làm.
6. Nếu lỗi nằm trong 1 trong 4 component dùng chung (`shared/`), việc sửa
   ẢNH HƯỞNG NHIỀU MÀN HÌNH cùng lúc — bắt buộc ghi rõ trong PR description
   TOÀN BỘ danh sách màn hình bị ảnh hưởng (tham khảo mục "Dùng ở màn hình
   nào" trong `Component_Audit_Template.md`) và xác nhận đã kiểm tra từng
   màn đó không bị vỡ.

## Ngôn ngữ & style code
UI text (label, message lỗi, toast...) bằng tiếng Việt. Biến/hàm/comment
code bằng tiếng Anh. Format theo Prettier mặc định của repo.

## Khi hoàn thành 1 task
PR description bắt buộc có 3 mục: **Đã làm** (tóm tắt) / **Cần xác nhận**
(nếu có, xem mục 2 ở trên) / **Đã test** (liệt kê đã chạy 4 lệnh ở trên,
kết quả).
