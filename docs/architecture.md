# Architecture & Compliance Guide: dhd-bowlful

## 1. Compliance Webhooks (Bắt buộc theo chuẩn Shopify App Store)
App triển khai đầy đủ 3 webhooks quyền riêng tư và bảo vệ dữ liệu (GDPR / Privacy Law Compliance):

| Topic | Endpoint | Mục đích | Thời hạn xử lý |
| :--- | :--- | :--- | :--- |
| `customers/data_request` | `/webhooks/customers/data_request` | Cung cấp dữ liệu cá nhân của khách hàng khi được yêu cầu | Trong vòng 30 ngày |
| `customers/redact` | `/webhooks/customers/redact` | Xóa dữ liệu cá nhân của khách hàng | Trong vòng 30 ngày |
| `shop/redact` | `/webhooks/shop/redact` | Xóa toàn bộ dữ liệu cửa hàng sau khi gỡ app 48 giờ | Ngay lập tức |

### Quy tắc xử lý:
- Sử dụng `authenticate.webhook(request)` từ `@shopify/shopify-app-react-router`. Hàm này tự động xác thực chữ ký số HMAC của Shopify; nếu HMAC không hợp lệ sẽ trả về lỗi `401 Unauthorized`.
- Xử lý thành công phải phản hồi HTTP status `200` để Shopify xác nhận webhook đã được tiếp nhận.

## 2. Phân tách môi trường (Environments)
- **Development**:
  - Client ID: `5ab2229262eea4e0d50ebd18895ae421` (`dhd-bowlful-dev`)
  - Config: `shopify.app.dev.toml` / `shopify.app.toml`
  - URL tunnel cập nhật động tự động (`automatically_update_urls_on_dev = true`).
  - Database: Local PostgreSQL qua Docker (`127.0.0.1:5433`).
- **Production**:
  - Client ID: `54646a05142ce854ac02d8529c690a33` (`dhd-bowlful`)
  - Config: `shopify.app.production.toml`
  - URL cố định (`https://dhd-bowlful.onrender.com`).
  - Database: Neon.tech PostgreSQL (dùng `DATABASE_URL` có connection pooler và `DIRECT_URL` cho Prisma Migrate).

## 3. Access Scopes
- Phạm vi tối thiểu cho MVP: `read_products`.
- Lý do: Chỉ đọc thông tin danh mục sản phẩm (catalog) phục vụ tính năng core, không có luồng ghi sản phẩm nào trong MVP.
