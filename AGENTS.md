# AGENTS.md

## BẮT BUỘC CHO TẤT CẢ AGENT

> [!IMPORTANT]
> **Đầu mỗi phiên làm việc**, chạy ngay:
>
> ```bash
> git fetch --all && git status -sb
> ```
>
> **ĐỌC KỸ `docs/` TRƯỚC KHI LÀM BẤT KỲ TICKET NÀO:**
>
> 1. `docs/agent-workflow.md`: Quy trình làm việc. Tóm tắt nằm ở mục Workflow bên dưới.
> 2. `docs/product-vision.md`: Product vision v0.2 của **Bowlful – Pet Store Upsell**. Đây là nguồn định hướng sản phẩm. Tính năng đầu tiên là Offers. Không có Scan catalog. Product Group chỉ là bộ chọn sản phẩm bên trong Offer.
> 3. `docs/context-pack.md`: Ngữ cảnh sản phẩm (app cho store thú cưng; KHÔNG PHẢI app bát ăn/combo ăn).
> 4. `docs/system.md`: Đặc tả kỹ thuật, thứ tự làm, scope, dữ liệu.
> 5. `docs/ux.md`: Hướng dẫn thiết kế Polaris và giao diện Storefront.
> 6. Thư mục tính năng liên quan, ví dụ `docs/features/offers/`, và đúng một ticket đang làm.

## Workflow

Chi tiết đầy đủ nằm ở [`docs/agent-workflow.md`](docs/agent-workflow.md).

- Spec-first. Không viết code cho `docs/features/**` trừ khi owner nói rõ `implement O<n>`. Nếu chưa nói thì chỉ đọc, hỏi, và sửa tài liệu.
- Đầu mỗi phiên chạy `git fetch --all && git status -sb`. Sau đó đọc `AGENTS.md`, `docs/product-vision.md`, thư mục tính năng liên quan, và đúng một ticket.
- Một ticket một phiên. Làm trên `develop` hoặc nhánh ngắn hạn merge vào `develop`. Không push thẳng lên `main`.
- Không bịa API Shopify. Mục VERIFY phải kiểm tra trước khi code phần liên quan, rồi ghi vào `docs/features/<tên>/verified.md`. Nếu tài liệu Shopify mâu thuẫn với spec thì dừng, ghi vào `docs/open-questions.md`, và hỏi owner.
- Hỏi owner trước khi thêm scope, thêm dependency, đổi schema ngoài spec, xóa dữ liệu, hoặc đổi hành vi đã duyệt trong `logic.md` hoặc `ui.md`.
- Scope tối thiểu `read_products`, GraphQL Admin API, không bí mật trong repo, không lưu dữ liệu cá nhân của khách, webhook xác thực HMAC và trả 2xx nhanh, bảng mới có `shop_id` và cascade từ `Shop`.
- UI admin dùng Polaris web components, microcopy tiếng Anh từ `ui.md`, đủ bốn trạng thái.
- Đổi hành vi thì sửa `logic.md` hoặc `ui.md` trong cùng thay đổi.
- Báo cáo cuối ticket theo đúng định dạng trong `docs/agent-workflow.md`. Không ghi pass nếu chưa chạy lệnh.
- Cuối phiên cập nhật `docs/status.md`.

## Overview

Dự án Shopify App `dhd-bowlful` xây dựng trên React Router v7, Shopify App React Router SDK, Prisma ORM, và PostgreSQL.

## Architecture & Environments

1. **Development (Local)**:
   - File cấu hình: `shopify.app.dev.toml` (App Name: `dhd-bowlful-dev`, Client ID: `5ab2229262eea4e0d50ebd18895ae421`).
   - File mặc định `shopify.app.toml` LUÔN trỏ vào app dev với `automatically_update_urls_on_dev = true`.
   - Chạy lệnh: `pnpm run dev`.
   - Database: Docker PostgreSQL local lắng nghe tại `127.0.0.1:5433`.
2. **Production**:
   - File cấu hình: `shopify.app.production.toml` (App Name: `dhd-bowlful`, Client ID: `54646a05142ce854ac02d8529c690a33`).
   - Hosting: Render (`https://dhd-bowlful.onrender.com`), `autoDeployTrigger: off` trong `render.yaml` (deploy qua GitHub Actions deploy hook).
   - Database: Neon PostgreSQL Serverless (kết nối qua pooler cho `DATABASE_URL` và direct connection cho `DIRECT_URL`).
   - Deploy cấu hình Shopify: `pnpm run deploy:prod`.

## Critical Guidelines for Agents

- **GraphQL Only**: Mọi giao tiếp với Shopify Admin API phải sử dụng GraphQL. Tuyệt đối không dùng REST API (theo chuẩn mới nhất của Shopify).
- **Minimum Scopes**: `read_products`, `write_app_proxy` đã được owner duyệt cho app proxy. Không tự ý thêm scope khác.
- **Compliance Webhooks**: Bắt buộc phải duy trì 3 endpoints tuân thủ bảo mật và quyền riêng tư:
  - `/webhooks/customers/data_request`
  - `/webhooks/customers/redact`
  - `/webhooks/shop/redact`
- **PII & Customer Compliance Gate**: Bất kỳ bảng mới nào lưu dữ liệu nhận dạng khách hàng (PII) **bắt buộc phải cập nhật xử lý cả hai webhook `customers/data_request` và `customers/redact` ngay trong cùng PR**.
- **Zero Secrets in Code**: Không bao giờ commit `.env` hoặc hardcode API Secrets, database passwords vào repository.
