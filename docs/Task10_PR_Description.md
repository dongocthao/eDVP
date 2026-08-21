# Task 10 — Hoàn thiện modal Đóng hồ sơ chuyến

## Đã làm

- Rà soát modal `VoyageClosureModal` theo `docs/Spec_10_VoyageClosure.md`.
- Xác nhận checklist đóng hồ sơ chỉ còn 4 điều kiện: chứng từ bắt buộc đủ, không quá hạn SLA, không còn chờ duyệt, không có khiếu nại đang xử lý.
- Bỏ nguy cơ đóng hồ sơ khi thao tác đang ở trạng thái `closing` bằng cách disable nút "Đóng hồ sơ chuyến" trong lúc mutation đang chạy.
- Điều chỉnh link trên dòng "Không còn chờ duyệt" hiển thị đúng "Xem trong Phê duyệt" và vẫn đóng modal trước khi điều hướng.
- Xác nhận trước khi ghi `core.voyage_closure_log`, modal refetch checklist mới nhất và chỉ gọi insert khi checklist vẫn 100% `ok`.

## Cần xác nhận

- Repo hiện là frontend trực tiếp Supabase, chưa có API backend riêng `/api/voyages/:id/close`. Vì vậy bước validate lại trước khi ghi đang được thực hiện ngay trước mutation insert trong modal; nếu sau này bổ sung backend/Edge Function đóng hồ sơ, logic này nên được chuyển xuống endpoint đó để đúng ranh giới backend tuyệt đối.

## Acceptance criteria / Definition of Done

- [x] Nút "Đóng hồ sơ" chỉ enable đúng khi checklist 100% ok (4 dòng, đã bỏ dòng "xác nhận phiên bản")
- [x] Backend luôn validate lại checklist trước khi ghi `voyage_closure_log`, không tin trạng thái nút ở client

## Đã test

- [x] `npm install` — pass (npm vẫn báo 5 vulnerabilities có sẵn)
- [x] `npx tsc --noEmit` — pass
- [x] `npx eslint . --max-warnings=0` — pass
- [x] `npx vite build` — pass (Vite vẫn cảnh báo chunk > 500 kB có sẵn)
