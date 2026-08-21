# Tổng hợp điểm cần xác nhận — Digital Voyage Portal
**Nguồn:** Spec_01 → Spec_11 (11 màn hình) | Đối chiếu `DVP_Database_Schema_v1.1.sql`
**Tổng số điểm:** 45, trong đó có 7 điểm liên quan trực tiếp tới **thay đổi schema DB**

## Cách dùng file này
Mỗi dòng có cột **Trả lời** để trống — bạn điền quyết định trực tiếp vào đó (không cần format gì đặc biệt, viết tự do). Sau khi bạn điền xong, đưa lại file này, tôi sẽ cập nhật đồng loạt vào cả 11 file spec (và sửa schema DB nếu cần) trong 1 lượt.

Đánh dấu 🔴 = ảnh hưởng kiến trúc/bảo mật, nên trả lời trước tiên. 🟡 = ảnh hưởng UX/nghiệp vụ, có thể để mặc định đề xuất nếu không có ý kiến khác. ⚪ = tiểu tiết, an toàn khi bỏ qua (dùng đề xuất mặc định).

---

## A. Ưu tiên cao nhất — 6 điểm ảnh hưởng kiến trúc/bảo mật

| # | Màn hình | Vấn đề | Đề xuất của tôi | Trả lời |
|---|---|---|---|---|
| A1 🔴 | Screen 2 | Field "Tên chứng từ" trong mockup có thể sửa tự do khi Chỉnh sửa — nhưng tên này thuộc `catalog.document_type.name`, dùng CHUNG cho mọi chuyến. Sửa ở đây sẽ vô tình đổi tên loại chứng từ toàn hệ thống | Đổi thành readonly vĩnh viễn (chỉ đổi loại qua chọn `document_type_id` khác, không sửa tên tại chỗ) | Đổi thành read only|
| A2 🔴 | Screen 3 | 3 cột "C/K/B" trong bảng danh mục checklist in ấn — hoàn toàn không rõ nghĩa, không có chú thích trong mockup | Không đoán — cần Thảo giải thích ý nghĩa 3 cột này là gì | Có /Không/Bỏ - Các từ viết tắt chỉ trạng thái chứng từ|
| A3 🔴 | Screen 4 | "Phương thức khai thác" cho chọn theo TỪNG CHUYẾN trong mockup, nhưng schema đang lưu `operation_type` cố định trên `core.vessel` (không đổi theo chuyến) | Chuyển field này xuống `core.voyage` nếu 1 tàu có thể đổi phương thức khai thác giữa các chuyến khác nhau; giữ nguyên ở vessel nếu phương thức luôn cố định theo tàu |1 tàu có thể đổi phương thức khai thác giữa các chuyến khác nhau |
| A4 🔴 | Screen 6 | "Khoá tài khoản" — nếu chỉ set cờ `security.app_user.status='locked'` mà không đồng bộ Supabase Auth thật, **tài khoản bị khoá vẫn đăng nhập được**, chỉ app tự ẩn UI | Khoá phải gọi Supabase Auth Admin API để vô hiệu hoá session/đăng nhập thật, không chỉ set cờ DB | Khoá phải gọi Supabase Auth Admin API để vô hiệu hoá session|
| A5 🔴 | Screen 8 | Không được để 1 người tự duyệt hồ sơ do chính mình nộp (`submitted_by = approver_id`) | Chặn rule này bằng DB trigger (không chỉ ẩn UI) — an toàn hơn vì không phụ thuộc frontend code đúng hay không | Chặn rule này bằng DB trigger (không chỉ ẩn UI)|
| A6 🔴 | Screen 10 | Checklist đóng hồ sơ có dòng "phiên bản chưa xác nhận chính thức" — khái niệm này KHÔNG có trong schema hiện tại (version upload xong là mặc nhiên tính đủ ngay) | (a) Bỏ dòng này, coi mọi version hiện hành là chính thức — đơn giản, khớp DB hiện tại; hoặc (b) thêm cột `is_confirmed` + quy trình xác nhận riêng — phức tạp hơn. Đề xuất (a) trừ khi có lý do nghiệp vụ bắt buộc phải tách 2 bước | (a)- Bỏ dòng này|

