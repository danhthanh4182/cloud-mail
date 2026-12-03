# ADR 002-02 — Mở rộng truy vấn inbox

**Status** Proposed
**Date** 2026-12-03
**Spec** [002-inbox-rules-search](../../specs/002-inbox-rules-search/spec.md)

## Context

Webmail và Android Preview có client dùng API danh sách hiện tại. Tìm nâng cao phải giữ cùng phạm vi quyền, count và phân trang của một hộp thư.

## Decision

Thêm tham số `q` vào API hiện tại. Worker kiểm cú pháp, bind giá trị và áp dụng thêm điều kiện vào list/count. Truy vấn dữ liệu tệp rời bằng EXISTS. Dùng phân trang hiện tại và giữ latest theo chức năng đồng bộ. Đo với dữ liệu staging trước khi quyết định FTS hoặc index bổ sung. Khả năng tìm nâng cao mới có thể được dùng qua hợp đồng khi Android cập nhật UI.

## Alternatives considered

API tìm kiếm riêng sẽ phải duy trì song song bộ lọc và quyền. FTS ngay từ đầu cần thêm migration và đồng bộ chỉ mục trong mỗi đường ghi, trong khi truy vấn đợt đầu chủ yếu theo metadata.

## Consequences

Client cũ tiếp tục dùng cùng endpoint. Chất lượng truy vấn với kiểu chữ Unicode và số lượng kết quả lớn cần được đo. UI phải hiển thị cú pháp hỗ trợ và lỗi API rõ ràng.
