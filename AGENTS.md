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
> 1. `docs/product-vision.md`: Product vision v0.2 của **Bowlful – Pet Store Upsell**. Đây là nguồn định hướng sản phẩm. Tính năng đầu tiên là Offers. Không có Scan catalog. Product Group chỉ là bộ chọn sản phẩm bên trong Offer.
> 2. `docs/context-pack.md`: Ngữ cảnh sản phẩm (app cho store thú cưng; KHÔNG PHẢI app bát ăn/combo ăn).
> 3. `docs/system.md`: Đặc tả kỹ thuật, thứ tự làm, scope, dữ liệu.
> 4. `docs/ux.md`: Hướng dẫn thiết kế Polaris và giao diện Storefront.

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
- **Minimum Scopes**: Chỉ `read_products` cho đến khi một ticket nói khác và owner duyệt. Không tự ý thêm write scopes hoặc các scopes thừa thãi.
- **Compliance Webhooks**: Bắt buộc phải duy trì 3 endpoints tuân thủ bảo mật và quyền riêng tư:
  - `/webhooks/customers/data_request`
  - `/webhooks/customers/redact`
  - `/webhooks/shop/redact`
- **PII & Customer Compliance Gate**: Bất kỳ bảng mới nào lưu dữ liệu nhận dạng khách hàng (PII) **bắt buộc phải cập nhật xử lý cả hai webhook `customers/data_request` và `customers/redact` ngay trong cùng PR**.
- **Zero Secrets in Code**: Không bao giờ commit `.env` hoặc hardcode API Secrets, database passwords vào repository.
