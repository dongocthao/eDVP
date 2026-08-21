# Kế hoạch triển khai DVP qua 3 tài khoản Claude Free
**Cập nhật:** 15/08/2026 — thay thế phương án Lovable AI trước đó.
**Đối chiếu:** `DVP_Database_Schema_v1.2.sql` + `Spec_01` → `Spec_11` + `Consolidated_Confirmations.md`

---

## 0. Khác biệt so với phương án Lovable trước đó (đọc kỹ trước khi bắt đầu)

Chuyển từ Lovable sang Claude làm thay đổi khá nhiều chi tiết vận hành, đã xác nhận lại với support.claude.com (chính thức từ Anthropic, tháng 8/2026):

| | Lovable Free | Claude Free |
|---|---|---|
| Đơn vị giới hạn | 5 credit/ngày, 30/tháng | ~15-40 tin nhắn / cửa sổ trượt 5 giờ (không công bố số chính xác, tuỳ độ dài hội thoại) |
| Xuất mã nguồn | Bắt buộc qua GitHub sync | **Tải file trực tiếp trong chat** (bật "Code execution and file creation" ở Settings → Capabilities) — không cần GitHub |
| Lưu ngữ cảnh dùng lại nhiều lần | Toàn bộ nằm trong 1 project chat | Dùng tính năng **Projects** (tối đa 5 project/tài khoản free), upload file kiến thức nền 1 lần, mọi hội thoại trong project đó tự có ngữ cảnh |
| Xem app chạy thật (live preview có backend) | Có — Lovable tự host app kết nối Supabase thật | **Không** — Claude tạo ra mã nguồn file thật, muốn chạy thử cần `npm install && npm run dev` trên máy, hoặc gửi thẳng cho tôi kiểm tra |
| Model | — | Sonnet 5 (đúng model tôi đang dùng, đủ mạnh cho việc này; Free không có Opus) |
| Dữ liệu hội thoại | — | Hội thoại trên free CÓ THỂ được dùng để huấn luyện model — nội dung ở đây chỉ là khung UI/schema kỹ thuật, không phải dữ liệu khách hàng thật nên rủi ro thấp, nhưng bạn nên biết trước |

**Vì sao vẫn cần 3 tài khoản riêng:** giống logic cũ — mỗi tài khoản có ngân sách tin nhắn riêng, dùng 3 email khác nhau để có 3 "làn" độc lập chạy song song, không chia sẻ giới hạn.

---

## 1. Chuẩn bị (Bước 1.1 Supabase — bạn đã xong, chỉ còn Bước 1.2, 1.3)

### ~~Bước 1.1~~ — Đã hoàn thành ✅
Bạn đã tạo Supabase project và chạy `DVP_Database_Schema_v1.2.sql`. Giữ sẵn `Project URL` + `anon key` — sẽ dùng ở Bước 1.2 và trong Master Prompt.

### Bước 1.2 — Tạo 3 tài khoản Claude + 3 Project
Với mỗi tài khoản (email khác nhau):
1. Đăng ký tại claude.ai (miễn phí, không cần thẻ).
2. Vào **Settings → Capabilities** → bật **"Code execution and file creation"** (bắt buộc — nếu tắt, Claude chỉ tạo được artifact xem trước, không tạo được file thật để tải về).
3. Vào **Projects** (sidebar trái) → **New project** → đặt tên theo nhóm (vd "DVP - Nhóm A - Chứng từ").
4. Trong project vừa tạo → nhìn sang **cột bên phải màn hình**, tìm khung **"Project knowledge"** → bấm nút **"+"** (hoặc "Add files"/"Upload" tuỳ phiên bản giao diện) → upload các file sau (theo đúng nhóm, xem mục 2):
   - `DVP_Database_Schema_v1.2.sql` (upload cho **cả 3** project — mọi nhóm đều cần biết toàn bộ schema, không chỉ phần của mình, vì có bảng dùng chung như `security.app_user`, `catalog.lookup_value`)
   - `Consolidated_Confirmations.md` (upload cho **cả 3** project — để Claude biết đúng các quyết định đã chốt, không tự đoán lại)
   - `DesignTokens.json` (upload cho **cả 3** project — single source of truth về màu/spacing/typography, xem Bước 1.3 ngay dưới đây; đã nhúng sẵn nội dung vào Master Prompt mục 3 nên kể cả khi Claude không tự mở file này, thông tin token vẫn có trong prompt)
   - Các file `Spec_XX_*.md` **thuộc đúng nhóm đó** (xem cột "File spec cần upload" ở bảng mục 2)
5. Vào **Project settings → Custom instructions** (nếu có) → dán đúng đoạn "MASTER PROMPT" ở mục 3 dưới đây (thay vì gửi làm tin nhắn đầu tiên như Lovable — dán vào đây giúp áp dụng cho MỌI cuộc hội thoại trong project mà không tốn tin nhắn nhắc lại). Nếu bản Claude bạn dùng không có mục "Custom instructions" cho Project, gửi đoạn đó làm tin nhắn đầu tiên như bình thường (vẫn hoạt động, chỉ tốn thêm 1 tin nhắn).

### Bước 1.3 — Design tokens
✅ Đã có file gốc chính thức `DesignTokens.json` (single source of truth, dùng sinh `tailwind.config.ts` và AntD ConfigProvider trong project Next.js trước đó). **Dùng đúng file này**, không dùng bảng màu suy đoán nữa. Toàn bộ giá trị bên dưới copy nguyên văn từ file gốc:

```json
{
  "color": {
    "ocean": {
      "900": "#003c52", "800": "#004f6b", "700": "#006994",
      "600": "#0080ad", "500": "#00a0c6", "100": "#e3f3f8"
    },
    "accentCyan": "#00b8d9",
    "success": { "base": "#1e8e5a", "bg": "#e5f6ee" },
    "warning": { "base": "#c77c00", "bg": "#fff4e0" },
    "danger":  { "base": "#d13438", "bg": "#fde8e8" },
    "info":    { "base": "#2563eb", "bg": "#e8f0fe" },
    "neutral": { "base": "#5b6b79", "bg": "#eef1f3" },
    "purple":  { "base": "#7c3aed", "bg": "#f3ecff" },
    "bg":      { "canvas": "#eef2f5", "panel": "#ffffff", "strip": "#f6f8fa" },
    "border":  { "base": "#d7dde3", "strong": "#c1c9d1" },
    "text":    { "main": "#1f2d3a", "sub": "#5b6b79" }
  },
  "font": {
    "family": "'Segoe UI', Tahoma, Arial, sans-serif",
    "size": { "xs":"10px","sm":"11px","base":"12px","md":"12.5px","lg":"13px","xl":"14.5px","2xl":"16px","3xl":"19px","4xl":"22px" },
    "weight": { "regular":400,"medium":500,"semibold":600,"bold":700,"extrabold":800 }
  },
  "spacing": { "0":"0px","1":"4px","2":"6px","3":"8px","4":"10px","5":"12px","6":"14px","7":"16px","8":"18px","9":"20px","10":"24px" },
  "radius": { "sm":"4px","md":"6px","lg":"8px","xl":"10px","pill":"9999px" },
  "shadow": {
    "sm": "0 1px 3px rgba(0,0,0,.08)",
    "md": "0 4px 14px rgba(0,105,148,.18)",
    "lg": "0 20px 50px rgba(0,0,0,.35)",
    "xl": "0 30px 70px rgba(0,20,30,.45)"
  },
  "layout": {
    "topbarHeight": "52px", "ribbonHeight": "58px", "sidebarWidth": "270px",
    "statsPanelWidth": "230px", "detailPanelWidth": "340px",
    "modalWidthSm": "420px", "modalWidthMd": "640px", "modalWidthLg": "800px"
  }
}
```

