# Feature Specification — Quy tắc thư đến và tìm kiếm nâng cao

**Feature Branch** `002-inbox-rules-search`
**Created** 2026-12-03
**Status** Draft · chờ duyệt thiết kế
**Input** Tự triển khai các tính năng đã chọn từ mô tả công khai của Mailflare trong Cloud Mail.

## User Scenarios & Testing

### US1 · P1 — Quản trị viên tự động phân loại thư đến

Quản trị viên tạo quy tắc cho một hộp thư cụ thể. Ví dụ, thư có tiêu đề chứa “hóa đơn” nhận nhãn “Hóa đơn” và có thể được lưu mà không báo Telegram.

**Independent test** Tạo và bật quy tắc cho một hộp thư thử nghiệm, sau đó nhận thư khớp và thư không khớp.

1. **Given** hộp thư đang bật Telegram và quy tắc khớp tiêu đề, **When** thư đến, **Then** thư vào inbox, có nhãn và ứng dụng chỉ bỏ thông báo Telegram nếu quy tắc yêu cầu.
2. **Given** hai quy tắc cùng khớp, **When** thư đến, **Then** chỉ hành động của quy tắc đứng trước được áp dụng.
3. **Given** quy tắc bị tắt, không khớp hoặc cấu hình tải lỗi, **When** nhận thư, **Then** luồng xử lý mặc định vẫn chạy.
4. **Given** thư chứa OTP đã được luồng hiện tại nhận diện, **When** quy tắc yêu cầu tắt Telegram, **Then** quy tắc không chặn thông báo nếu cấu hình Telegram hiện tại cho phép gửi.
5. **Given** tài khoản thường, **When** gọi API cấu hình quy tắc, **Then** yêu cầu bị từ chối.

### US2 · P1 — Người dùng kết hợp điều kiện tìm thư

Người dùng tìm thư theo địa chỉ gửi/nhận, tiêu đề, tệp đính kèm và ngày trong hộp thư họ đã có quyền xem.

**Independent test** Mở webmail và tìm trong một tập thư có dữ liệu đối chứng ở hai tài khoản.

1. **Given** các thư của hai tài khoản, **When** tìm `from:billing@example.test subject:"hóa đơn" has:attachment`, **Then** chỉ thư trong phạm vi truy cập khớp cả ba điều kiện xuất hiện.
2. **Given** thư có ảnh nhúng và thư có tệp rời, **When** tìm `has:attachment`, **Then** chỉ thư có tệp rời khớp.
3. **Given** nhiều trang kết quả, **When** chuyển trang hoặc đổi bộ lọc, **Then** kết quả và tổng số thư dùng cùng điều kiện, đổi bộ lọc quay về trang đầu.
4. **Given** truy vấn sai cú pháp, **When** gửi tìm kiếm, **Then** giao diện báo lỗi và giữ nguyên nội dung người dùng nhập. API trả lỗi có thể nhận diện.
5. **Given** client cũ hoặc Android Preview đang dùng API hiện tại, **When** gửi yêu cầu cũ, **Then** bộ lọc, phân trang và dữ liệu phản hồi hiện có tiếp tục hoạt động.

### US3 · P2 — Người dùng lọc thư đã phân loại

**Independent test** Nhận hai thư có nhãn khác nhau và một thư không nhãn, sau đó lọc theo một nhãn trên web.

1. **Given** thư đã được gắn nhãn, **When** mở inbox hoặc chi tiết thư, **Then** người dùng thấy nhãn trên thư thuộc quyền truy cập.
2. **Given** một quy tắc đã gắn nhãn cho thư cũ, **When** sửa hoặc xóa quy tắc, **Then** nhãn đã lưu vẫn hiển thị trên thư đó.

### Edge Cases

