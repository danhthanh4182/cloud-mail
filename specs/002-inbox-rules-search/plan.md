# Implementation Plan — Quy tắc thư đến và tìm kiếm nâng cao

**Branch** `002-inbox-rules-search` · **Date** 2026-12-03 · **Spec** [spec.md](spec.md)
**Base** `b61cd58d2f14b12ab89a7522dc7a510dac6f02a6` trên `main`

## Summary

Bổ sung quy tắc theo hộp thư vào Worker và giao diện admin. Dùng chung biểu diễn nhãn, parser tìm kiếm và API danh sách để Web và Android có cùng hợp đồng. Hành vi tham khảo từ tài liệu công khai. Mã viết độc lập theo giấy phép Cloud Mail.

## Technical Context

| Mục | Thiết kế |
|---|---|
| Ngôn ngữ và nền tảng | JavaScript, Hono, Drizzle, Cloudflare Workers/D1, Vue 3 |
| Điểm vào nhận thư ngoài | `mail-worker/src/email/email.js` |
| Điểm vào nhận nội bộ | `HandleOnSiteEmail` và `forwardOnSiteEmail` trong `mail-worker/src/service/email-service.js` |
| Tìm kiếm | `emailService.list`, `emailListFilters`, `mail-vue/src/components/email-search/` và store inbox |
| Quản trị | Hono admin middleware hiện tại, UI dưới system settings |
| Kiểm thử | Vitest unit, Vitest Worker/D1, Vue build, staging và Android Preview |
| Giới hạn | 20 quy tắc/hộp thư, 12 toán tử/chuỗi tìm, 512 ký tự truy vấn, tối đa 50 kết quả/trang theo API hiện tại |

## Constitution Check

- [x] API và migration bổ sung, bảo toàn luồng Web/Telegram và client cũ.
- [x] Thiết kế độc lập, không nhập mã Mailflare.
- [x] Bảo vệ dữ liệu mail và OTP, dùng fixture tổng hợp.
- [x] Phân quyền ở Worker, mã lỗi và nghiệm thu theo hợp đồng.
- [x] Android còn ở nhánh Preview. Chỉ đánh giá tương thích API trong đợt này.
- [ ] Xác nhận kết quả migration, performance, kiểm thử thiết bị và staging sau khi triển khai mã.

## Project Structure

```text
specs/002-inbox-rules-search/
  spec.md
  plan.md
  research.md
  data-model.md
  quickstart.md
  tasks.md
  contracts/README.md
  checklists/requirements.md
docs/adr/
  002-01-native-inbox-rules.md
  002-02-additive-inbox-search.md
mail-worker/src/
  init/                    # Migration theo chuỗi init hiện có
  email/, service/         # Quy tắc thuần, áp dụng khi nhận và truy vấn inbox
  api/, security/          # API admin và kiểm soát truy cập
mail-vue/src/
  views/sys-setting/       # Màn cấu hình quy tắc
  components/email-search/ # Bộ lọc và phản hồi lỗi
```

## Phase 0 — Research

Xác định cả hai đường nhận mail, trạng thái lưu hiện tại, hành vi OTP và cơ chế phân quyền. Ghi quyết định và giả định kiểm chứng ở [research.md](research.md).

## Phase 1 — Design and Contracts

Chốt lưu ruleset theo phiên bản, nhãn nullable lưu cùng thư, quy tắc đầu tiên thắng, và giữ API cũ qua tham số bổ sung. Dùng [mô hình](data-model.md), [hợp đồng](contracts/README.md), [ADR quy tắc](../../docs/adr/002-01-native-inbox-rules.md) và [ADR tìm kiếm](../../docs/adr/002-02-additive-inbox-search.md) làm đầu vào implement.

## Phase 2 — Implementation and Release Evidence

1. Thêm migration idempotent, bảng ruleset và cột nhãn. Kiểm thử với DB mới và DB từ base revision.
2. Hoàn thành US1 từ API admin đến cả hai đường nhận. Gắn quyết định thông báo vào lượt nhận sau khi kiểm tra OTP và điều kiện Telegram hiện hữu. Với batch nội bộ, tải ruleset theo nhóm hộp thư.
3. Hoàn thành US2, tái dùng phạm vi ownership cho list và count. Giữ ý nghĩa của cursor/latest. Đo trước khi bổ sung index hoặc FTS.
4. Hoàn thành US3, nối nhãn vào UI và lọc bằng cùng parser. Hoàn thiện kiểm thử hồi quy Web, Telegram, Android API.
5. Deploy staging bằng bản sao dữ liệu tổng hợp. Kiểm tra tắt tính năng và rollback Worker giữ dữ liệu. Production là bước phát hành riêng.

### Rollout và rollback

Chạy migration rồi kiểm tra số lượng thư và dữ liệu đính kèm. Bật quy tắc ở môi trường staging, sau đó theo dõi lỗi đọc cấu hình, trạng thái lưu thư và chỉ số tìm kiếm. Dùng cấu hình môi trường để dừng cả đọc cấu hình lẫn áp dụng quy tắc khi cần. Khi rollback mã Worker, giữ bảng/cột bổ sung và dữ liệu nhãn. Cấu hình giao diện admin hướng dẫn rõ trạng thái bật/tắt của Worker.

### Complexity Tracking

| Quyết định | Lý do |
|---|---|
| Hai đường nhận dùng cùng hàm đánh giá | Thư ngoài và thư nội bộ có điểm vào khác nhau |
| Ghi ruleset theo phiên bản | Tránh ghi đè thay đổi khi hai admin thao tác đồng thời |
| Dùng dữ liệu đính kèm đã có | Phân biệt tệp rời và ảnh nhúng cho cả thư lịch sử |
