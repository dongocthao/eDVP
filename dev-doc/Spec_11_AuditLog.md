# Đặc tả hành vi màn hình: Nhật ký hoạt động
**Nguồn mockup:** `#win11` (SCREEN 11) | **Đối chiếu:** `DVP_Database_Schema_v1.2.sql`
> Map **gần như 1-1** với `audit.audit_log` (đã partition theo tháng, có `diff_before/diff_after` JSONB). Không còn điểm mở nào.

## 0. Metadata
| | |
|---|---|
| Route | `/admin/audit-log` |
| Bảng DB | `audit.audit_log` |
| `module_code` | `audit`, action `view` (RLS đã thiết kế sẵn `p_audit_log_select`) |
| Vai trò | Chủ yếu Quản trị hệ thống, có thể mở rộng cho lãnh đạo xem theo phạm vi |
| Ưu tiên | Trung bình |

## 1. Mục đích & phạm vi
User story: "Là Quản trị hệ thống, tôi muốn tra cứu toàn bộ lịch sử hoạt động trong hệ thống (đăng nhập, tạo/sửa/xoá, phê duyệt, phân quyền, cảnh báo bảo mật), để phục vụ kiểm toán và điều tra sự cố."

## 2. Data contract

### 2.1 Danh mục lọc trái — map `audit.action_type`
| UI category | `action_type` values gộp vào |
|---|---|
| Đăng nhập / Đăng xuất | `login`, `login_failed` |
| Tạo / Sửa / Xoá dữ liệu | `create`, `update`, `delete` |
| Tải lên / Tải xuống | `upload`, `download` |
| Phê duyệt | `approve`, `reject`, `request_revision` |
| Phân quyền & người dùng | `permission_change` |
| Cảnh báo bảo mật | `security_alert` |

Khớp đủ 12/12 giá trị enum hiện có, gộp thành 6 nhóm hiển thị — **không cần sửa schema**, chỉ cần code đúng mapping nhóm ở tầng UI/query.

### 2.2 Bảng chính
| Cột UI | Nguồn |
|---|---|
| Thời gian | `occurred_at` |
| Người dùng | `actor_id` → `app_user.full_name` (NULL nếu hệ thống tự động) |
| Hành động | `action_type` → badge màu theo nhóm |
| Đối tượng tác động | `object_type` + `object_label` (denormalized sẵn, không cần join lại) |
| Mô tả | `description` |
| IP / Thiết bị | `ip_address`, `device_info` |

### 2.3 Panel chi tiết phải
| Field | Nguồn |
|---|---|
| Chi tiết thay đổi (diff box) | `diff_before`/`diff_after` JSONB — chỉ hiện khi có dữ liệu (khác NULL) |

### 2.4 API — CẦN TẠO MỚI
| Method | Route | Ghi chú |
|---|---|---|
| GET | `/api/audit-log?from=&to=&userId=&voyageId=&category=&q=` | **[ĐÃ CHỐT]** filter theo `voyageId`: nếu `object_type='voyage'` → so trực tiếp `object_id=voyageId`; nếu `object_type='document'` → join `docs.document.voyage_id=voyageId` (kể cả document đã xoá mềm, vẫn giữ trong log); các `object_type` khác (permission, user, lookup...) → **loại khỏi kết quả** khi có filter `voyageId` (không liên quan tới 1 voyage cụ thể) |
| GET | `/api/audit-log/export` | Xuất Excel toàn bộ theo filter hiện tại |

## 3. Phân quyền
Vào được màn + xem chi tiết → `view` @ module `audit`. **[ĐÃ CHỐT]** Giữ nhị phân đơn giản cho bản đầu (có/không quyền `view` module `audit`, đúng như RLS `p_audit_log_select` hiện tại) — KHÔNG phân cấp theo phạm vi bộ phận/vai trò. Có thể mở rộng phân cấp ở phiên bản sau nếu phát sinh nhu cầu thật.

## 4. State machine
`loading`/`success`/`error`/`empty` chuẩn. Không có state phức tạp (chỉ đọc).

## 5. Bảng hành vi tương tác
| # | Trigger | Xử lý | Kết quả |
|---|---|---|---|
| 1 | Click category trái | Filter theo nhóm action_type (mục 2.1) | Bảng lọc |
| 2 | Đổi filter (ngày/người dùng/tàu-chuyến) | Refetch | Bảng cập nhật |
| 3 | Click "Lọc nâng cao" | **[ĐÃ CHỐT]** Panel gồm: `object_type` (multi-select), `is_security_flagged` (checkbox "chỉ hiện cảnh báo bảo mật"), IP address (text nhập cụ thể để tra) | Mở panel/modal |
| 4 | Click "Xoá lọc" | Reset filter về mặc định (7 ngày gần nhất theo mockup) | — |
| 5 | Click 1 dòng trong bảng | `selectAuditRow()` giữ nguyên logic — hiện chi tiết phải, diff box chỉ hiện khi `diff_before/diff_after` khác NULL | Panel phải cập nhật |
| 6 | Click "Làm mới" | Refetch | — |
| 7 | Click "Xuất Excel" | Gọi export API theo filter hiện tại | Tải file .xlsx |
| 8 | Dòng có cờ bảo mật (`is_security_flagged=true`, icon shield) | Hiển thị icon cảnh báo riêng trong cột Thời gian (đúng mockup `audit-row-flag`) | — |

## 6. Validate
Không có input cần validate (chỉ filter).

## 7. Edge case
- Khối lượng log rất lớn theo thời gian (audit log tăng liên tục) → **bắt buộc phân trang**, không load hết 1 lần như Screen 1. Mặc định giới hạn khoảng thời gian (7 ngày gần nhất, khớp mockup) để tránh query quá nặng trên bảng đã partition theo tháng.
- `actor_id` là hệ thống tự động (NULL, vd job tự tính lại status) → hiển thị "Hệ thống" thay vì để trống.
- Object đã bị xoá (vd document đã xoá mềm từ lâu) → vẫn hiển thị đúng log nhờ `object_label` denormalized sẵn (không cần join lại tới bảng gốc), đúng thiết kế v1.1.

## 8. Component mapping
`<AuditLogTable>`, `<AuditDetailPanel>`, `<JsonDiffView>` (cho `diff_before`/`diff_new`).

## 9. DoD
- [ ] Filter theo khoảng ngày mặc định giới hạn hợp lý (không query toàn bộ lịch sử)
- [ ] Diff box chỉ hiện khi thực sự có dữ liệu thay đổi
- [ ] Phân trang hoạt động đúng với bảng đã partition

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. Filter theo "Tàu/Chuyến": logic join tuỳ `object_type`, loại các object_type không liên quan (mục 2.4)
2. Không phân cấp phạm vi xem log — giữ nhị phân đơn giản cho bản đầu (mục 3)
3. "Lọc nâng cao": object_type + is_security_flagged + IP cụ thể (mục 5 #3)
