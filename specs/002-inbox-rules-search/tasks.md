# Tasks — Quy tắc và tìm kiếm

Định dạng `[ID] [P?] [Story?]`. `[P]` có thể làm song song sau khi hoàn tất phụ thuộc chung. Các việc dưới đây thuộc đợt triển khai sau thiết kế.

## Phase 1 — Setup

- [ ] T001 Xác nhận `main` và kiểm baseline bằng test Worker, D1 và build Vue trong `mail-worker/` và `mail-vue/`.
- [ ] T002 [P] Tạo fixture hai user, thư lịch sử, OTP và ảnh nhúng trong `mail-worker/test/`.

## Phase 2 — Foundational

- [ ] T003 Tạo migration có thể chạy lại trong `mail-worker/src/init/init.js` và cập nhật entity trong `mail-worker/src/entity/`. Kiểm cả DB mới và DB có lịch sử.
- [ ] T004 [P] Xác định middleware admin và test quyền, lỗi, format phản hồi trong `mail-worker/src/security/` và `mail-worker/test/`.

## Phase 3 — US1 (P1) Quy tắc thư đến

- [ ] T005 [US1] Kiểm thử validator/evaluator cho ruleset, thứ tự, OTP, địa chỉ có tag và lỗi tải config trong `mail-worker/test/`.
- [ ] T006 [US1] Thêm evaluator, repository, GET/PUT kiểm revision và cờ runtime trong `mail-worker/src/service/` và `mail-worker/src/api/`.
- [ ] T007 [US1] Tích hợp ghi nhãn và quyết định Telegram tại `email/email.js` và `service/email-service.js`. Kiểm thử cả thư nội bộ nhiều người nhận, quyền và side effect cũ.
- [ ] T008 [US1] Tạo tab quản trị và xử lý conflict revision trong `mail-vue/src/views/sys-setting/`.
- [ ] T009 [US1] Chạy độc lập US1. Thu log đã loại dữ liệu nhạy cảm và kết quả hai cập nhật đồng thời.

## Phase 4 — US2 (P1) Tìm kiếm

- [ ] T010 [P] [US2] Viết test parser, ngày, escape LIKE, attachment và ownership tại `mail-worker/test/`.
- [ ] T011 [US2] Thêm parser và gắn bộ lọc vào list/count trong `mail-worker/src/service/email-service.js` và `mail-worker/src/api/email-api.js`.
- [ ] T012 [US2] Bổ sung chế độ tìm nâng cao trong `mail-vue/src/components/email-search/`. Cập nhật request/store, xử lý lỗi và reset phân trang.
- [ ] T013 [US2] Kiểm hợp đồng client cũ/Android Preview và benchmark SC-004. Chỉnh index nếu cần và ghi kế hoạch truy vấn trong kết quả kiểm thử.

## Phase 5 — US3 (P2) Nhãn

- [ ] T014 [US3] Trả nhãn bổ sung trong projection danh sách và payload thư đầy đủ, thêm `label:` vào parser/query và kiểm phạm vi quyền.
- [ ] T015 [US3] Hiện nhãn trên danh sách/chi tiết Web và hỗ trợ nhấn nhãn để lọc, tại `mail-vue/src/views/email/` và component inbox hiện tại.
- [ ] T016 [US3] Kiểm lịch sử giữ nhãn khi ruleset đổi hoặc bị xóa, trên Worker/D1 và Web.

## Phase 6 — Polish và nghiệm thu

- [ ] T017 Chạy [quickstart](quickstart.md) trên staging, xác minh flag và rollback trên bản sao dùng fixture, ghi kết quả từng SC.
- [ ] T018 Cập nhật tài liệu dùng tính năng, tương thích Android, thông số staging và lỗi đã biết trong `docs/`.

## Dependencies & Execution Order

T001–T002 → T003–T004. T005 → T006 → T007 → T008 → T009. Sau nền tảng, T010 → T011 → T012 → T013 có thể làm cùng US1. Đồng bộ phần chỉnh chung `email-service.js` theo thứ tự T007 rồi T011. US3 cần phần lưu nhãn của US1 và parser của US2. T017–T018 chạy sau ba câu chuyện.

MVP kiểm được sau US1–US2. Hoàn thành bản phát hành này sau khi US3 và các tiêu chí SC có bằng chứng.
