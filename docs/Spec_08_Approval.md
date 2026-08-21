# Đặc tả hành vi màn hình: Phê duyệt tài liệu
**Nguồn mockup:** `#win8` (SCREEN 8) | **Đối chiếu:** `DVP_Database_Schema_v1.1.sql`
> JS mockup wiring khá đầy đủ cho chuyển đổi UI (`selectApproval`, `approveAction`, `bulkApprove`), nhưng **KHÔNG gọi API thật** — chỉ đổi giao diện demo. Map trực tiếp `workflow.approval_request` + `workflow.approval_history`.

## 0. Metadata
| | |
|---|---|
| Route | `/approvals` |
| Bảng DB | `workflow.approval_request`, `workflow.approval_history`, `docs.document`, `docs.document_version`, `docs.claim` |
| `module_code` | `voyage`, action `approve` @ `document_type_id` |
| Vai trò | Người có quyền `approve` (thường là lãnh đạo bộ phận) |
| Ưu tiên | Cao |

## 1. Mục đích & phạm vi
User story: "Là lãnh đạo bộ phận, tôi muốn xem hàng đợi chứng từ đang chờ tôi duyệt, xem trước nội dung, và duyệt/từ chối/yêu cầu bổ sung, để kiểm soát chất lượng hồ sơ trước khi lưu trữ chính thức."
Không thuộc phạm vi: chỉnh sửa nội dung chứng từ (Document Detail), cấu hình luồng duyệt — "Ma trận duyệt" và "Cấu hình SLA" đều điều hướng sang Screen 6 (đã chốt, xem mục 5 #10, #11), không xử lý tại đây.

## 2. Data contract

### 2.1 Nguồn dữ liệu hàng đợi
Query: `workflow.approval_request WHERE status='pending' AND approver_id = current_user` join `docs.document`→`catalog.document_type`→`catalog.document_group`, `core.voyage`→`core.vessel`, `security.app_user` (submitted_by).

| Field UI | Cột DB |
|---|---|
| `data-title` | `document_type.name` |
| `data-sub` | `vessel.name` + `voyage.voyage_code` + `document_group.name` |
| `data-submitter` | `app_user.full_name` (submitted_by) |
| `data-date` | `approval_request.submitted_at` |
| `data-priority` | `docs.document.priority` |
| `data-round` | `approval_request.round` — **[ĐÃ CHỐT]** "X/Y" = X là `round` hiện tại (lần nộp này), Y là **tổng số round đã từng tạo cho document đó** (tính cả các lần bị từ chối/yêu cầu bổ sung trước đó) = `SELECT MAX(round) FROM workflow.approval_request WHERE document_id=?`. Vd "2/2" nghĩa là đây là lần nộp thứ 2 và cũng là lần gần nhất tính tới hiện tại |
| SLA dot/text (còn X giờ / quá hạn X giờ) | So `docs.document.sla_due_at` với `now()` |

### 2.2 Preview nội dung (approve-preview-wrap)
**[ĐÃ CHỐT]** Dùng `<DocumentViewer>` chung cho MỌI loại document (nhất quán với Screen 2/3), KHÔNG tách logic riêng cho claim. Với document thuộc nhóm Khiếu nại, hiện thêm 1 panel phụ bên cạnh preview file (không thay thế) tổng hợp `docs.claim` + `extract_field` liên quan, để người duyệt xem nhanh mà không cần đọc hết file gốc.

### 2.3 API — CẦN TẠO MỚI
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/approvals/queue?tab=mine\|history` | |
| POST | `/api/approvals/:id/decide` | `{action: 'approve'\|'reject'\|'revise', comment}` → update `approval_request.status/decided_at/comment`, trigger tự ghi `approval_history` (đã có sẵn ở schema v1.1) |
| POST | `/api/approvals/bulk-decide` | Duyệt hàng loạt |
| POST | `/api/approvals/:id/forward` | Chuyển tiếp — đổi `approver_id` sang người khác. **[GAP SCHEMA]** chưa có cơ chế lưu "ai đã từng được chuyển tiếp từ ai" — nếu cần audit trail cho việc forward, `workflow.approval_history.action` cần thêm giá trị `'forward'` (enum `approval_action` đã có sẵn `'forward'` — tốt, chỉ cần code đúng) |

## 3. Phân quyền
| UI | Action | Scope |
|---|---|---|
| Vào hàng đợi, thấy item | `approve` | `document_type_id` — RLS đã tự lọc (`p_approval_request_select`: `approver_id = auth.uid() OR có quyền approve`) |
| 3 nút Duyệt/Yêu cầu bổ sung/Không duyệt | `approve` | `document_type_id` của item đang chọn — **[ĐÃ CHỐT]** hệ thống KHÔNG cho tự duyệt hồ sơ do chính mình nộp, chặn bằng **DB trigger** (`workflow.fn_trg_validate_approval_version`, đã thêm ở schema v1.2) — an toàn tuyệt đối, không phụ thuộc code UI đúng hay sai |
| "Chuyển tiếp" | `approve` | Chỉ người đang là `approver_id` hiện tại mới forward được |

## 4. Sơ đồ trạng thái
`loading` → `success` (có hàng đợi). Không có `empty` riêng biệt — hàng đợi rỗng vẫn là trạng thái hợp lệ ("Không có gì cần duyệt", không phải lỗi).
Sau khi bấm 1 trong 3 nút quyết định → `deciding` (disable nút, spinner) → `success` (item biến mất khỏi hàng đợi "Chờ tôi duyệt", banner kết quả hiện tạm thời) hoặc `error`.

## 5. Bảng hành vi tương tác
| # | Trigger | Điều kiện | Xử lý | Kết quả |
|---|---|---|---|---|
| 1 | Click item trong hàng đợi | — | `selectApproval()` (giữ nguyên UI logic mockup) + gọi API lấy chi tiết đầy đủ (preview file, extract_field, claim nếu có) | Panel phải cập nhật |
| 2 | Tick checkbox item | — | `updateBulkBar()` giữ nguyên | Bulk bar hiện/ẩn theo số lượng chọn |
| 3 | Click "Duyệt hàng loạt" | ≥1 item đã tick | Confirm dialog → gọi `bulk-decide` với action='approve' cho toàn bộ id đã chọn — **KHÁC mockup** (mockup chỉ làm mờ item, không gọi API) | Item biến mất khỏi hàng đợi, toast xác nhận |
| 4 | Nhập ý kiến + click "Duyệt" | — | Validate: textarea KHÔNG bắt buộc khi Duyệt (chỉ bắt buộc khi 2 nút còn lại) → gọi `decide` action='approve' | Banner xanh, item biến mất khỏi hàng đợi sau ít giây (hoặc ngay lập tức) |
| 5 | Click "Yêu cầu bổ sung"/"Không duyệt" | Textarea trống | **Chặn submit**, hiện lỗi "Vui lòng nhập lý do" (đúng theo placeholder mockup "bắt buộc khi chọn...") | — |
| 6 | Click "Yêu cầu bổ sung" | Có ý kiến | Gọi `decide` action='revise' → `document.status` tự chuyển lại `missing`/`pending` tuỳ trigger DB, gửi notification cho `submitted_by` | Banner cam, item rời hàng đợi |
| 7 | Click "Không duyệt" | Có ý kiến | Gọi `decide` action='reject' | Banner đỏ, item rời hàng đợi |
| 8 | Click "Chuyển tiếp cho người khác duyệt" | — | **[ĐÃ CHỐT]** Mở modal chọn người khác trong cùng nhóm có quyền `approve` @ `document_type_id` của item đó (query qua `security.permission`/`user_group_member`) → PATCH đổi `approver_id`, ghi `approval_history.action='forward'` (enum đã có sẵn) | Item chuyển sang hàng đợi của người mới, biến mất khỏi hàng đợi hiện tại |
| 9 | Click tab "Lịch sử đã xử lý" | — | `setApproveTab()` giữ nguyên, load `workflow.approval_request WHERE approver_id=me AND status != 'pending'` | Đổi nội dung queue |
| 10 | Click "Cấu hình SLA" | — | **[ĐÃ CHỐT]** Điều hướng sang Screen 6 (Quản trị hệ thống) → phân hệ Danh mục nhóm tài liệu, cho sửa trực tiếp `catalog.document_type.default_sla_hours` (đã thêm ở schema v1.2) — KHÔNG làm 1 UI cấu hình SLA riêng ở Screen 8, tránh trùng lặp nơi quản lý | Chuyển màn hình |
| 11 | Click "Ma trận duyệt" | — | **[ĐÃ CHỐT]** Trùng với "Ma trận phân quyền" ở Screen 6/ad3 (cột "Duyệt") — điều hướng thẳng sang đó, **bỏ hẳn** ý định làm 2 UI riêng cho cùng 1 khái niệm | Chuyển màn hình |

## 6. Validate
| Field | Điều kiện | Ràng buộc |
|---|---|---|
| Textarea ý kiến | Khi action = revise/reject | Bắt buộc, không rỗng |

## 7. Edge case
- Item đang chọn bị người khác duyệt trước (2 approver cùng quyền cho 1 document_type) → khi bấm quyết định, API trả lỗi "đã được xử lý", tự động remove khỏi hàng đợi + thông báo, không cho submit trùng.
- SLA quá hạn nhiều — cơ chế escalate tự động lên cấp cao hơn: **ngoài phạm vi bản đầu**, schema chưa có hạ tầng cho việc này (không phải điểm cần xác nhận, chỉ ghi nhận để cân nhắc ở phiên bản sau).
- Duyệt hàng loạt nhưng 1 trong số đó đã bị người khác xử lý trước đó (giữa lúc user đang tick chọn) → xử lý phần còn lại thành công, báo rõ phần nào lỗi/đã xử lý.

## 8. Component mapping
`<ApprovalQueueList>`, `<DocumentViewer>` (dùng chung Screen 2/3), `<ApprovalActionBar>`.

## 9. DoD
- [ ] Không tự duyệt được hồ sơ do chính mình nộp (test cả DB-level, không chỉ ẩn UI)
- [ ] 3 hành động Duyệt/Bổ sung/Từ chối cập nhật đúng `approval_request` + tự ghi `approval_history` (đã có trigger DB)
- [ ] Duyệt hàng loạt xử lý đúng khi có phần tử lỗi giữa chừng

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Công thức "lần nộp X/Y": X=round hiện tại, Y=MAX(round) đã từng tạo cho document đó (mục 2.1)
2. Preview: `<DocumentViewer>` chung mọi loại, claim có thêm panel phụ tổng hợp dữ liệu (mục 2.2)
3. Chặn tự duyệt: DB trigger, đã thêm ở schema v1.2 (mục 3)
4. "Chuyển tiếp": modal chọn người cùng quyền approve @ document_type đó, ghi `approval_history.action='forward'` (mục 5 #8)
5. "Cấu hình SLA": điều hướng sang Screen 6 sửa `document_type.default_sla_hours`, không làm UI riêng (mục 5 #10)
6. "Ma trận duyệt": trùng "Ma trận phân quyền" Screen 6, điều hướng thẳng sang đó (mục 5 #11)