---

## B. Gap schema — cần bổ sung bảng/cột DB (7 điểm)

| # | Màn hình | Field/tính năng thiếu | Đề xuất bổ sung | Trả lời |
|---|---|---|---|---|
| B1 🔴 | Screen 3 | Đơn vị khai thác (trang bìa in, vd "VTC SHIPPING HPG") | Thêm `core.voyage.operating_unit` hoặc dùng `department_lookup_value` hiện có | Thêm `core.voyage.operating_unit` |
| B2 🔴 | Screen 3 | Hàng hoá vận chuyển + khối lượng (trang bìa) — schema hoàn toàn chưa lưu thông tin cargo cấp voyage | Thêm bảng `core.voyage_cargo(voyage_id, cargo_description, weight, weight_uom_lookup_value_id)` | Đồng ý |
| B3 🟡 | Screen 3 | Tuyến hành trình (POL/POD cấp voyage, khác với POL/POD trong `extract_field` của riêng 1 B/L) | Thêm field trực tiếp trên `core.voyage` nếu cần hiển thị ở trang bìa | Thêm field trực tiếp trên `core.voyage` |
| B4 🔴 | Screen 3 | Người kiểm tra / Lãnh đạo bộ phận (chữ ký trang bìa) — chưa có cơ chế duyệt cấp VOYAGE (hiện `workflow.approval_request` chỉ gắn cấp DOCUMENT) | (a) thêm 2 field `checked_by`/`approved_by` trực tiếp trên voyage (đơn giản); hoặc (b) xây cơ chế duyệt hồ sơ cấp voyage riêng (phức tạp, có thể trùng lặp với Screen 10 đóng hồ sơ) | (a) thêm 2 field `checked_by`/`approved_by` trực tiếp trên voyage|
| B5 🟡 | Screen 3 | "Số hiệu chứng từ" (mã form nội bộ công ty, vd HS-02-01) cho từng loại chứng từ | Thêm cột `catalog.document_type.form_code` |Thêm cột `catalog.document_type.form_code`|
| B6 ⚪ | Screen 1 | Tính năng "Lưu view này" (bộ lọc cá nhân) | Thêm bảng `security.saved_view(id, user_id, screen_key, name, filter_json, is_default)` — **chỉ làm nếu giữ tính năng này ở bản đầu** | Bỏ tính năng này|
| B7 ⚪ | Screen 5 | KPI "so với kỳ trước" (`ktrend`, vd "+12% so với cùng kỳ") | Không cần bảng snapshot riêng — tính runtime bằng cách query lại khoảng thời gian trước đó; chỉ ghi chú vì có thể chậm nếu dữ liệu lớn, cân nhắc cache | Nhất trí |

---

## C. Theo từng màn hình — điểm UX/nghiệp vụ cần chốt

