# Đặc tả hành vi màn hình: Thống kê tổng hợp (Dashboard)
**Nguồn mockup:** `#win5` (SCREEN 5) | **Đối chiếu:** `DVP_Database_Schema_v1.1.sql`
> Toàn bộ số liệu trong mockup là **tĩnh, không có JS wiring** — đây là màn hình tổng hợp nặng về API/aggregation hơn là tương tác UI.

## 0. Metadata
| | |
|---|---|
| Route | `/dashboard` |
| Bảng DB | `core.voyage`, `core.vessel`, `docs.document`, `docs.document_version` (tổng hợp qua nhiều voyage) |
| `module_code` | `voyage` (action `view`, phạm vi toàn đội tàu — không giới hạn theo 1 voyage cụ thể) |
| Ưu tiên | Trung bình — không phải CRUD lõi, nhưng là màn hình điều hành hay dùng |

## 1. Mục đích & phạm vi
User story: "Là Ban Giám Đốc/Điều phối viên, tôi muốn xem tổng quan tình trạng hồ sơ tài liệu của toàn đội tàu, biết chuyến nào cần xử lý gấp, để điều phối nguồn lực."
Không thuộc phạm vi: xem/sửa chi tiết 1 voyage cụ thể (điều hướng sang Screen 1).

## 2. Data contract

### 2.1 KPI strip (5 thẻ) — nguồn dữ liệu
| KPI | Nguồn |
|---|---|
| Tổng số chuyến (năm) | `COUNT(core.voyage)` filter theo `voyage_year` |
| Tổng chứng từ lưu trữ | `COUNT(docs.document)` toàn hệ thống (hoặc theo filter) |
| Hồ sơ đầy đủ chứng từ bắt buộc (%) | `COUNT(voyage đủ mandatory) / COUNT(voyage)` — **[ĐÃ CHỐT]** "đủ" = 100% document `mandatory=true` có `status='sufficient'` cho voyage đó |
| Chứng từ quá hạn bổ sung | `COUNT(docs.document WHERE status='overdue')` |
| Dung lượng lưu trữ | `SUM(docs.document_version.file_size_bytes)` |
| So với kỳ trước (`ktrend`) | **[ĐÃ CHỐT]** tính runtime, không thêm bảng snapshot (khớp B7 ở schema v1.2) — cache kết quả 1 API response trong vài phút (React Query staleTime) để giảm tải nếu chậm |

### 2.2 Biểu đồ
- Bar chart "chuyến khởi tạo theo tháng" ← `GROUP BY date_trunc('month', created_at)` trên `core.voyage`
- Donut "tỷ lệ **chứng từ** theo trạng thái" **[ĐÃ CHỐT]** — đếm theo *document* (khớp số liệu mockup 1,606/148/23/69 = tổng khớp KPI "Tổng chứng từ"), nhãn đổi từ "hồ sơ" thành "chứng từ" cho đúng
- "Top tàu có nhiều chứng từ thiếu/quá hạn nhất" ← `GROUP BY vessel_id` đếm `status IN ('missing','overdue')`
- "Chuyến cần xử lý gấp" (mini-table) ← sắp theo "mức độ ưu tiên" **[ĐÃ CHỐT]** = dựa vào số ngày còn lại tới `end_date` của voyage kết hợp số chứng từ thiếu (`missing`+`overdue`) — công thức gợi ý: `priority_score = (số chứng từ thiếu) / GREATEST(số ngày còn lại, 1)`, điểm càng cao càng ưu tiên; chia 3 mức Cao/TB/Thấp theo ngưỡng percentile (vd top 20% = Cao)

### 2.3 API — CẦN TẠO MỚI
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/dashboard/summary` | `?year=&vesselId=&operationType=&period=` → trả toàn bộ KPI + chart data trong 1 lần gọi (tránh nhiều round-trip) |
| POST | `/api/dashboard/export-report` | Xuất báo cáo — **[ĐÃ CHỐT]** làm đủ các tuỳ chọn: cả Excel lẫn PDF (chọn định dạng lúc bấm xuất), cả 2 mức nội dung (chỉ KPI tổng hợp / chi tiết từng voyage) — dùng chung layout tuỳ chọn kiểu `<PrintOptionsPanel>` đã thiết kế ở Screen 3 nếu hợp lý để nhất quán UI |

## 3. Phân quyền
Vào được dashboard → `view` @ module `voyage` là đủ. **[ĐÃ CHỐT]** lọc ngầm theo quyền thật của user (nhất quán với RLS) — mọi số liệu tổng hợp chỉ tính trên voyage/document mà user có quyền `view`, kể cả Ban Giám Đốc (không có ngoại lệ "thấy hết bất kể phân quyền").

## 4. State machine
`loading` (skeleton KPI+chart) → `success` / `error`. Không có state phức tạp khác vì màn hình chỉ đọc.

## 5. Bảng hành vi tương tác
| # | Trigger | Xử lý | Kết quả |
|---|---|---|---|
| 1 | Đổi filter (Năm/Đội tàu/Loại hình/Khoảng thời gian) | Refetch `/dashboard/summary` | Toàn bộ KPI+chart cập nhật |
| 2 | Click "Xuất báo cáo" | Mở panel chọn định dạng (Excel/PDF) + mức nội dung (KPI tổng hợp/chi tiết từng voyage), gọi export API | Tải file về |
| 3 | Click 1 dòng trong "Chuyến cần xử lý gấp" | **[ĐÃ CHỐT]** điều hướng sang Screen 1 của voyage đó | Chuyển màn hình |
| 4 | Click 1 dòng trong "Top tàu thiếu nhiều nhất" | **[ĐÃ CHỐT]** điều hướng sang Screen 1 — mặc định mở voyage `open` gần nhất (theo `start_date` mới nhất) của tàu đó; nếu tàu không có voyage đang `open`, điều hướng tới 1 view liệt kê toàn bộ voyage của tàu để người dùng tự chọn | Chuyển màn hình |

## 6. Validate
Không có input cần validate (chỉ filter dropdown).

## 7. Edge case
- Chưa có dữ liệu (công ty mới dùng hệ thống) → hiện 0 cho mọi KPI, ẩn phần "so với kỳ trước" (không chia cho 0).
- Filter "Tuỳ chọn" cho "Khoảng thời gian" → cần thêm date range picker (mockup chỉ có placeholder text, chưa thiết kế UI thật).

## 8. Component mapping
`recharts` cho bar/donut chart (thay CSS thuần trong mockup), `<KpiCard>` tái dùng từ Screen 1, `<DataTable>` cho mini-table.

## 9. DoD
- [ ] Số liệu donut khớp đúng số liệu KPI "Tổng chứng từ" (sau khi sửa nhãn theo mục 2.2)
- [ ] Toàn bộ filter hoạt động, refetch đúng

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Donut đếm theo document (không phải voyage), nhãn "chứng từ" (mục 2.2)
2. Công thức "mức độ ưu tiên": `priority_score = số chứng từ thiếu / số ngày còn lại`, chia 3 mức theo percentile (mục 2.2)
3. Xuất báo cáo: hỗ trợ đủ Excel + PDF, đủ 2 mức nội dung KPI/chi tiết (mục 2.3)
4. Dashboard lọc ngầm theo quyền thật của user, không có ngoại lệ (mục 3)
5. Click "Top tàu thiếu nhiều nhất": mở voyage `open` gần nhất, hoặc view liệt kê nếu không có voyage đang mở (mục 5 #4)
