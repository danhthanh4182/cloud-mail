# API Contracts — Đề xuất

Đường dẫn bên dưới là URL bên ngoài Worker. Giữ cơ chế xác thực và response envelope Cloud Mail đang dùng. Với API mới hoặc nhánh `q`, response lỗi có HTTP status tương ứng và `{code, message, errorKey}`. Cơ chế lỗi của request cũ vẫn theo hợp đồng hiện tại.

## Admin ruleset

| Method | Path | Kết quả |
|---|---|---|
| GET | `/api/inbox-rules?accountId=42` | `{accountId, revision, rules, active}` trong `data` |
| PUT | `/api/inbox-rules?accountId=42` | Thay toàn bộ danh sách theo thứ tự mảng và trả cùng cấu trúc với revision mới |

Chỉ admin hiện hữu được truy cập. GET hộp thư hợp lệ chưa cấu hình trả revision 0 và mảng rỗng. `active` cho biết Worker có đang áp dụng quy tắc hay không. PUT cho phép chuẩn bị cấu hình trước khi bật. Ví dụ body:

```json
{
  "revision": 0,
  "rules": [
    {
      "id": "42a18ac5-f5e2-46fc-8ba9-d251c9346f31",
      "name": "Hóa đơn",
      "enabled": true,
      "match": {
        "from": "billing@example.test",
        "subjectContains": "hóa đơn"
      },
      "actions": {
        "label": "Hóa đơn",
        "muteTelegram": true
      }
    }
  ]
}
```

- Tối đa 20 quy tắc. ID UUID duy nhất trong một ruleset. `name` 1–80 ký tự.
- `match` nhận `from`, `to`, `subjectContains`. Cần ít nhất một trường có giá trị. `from` là địa chỉ From đã parse, `to` là địa chỉ nhận thực tế, gồm cả hậu tố `+tag`. So địa chỉ chính xác sau khi trim và chuyển chữ thường. Tiêu đề và mẫu chuẩn hóa NFC và so chuỗi con không phân biệt hoa thường, giữ dấu, tối đa 120 ký tự cho mẫu.
- `actions` cần `label` 1–40 ký tự hoặc `muteTelegram: true` sau khi validate. Khi mute, OTP đã nhận diện vẫn tuân theo điều kiện gửi Telegram hiện có.
- Mã lỗi dự kiến gồm `400 INVALID_RULESET`, `403 ADMIN_REQUIRED`, `404 MAILBOX_NOT_FOUND`, `409 RULESET_REVISION_CONFLICT`. Sau 409, tải lại dữ liệu và giữ bản nhập để admin đối chiếu.

## Tìm thư theo điều kiện

`GET /api/email/list` giữ tham số hiện tại, bổ sung `q` và `tz`. Legacy `searchType/text` không trộn với `q`; Web chuyển về truy vấn cũ khi user thoát chế độ nâng cao. Có thể kết hợp `q` với khoảng ngày legacy bằng AND. Client reset cursor khi query hoặc phạm vi thay đổi.

| Biểu thức | Hành vi |
|---|---|
| `from:billing@example.test`, `to:me@example.test` | Địa chỉ chính xác, không phân biệt hoa thường |
| `subject:"Hóa đơn tháng 12"` | Chuỗi con trong tiêu đề, giữ dấu |
| `label:"Hóa đơn"` | So chính xác với nhãn, giữ dấu |
| `has:attachment` | Có tệp rời loại ATT; ảnh nhúng không thỏa |
| `after:2026-12-01` | Từ đầu ngày địa phương 01/12, bao gồm mốc đầu ngày |
| `before:2026-12-04` | Trước đầu ngày địa phương 04/12, loại mốc đầu ngày |

- Tất cả toán tử nối bằng AND. Cho phép dấu ngoặc kép cho giá trị có khoảng trắng và lặp toán tử. Hỗ trợ escape dấu ngoặc kép và dấu gạch chéo ngược bên trong giá trị có ngoặc kép.
- Các giá trị tiêu đề/nhãn dùng đối chiếu SQLite không phân biệt hoa thường với ASCII. Ký tự có dấu dùng cách viết tương ứng trong dữ liệu. Ký tự LIKE đầu vào là ký tự thường, không phải wildcard. Truy vấn tìm từ tự do tiếp tục dùng API legacy.
- `tz` là tên IANA, mặc định UTC khi `q` dùng ngày. Biên ngày được đổi sang UTC trước khi truy vấn. Kiểm tra ngày thực và múi giờ. Chuỗi rỗng/bỏ trống giữ đường legacy. Toán tử lạ, giá trị rỗng, chuỗi thiếu dấu đóng, ngày sai, quá 512 ký tự hoặc quá 12 toán tử trả `400 INVALID_SEARCH_QUERY`. Kết hợp `q` với `searchType/text` có giá trị trả `400 MIXED_SEARCH_MODES`.
- Response giữ list, total và latest theo hợp đồng hiện có. `ruleLabel` là trường bổ sung nullable trong phần tử danh sách và các payload thư đầy đủ mà UI dùng. Search áp dụng lên list và total. Latest tiếp tục biểu diễn mốc của hộp thư.