### Screen 1 — Danh mục chứng từ chuyến đi
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C1.1 | Rule tô màu badge nhóm ("X/Y đủ") — mockup không nhất quán giữa các nhóm | Cần 1 rule rõ ràng, đề xuất: có ≥1 "Quá hạn" → đỏ; có "Thiếu" không "Quá hạn" → cam; 100% đủ → xanh lá; nhóm Khiếu nại → xanh dương trung tính | Đồng ý|
| C1.2 | Nội dung panel "Lọc nâng cao" | Chưa thiết kế — cần Thảo mô tả các field lọc mong muốn | Ví dụ lọc theo khoảng thời gian phát sinh nhất định, lọc một loại chứng từ nào đó như hóa đơn, vận đơn,lọc các chứng từ do Công ty X phát hành|
| C1.3 | Có cần thu gọn/mở rộng từng nhóm trong bảng không | Đề xuất: có, hữu ích khi nhóm Khiếu nại toàn "Không phát sinh" | |
| C1.4 | Có cần bulk-action (chọn nhiều dòng) không, dùng để làm gì | Đề xuất: chỉ dùng cho Xuất Excel/In theo dòng chọn, không dùng để xoá hàng loạt | Có cần, để export chứng từ, để upload đồng thời nhiều phiên bản|
| C1.5 | Nút "Sửa" ở ribbon: điều hướng sang Document Detail hay có form riêng tại chỗ | Đề xuất: điều hướng sang Document Detail, tránh trùng logic 2 nơi | điều hướng sang Document Detail|
| C1.6 | Nút "Thống kê": điều hướng Dashboard hay mở panel tại chỗ | Đề xuất: điều hướng sang Dashboard (Screen 5) |điều hướng sang Dashboard |
| C1.7 | Icon "bell" nhắc nhở: nhắc đúng ai | Cần field "người phụ trách theo document_type" — hiện chưa có, hay dùng `operator_user_id` của voyage? |dùng `operator_user_id` của voyage|
| C1.8 | `copies_required` có đưa vào công thức tính `status` không | Hiện tại KHÔNG (chỉ cần 1 version hiện hành là "đủ") — giữ nguyên hay đổi? | Giữ nguyên|
| C1.9 | Badge nhóm Khiếu nại tính mẫu số Y thế nào (gồm cả not_applicable không) | | Không gồm |
| C1.10 | Có cần audit log hành vi "xem" (`action_type='view'`) không | Đề xuất: KHÔNG — ERP thường chỉ audit thay đổi dữ liệu, audit cả "xem" sẽ phình bảng log rất nhanh | Không|
| C1.11 | Xem gộp với B6 (Lưu view này) | |Ok |

### Screen 2 — Chi tiết chứng từ
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C2.1 | Xem gộp với A1 | |OK |
| C2.2 | Icon clock-rotate-left trên vercard cũ — có trùng chức năng "xem" không | Đề xuất: coi như trùng, đơn giản hoá  Coi như trùng| OK, nhất trí |
| C2.3 | OCR search — giữ đơn giản (chỉ 1 kết quả, đúng như mockup) hay làm đầy đủ (tìm tất cả + prev/next) | |Tìm tất cả |
| C2.4 | OCR search overlay trên preview — đồng bộ với OCR panel hay tách riêng 2 cơ chế | | Đông bộ |
| C2.5 | Hành vi zoom/rotate/chuyển trang trên preview-toolbar | Chưa định nghĩa, cần xác nhận cách hoạt động mong muốn | Hành vi zoom/rotate/chuyển trang trên preview-toolbar|
| C2.6 | Ý nghĩa nút "So sánh" — so 2 file cạnh nhau, hay so nội dung trích yếu giữa 2 lần cập nhật | So 2 file cạnh nhau|So 2 file cạnh nhau |
| C2.7 | Cơ chế "Chia sẻ" — chưa có trong schema | Cần thiết kế thêm nếu giữ tính năng (chia sẻ ra ngoài cần bảng token riêng; chia sẻ nội bộ có thể dùng `notify.notification` sẵn có) | Nhất trí|
| C2.8 | Upload file trùng checksum với version đã có — chặn hay cho phép | Đề xuất: cho phép (không chặn), vì người dùng có thể cố ý re-upload |Thông báo và chặn |
| C2.9 | Có cần thêm fieldgrp "Thông tin khiếu nại" khi document thuộc nhóm Khiếu nại không | Đề xuất: có, hiện `docs.claim` đã có sẵn cột tương ứng, chỉ cần thêm UI | Có |

### Screen 3 — Xem & In tài liệu
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C3.1–C3.4 | Xem gộp với A2, B1–B5 | | Đồng ý |
| C3.5 | Có ghi `audit.audit_log` mỗi lần in/xuất không | Đề xuất: có, vì đây là hành động đưa dữ liệu ra ngoài hệ thống | Có |
| C3.6 | Quyền "Xuất PDF gộp hồ sơ" — chặn hoàn toàn nếu thiếu quyền 1 vài chứng từ, hay tự loại trừ | Đề xuất: tự loại trừ, thực tế hơn | Tự loại trừ |
| C3.7 | Dropdown "Máy in" — bỏ hẳn dùng `window.print()` (đơn giản) hay giữ tự quản lý máy in mạng nội bộ | Đề xuất mạnh: bỏ, dùng `window.print()` | Dùng Win Print |
| C3.8 | Giới hạn max "Số bản in" | Đề xuất: 50 | Không giới hạn|
| C3.9 | "Cả hồ sơ chuyến" có chứng từ thiếu file — bỏ qua hay chặn xuất | Đề xuất: bỏ qua + liệt kê rõ đã bỏ qua gì, không chặn | Bỏ qua|

