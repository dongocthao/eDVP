# Template: Đặc tả & Audit Component
**Dùng khi:** rà soát/ghép nối component do nhiều AI viết độc lập, đảm bảo hành vi
thống nhất trước khi chọn 1 bản làm chuẩn thay thế các bản còn lại.

> Khác với `Screen_Behavior_Spec_Template.md` (mô tả 1 MÀN HÌNH hoàn chỉnh),
> template này mô tả 1 COMPONENT tái sử dụng — đơn vị nhỏ hơn, thường xuất
> hiện ở nhiều màn hình khác nhau.

---

## [Tên Component]

### 1. Mục đích
1-2 câu: component này giải quyết vấn đề UI gì, tại sao cần tách riêng
thay vì viết lặp lại ở từng màn hình.

### 2. Props / API (hợp đồng bắt buộc — mọi bản viết lại phải khớp đúng)
```ts
interface ComponentNameProps {
  propName: type;   // mô tả ngắn, giá trị hợp lệ nếu là enum
}
```

### 3. Hành vi mong đợi (checklist kiểm tra khi audit)
- [ ] Hành vi 1 (vd: "map đúng 5 giá trị status sang màu/label")
- [ ] Hành vi 2 (vd: "responsive đúng khi thu nhỏ màn hình")
- [ ] Hành vi 3 (edge case, vd: "value null/undefined không crash")

### 4. Dùng ở những màn hình nào
Liệt kê route/tên màn hình — giúp biết đổi component này ảnh hưởng phạm vi nào.

### 5. Rủi ro khi ghép (do nhiều AI viết độc lập)
Những điểm dễ lệch nhau giữa các bản viết (vd: đặt tên class Tailwind khác
nhau dù cùng ý đồ, thứ tự tham số khác, thiếu 1 case trong switch...).

### 6. Quyết định chọn bản nào làm chuẩn
Điền sau khi so sánh 3 bản: chọn bản của Nhóm nào, lý do, cần sửa gì thêm
trước khi dùng chung.

---
---

# ĐÃ ĐIỀN SẴN — 4 component dùng chung rủi ro cao nhất (theo Master Prompt)

## StatusBadge

### 1. Mục đích
Hiển thị trạng thái 1 chứng từ dạng badge màu, dùng thống nhất ở Danh mục
chứng từ, Phê duyệt, Nhật ký hoạt động, Dashboard — nếu mỗi màn tự vẽ badge
riêng, màu/label sẽ không đồng bộ khi trạng thái đổi.

### 2. Props / API
```ts
interface StatusBadgeProps {
  status: 'sufficient' | 'missing' | 'overdue' | 'pending' | 'not_applicable';
}
```

