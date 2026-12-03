# Research — Quy tắc và tìm kiếm

| Quan sát từ Cloud Mail `main` | Quyết định |
|---|---|
| External Email Worker phân giải người nhận, kiểm quyền, trích OTP, lưu thư/đính kèm rồi gửi thông báo. | Đánh giá quy tắc sau khi phân giải người nhận và có kết quả OTP. Chặn tại đúng nhánh Telegram. |
| Thư nội bộ lưu bản nhận theo từng địa chỉ trong `HandleOnSiteEmail` và gửi thông báo ở `forwardOnSiteEmail`. | Tái dùng bộ đánh giá; truyền quyết định theo từng bản nhận để mail nhiều người nhận không bị áp cùng một quy tắc. |
| Webhook Resend hiện cập nhật trạng thái gửi. | Hai đường nhận thuộc phạm vi là Cloudflare Email và thư nội bộ. |
| `emailService.list` có list, total và latest riêng. Bộ lọc theo user, tài khoản, trạng thái và kiểu thư đã tồn tại. | Thêm bộ lọc giống nhau cho list/total. Giữ latest là mốc của hộp thư theo hợp đồng hiện tại. |
| Bảng attachments đã phân biệt ATT và EMBED. | `has:attachment` dùng EXISTS với loại ATT, email ID và phạm vi owner. |
| DB được khởi tạo qua chuỗi migration ở `init.js`. | Kiểm tra điều kiện schema, chạy lại an toàn; lỗi migration thật phải hiện trong log/CI. |
| Mailflare mô tả tìm mail qua toán tử và rule định tuyến ở mức chức năng. | Chọn tập toán tử nhỏ, điều kiện kết hợp AND và áp dụng quy tắc đầu tiên theo thứ tự. |

## Giả định cần kiểm chứng

- Xác minh dữ liệu lịch sử về loại attachment, lịch địa phương của bộ lọc cũ và quy ước lỗi Hono trước khi nối UI.
- Đo truy vấn với dữ liệu tiếng Việt. Dãy ASCII của so sánh SQLite có thể xử lý khác Unicode. Hợp đồng giữ dấu tiếng Việt, công bố rõ giới hạn so khớp và kiểm thử truy vấn có dấu.
- Xác định ảnh hưởng của thao tác đổi tài khoản, xóa mềm và email lưu dở đối với nhãn và ruleset trước staging.

## Nguồn

- [Mã Cloud Mail tại bản gốc dùng để lập kế hoạch](https://github.com/danhthanh4182/cloud-mail/tree/b61cd58d2f14b12ab89a7522dc7a510dac6f02a6)
- [Mailflare API và cú pháp tìm](https://mailflare.co/docs/api)
- [Mailflare và quy tắc định tuyến](https://mailflare.co/)
- [GitHub Spec Kit quickstart](https://github.github.com/spec-kit/quickstart)