### Screen 4 — Khởi tạo chuyến đi
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C4.1 | Xem gộp với A3 | | Đồng ý|
| C4.2 | Có tự động tạo `docs.document` cho toàn bộ document_type khi khởi tạo voyage không | Đề xuất: có, tạo sẵn cho tất cả document_type active (cả mandatory và không), để Screen 1 hiển thị đủ ngay từ đầu | Có|
| C4.3 | "Huỷ" vs "Thoát" trong modal khác nhau thế nào | Đề xuất: Huỷ = reset field giữ modal mở; Thoát = đóng hẳn modal | Nhát trí như đề xuất|
| C4.4 | Có cần mã số chuyến dạng số dễ đọc thay vì chỉ UUID không | | Có |

### Screen 5 — Thống kê tổng hợp (Dashboard)
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C5.1 | Đếm donut "tỷ lệ theo trạng thái" theo document hay theo voyage | Đề xuất: theo document (khớp số liệu mockup), sửa nhãn từ "hồ sơ" thành "chứng từ" cho đúng | Nhất trí |
| C5.2 | Công thức tính "mức độ ưu tiên" (Cao/TB/Thấp) trong bảng "chuyến cần xử lý gấp" | Đề xuất: dựa vào số ngày còn lại tới hạn kết thúc voyage + số chứng từ thiếu | Nhát trí |
| C5.3 | Định dạng + nội dung "Xuất báo cáo" | Excel hay PDF? Chỉ KPI hay cả chi tiết từng voyage? | Làm tất cả các tùy chọn in |
| C5.4 | Dashboard có lọc ngầm theo quyền thật của user hay luôn hiện toàn bộ | Đề xuất: lọc ngầm theo quyền thật, nhất quán với RLS | Đồng ý|
| C5.5 | Điều hướng khi click dòng "Top tàu thiếu nhiều nhất" | 1 tàu có nhiều voyage — điều hướng đi đâu? | Điều hướng vê màn hình danh mục|
| C5.6 | Xem gộp với B7 | | |

### Screen 6 — Quản trị hệ thống
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C6.1 | Xem gộp với A4 | | |
| C6.2 | User thuộc nhiều nhóm (`user_group_member` là N-N) — UI hiển thị sao khi chỉ có 1 role-chip trong mockup | Đề xuất: hiện tất cả nhóm dạng nhiều chip nhỏ | |
| C6.3 | Xoá user — cứng hay soft | Đề xuất: soft (chuyển `status='locked'` vĩnh viễn), không xoá cứng vì nhiều FK `created_by`/`updated_by` tham chiếu | |
| C6.4 | Lưu ma trận phân quyền — autosave từng checkbox hay có nút Lưu riêng | | Auto save từng checkbox |
| C6.5 | Tick chọn target trong target-panel — tạo permission rỗng ngay hay chỉ thêm vào local state | | Không rõ, tùy bạn chọn|
| C6.6 | Nhập hàng loạt cho lookup nhiều giá trị (vd Cảng biển 142 dòng) | Đề xuất: cần thêm chức năng import CSV/Excel riêng cho category nhiều dữ liệu | Đồng ý |

