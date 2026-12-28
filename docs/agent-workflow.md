# Quy trình làm việc với agent

Áp dụng cho mọi AI agent (Antigravity, Cursor, Gemini CLI, Codex...). Nội dung này cũng phải được tóm tắt trong `AGENTS.md` (mục "Workflow") và trỏ về file này.

## 1. Quy tắc bắt buộc

1. **Spec-first.** Không viết code cho bất kỳ thư mục nào trong `docs/features/**` trừ khi owner nói rõ "implement O<n>" (ví dụ "implement O2"). Nếu chưa nói thì chỉ được đọc, hỏi, và sửa tài liệu.
2. **Đầu mỗi phiên**, chạy `git fetch --all && git status -sb` và báo kết quả. Sau đó đọc theo thứ tự: `AGENTS.md`, `docs/product-vision.md`, thư mục tính năng liên quan, và đúng một ticket đang làm.
3. **Một ticket một phiên.** Commit nhỏ, thông điệp rõ. Làm trên `develop` (hoặc nhánh ngắn hạn merge vào `develop`). Không bao giờ push thẳng lên `main`. Việc merge vào `main` là của owner.
4. **Không bịa API của Shopify.** Mọi trường, truy vấn, topic webhook đều phải đối chiếu với shopify.dev (hoặc Shopify Dev MCP nếu có). Mục nào trong spec ghi **VERIFY** thì phải kiểm tra trước, rồi ghi kết quả vào `docs/features/<tên>/verified.md` (ngày, nguồn URL, kết quả, ví dụ lệnh đã chạy trên dev store). Nếu tài liệu Shopify mâu thuẫn với spec: dừng lại, ghi câu hỏi vào `docs/open-questions.md`, hỏi owner.
5. **Hỏi owner trước khi**: thêm scope, thêm dependency, đổi schema ngoài spec, xóa dữ liệu, hoặc đổi hành vi đã được duyệt trong `logic.md` hoặc `ui.md`.
6. **Quy tắc bảo mật và tuân thủ** (không ngoại lệ): scope tối thiểu (`read_products`), GraphQL Admin API (không REST), không bí mật trong repo, không lưu dữ liệu cá nhân của khách, webhook xác thực HMAC và trả 2xx nhanh, mọi bảng mới có `shop_id` và cascade từ `Shop`. Bảng nào lưu dữ liệu nhận dạng khách hàng thì phải xử lý `customers/data_request` và `customers/redact` trong cùng PR.
7. **UI**: Polaris web components trong admin, microcopy tiếng Anh lấy từ ngân hàng trong `ui.md`, đủ bốn trạng thái (đang tải, trống, lỗi, thành công).
8. **Giữ tài liệu đồng bộ.** Đổi hành vi thì sửa `logic.md` hoặc `ui.md` trong cùng PR và ghi chú trong PR.

## 2. Báo cáo cuối mỗi ticket (bắt buộc đúng định dạng)

```
Ticket: O<n>
Đã đổi: <danh sách file>
Lệnh đã chạy (dán phần cuối output thật, không tóm tắt):
  git status -sb
  pnpm run lint
  pnpm run typecheck
  pnpm test            (gồm cả test cần database)
  pnpm run build
Chưa làm / không chạy được (và vì sao, ví dụ Docker tắt):
Các mục VERIFY đã kiểm tra (trỏ tới verified.md):
Câu hỏi mở:
```

Không được ghi "pass" nếu chưa chạy. Nếu không chạy được một lệnh thì phải nói rõ.

## 3. Cổng nghiệm thu của owner (owner tự chạy, không tin báo cáo)

1. `git fetch --all && git status -sb` khớp với `origin/develop`.
2. Bật Docker, `docker compose up -d`, `pnpm test` đủ tất cả file.
3. Mở app trên dev store, thử như một merchant (bấm giờ, không đọc hướng dẫn).
4. CI xanh trên PR sang `main`. Sau merge, mỗi commit chỉ có một dòng deploy trên Render (trigger: Deploy Hook).

## 4. Tiết kiệm token

- Chỉ đọc file liên quan, không dán cả repo. Giữ file dưới khoảng 300 dòng.
- Viết test trước hoặc cùng lúc, chạy lint, typecheck, test cục bộ thay vì hỏi lại.
- Khi sửa, xin diff thay vì viết lại cả file.
- Cuối phiên, cập nhật `docs/status.md` (đang làm, xong, bị chặn, bước kế) rồi commit, kể cả khi dở.
