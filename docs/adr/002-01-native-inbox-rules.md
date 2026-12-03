# ADR 002-01 — Áp dụng quy tắc trong Cloud Mail Worker

**Status** Proposed
**Date** 2026-12-03
**Spec** [002-inbox-rules-search](../../specs/002-inbox-rules-search/spec.md)

## Context

Cloud Mail có hai đường nhận thư và luồng Telegram/OTP đang dùng. Người quản trị cần phân loại thư theo từng hộp thư với thay đổi nhỏ trên đường nhận. Mã của fork đang theo MIT.

## Decision

Tự viết evaluator từ mô tả chức năng. Cả đường nhận qua Cloudflare và đường nhận nội bộ dùng evaluator. Sau kiểm tra chính sách hiện có, chọn rule bật đầu tiên khớp đủ điều kiện, lưu nhãn cùng bản nhận và áp dụng mute ở bước Telegram. Đã nhận diện OTP thì vẫn xét điều kiện Telegram ban đầu. Lưu ruleset trong D1 theo revision. Flag Worker mặc định tắt. Lỗi đọc ruleset quay về xử lý mặc định và tạo chỉ dấu vận hành đã loại dữ liệu nhạy cảm.

## Alternatives considered

Triển khai thêm dịch vụ định tuyến sẽ phải đồng bộ quyền hộp thư và kết quả OTP. Dùng mỗi rule một dòng giúp truy vấn chi tiết hơn, nhưng thao tác reorder cần thêm cơ chế ghi đồng bộ. Một ruleset nhỏ theo revision phù hợp với quy mô MVP.

## Consequences

Thêm dữ liệu và một lần tải ruleset có giới hạn khi tính năng bật. Thư nội bộ nhiều người nhận cần gom tải cấu hình. Nhãn không thay đổi khi rule bị xóa. Rollback giữ bảng/cột và dữ liệu.