- Địa chỉ nhận có dấu cộng, người gửi hoặc tiêu đề trống, thứ tự quy tắc trùng và thư nội bộ có nhiều người nhận.
- Hai admin cùng sửa cấu hình. Mail đã ở trạng thái đang ghi khi phát hành hoặc rollback.
- Ngày nhuận, mốc đổi ngày theo múi giờ và ký tự SQL LIKE `%`, `_`, `\`.
- Dữ liệu trước migration, hộp thư đã xóa, ảnh CID, tệp thiếu, thư do tài khoản khác sở hữu.

## Requirements

- **FR-001** Admin có thể xem, tạo, sửa, bật, tắt, xóa và đổi thứ tự quy tắc cho từng hộp thư đang hoạt động.
- **FR-002** Mỗi quy tắc có ít nhất một điều kiện. Địa chỉ người gửi và người nhận so khớp chính xác, tiêu đề so khớp chuỗi con. Tất cả điều kiện phải khớp. Quy tắc bật đầu tiên thắng.
- **FR-003** Một quy tắc có thể gắn một nhãn, tắt Telegram hoặc làm cả hai. Thư vẫn được lưu. OTP đã nhận diện được miễn hành động tắt Telegram. Các điều kiện gửi Telegram hiện có vẫn được áp dụng.
- **FR-004** Áp dụng theo từng người nhận cho thư qua Cloudflare Email và bản nhận thư nội bộ. Giữ kiểm tra quyền, blacklist, trạng thái hộp thư và xử lý địa chỉ không có chủ hiện hành.
- **FR-005** Danh sách thư hỗ trợ tìm kiếm nhiều điều kiện theo [hợp đồng](contracts/README.md), giữ phạm vi xác thực, bộ lọc và thứ tự phân trang hiện tại.
- **FR-006** Nhãn được trả dưới dạng trường tùy chọn, hiển thị trên web và tìm được bằng `label:`. Không chạy quy tắc ngược trên email lịch sử.
- **FR-007** Cấu hình có phiên bản để phát hiện ghi đè đồng thời. Lỗi đọc cấu hình phục hồi về xử lý mặc định và có chỉ dấu vận hành đã loại dữ liệu nhạy cảm.
- **FR-008** Khi triển khai mã mới, hệ thống mặc định chưa bật quy tắc. Lưu trữ bổ sung có thể khởi tạo lại an toàn và giữ được dữ liệu sau khi tắt tính năng.

### Key Entities

- **Ruleset** — danh sách quy tắc có thứ tự, khóa theo hộp thư, có phiên bản.
- **Labeled message** — nhãn đã lưu của một bản nhận thư.
- **Search query** — điều kiện hợp lệ trên một danh sách thư đã được phân quyền.

## Success Criteria

- **SC-001** Toàn bộ ca trong US1–US3 đạt ở staging bằng thư tổng hợp, gồm cả thư ngoài, thư nội bộ, OTP và ảnh nhúng.
- **SC-002** 0 kết quả hoặc nhãn rò sang tài khoản khác trong kiểm thử phân quyền. Mọi yêu cầu cấu hình từ user thường bị từ chối.
- **SC-003** Luồng nhận thư không cấu hình quy tắc và API tìm kiếm cũ vượt qua bộ regression.
- **SC-004** Trên staging với 10.000 thư tổng hợp trong một hộp thư, p95 của truy vấn đại diện ≤ 500 ms qua 100 lượt warm. Báo cả dữ liệu và cách đo.
- **SC-005** Kiểm tra Android Preview bằng API cũ và kiểm tra payload mở rộng qua hợp đồng. UI tìm nâng cao trên Android cần phát hành theo nhánh Android riêng.

## Scope

Đợt này gồm quản trị quy tắc, nhãn trên inbox và tìm kiếm nâng cao. Hộp thư dùng chung, thư mục tùy chỉnh, từ chối/chuyển tiếp do quy tắc mới, nhập/xuất, audit log đầy đủ, Calendar, Booking, Drive và UI Android là các hạng mục riêng.