⚠️ Lưu ý quan trọng: font-size gốc khá nhỏ (10-22px) — đúng chủ ý thiết kế cho 1 ứng dụng nội bộ dạng dense/enterprise (nhiều dữ liệu/màn hình), **không phải lỗi**, giữ nguyên khi code, đừng để Claude tự "phóng to cho dễ nhìn" theo thói quen mặc định của shadcn/Tailwind (thường base 14-16px).

---

## 2. Phân nhóm 11 màn hình (giữ nguyên logic đã thống nhất — chia theo mức độ dùng chung component, không chia đều số lượng)

| Nhóm | Tên gọi | Màn hình | File spec cần upload vào Project knowledge |
|---|---|---|---|
| **A** | Chứng từ & Vòng đời chuyến đi | 1. Danh mục chứng từ<br>2. Chi tiết chứng từ<br>3. Xem & In<br>4. Khởi tạo chuyến (modal)<br>10. Đóng hồ sơ chuyến (modal) | `Spec_01_DocumentCatalog.md`, `Spec_02_DocumentDetail.md`, `Spec_03_DocumentPrint.md`, `Spec_04_VoyageInit.md`, `Spec_10_VoyageClosure.md` |
| **B** | Vận hành, Duyệt & Giám sát | 5. Dashboard<br>8. Phê duyệt tài liệu<br>9. Trung tâm thông báo<br>11. Nhật ký hoạt động | `Spec_05_Dashboard.md`, `Spec_08_Approval.md`, `Spec_09_Notifications.md`, `Spec_11_AuditLog.md` |
| **C** | Quản trị hệ thống & Xác thực | 6. Quản trị hệ thống (5 phân hệ con)<br>7. Đăng nhập (6 sub-view) | `Spec_06_SystemAdmin.md`, `Spec_07_Login.md` |

(Lý do giữ Screen 2+3 cùng nhóm A, vì sao nhóm C chỉ có 2 màn nhưng vẫn cân bằng khối lượng: xem lại phần giải thích gốc — không đổi so với phương án Lovable, chỉ đổi cách thực thi.)

---

## 3. MASTER PROMPT — dán vào Custom Instructions của cả 3 Project (hoặc gửi làm tin nhắn đầu)

```
Tôi đang xây dựng module "{{GROUP_NAME}}" của một hệ thống nội bộ tên
Digital Voyage Portal (DVP) — quản lý hồ sơ tài liệu chuyến đi cho công ty
vận tải biển. Đây là 1 trong 3 phần được xây song song rồi ghép lại,
nên PHẢI tuân thủ đúng quy ước kỹ thuật dưới đây, không tự ý đổi khác.

Tôi đã upload vào project knowledge: schema database đầy đủ
(DVP_Database_Schema_v1.2.sql), toàn bộ quyết định nghiệp vụ đã chốt
(Consolidated_Confirmations.md), và đặc tả chi tiết các màn hình thuộc
nhóm này. Khi tôi yêu cầu code 1 màn hình, hãy đọc kỹ đúng file spec
tương ứng đã upload trước khi code — không suy đoán field/hành vi nếu
spec đã ghi rõ.

## CÁCH GIAO NỘP KẾT QUẢ
Với MỖI màn hình, hãy tạo ĐẦY ĐỦ FILE MÃ NGUỒN THẬT (dùng khả năng tạo
file của bạn), theo đúng cấu trúc thư mục dự án bên dưới — KHÔNG chỉ
tạo 1 artifact demo xem trước. Sau khi tạo xong, liệt kê rõ danh sách
file đã tạo để tôi tải về.

## TECH STACK BẮT BUỘC
- React + TypeScript, dựng bằng Vite (project chuẩn: package.json,
  vite.config.ts, tsconfig.json, index.html, src/main.tsx, src/App.tsx).
- Styling: Tailwind CSS + shadcn/ui (Radix primitives).
- Icon: lucide-react cho toàn bộ icon (không dùng Font Awesome).
- Data fetching: @tanstack/react-query cho mọi lời gọi Supabase.
- Form: react-hook-form + zod để validate.
- Chart: recharts (nếu màn hình có biểu đồ).
- Backend: Supabase — dùng đúng bảng/cột đã có trong file schema đã
  upload, KHÔNG tự tạo bảng mới trừ khi tôi yêu cầu rõ trong prompt.
  Thông tin kết nối (Project URL + anon key) tôi sẽ cung cấp riêng để
  đưa vào file .env (KHÔNG hard-code trong source, dùng biến môi trường
  VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY).
- Router: react-router-dom v6.
- Ngôn ngữ hiển thị: tiếng Việt cho toàn bộ UI (label, message lỗi,
  toast...). Code (biến, hàm, comment) viết bằng tiếng Anh.

## THIẾT KẾ (design tokens) — LẤY NGUYÊN VĂN từ file DesignTokens.json đã
upload trong project knowledge (đây là single source of truth thật, không
phải giá trị suy đoán) — khai báo trong tailwind.config.ts:

Màu:
- ocean-900: #003c52 | ocean-800: #004f6b | ocean-700: #006994 (màu nhấn
  chính, nút primary) | ocean-600: #0080ad | ocean-500: #00a0c6 |
  ocean-100: #e3f3f8
- accentCyan: #00b8d9
- success: #1e8e5a (nền nhạt #e5f6ee) | warning: #c77c00 (nền #fff4e0) |
  danger: #d13438 (nền #fde8e8) | info: #2563eb (nền #e8f0fe) |
  neutral: #5b6b79 (nền #eef1f3) | purple: #7c3aed (nền #f3ecff)
- bg-canvas: #eef2f5 | bg-panel: #ffffff | bg-strip: #f6f8fa
- border-base: #d7dde3 | border-strong: #c1c9d1
- text-main: #1f2d3a | text-sub: #5b6b79

Typography: font-family 'Segoe UI', Tahoma, Arial, sans-serif. Font-size
CHỦ Ý NHỎ (dạng dense/enterprise, KHÔNG tự phóng to theo mặc định
shadcn): xs=10px, sm=11px, base=12px, md=12.5px, lg=13px, xl=14.5px,
2xl=16px, 3xl=19px, 4xl=22px. Font-weight: regular=400, medium=500,
semibold=600, bold=700, extrabold=800.

Spacing scale (dùng thay cho spacing mặc định Tailwind nếu cần khớp
chính xác): 4px,6px,8px,10px,12px,14px,16px,18px,20px,24px (bậc 1-10).

Radius: sm=4px, md=6px, lg=8px, xl=10px, pill=9999px.
Shadow: sm="0 1px 3px rgba(0,0,0,.08)", md="0 4px 14px rgba(0,105,148,.18)",
lg="0 20px 50px rgba(0,0,0,.35)", xl="0 30px 70px rgba(0,20,30,.45)".

Layout kích thước cố định: topbar 52px, ribbon 58px, sidebar 270px,
panel thống kê 230px, panel chi tiết 340px, modal nhỏ/vừa/lớn = 420px/
640px/800px.

Layout tổng thể mọi màn hình chính (không áp dụng cho modal):
- Topbar cố định trên cùng (cao 52px): logo/tên hệ thống bên trái,
  breadcrumb giữa, avatar+tên người dùng bên phải. Nền ocean-900.
- Ribbon toolbar ngay dưới topbar (cao 58px): các nhóm nút hành động,
  style giống Microsoft Office ribbon (nhóm nút có label nhỏ phía dưới).
- Nội dung chính bên dưới, có thể có sidebar trái resizable (mặc định
  270px) tuỳ màn hình.
- Font: Inter hoặc sans-serif mặc định của Tailwind.

## QUY ƯỚC CẤU TRÚC THƯ MỤC (bắt buộc, để ghép code giữa 3 nhóm không xung đột)
```
src/
  components/
    ui/              (shadcn components mặc định — không đổi tên)
    shared/          (component dùng chung tự viết — StatusBadge, DataTable, KpiCard...)
    {{group-key}}/    (component riêng của nhóm này, vd "documents/", "admin/")
  pages/
    {{group-key}}/    (1 file .tsx cho mỗi màn hình, đặt tên PascalCase khớp tên màn)
  hooks/             (custom hooks, vd useDocuments, usePermission)
  lib/
    supabase.ts      (client Supabase — chỉ 1 file này)
    utils.ts
  types/
    database.ts      (type định nghĩa khớp bảng Supabase)
  App.tsx            (khai báo route bằng React Router v6, dùng <Routes>/<Route>)
