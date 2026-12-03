# Data Model

## Inbox ruleset

Bảng đề xuất `inbox_ruleset`, mỗi hộp thư tối đa một dòng. `account_id` trỏ đến khóa hiện hữu của Cloud Mail. Service admin kiểm tra hộp thư đang hoạt động trước khi ghi.

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `account_id` | INTEGER | Primary key, định danh hộp thư |
| `revision` | INTEGER | Bắt đầu từ 1 sau lần ghi đầu. Giá trị 0 nghĩa là chưa tồn tại |
| `rules_json` | TEXT | Mảng có thứ tự, tối đa 20 mục, ghi sau khi validate |
| `updated_at` | TEXT | Timestamp UTC |

Một mục gồm ID ổn định, tên, enabled, điều kiện và hành động. Thứ tự chính là vị trí trong mảng. DELETE một quy tắc qua thay thế ruleset, tránh trạng thái thứ tự trung gian. DML phải kiểm tra revision trong cùng câu lệnh. Hai thao tác tạo lần đầu đồng thời chỉ cho phép một thao tác thành công.

## Email

- Thêm `rule_label TEXT NULL` vào `email`. Đây là ảnh chụp kết quả phân loại, tối đa 40 ký tự.
- Giá trị NULL áp dụng cho dữ liệu cũ, thư gửi, thư không khớp, thư không có hộp thư và quy tắc chỉ tắt Telegram.
- Lưu nhãn cùng lúc tạo bản nhận để tránh thư đã nhận nhưng thiếu nhãn sau khi tiến trình dừng. Kết quả tắt Telegram chỉ dùng tại lượt xử lý hiện hành, không kích hoạt gửi lại từ cron hoàn tất mail lưu dở.
- Truy vấn luôn giữ điều kiện `email.user_id`, phạm vi hộp thư, loại thư và trạng thái xóa hiện hữu. Lọc attachment dùng chỉ mục `(email_id, type)` có sẵn nếu kế hoạch truy vấn xác nhận.
- Đổi tên/xóa quy tắc chỉ ảnh hưởng thư đến sau. Rollback Worker giữ cột và bảng đã tạo. Không backfill.

## Query

Parser tạo danh sách có kiểu cho toán tử, giá trị và biên ngày UTC. Query builder tạo mệnh đề bind tham số và escape ký tự LIKE. Quy tắc sắp thứ tự và số trang kế thừa API danh sách.