### 3. Hành vi mong đợi
- [ ] sufficient → nền success (#e5f6ee) chữ #1e8e5a, label "Đủ"
- [ ] missing → nền warning (#fff4e0) chữ #c77c00, label "Thiếu"
- [ ] overdue → nền danger (#fde8e8) chữ #d13438, label "Quá hạn"
- [ ] pending → nền info (#e8f0fe) chữ #2563eb, label "Chờ duyệt"
- [ ] not_applicable → nền neutral (#eef1f3) chữ #5b6b79, label "Không phát sinh"
- [ ] Giá trị status lạ/không khớp enum → không crash, fallback hiển thị neutral

### 4. Dùng ở màn hình nào
Danh mục chứng từ, Chi tiết chứng từ (header), Phê duyệt tài liệu, Nhật ký
hoạt động (nếu hiện trạng thái đối tượng), Dashboard (chú giải donut chart).

### 5. Rủi ro khi ghép
3 nhóm dùng lại đúng mã màu hex ở trên (đã ghi rõ trong Master Prompt/
DesignTokens.json) nên rủi ro lệch màu thấp. **Đã kiểm tra 3 file thật:**
props đồng nhất tuyệt đối `{status, className?}` ở cả 3 nhóm — dễ hoán đổi.
Phát hiện khác biệt thật về **xử lý status lạ/ngoài enum**: bản A có fallback
hiển thị badge với chính giá trị lạ đó (an toàn, dễ debug nhất); bản C trả về
`null` nếu không khớp enum (an toàn, im lặng); **bản B không thấy fallback rõ
ràng** trong đoạn đầu file — cần đọc kỹ toàn bộ file B trước khi merge, khả
năng crash nếu có status ngoài 5 giá trị chuẩn.

### 6. Quyết định chọn bản nào làm chuẩn
**Đề xuất: dùng bản A** (`A/dvp-app/src/components/shared/StatusBadge.tsx`)
làm chuẩn — do xử lý edge case tốt nhất (fallback hiển thị thay vì crash/ẩn
im lặng). Trước khi thay thế ở B/C, đọc kỹ toàn bộ file B để xác nhận có thật
sự thiếu fallback không (chỉ mới xem đoạn đầu file khi audit sơ bộ).

---

## KpiCard

### 1. Mục đích
Thẻ hiển thị 1 số liệu tổng quan (KPI), dùng ở Dashboard và panel thống kê
của Danh mục chứng từ.

### 2. Props / API
```ts
interface KpiCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  trend?: string;   // optional, vd "+12% so với kỳ trước"
}
```

### 3. Hành vi mong đợi
- [ ] `trend` không truyền → không hiện dòng trend, không để trống layout gãy
- [ ] `value` là số lớn → có format phân cách hàng nghìn (vd 1,846) hay không
      cần thống nhất (kiểm tra cả 3 bản có làm giống nhau không)
- [ ] Responsive: co lại hợp lý khi nhiều KpiCard xếp hàng ngang trên màn hẹp

### 4. Dùng ở màn hình nào
Dashboard (5 thẻ), Danh mục chứng từ (panel thống kê phải).

### 5. Rủi ro khi ghép
Cách format số (`value`) là nơi dễ lệch nhất — 1 bản có thể tự thêm dấu
phẩy ngăn cách, bản khác không.

### 6. Quyết định chọn bản nào làm chuẩn
*(điền sau khi so sánh 3 bản thật)*

---

## DataTable

### 1. Mục đích
Bảng dữ liệu nền dùng chung cho Danh mục chứng từ (group theo nhóm), Quản
trị hệ thống (CRUD user/nhóm/danh mục), Nhật ký hoạt động, hàng đợi Phê
duyệt — component phức tạp nhất trong nhóm "dùng chung", nên rủi ro lệch
giữa 3 bản cũng cao nhất.

### 2. Props / API
```ts
interface DataTableProps<T> {
  columns: ColumnDef<T>[];   // @tanstack/react-table ColumnDef
  data: T[];
  groupBy?: string;          // tên field để group row, optional
}
```

### 3. Hành vi mong đợi
- [ ] Sort được theo cột (click header)
- [ ] Resize được độ rộng cột (kéo viền cột)
- [ ] `groupBy` truyền vào → render row header nhóm riêng biệt (khác style
      row thường), có thể thu gọn/mở rộng
- [ ] `groupBy` không truyền → render bảng phẳng bình thường
- [ ] Bảng rỗng (`data=[]`) → hiện empty state, không hiện bảng trống trơn

### 4. Dùng ở màn hình nào
Danh mục chứng từ, Quản trị hệ thống (cả 5 phân hệ), Nhật ký hoạt động,
Phê duyệt tài liệu (queue trái), Dashboard (2 bảng mini).

### 5. Rủi ro khi ghép
**Thấp hơn dự đoán ban đầu.** Đã kiểm tra 3 file thật: **cả 3 nhóm đều dùng
đúng cơ chế `grouping` native của `@tanstack/react-table`**
(`state: {grouping: groupBy ? [groupBy] : []}`), không ai tự chế cách chèn
row giả thủ công như lo ngại lúc thiết kế template này — Master Prompt yêu
cầu rõ "nền @tanstack/react-table" đã phát huy tác dụng, 3 AI hội tụ về cùng
1 cách làm. Rủi ro còn lại chỉ ở mức chi tiết nhỏ hơn: cách style row nhóm
(header nhóm) và resize cột có thể lệch nhau, cần so sánh trực tiếp khi ghép.

### 6. Quyết định chọn bản nào làm chuẩn
Rủi ro thấp nên có thể chọn theo tiêu chí phụ (code sạch nhất/nhiều tính năng
nhất) thay vì lo về tương thích API. *(chọn cụ thể sau khi đọc đủ cả 3 file)*

---

## DocumentViewer

### 1. Mục đích
Xem trước file chứng từ (PDF/ảnh) kèm zoom/xoay/điều hướng trang/tìm kiếm
OCR overlay — dùng ở Chi tiết chứng từ (nơi code gốc), tái dùng ở Xem & In
và Phê duyệt tài liệu (2 nhóm khác, có thể chỉ code bản tạm đơn giản hơn
theo đúng Master Prompt đã dặn).

### 2. Props / API
```ts
interface DocumentViewerProps {
  fileUrl: string;
  mimeType: string;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}
```

### 3. Hành vi mong đợi
- [ ] mimeType là PDF → render bằng iframe hoặc pdf.js
- [ ] mimeType là ảnh (jpg/png/tiff) → render bằng thẻ `<img>`
- [ ] Zoom +/- hoạt động, giới hạn 50-200%, bước 25%
- [ ] Xoay 90°/lần click, quay vòng lại 0° sau 360°
- [ ] Điều hướng trang trái/phải, disable khi `totalPages <= 1`
- [ ] Nút kính lúp mở/đóng thanh tìm kiếm OCR overlay
- [ ] `fileUrl` rỗng/lỗi → hiện placeholder "Không có file để xem", không crash

### 4. Dùng ở màn hình nào
Chi tiết chứng từ (bản đầy đủ, nhóm A), Xem & In (nhóm A, tái dùng), Phê
duyệt tài liệu (nhóm B, có thể là bản đơn giản hơn theo đúng dặn dò trong
Master Prompt).

### 5. Rủi ro khi ghép
**Đã xác nhận vị trí file thật:** bản đầy đủ ở
`A/dvp-app/src/components/shared/DocumentViewer.tsx`, bản rút gọn ở
`B/dvp-portal/src/components/approvals/DocumentViewer.tsx` — đúng như dự
đoán, Nhóm B đặt trong thư mục con `approvals/` (không phải `shared/`) vì
chỉ dùng nội bộ màn Phê duyệt, khớp đúng dặn dò Master Prompt. Cần đọc kỹ
props thực tế của bản B trước khi thay thế — khả năng thiếu 1-2 prop optional
so với bản A (vd `onPageChange`) nếu B không cần điều hướng trang.

### 6. Quyết định chọn bản nào làm chuẩn
Dùng bản Nhóm A (`src/components/shared/DocumentViewer.tsx`) làm chuẩn duy
nhất, thay thế hoàn toàn import trong `B/dvp-portal/src/components/approvals/`
sau khi ghép — xoá bản rút gọn của B, sửa lại chỗ gọi ở màn Phê duyệt cho khớp
props đầy đủ của bản A.