```

## QUY ƯỚC ĐẶT TÊN COMPONENT DÙNG CHUNG (rất quan trọng — 2 nhóm còn lại
cũng đang tự viết lại component cùng tên này, cần khớp props/API để ghép
được, dù code là 2 bản độc lập)

1. `<StatusBadge status={string} />` — nhận 1 trong 5 giá trị:
   'sufficient' | 'missing' | 'overdue' | 'pending' | 'not_applicable'
   Map màu: sufficient→success/"Đủ", missing→warning/"Thiếu",
   overdue→danger/"Quá hạn", pending→info/"Chờ duyệt",
   not_applicable→neutral/"Không phát sinh".

2. `<KpiCard icon={ReactNode} label={string} value={string|number} trend?={string} />`
   — thẻ số liệu tổng quan, dùng ở nhiều màn hình thống kê.

3. `<DataTable columns={...} data={...} groupBy?={string} />` — bảng dữ
   liệu dùng @tanstack/react-table làm nền, hỗ trợ resize cột, sort,
   group theo 1 field.

Nếu màn hình bạn code cần 1 trong 3 component trên, hãy code đúng props
này (kể cả khi không import được từ nhóm khác) — để khi ghép code, 3
bản viết độc lập vẫn hoạt động giống hệt nhau về API.

## PHẠM VI CỦA PROJECT NÀY
Project này CHỈ code các màn hình: {{GROUP_SCREENS}}
Nếu 1 màn hình cần điều hướng sang màn hình khác (thuộc 2 nhóm song
song kia), cứ khai báo route đó bình thường (kể cả khi component đích
chưa tồn tại trong project này) — sẽ được ghép sau.

Xác nhận bạn đã đọc các file trong project knowledge và hiểu quy ước
trên, rồi CHỜ tin nhắn tiếp theo của tôi mô tả chi tiết từng màn hình.
Chưa code gì ở tin nhắn này.
```

**Trước khi gửi**, thay `{{GROUP_NAME}}`, `{{group-key}}`, `{{GROUP_SCREENS}}` theo bảng dưới:

| Nhóm | `{{GROUP_NAME}}` | `{{group-key}}` | `{{GROUP_SCREENS}}` |
|---|---|---|---|
| A | Chứng từ & Vòng đời chuyến đi | `documents` | Danh mục chứng từ, Chi tiết chứng từ, Xem & In, Khởi tạo chuyến, Đóng hồ sơ chuyến |
| B | Vận hành, Duyệt & Giám sát | `operations` | Dashboard, Phê duyệt tài liệu, Trung tâm thông báo, Nhật ký hoạt động |
| C | Quản trị hệ thống & Xác thực | `admin` | Quản trị hệ thống, Đăng nhập |

⚠️ **Về Supabase URL/anon key:** KHÔNG dán vào Master Prompt này (tránh lưu vĩnh viễn trong project knowledge/instructions dễ bị lộ nếu share project). Thay vào đó, dán riêng ở tin nhắn đầu tiên của TỪNG cuộc hội thoại con (hoặc yêu cầu Claude tạo file `.env.example` với placeholder, rồi bạn tự điền giá trị thật vào `.env` sau khi tải file về máy — cách này an toàn hơn).
## 4. NHÓM A — Chứng từ & Vòng đời chuyến đi (5 tin nhắn gợi ý, sau Master Prompt)

