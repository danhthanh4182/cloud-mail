# Quickstart — Nghiệm thu ở local và staging

## Chuẩn bị

Dùng checkout feature branch và môi trường D1/R2/Telegram thử nghiệm. Tạo hai tài khoản với mỗi tài khoản một hộp thư, một admin và bot thử nghiệm. Dữ liệu thư và OTP đều tổng hợp.

```sh
pnpm --dir mail-worker install --frozen-lockfile
pnpm --dir mail-vue install --frozen-lockfile
pnpm --dir mail-worker test
pnpm --dir mail-worker test:worker
pnpm --dir mail-vue build
```

Chạy quy trình init hiện hữu hai lần trên DB mới và DB tạo bằng base revision. Ghi lại số thư, số attachment và lịch sử migration. Worker staging phải có bản Vue đã build và route staging riêng.

## Kịch bản

| Mã | Thao tác | Kết quả |
|---|---|---|
| QA-01 | Bật hai rule khớp, nhận thư ngoài và thư nội bộ nhiều người nhận | Rule đầu thắng, mỗi người nhận được đánh giá riêng |
| QA-02 | So sánh thư thường và thư có OTP, bật/tắt flag, mô phỏng lỗi đọc rule | Mute chỉ tác động Telegram khi được phép. Luồng lưu, forward khác và webhook tiếp tục theo cấu hình hiện tại |
| QA-03 | Hai admin ghi cùng revision, user thường gọi GET/PUT | Một lượt ghi conflict. User thường bị chặn |
| QA-04 | Tìm nhiều điều kiện, qua hai trang, đổi lọc, nhập điều kiện lỗi | Kết quả, total, cursor và lỗi đúng hợp đồng |
| QA-05 | Tìm trong fixture hai owner với ảnh CID và tệp rời | Không rò dữ liệu. Chỉ tệp rời thỏa toán tử |
| QA-06 | Lọc ngày theo UTC và Asia/Ho_Chi_Minh, có ngày nhuận và ký tự LIKE | Biên ngày và chuỗi literal đúng hợp đồng |
| QA-07 | Đổi tên/xóa rule rồi mở thư cũ, lọc theo nhãn | Nhãn đã lưu vẫn dùng được |
| QA-08 | Chạy Android Preview với API cũ, gọi API mới bằng client contract test | Luồng app hiện hành vẫn chạy. Android UI nâng cao duyệt ở nhánh riêng |
| QA-09 | Đo 100 requests warm trên staging với 10.000 thư tổng hợp | Ghi p50/p95, phiên bản Worker, vùng, mẫu query và số kết quả |
| QA-10 | Tắt flag và rollback Worker trên staging | Mail vẫn nhận được, nhãn đã ghi và ruleset còn trong D1 |

Ghi kèm commit, lệnh, thời điểm, môi trường và bằng chứng cho từng ca. Trạng thái hiện tại là thiết kế. Các ca runtime chờ triển khai.
