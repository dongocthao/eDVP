# Đặc tả hành vi màn hình: Khởi tạo chuyến đi
**Nguồn mockup:** `#win4` (SCREEN 4, modal) | **Đối chiếu:** `DVP_Database_Schema_v1.1.sql`
> **[ĐÃ CHỐT]** như quy ước các file trước — không còn điểm mở. Modal này **không có JS wiring** trong mockup, toàn bộ hành vi dưới đây là quyết định cuối cùng đã chốt với Thảo.

## 0. Metadata
| | |
|---|---|
| Route | Modal, mở từ nút "+" trên cây điều hướng hoặc từ Dashboard, không có route riêng |
| Bảng DB | `core.voyage`, `core.vessel`, `security.app_user`, `catalog.lookup_value` |
| `module_code` | `voyage`, action `create` |
| Ưu tiên | Cao |

## 1. Mục đích & phạm vi
User story: "Là điều phối viên, tôi muốn khởi tạo 1 chuyến đi mới cho 1 tàu, để bắt đầu quản lý hồ sơ tài liệu của chuyến đó."
Không thuộc phạm vi: thêm/upload chứng từ (dù ribbon có nút "Thêm mới"/"Tải lên" hiện mờ nền `dim-bg` phía sau modal — đây là **UI thừa kế từ Screen 1**, không phải chức năng của modal này, nên **bỏ** khi code thật, không tái tạo).

## 2. Data contract
| Field mockup | Cột DB | Ghi chú |
|---|---|---|
| Mã số chuyến (readonly, "Tự sinh khi lưu") | `core.voyage.voyage_no` **(mới, v1.2 — BIGINT tự sinh qua sequence)** | Hiển thị dạng "CV-000123" (format ở tầng UI, DB chỉ lưu số thô) |
| Ký hiệu chuyến | `voyage_code` | vd "VTCO09-0526" |
| Mã hợp đồng, Ngày hợp đồng | `contract_code`, `contract_date` | |
| Tên tàu (select) | `vessel_id` | |
| Mã hiệu (readonly, tự điền theo tàu) | `vessel.code` | |
| Phương thức khai thác (select) | `core.voyage.operation_type` **(đã chuyển từ vessel sang voyage ở schema v1.2)** | **[ĐÃ CHỐT]** 1 tàu có thể đổi phương thức khai thác giữa các chuyến khác nhau — field này giờ bắt buộc nhập khi tạo voyage (`NOT NULL`), không còn suy ra từ vessel |
| Mã khai thác (select) | `operation_code` | |
| Ngày bắt đầu/kết thúc | `start_date`, `end_date` | |
| Nhân viên khai thác (select) | `operator_user_id` | |
| Bộ phận khai thác (select) | `department_lookup_value_id` | category `department` |
| Mô tả chuyến (textarea) | `description` | |

**[BỔ SUNG]** Các field mới thêm ở schema v1.2 phục vụ trang bìa in ấn (Screen 3) — `operating_unit`, `pol_lookup_value_id`/`pod_lookup_value_id`, `checked_by`/`approved_by`, và bảng `voyage_cargo` — **KHÔNG bắt buộc nhập ngay lúc khởi tạo** (mockup Screen 4 không có các field này). Đề xuất: để trống lúc tạo, cho phép bổ sung sau trong 1 tab "Thông tin bổ sung" ở Document Detail hoặc 1 form riêng, vì thời điểm khởi tạo chuyến thường CHƯA biết đủ thông tin hàng hoá/người duyệt.

### API cần tạo mới
| Method | Route | Ghi chú |
|---|---|---|
| POST | `/api/voyages` | Tạo voyage; **[ĐÃ CHỐT]** tự động tạo sẵn `docs.document` cho TẤT CẢ `document_type` đang active (mandatory và không) — đã code sẵn ở schema v1.2 qua trigger `trg_seed_documents_on_voyage_insert`, backend KHÔNG cần tự làm việc này, chỉ cần INSERT vào `core.voyage` là DB tự lo phần còn lại (kể cả tự tính `sla_due_at` theo `default_sla_hours`) |

## 3. Phân quyền
Vào được modal + nút "Lưu" hoạt động → `create` @ module `voyage`. Không có phân quyền cấp field (khác Screen 2).

## 4. State machine
`idle` (form trống) → `saving` (đang gọi API, disable Lưu) → `success` (đóng modal, điều hướng sang Screen 1 của voyage vừa tạo) hoặc `error` (giữ modal, hiện lỗi field cụ thể, vd trùng `voyage_code`).

## 5. Bảng hành vi tương tác
| # | Trigger | Xử lý | Kết quả |
|---|---|---|---|
| 1 | Đổi "Tên tàu" | Tự điền "Mã hiệu" (readonly) theo `vessel.code` tương ứng | Field cập nhật |
| 2 | Click "Lưu" | Validate → POST `/api/voyages` | Đóng modal, điều hướng sang danh mục chứng từ của voyage mới, toast xác nhận |
| 3 | Click "Huỷ" | **[ĐÃ CHỐT]** reset toàn bộ field về trống, giữ modal mở | — |
| 4 | Click "Thoát" | **[ĐÃ CHỐT]** đóng hẳn modal, quay về màn trước (khác "Huỷ" — không reset, chỉ đóng) | — |
| 5 | Click icon "x" trên modal-head | Giống "Thoát", confirm nếu đã nhập dữ liệu | — |

## 6. Validate
| Field | Ràng buộc |
|---|---|
| `voyage_code` | Bắt buộc, unique trong `vessel_id` (khớp `uk_voyage_vessel_code`) |
| `vessel_id` | Bắt buộc |
| `start_date`/`end_date` | Nếu nhập cả 2, `end_date >= start_date` (khớp CHECK constraint) |

## 7. Edge case
- Chọn tàu đã có chuyến trùng `voyage_code` → lỗi rõ ràng ngay khi blur field (validate sớm, không đợi submit).

## 8. Component mapping
`<Modal>`, `<FormGrid>` 4 cột giống mockup (`126px 1fr 96px 1fr`).

## 9. DoD
- [ ] Field "Phương thức khai thác" đã quyết định vị trí đúng (vessel hay voyage) trước khi code
- [ ] Voyage tạo xong tự động có danh mục chứng từ theo quyết định ở mục 2

## Quyết định cuối cùng (đã chốt với Thảo — không còn điểm mở)
1. "Phương thức khai thác" chuyển xuống `core.voyage` (schema v1.2) — 1 tàu đổi được phương thức giữa các chuyến
2. Tự động tạo `docs.document` cho toàn bộ document_type active khi khởi tạo voyage — đã có trigger DB, backend không cần tự làm
3. "Huỷ" = reset field giữ modal mở; "Thoát" = đóng hẳn modal
4. Có mã số chuyến dễ đọc — `core.voyage.voyage_no` (sequence), hiển thị dạng "CV-000123"