### Screen 7 — Đăng nhập
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C7.1 | Cơ chế khoá tài khoản sau N lần đăng nhập sai — bao nhiêu lần, khoá bao lâu, ai mở lại | | Khóa sau 5 lần nhập sai. Chỉ Admin mới reset để mở lại |
| C7.2 | Backup code cho MFA — Supabase có hỗ trợ sẵn không | Cần kiểm tra tài liệu Supabase hiện tại | cần Backup code cho MFA|
| C7.3 | Yêu cầu cụ thể độ mạnh mật khẩu | Bắt buộc hoa/thường/số/ký tự đặc biệt, hay chỉ khuyến nghị (hint) như hiện tại | Yêu cầu bắt buộc mật khẩu dài từ 8 ký tự trở lên, có chữ hoa, thường, số và ký tự đặc biệt|
| C7.4 | Có cần luồng "Kích hoạt tài khoản lần đầu" riêng khi Admin vừa tạo user không | Mockup chưa có, cần thiết kế thêm nếu cần | Không cần |

### Screen 8 — Phê duyệt tài liệu
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C8.1 | Công thức chính xác "lần nộp X/Y" | | Không rõ, tự suy luận|
| C8.2 | Preview cho document loại Khiếu nại — dùng form riêng (như mockup demo) hay `<DocumentViewer>` chung như mọi loại khác | Đề xuất: dùng chung `<DocumentViewer>`, nhất quán đơn giản hơn |dùng chung `<DocumentViewer> |
| C8.3 | Xem gộp với A5 | | Ok|
| C8.4 | UI/luồng "Chuyển tiếp cho người khác duyệt" | Chưa có thiết kế cụ thể trong mockup | Người duyệt add tên người duyệt thay |
| C8.5 | Nội dung thật của "Cấu hình SLA" | Cấu hình số giờ SLA mặc định theo document_type? | Mặc định là 48 giờ|
| C8.6 | "Ma trận duyệt" có trùng "Ma trận phân quyền" ở Screen 6 (cột Duyệt) không | Đề xuất: nếu trùng, điều hướng thẳng sang Screen 6/ad3 thay vì làm 2 UI riêng | Trùng|

### Screen 9 — Trung tâm thông báo
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C9.1 | Ý nghĩa nút "Bỏ qua" trên item thông báo | Chỉ ẩn khỏi UI, hay tương đương đánh dấu đã đọc? | ẩn khỏi UI|
| C9.2 | Phân trang khi số lượng thông báo lớn | Cần thiết kế thêm, mockup không giới hạn | Cần thiết kế thêm|

### Screen 10 — Đóng hồ sơ chuyến
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C10.1 | Xem gộp với A6 | | Đồng ý |
| C10.2 | Mở lại hồ sơ đã đóng — chỉ Quản trị hệ thống hay cho phép người có quyền edit thường | Đề xuất: chỉ Quản trị hệ thống (đúng hint trong mockup) |chỉ Quản trị hệ thống |
| C10.3 | Click link "Xem trong Phê duyệt/Xem chi tiết" trên dòng checklist lỗi — có đóng modal đóng hồ sơ luôn không | | Có |

### Screen 11 — Nhật ký hoạt động
| # | Vấn đề | Đề xuất | Trả lời |
|---|---|---|---|
| C11.1 | Cách chính xác filter theo "Tàu/Chuyến" khi `object_type/object_id` là generic | Cần logic join tuỳ theo `object_type` (document → join qua voyage_id; voyage → trực tiếp) | Cần logic join tuỳ theo `object_type`|
| C11.2 | Có phân cấp phạm vi xem log theo vai trò không, hay nhị phân toàn quyền/không quyền | Hiện RLS đang thiết kế dạng nhị phân | nhị phân toàn quyền|
| C11.3 | Nội dung "Lọc nâng cao" | Chưa thiết kế | Làm thiết kế thêm một cách đơn giản thôi |

---

## Thống kê nhanh
- Tổng: **45 điểm** (6 mục A + 7 mục B + 32 mục C)
- 🔴 Ảnh hưởng kiến trúc/bảo mật: 10 điểm (A1-A6, B1, B2, B4, C6.3 liên quan)
- 🟡 Ảnh hưởng UX/nghiệp vụ: phần lớn còn lại
- Đã có đề xuất mặc định hợp lý: ~30/45 điểm — nếu không có ý kiến khác, tôi sẽ code theo đề xuất khi bạn để trống ô Trả lời