> Thứ tự khuyến nghị: 1 → 2 → 3 → 4 → 10 (DocumentViewer code ở tin #2, tái dùng ở #3).
> Đây là nhóm nặng nhất (Document Viewer + DataTable phức tạp) — nếu 1 tin nhắn bị Claude cắt bớt do quá dài, có thể tách tiếp Tin nhắn A2 thành 2 phần (form + viewer) mà không ảnh hưởng các phần khác.

### Tin nhắn A1 — Màn hình: Danh mục chứng từ chuyến đi
```
Code màn hình "Danh mục chứng từ chuyến đi" — route /voyages/:voyageId/documents

MỤC ĐÍCH: Liệt kê toàn bộ chứng từ của 1 chuyến đi, nhóm theo loại, cho
biết ngay chứng từ nào thiếu/quá hạn.

DỮ LIỆU (Supabase, đọc từ các bảng đã có sẵn):
- docs.document (status, mandatory, copies_required, sla_due_at) join
  catalog.document_type (name, icon, icon_color) join catalog.document_group
  (name, icon) — lọc theo voyage_id
- docs.document_version hiện hành (is_current=true, deleted_at IS NULL)
  của mỗi document — lấy version_no, uploaded_at, uploaded_by
- Với document thuộc nhóm "Khiếu nại": lấy status từ bảng docs.claim
  thay vì docs.document.status
- core.voyage + core.vessel cho breadcrumb (tên tàu, mã chuyến)

LAYOUT:
- Sidebar trái resizable (190-420px, mặc định 270px): 2 tab "Cây thư mục"
  (Năm > Tàu > Chuyến > Nhóm chứng từ, có số đếm mỗi node) và "View đã
  lưu" (để trống placeholder, KHÔNG code chức năng lưu view — đã quyết
  định bỏ tính năng này khỏi phạm vi).
- Filter bar: dropdown Năm/Tàu/Chuyến/Nhóm chứng từ + chip filter xoá
  được (vd "Trạng thái: Thiếu ✕") + link "Xoá lọc"
- Toolrow: toggle Bảng/Thẻ, dropdown "Nhóm theo" (Nhóm chứng từ/Trạng
  thái/Không nhóm), đếm số bản ghi
- Bảng chính: group theo document_group, mỗi nhóm có header đếm
  "X/Y đủ" (nhóm Khiếu nại ghi "X/Y phát sinh", Y KHÔNG tính document
  status='not_applicable'). Cột: checkbox, Tên chứng từ, Bắt buộc (icon
  sao), Số bản, dùng <StatusBadge>, Phiên bản, Cập nhật, Người cập nhật,
  Thao tác (icon: eye/download/history nếu có file; upload/bell nếu
  thiếu; ban icon xám nếu not_applicable)
- Panel phải cố định 230px: donut chart (recharts) theo status, KPI box
  (tỉ lệ bắt buộc đã đủ, tổng version, dung lượng — nếu dung lượng chưa
  có dữ liệu thật thì hiện "—")

RULE TÔ MÀU BADGE NHÓM (header mỗi group): có ≥1 document status='overdue'
→ nền đỏ (var danger); có 'missing' nhưng không có 'overdue' → nền cam
(warning); 100% sufficient → nền xanh lá (success); nhóm Khiếu nại →
nền info bất kể tỉ lệ.

TƯƠNG TÁC CHÍNH (code đủ các mục sau, có thể để dạng UI-only nếu API
Supabase RPC/edge function chưa sẵn, nhưng UI phải phản hồi đúng như mô tả):
1. Click node cây → filter bảng theo scope chọn
2. Toggle Bảng/Thẻ → đổi layout, KHÔNG fetch lại data
3. Đổi filter → refetch qua react-query
4. Click "Xem" hoặc icon eye → điều hướng router sang
   /voyages/:voyageId/documents/:documentId (màn Chi tiết chứng từ —
   sẽ code ở tin nhắn sau, route cứ khai báo)
5. Click icon download → tải file (dùng document_version.external_web_view_link
   tạm thời làm href, sẽ thay bằng API proxy sau)
6. Checkbox chọn dòng → hiện bulk-bar phía trên bảng, có nút "Xuất Excel
   (đã chọn)" và "Tải lên hàng loạt" (nút để đó, chưa cần logic upload
   thật)
7. Click header nhóm → thu gọn/mở rộng nhóm, lưu trạng thái vào
   localStorage
8. Voyage có status='closed' (đọc từ core.voyage) → banner đỏ cố định
   đầu trang "Hồ sơ đã đóng — chỉ đọc", disable toàn bộ nút sửa/xoá/thêm

Dùng <StatusBadge>, <KpiCard>, <DataTable> đúng theo quy ước đã thống
nhất ở tin nhắn trước.
```

### Tin nhắn A2 — Màn hình: Chi tiết chứng từ (bao gồm code DocumentViewer)
```
Code màn hình "Chi tiết chứng từ" — route
/voyages/:voyageId/documents/:documentId

MỤC ĐÍCH: Xem/sửa thông tin, trích yếu, quản lý phiên bản tệp, tra cứu
OCR của 1 chứng từ.

DỮ LIỆU:
- docs.document (mandatory, copies_required, status, occurred_at,
  expires_at, created_at/by, updated_at/by)
- docs.extract_field join catalog.extract_field_template (label/
  custom_label, value)
- docs.document_version (version_no, file_name, file_size_bytes,
  uploaded_by, uploaded_at, is_current, mime_type, ocr_text, ocr_status)
- catalog.document_type (readonly, hiển thị tên loại chứng từ)

LAYOUT: 2 cột.
- Cột trái (~40%): 4 tab "Thông tin chung"/"Trích yếu"/"Phiên bản"/
  "Nội dung OCR". Ribbon phía trên: Thêm mới/Chỉnh sửa/Lưu/Huỷ/Xoá/Thêm
  phiên bản/Tải xuống/So sánh/In/Chia sẻ.
- Cột phải (~60%): component <DocumentViewer> (code mới, sẽ tái dùng
  ở màn "Xem & In" và màn "Phê duyệt" của 2 nhóm khác — viết thành
  component riêng biệt trong src/components/shared/DocumentViewer.tsx):
  props {fileUrl, mimeType, currentPage?, totalPages?, onPageChange?}.
  Bên trong: canvas/img hiển thị file (PDF dùng iframe hoặc pdf.js nếu
  cài được, ảnh dùng thẻ img), toolbar phía trên preview có zoom (nút
  +/- bước 25%, khoảng 50-200%), xoay 90°/click, điều hướng trang (mũi
  tên trái/phải, disable nếu 1 trang), nút kính lúp mở thanh tìm kiếm
  OCR overlay.

⚠️ QUAN TRỌNG — field "Tên chứng từ" trong tab Thông tin chung PHẢI là
readonly VĨNH VIỄN (kể cả khi bấm "Chỉnh sửa"), vì tên này thuộc bảng
catalog.document_type dùng chung toàn hệ thống — sửa trực tiếp ở đây
sẽ làm sai dữ liệu của mọi chuyến khác. Muốn đổi loại chứng từ phải tạo
document mới.

TƯƠNG TÁC CHÍNH:
1. 3 chế độ Xem/Thêm mới/Chỉnh sửa: nút "Thêm mới"/"Chỉnh sửa" bật mode,
   enable các field (trừ Tên chứng từ), nút "Lưu" validate rồi cập nhật
   Supabase, nút "Huỷ" revert về giá trị gốc (confirm nếu có thay đổi
   chưa lưu)
2. Tab "Phiên bản": dropzone kéo-thả upload file (PDF/JPG/PNG/TIFF,
   ≤50MB) → tạo document_version mới is_current=true, version cũ chuyển
   is_current=false. NẾU checksum trùng version cũ còn hiệu lực → chặn,
   báo lỗi "File này đã tồn tại, trùng với phiên bản vN"
3. Tab "Nội dung OCR": ô tìm kiếm tìm TẤT CẢ kết quả khớp trong
   ocr_text, highlight toàn bộ + đếm "X/Y" + nút prev/next điều hướng
   giữa các kết quả
4. Nút kính lúp trên preview mở thanh tìm kiếm overlay — DÙNG CHUNG
   state tìm kiếm với ô tìm kiếm ở tab OCR (gõ 1 chỗ, chỗ kia cũng cập
   nhật theo)
5. Nút "So sánh" (khi ≥2 version) → mở 2 <DocumentViewer> cạnh nhau,
   mỗi bên chọn 1 version
6. Nút "Chia sẻ" → modal chọn user khác trong hệ thống (query bảng
   security.app_user), xác nhận thì tạo 1 dòng notify.notification
   type='todo' cho người được chọn
7. Nếu document_type thuộc nhóm "Khiếu nại" (kiểm tra qua
   document_type.group_id join catalog.document_group.name='Khiếu nại")
   → thêm 1 fieldgroup riêng "Thông tin khiếu nại" đọc/ghi bảng docs.claim
   (claim_type, incident_type, incident_port, incident_date,
   estimated_damage_amount, surveyor)

Dùng <StatusBadge> cho hiển thị trạng thái nếu cần trong header.
```

### Tin nhắn A3 — Màn hình: Xem & In tài liệu
```
Code màn hình "Xem & In tài liệu" — route
/voyages/:voyageId/print?documentId= (documentId optional qua query param)

MỤC ĐÍCH: Chọn chứng từ để xem trước, cấu hình in, in 1 chứng từ hoặc
xuất PDF gộp cả hồ sơ kèm trang bìa + danh mục checklist.

DỮ LIỆU:
- docs.document join catalog.document_type/document_group — danh sách
  bên trái, chỉ hiện chứng từ đã có version hiện hành
- core.voyage: thêm các field operating_unit, pol_lookup_value_id,
  pod_lookup_value_id, checked_by, approved_by, operation_type — dùng
  cho trang bìa
- core.voyage_cargo (cargo_description, weight, weight_uom_lookup_value_id)
  — bảng hàng hoá, có thể nhiều dòng/voyage
- catalog.document_type.form_code — số hiệu chứng từ cho bảng danh mục

LAYOUT: 3 cột.
- Trái (~20%, resizable): danh sách chứng từ có thể chọn, ô lọc nhanh
  theo tên phía trên
- Giữa (~50%): TÁI DÙNG component <DocumentViewer> đã code ở tin nhắn
  trước (import từ src/components/shared/DocumentViewer.tsx)
- Phải (~30%): 2 tab "In ấn"/"Thông tin". Tab In ấn: radio "Phạm vi in"
  (Chứng từ này/Cả hồ sơ chuyến), radio "Trang" (Tất cả/Trang cụ thể),
  stepper "Số bản in" (min 1, không giới hạn max), dropdown Khổ giấy/
  Hướng, dropdown "Đóng dấu watermark", 2 nút "In chứng từ" và "Xuất PDF
  gộp hồ sơ". KHÔNG có dropdown "Máy in" (dùng window.print() chuẩn
  trình duyệt, để trình duyệt tự hiện dialog chọn máy in).

2 TEMPLATE IN CỐ ĐỊNH (code như 2 component riêng, chỉ render khi in,
dùng CSS @media print để ẩn hết UI khác khi in thật):
1. <PrintCoverPage> — trang bìa: tên tàu, mã chuyến, đơn vị khai thác,
   hình thức khai thác, hàng hoá + khối lượng (từ voyage_cargo, có thể
   nhiều dòng), tuyến hành trình (POL–POD), thời gian bắt đầu/kết thúc,
   khai thác viên, người kiểm tra, lãnh đạo duyệt (4 chữ ký cuối trang)
2. <PrintManifestPage> — bảng danh mục: cột TT/Tên chứng từ/Số hiệu
   (form_code)/3 cột "C"/"K"/"B" (tick tự động theo status: C=sufficient,
   K=missing|overdue|pending, B=not_applicable)/Số bản, liệt kê TẤT CẢ
   document_type đang active dù chưa phát sinh document

TƯƠNG TÁC CHÍNH:
1. Click item danh sách trái → đổi preview trong <DocumentViewer>
2. Click "In chứng từ" → window.print() với CSS @media print riêng
3. Click "Xuất PDF gộp hồ sơ" → hiện loading state (chưa cần backend
   thật gộp PDF ngay, có thể để nút gọi 1 hàm placeholder, ghi TODO
   comment rõ ràng "cần tích hợp thư viện pdf-lib backend")
4. Chọn "Cả hồ sơ chuyến" mà có chứng từ thiếu file → hiện banner cảnh
   báo liệt kê rõ tên các chứng từ bị bỏ qua, KHÔNG chặn xuất
```

### Tin nhắn A4 — Modal: Khởi tạo chuyến đi
```
Code modal "Khởi tạo chuyến đi" (không có route riêng, mở qua state/dialog)

DỮ LIỆU GHI: insert vào core.voyage các field: voyage_code, voyage_symbol,
contract_code, contract_date, vessel_id (select từ core.vessel),
operation_type (select: voyage/time_charter/bareboat — BẮT BUỘC),
operation_code, operator_user_id (select security.app_user),
department_lookup_value_id (select catalog.lookup_value where
category='department'), start_date, end_date, description.

FORM: lưới 4 cột (label 126px, input 1fr, lặp lại). "Mã hiệu" tàu tự
điền readonly khi chọn Tên tàu. "Mã số chuyến" hiển thị readonly ghi
"Tự sinh khi lưu" (map tới cột voyage_no tự động bởi Supabase, không
cần nhập tay).

TƯƠNG TÁC:
1. Đổi "Tên tàu" → tự điền "Mã hiệu" tương ứng
2. Validate: voyage_code bắt buộc, unique theo vessel_id (Supabase sẽ
   tự báo lỗi UNIQUE constraint, hiện message rõ "Ký hiệu chuyến đã tồn
   tại cho tàu này"); end_date >= start_date nếu cả 2 có nhập
3. Click "Lưu" → insert, đóng modal, điều hướng sang
   /voyages/:newVoyageId/documents (route của màn Danh mục chứng từ)
4. Click "Huỷ" → reset field, giữ modal mở
5. Click "Thoát" hoặc icon X → đóng hẳn modal (confirm nếu đã nhập gì)

LƯU Ý: khi insert thành công, database sẽ TỰ ĐỘNG tạo sẵn document cho
mọi document_type đang active (đã có trigger DB xử lý, không cần code
gì thêm ở frontend cho việc này).
```

### Tin nhắn A10 — Modal: Đóng hồ sơ chuyến
```
Code modal "Đóng hồ sơ chuyến" (mở từ nút trên màn Danh mục chứng từ)

CHECKLIST 4 ĐIỀU KIỆN (query Supabase để tính, mỗi dòng hiện icon
check/x + link "Xem chi tiết →" nếu chưa đạt):
1. Chứng từ bắt buộc: đếm docs.document where voyage_id=? and
   mandatory=true, so status='sufficient' / tổng — hiện "X/Y đã đủ"
2. Không còn chứng từ quá hạn SLA: đếm status='overdue', phải = 0
3. Không còn chờ duyệt: đếm workflow.approval_request status='pending'
   join qua docs.document.voyage_id=?, phải = 0
4. Không có khiếu nại đang xử lý: đếm docs.claim status='processing'
   join qua document.voyage_id=?, phải = 0

Textarea "Ghi chú đóng hồ sơ" (optional). Nút "Đóng hồ sơ chuyến" CHỈ
enable khi cả 4 điều kiện đạt — disable + tooltip giải thích nếu chưa.

TƯƠNG TÁC:
1. Click "Đóng hồ sơ chuyến" → confirm dialog cuối (hành động khó đảo
   ngược) → insert vào core.voyage_closure_log (voyage_id, closed_by,
   closure_note, snapshot: lưu JSON toàn bộ checklist tại thời điểm này)
   → toast xác nhận → điều hướng về Danh mục chứng từ (đã tự chuyển
   read-only nhờ trigger DB đồng bộ voyage.status='closed')
2. Click link "Xem chi tiết →" trên dòng lỗi → đóng modal, điều hướng
   sang route tương ứng (Phê duyệt hoặc Danh mục chứng từ)
3. Click "Huỷ" → đóng modal, không lưu gì
```

---

## 5. NHÓM B — Vận hành, Duyệt & Giám sát (4 tin nhắn gợi ý, sau Master Prompt)

### Tin nhắn B1 — Màn hình: Thống kê tổng hợp (Dashboard)
```
Code màn hình "Dashboard" — route /dashboard

DỮ LIỆU (tổng hợp toàn hệ thống, KHÔNG giới hạn theo 1 voyage):
- KPI: COUNT(core.voyage) theo năm, COUNT(docs.document), tỉ lệ voyage
  có 100% document mandatory=sufficient, COUNT(status='overdue'),
  SUM(docs.document_version.file_size_bytes)
- Donut trạng thái: đếm docs.document GROUP BY status (label "Tỷ lệ
  chứng từ theo trạng thái", KHÔNG ghi "hồ sơ")
- Bar chart: COUNT(core.voyage) GROUP BY date_trunc('month', created_at)
- Bảng "Top tàu thiếu nhiều nhất": GROUP BY vessel_id đếm status IN
  ('missing','overdue')
- Bảng "Chuyến cần xử lý gấp": sort theo priority_score = số chứng từ
  thiếu / GREATEST(số ngày còn lại tới end_date, 1), lấy top 10

LAYOUT: filter bar trên cùng (Năm/Đội tàu/Loại hình/Khoảng thời gian) +
nút "Xuất báo cáo". Dưới là: 5 <KpiCard>, rồi 2 hàng chart (bar + donut),
rồi 2 bảng nhỏ (top tàu thiếu, chuyến cần xử lý gấp).

TƯƠNG TÁC:
1. Đổi filter → refetch toàn bộ qua react-query
2. Click "Xuất báo cáo" → mở panel nhỏ chọn định dạng (Excel/PDF) + mức
   nội dung (KPI tổng hợp/chi tiết từng voyage) — nút xuất có thể để
   placeholder loading, ghi TODO nếu API export chưa sẵn
3. Click dòng "Chuyến cần xử lý gấp" → điều hướng sang
   /voyages/:voyageId/documents
4. Click dòng "Top tàu thiếu nhiều nhất" → điều hướng sang voyage đang
   status='open' gần nhất (start_date mới nhất) của tàu đó

Dùng <KpiCard>, <StatusBadge> đúng quy ước đã thống nhất.
```

### Tin nhắn B2 — Màn hình: Phê duyệt tài liệu
```
Code màn hình "Phê duyệt tài liệu" — route /approvals

DỮ LIỆU:
- workflow.approval_request where status='pending' and approver_id =
  current user (dùng supabase.auth.getUser() lấy id hiện tại) join
  docs.document → catalog.document_type → catalog.document_group,
  core.voyage → core.vessel, security.app_user (submitted_by)
- "X/Y lần nộp": X = round hiện tại, Y = MAX(round) của mọi
  approval_request cùng document_id đó
- SLA: so docs.document.sla_due_at với now()

LAYOUT: 2 cột.
- Trái: 2 tab "Chờ tôi duyệt"/"Lịch sử đã xử lý", mỗi item trong queue
  có checkbox (bulk action: chỉ dùng cho hành động Duyệt hàng loạt),
  filter theo Nhóm/Ưu tiên phía trên
- Phải: chi tiết item đang chọn — dùng <DocumentViewer> (import từ
  nhóm khác nếu ghép chung repo sau này; TRONG PROJECT NÀY cứ code
  1 bản DocumentViewer đơn giản với đúng props {fileUrl, mimeType} như
  đã thống nhất, sẽ được thay thế bằng bản chuẩn khi ghép code), panel
  phụ hiện dữ liệu docs.claim nếu document thuộc nhóm Khiếu nại, meta
  grid (người nộp/ngày nộp/ưu tiên/lần nộp), textarea ý kiến, 3 nút
  Duyệt/Yêu cầu bổ sung/Không duyệt

TƯƠNG TÁC CHÍNH:
1. Click item → hiện chi tiết bên phải
2. Textarea ý kiến: BẮT BUỘC khi bấm "Yêu cầu bổ sung" hoặc "Không
   duyệt", KHÔNG bắt buộc khi "Duyệt"
3. Bấm 1 trong 3 nút quyết định → update workflow.approval_request
   (status, decided_at, comment) — LƯU Ý: Supabase sẽ tự chặn nếu
   submitted_by = approver_id (đã có trigger DB), hiện lỗi rõ ràng nếu
   xảy ra trường hợp này thay vì crash
4. Tick nhiều checkbox → hiện bulk bar, nút "Duyệt hàng loạt" → confirm
   → update nhiều dòng cùng lúc
5. Nút "Chuyển tiếp cho người khác duyệt" → modal chọn user khác có
   quyền approve cùng document_type (query security.permission join
   user_group_member), update approver_id
6. Nút "Cấu hình SLA" và "Ma trận duyệt" → điều hướng sang
   /admin/document-catalog và /admin/permissions (thuộc project Nhóm C
   — cứ khai báo route, chưa cần tồn tại)
```

### Tin nhắn B3 — Màn hình: Trung tâm thông báo
```
Code màn hình "Trung tâm thông báo" — route /notifications

DỮ LIỆU: notify.notification where user_id = current user, group theo
ngày (Hôm nay/Hôm qua/Tuần trước). notify.notification_setting cho panel
cài đặt kênh nhận (in_app/email theo 6 event_type: doc_needs_approval,
sla_overdue, sla_upcoming, approval_result, voyage_close_reminder,
system) — LƯU Ý event_type (6 giá trị, cấu hình kênh) KHÁC với
notification.type (5 giá trị: approval/sla/result/todo/system, quyết
định icon hiển thị) — đừng nhầm lẫn 2 field này.

LAYOUT: sidebar trái các category lọc theo type (Tất cả/Chưa đọc/Chờ
tôi duyệt/Cảnh báo SLA/Kết quả xử lý/Nhắc việc/Hệ thống). Ribbon: Đánh
dấu đã đọc/Xoá đã đọc/Cài đặt thông báo (toggle panel phải). Danh sách
item ở giữa, infinite scroll 20 item/lần.

TƯƠNG TÁC:
1. Click item → PATCH is_read=true
2. Click category trái → filter
3. Click "Đánh dấu đã đọc" → mark all is_read=true
4. Click "Xoá đã đọc" → confirm → DELETE where is_read=true
5. Nút hành động trong item (vd "Xem & duyệt") → điều hướng theo
   related_object_type/related_object_id (approval→/approvals,
   document/voyage→/voyages/:id/documents), đồng thời mark is_read
6. Panel cài đặt: mỗi toggle switch autosave ngay khi đổi (PATCH
   notification_setting)
7. Nút "Bỏ qua" trên item → tương đương đánh dấu đã đọc + ẩn khỏi view
   hiện tại (không xoá dữ liệu)
```

### Tin nhắn B11 — Màn hình: Nhật ký hoạt động
```
Code màn hình "Nhật ký hoạt động" — route /admin/audit-log

DỮ LIỆU: audit.audit_log (bảng đã partition theo tháng, chỉ query bình
thường qua Supabase client, không cần biết về partition). Cột:
occurred_at, actor_id→app_user.full_name (NULL="Hệ thống"), action_type,
object_type, object_label (đã denormalize sẵn, KHÔNG cần join lại tới
bảng gốc), description, ip_address, device_info, diff_before/diff_after
(JSONB, chỉ hiện khi khác NULL), is_security_flagged.

LAYOUT: sidebar trái 6 category (gộp 12 action_type):
Đăng nhập/Đăng xuất(login,login_failed) | Tạo/Sửa/Xoá(create,update,
delete) | Tải lên/Tải xuống(upload,download) | Phê duyệt(approve,reject,
request_revision) | Phân quyền(permission_change) | Cảnh báo bảo mật
(security_alert). Filter bar: khoảng ngày (mặc định 7 ngày gần nhất, BẮT
BUỘC giới hạn mặc định, không load toàn bộ lịch sử), người dùng, tàu/
chuyến, nút "Lọc nâng cao" (mở panel: object_type multi-select,
checkbox "chỉ hiện cảnh báo bảo mật", ô nhập IP cụ thể). Bảng chính +
panel chi tiết phải khi click 1 dòng (diff box hiện dạng before/after
JSON side-by-side).

TƯƠNG TÁC:
1. Filter theo voyage: nếu object_type='voyage' so trực tiếp object_id;
   nếu object_type='document' cần join docs.document.voyage_id; object_type
   khác thì loại khỏi kết quả khi có filter voyage active
2. Click category/filter → refetch, PHÂN TRANG bắt buộc (20-50 dòng/trang,
   KHÔNG load hết vì audit log tăng liên tục)
3. Click dòng → hiện chi tiết phải
4. Dòng is_security_flagged=true → icon cảnh báo riêng cạnh cột Thời gian
5. Nút "Xuất Excel" → xuất theo filter hiện tại

Vào được màn này cần check quyền đơn giản (nhị phân): user có
company/role admin hay không — CHƯA cần phân cấp phạm vi phức tạp.
```

---

## 6. NHÓM C — Quản trị hệ thống & Xác thực (4 tin nhắn gợi ý, sau Master Prompt)

> Screen 6 (Quản trị hệ thống) có 5 phân hệ con, khối lượng tương đương
> 3-4 màn hình thường → tách thành 3 tin nhắn riêng (gộp 2 phân hệ nhẹ
> vào nhau) thay vì nhồi hết vào 1 tin nhắn (dễ bị cắt bớt/làm sơ sài do
> quá dài — Claude vẫn có giới hạn độ dài output mỗi lượt trả lời dù
> không tính theo "credit"). Tổng nhóm C: 4 tin nhắn, còn dư nhiều dư
> địa nhất trong cửa sổ 5 giờ để dự phòng sửa lỗi cho phần phân quyền
> (phức tạp nhất toàn hệ thống).

### Tin nhắn C1 — Quản trị hệ thống, phân hệ "Người dùng" + "Nhóm người dùng"
```
Code trang quản trị "/admin" với sidebar điều hướng 5 mục (chỉ code 2
mục đầu ở tin nhắn này, 3 mục còn lại sẽ code ở tin nhắn sau — cứ tạo
sẵn route/link cho cả 5 mục trong sidebar):
Người dùng | Nhóm người dùng | Ma trận phân quyền | Danh mục nhóm tài
liệu | Dữ liệu tham chiếu

### Phân hệ "Người dùng" — route /admin/users
DỮ LIỆU: security.app_user (full_name, username, email, status,
last_login_at, department_lookup_value_id) join user_group_member →
user_group (hiện TẤT CẢ nhóm user thuộc, dạng nhiều chip nhỏ, không chỉ
1 nhóm chính).

TƯƠNG TÁC:
1. Nút "Thêm người dùng" → gọi supabase.auth.admin.inviteUserByEmail()
   (KHÔNG dùng createUser với mật khẩu ngẫu nhiên) rồi insert
   security.app_user cùng id trả về — ghi rõ TODO comment vì hàm admin
   này cần chạy ở Edge Function/server, KHÔNG gọi trực tiếp từ client
   (client không có quyền service_role)
2. Nút "Reset mật khẩu" → tương tự, cần Edge Function gọi Admin API,
   ghi TODO rõ ràng
3. Nút "Khoá"/"Mở khoá" → set security.app_user.status, VÀ ghi TODO
   rõ ràng: "cần đồng thời gọi Supabase Auth Admin API (ban_duration)
   qua Edge Function để khoá đăng nhập thật, không chỉ set cờ DB"
4. Nút "Xoá" → thực chất set status='locked' vĩnh viễn (soft-delete,
   không xoá cứng auth.users)

### Phân hệ "Nhóm người dùng" — route /admin/groups
DỮ LIỆU: security.user_group (code, name, description) + COUNT(
user_group_member) = số thành viên. CRUD chuẩn (Thêm/Sửa/Xoá), confirm
rõ số người sẽ mất quyền khi xoá 1 nhóm đang có thành viên.

Dùng <DataTable> đúng quy ước đã thống nhất cho cả 2 phân hệ trên.
```

### Tin nhắn C2 — Quản trị hệ thống, phân hệ "Ma trận phân quyền" (phức tạp nhất)
```
Code phân hệ "Ma trận phân quyền" — route /admin/permissions
(thuộc trang /admin đã có sidebar từ tin nhắn trước)

DỮ LIỆU: security.permission (target_type, user_id/user_group_id,
scope_type, module_code/document_group_id/document_type_id, can_view,
can_create, can_edit, can_delete, can_print, can_approve,
inherit_to_children, is_denied).

LAYOUT: 3 vùng.
1. Cây trái: 3 cấp — Module (module_code cố định: voyage, fleet,
   catalog_admin, system_admin, audit) > Nhóm tài liệu
   (catalog.document_group) > Loại chứng từ (catalog.document_type).
   Click 1 node = chọn đúng 1 scope tại 1 thời điểm.
2. Panel giữa trên: tab "Nhóm người dùng"/"Người dùng cụ thể" — tick
   chọn target (từ security.user_group hoặc security.app_user) →
   INSERT NGAY 1 dòng security.permission rỗng (toàn bộ can_*=false)
   ứng với scope đang chọn ở cây trái (KHÔNG giữ ở state cục bộ trước,
   ghi thẳng DB để tránh mất dữ liệu nếu rời trang giữa chừng)
3. Lưới bên dưới: mỗi dòng = 1 target đã thêm, 6 cột checkbox
   Xem/Thêm/Sửa/Xoá/In/Duyệt = can_view/create/edit/delete/print/approve.
   MỖI LẦN tick/bỏ tick 1 checkbox → PATCH ngay lập tức (autosave, không
   có nút Lưu riêng). Checkbox "Áp dụng cho tất cả tài liệu con" =
   inherit_to_children (chỉ hiện khi scope đang chọn là "Nhóm tài liệu").
   Icon "x" cuối dòng → DELETE dòng permission đó.

RÀNG BUỘC QUAN TRỌNG: mỗi (target, scope cụ thể) chỉ được có ĐÚNG 1
dòng trong bảng (database đã có UNIQUE constraint chặn trùng) — nếu
insert trùng sẽ báo lỗi, hãy bắt lỗi và hiện thông báo "Đã có quyền cho
mục này rồi" thay vì crash.
```

### Tin nhắn C3 — Quản trị hệ thống, phân hệ "Danh mục nhóm tài liệu" + "Dữ liệu tham chiếu"
```
### Phân hệ "Danh mục nhóm tài liệu" — route /admin/document-catalog
DỮ LIỆU: catalog.document_group (name, icon, applies_to, display_order)
+ catalog.document_type (name, form_code, default_sla_hours,
mandatory_default, copies_required_default, icon, icon_color,
requires_approval) theo group_id.

LAYOUT: split-view — danh sách document_group bên trái, document_type
của nhóm đang chọn bên phải. CRUD chuẩn cho cả 2 cấp. ĐÂY LÀ NƠI ĐÚNG
để sửa tên document_type (khác với màn Chi tiết chứng từ nơi tên này
phải readonly) vì đây là màn quản trị danh mục dùng chung.

### Phân hệ "Dữ liệu tham chiếu" — route /admin/lookups
DỮ LIỆU: catalog.lookup_category (code, name) + catalog.lookup_value
(code, value, description, display_order, status) theo category_id.

LAYOUT: split-view tương tự — category trái, value phải. CRUD chuẩn,
CỘNG THÊM nút "Nhập từ CSV/Excel": form chọn category đích, upload file,
preview bảng trước khi xác nhận ghi, báo lỗi rõ dòng nào trùng code
trong cùng category (dùng thư viện papaparse cho CSV, hoặc SheetJS/xlsx
cho Excel).

Dùng <DataTable> đúng quy ước cho cả 2 phân hệ.
```

### Tin nhắn C4 — Màn hình: Đăng nhập
```
Code màn hình "Đăng nhập" — route /login, có 6 sub-view chuyển đổi
bằng local state (không cần route riêng cho từng sub-view):

1. lv-password: form email + mật khẩu, checkbox "Ghi nhớ đăng nhập",
   link "Quên mật khẩu?" → gọi supabase.auth.signInWithPassword()
2. lv-otp-request: 2 lựa chọn Magic Link / Mã OTP 6 số → gọi
   supabase.auth.signInWithOtp({email})
3. lv-otp-sent: 6 ô nhập OTP auto-focus ô kế tiếp, khi đủ 6 số tự động
   gọi supabase.auth.verifyOtp(); đếm ngược 47s trước khi cho "Gửi lại
   mã"
4. lv-mfa: 6 ô nhập mã TOTP tương tự, gọi supabase.auth.mfa.verify();
   có link "Dùng mã dự phòng (Backup code)" — để UI sẵn, backend backup
   code cần bảng riêng security.mfa_backup_code (đã có sẵn trong DB,
   ghi TODO nếu logic verify chưa code kịp)
5. lv-forgot: nhập email → gọi supabase.auth.resetPasswordForEmail()
6. lv-reset: 2 ô mật khẩu mới (tối thiểu 8 ký tự, có ít nhất 1 chữ hoa
   + 1 số, dùng zod validate) + thanh đo độ mạnh mật khẩu → gọi
   supabase.auth.updateUser({password})

LOGIC QUAN TRỌNG: sau khi signInWithPassword hoặc verifyOtp THÀNH CÔNG,
kiểm tra security.app_user.requires_mfa của user đó — nếu true, bắt
buộc chuyển sang lv-mfa trước khi coi như đăng nhập xong; nếu false,
vào thẳng hệ thống (điều hướng sang /dashboard).

Sai mật khẩu → hiện lỗi inline dưới field. Đăng nhập sai đủ 5 lần liên
tiếp → tài khoản tự khoá (đã có hàm DB fn_record_login_failure xử lý
qua Edge Function, ghi TODO nếu chưa nối được).

THIẾT KẾ: card trắng bo góc giữa màn hình, nền gradient ocean-900→
ocean-700 phủ toàn màn, logo/tên hệ thống phía trên card.
```

---


---

## 7. Quản lý tin nhắn hiệu quả trong cửa sổ 5 giờ

Vì Claude free không công bố số tin nhắn chính xác (ước tính 15-40/cửa sổ trượt 5 giờ, tin nhắn càng dài/càng nhiều file đính kèm càng "tốn" nhiều hơn), áp dụng các nguyên tắc sau:

1. **Tận dụng Project knowledge** — vì đã upload sẵn spec + schema vào project, không cần dán lại nội dung dài trong mỗi tin nhắn màn hình như đã làm ở bản Lovable trước đó. Các đoạn prompt ở mục 4/5/6 đã được viết súc tích hơn nhờ giả định Claude tự đọc file đã upload — có thể ngắn gọn thêm nữa nếu cần (vd chỉ ghi "Code màn hình Danh mục chứng từ theo đúng Spec_01_DocumentCatalog.md đã upload" và để Claude tự lấy chi tiết).
2. **Gộp nhiều yêu cầu sửa nhỏ vào 1 tin nhắn** — tương tự nguyên tắc cũ, đừng hỏi từng câu một.
3. **Nếu hết tin nhắn giữa chừng trong 1 cửa sổ 5 giờ** — đợi cửa sổ mở lại (không cố định theo giờ trong ngày, tính từ tin nhắn đầu tiên bạn gửi) hoặc chuyển sang màn hình/nhóm khác trong lúc chờ.
4. **Nếu 1 màn hình quá phức tạp bị Claude trả lời dở dang** (do giới hạn độ dài mỗi lượt trả lời) — nhắn tiếp "tiếp tục" là đủ, Claude sẽ nối tiếp đúng chỗ đang dang dở (giống cách tôi vẫn làm ở các file spec dài trong hội thoại của chúng ta).
5. Nếu cạn hẳn tin nhắn của cả 3 tài khoản mà vẫn còn việc, có thể **tự chạy tiếp bằng chính hội thoại đang làm việc với tôi** (Claude Sonnet 5, không giới hạn theo kiểu free 3 tài khoản) — dán từng phần còn thiếu vào đây để tôi code trực tiếp.

---

## 8. Lấy mã nguồn ra khỏi Claude — tải trực tiếp, KHÔNG cần GitHub

Với mỗi project (3 lần, sau khi đã code xong các màn hình của nhóm đó):

1. Sau khi Claude tạo xong file (đã bật "Code execution and file creation" ở Bước 1.2), các file sẽ hiện dưới dạng **thẻ file tải về** ngay trong cuộc hội thoại (giống cách file xuất hiện trong cuộc trò chuyện này giữa bạn và tôi).
2. Nếu Claude tạo nhiều file rải rác qua nhiều tin nhắn, ở cuối cùng có thể nhắn: *"Hãy đóng gói toàn bộ file đã tạo trong project này thành 1 file .zip để tôi tải 1 lần"* — Claude có thể tạo file nén nếu công cụ tạo file hỗ trợ (thường có).
3. Tải toàn bộ file/zip về máy.
4. Gửi lại cho tôi **1 trong 2 cách**:
   - **Cách A (khuyến nghị):** upload thẳng file `.zip` (hoặc từng file `.tsx`/`.ts`/`.json` nếu không nén được) vào cuộc trò chuyện này — tôi giải nén/đọc và xử lý trực tiếp.
   - **Cách B:** nếu muốn có thêm bản lưu trên GitHub cho riêng bạn (không bắt buộc, chỉ là tuỳ chọn tốt để backup), tự tạo repo trên GitHub rồi push thư mục đã tải về bằng `git init && git add . && git commit -m "init" && git push` — nhưng bước này KHÔNG cần thiết cho việc bàn giao lại cho tôi.

---

## 9. Sau khi có đủ 3 bộ mã nguồn — tôi sẽ làm gì để ghép lại

1. Dựng lại 1 project Vite + React chuẩn duy nhất theo đúng cấu trúc thư mục đã quy định ở Master Prompt (mục 3).
2. Copy `pages/` của cả 3 nhóm vào đúng vị trí, gộp `App.tsx`/router thành 1 file khai báo đủ 11 route.
3. Rà soát 3 bản `StatusBadge`/`KpiCard`/`DataTable`/`DocumentViewer` được 3 hội thoại Claude viết độc lập — giữ lại 1 bản tốt nhất làm chuẩn, thay thế các chỗ gọi ở 2 nhóm còn lại (đây là lý do Master Prompt bắt buộc thống nhất props/API — dù code khác nhau, việc thay thế sẽ không phá vỡ chỗ gọi).
4. Kiểm tra lại toàn bộ theo `Consolidated_Confirmations.md` — đối chiếu từng màn hình có đúng theo quyết định đã chốt không (AI đôi khi tự "sáng tạo thêm" ngoài spec dù đã upload file).
5. Điền `.env` thật (Supabase URL + anon key) vào project đã gộp, chạy `npm install && npm run dev` để kiểm tra thực tế trên dữ liệu thật.
6. Chạy `npx tsc --noEmit` + `npx vite build` để đảm bảo toàn bộ project ghép lại build sạch.
7. Báo cáo lại cho bạn danh sách các điểm cần chỉnh sửa thủ công (nếu có), trước khi coi là hoàn tất giai đoạn dựng UI.

---

## 10. Checklist tổng thể trước khi bắt đầu

- [x] Đã tạo Supabase project, chạy xong `DVP_Database_Schema_v1.2.sql`, lưu sẵn URL + anon key
- [ ] Đã tạo 3 tài khoản Claude riêng biệt (email khác nhau, không dùng chung 1 tài khoản)
- [ ] Mỗi tài khoản đã bật "Code execution and file creation" ở Settings → Capabilities
- [ ] Mỗi tài khoản đã tạo 1 Project riêng, upload đúng bộ file spec theo nhóm (mục 2) + schema + Consolidated_Confirmations.md
- [ ] Đã thay `{{GROUP_NAME}}`/`{{group-key}}`/`{{GROUP_SCREENS}}` đúng theo từng nhóm trước khi dán Master Prompt
- [ ] Dán Master Prompt vào Custom Instructions của Project (hoặc gửi làm tin nhắn đầu), chờ Claude xác nhận hiểu, rồi mới gửi từng tin nhắn màn hình theo đúng thứ tự đã liệt kê ở mục 4/5/6
- [ ] KHÔNG dán Supabase anon key vào Master Prompt/Custom Instructions — chỉ đưa riêng khi cần, hoặc để Claude tạo `.env.example` rồi tự điền sau khi tải file về
