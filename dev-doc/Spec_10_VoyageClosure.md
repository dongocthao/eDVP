# Đặc tả hành vi màn hình: Đóng hồ sơ chuyến
**Nguồn mockup:** `#win10` (SCREEN 10, modal) | **Đối chiếu:** `DVP_Database_Schema_v1.2.sql`
> Màn hình này **map gần như hoàn hảo** với thiết kế `core.voyage_closure_log` — ít gap nhất trong các màn còn lại. Đã chốt bỏ dòng checklist "xác nhận phiên bản" (mục 2.1), không còn điểm mở nào.

## 0. Metadata
| | |
|---|---|
| Route | Modal, mở từ nút "Đóng hồ sơ" trên Screen 1 hoặc nơi khác |
| Bảng DB | `core.voyage`, `core.voyage_closure_log`, `docs.document`, `workflow.approval_request`, `docs.claim`, `docs.document_version` |
| `module_code` | `voyage`, action `edit` (đóng hồ sơ là 1 dạng edit đặc biệt trên voyage) |
| Ưu tiên | Cao |

## 1. Mục đích & phạm vi
User story: "Là điều phối viên, tôi muốn kiểm tra đủ điều kiện và đóng hồ sơ 1 chuyến đi, để chuyển hồ sơ sang chế độ chỉ đọc, tránh sửa đổi ngoài ý muốn sau khi đã hoàn tất."

## 2. Data contract

### 2.1 Checklist điều kiện đóng — nguồn dữ liệu từng dòng
| Dòng checklist | Query nguồn | Điều kiện `ok` |
|---|---|---|
| Chứng từ bắt buộc: X/Y đã đủ | `docs.document WHERE voyage_id=? AND mandatory=true`, đếm `status='sufficient'` / tổng | X = Y |
| Không còn chứng từ quá hạn SLA | `docs.document WHERE voyage_id=? AND status='overdue'` | COUNT = 0 |
| Không còn chứng từ đang chờ duyệt | `workflow.approval_request WHERE status='pending'` join `docs.document.voyage_id=?` | COUNT = 0 |
| Không có khiếu nại đang xử lý | `docs.claim WHERE status='processing'` join `docs.document.voyage_id=?` | COUNT = 0 |
| Phiên bản mới chưa xác nhận chính thức | ~~[GAP SCHEMA]~~ | **[ĐÃ CHỐT — BỎ]** Loại bỏ hẳn dòng checklist này. Coi mọi version hiện hành (`is_current=true`) đã upload đều mặc nhiên là chính thức — khớp đúng thiết kế DB hiện tại, không cần sửa schema |

**[ĐÃ CHỐT]** Vậy checklist đóng hồ sơ chỉ còn **4 dòng** (không phải 5 như mockup demo): chứng từ bắt buộc đủ, không quá hạn SLA, không chờ duyệt, không khiếu nại đang xử lý.

### 2.2 API — CẦN TẠO MỚI
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/voyages/:id/closure-checklist` | Trả toàn bộ checklist đã tính sẵn (mục 2.1) |
| POST | `/api/voyages/:id/close` | `{note}` → INSERT `core.voyage_closure_log` (trigger DB đã tự đồng bộ `voyage.status='closed'`, xem schema v1.1 mục 13.5) — **chỉ cho phép nếu checklist 100% `ok`**, kiểm tra lại ở backend (không tin tưởng chỉ disable nút ở client) |
| POST | `/api/voyages/:id/reopen` | `{reason}` → UPDATE `voyage_closure_log.reopened_at/reopened_by/reopen_reason` (trigger tự set `voyage.status='open'`) — chỉ Quản trị hệ thống |

## 3. Phân quyền
| UI | Action | Ghi chú |
|---|---|---|
| Vào được modal, thấy checklist | `view` | |
| Nút "Đóng hồ sơ chuyến" | `edit` @ module `voyage` | Ngoài ra còn điều kiện nghiệp vụ: checklist phải 100% `ok` (không phải vấn đề phân quyền, là điều kiện dữ liệu) |
| Mở lại hồ sơ đã đóng (không có trong mockup, nhưng cần cho reopen) | **[ĐÃ CHỐT]** Chỉ Quản trị hệ thống (`module_code='system_admin'`), khớp đúng hint trong mockup — người có quyền `edit` @ `voyage` thông thường KHÔNG mở lại được |

## 4. Sơ đồ trạng thái
`loading` (đang tính checklist) → `blocked` (còn vấn đề, nút disable) hoặc `ready` (đủ điều kiện, nút enable) → `closing` (đang gọi API, disable nút) → `closed` (thành công, đóng modal, voyage chuyển read-only ngay) hoặc `error`.

## 5. Bảng hành vi tương tác
| # | Trigger | Xử lý | Kết quả |
|---|---|---|---|
| 1 | Mở modal | Gọi `closure-checklist`, tính `ready`/`blocked` | Hiện đúng banner + danh sách checklist |
| 2 | Click link "Xem trong Phê duyệt →" / "Xem chi tiết →" trên dòng checklist lỗi | **[ĐÃ CHỐT]** Đóng modal luôn rồi điều hướng sang Screen 8/Screen 1 tương ứng — người dùng xử lý xong vấn đề rồi tự mở lại modal đóng hồ sơ sau, không cần giữ modal ở trạng thái chờ | Chuyển màn hình, modal đóng |
| 3 | Nhập "Ghi chú đóng hồ sơ" | — | Optional, lưu vào `voyage_closure_log.closure_note` |
| 4 | Click "Đóng hồ sơ chuyến" | Checklist 100% ok, có quyền | Confirm dialog cuối cùng (hành động khó đảo ngược) → gọi `/close` | Toast xác nhận, điều hướng về Screen 1 ở chế độ read-only |
| 5 | Click "Huỷ" | — | Đóng modal, không lưu gì | — |

## 6. Validate
Không có field bắt buộc (ghi chú là optional).

## 7. Edge case
- Checklist chuyển từ `ready` sang `blocked` giữa lúc user đang xem modal (người khác vừa nộp duyệt mới) → cần refetch/Realtime để tránh cho phép đóng hồ sơ dựa trên checklist đã stale; **backend luôn validate lại** trước khi thực sự đóng (không tin client).
- 2 người cùng bấm "Đóng hồ sơ" gần như đồng thời → chỉ 1 request thành công, người còn lại nhận lỗi "Hồ sơ đã được đóng bởi người khác".

## 8. Component mapping
`<ClosureChecklist>` (mới), tái dùng `<Modal>`.

## 9. DoD
- [ ] Nút "Đóng hồ sơ" chỉ enable đúng khi checklist 100% ok (4 dòng, đã bỏ dòng "xác nhận phiên bản")
- [ ] Backend luôn validate lại checklist trước khi ghi `voyage_closure_log`, không tin trạng thái nút ở client

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Bỏ hẳn khái niệm "xác nhận phiên bản chính thức" — checklist chỉ còn 4 dòng, không sửa schema (mục 2.1)
2. Mở lại hồ sơ đã đóng: chỉ Quản trị hệ thống (mục 3)
3. Click link "Xem trong Phê duyệt/Xem chi tiết": đóng modal luôn rồi điều hướng (mục 5 #2)
