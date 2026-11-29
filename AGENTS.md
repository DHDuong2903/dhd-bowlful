# AGENTS.md

## Overview
Dự án Shopify App `dhd-bowlful` xây dựng trên React Router v7, Shopify App React Router SDK, Prisma ORM, và PostgreSQL.

## Architecture & Environments
1. **Development (Local)**:
   - File cấu hình: `shopify.app.dev.toml` (App Name: `dhd-bowlful-dev`, Client ID riêng).
   - Chạy lệnh: `pnpm run dev`.
   - Database: Docker PostgreSQL local lắng nghe tại `127.0.0.1:5433`.
2. **Production**:
   - File cấu hình: `shopify.app.production.toml` (App Name: `dhd-bowlful`, Client ID: `54646a05142ce854ac02d8529c690a33`).
   - Hosting: Render (`https://dhd-bowlful.onrender.com`).
   - Database: Neon PostgreSQL Serverless (kết nối qua pooler cho `DATABASE_URL` và direct connection cho `DIRECT_URL`).
   - Deploy cấu hình Shopify: `pnpm run deploy:prod`.

## Critical Guidelines for Agents
- **GraphQL Only**: Mọi giao tiếp với Shopify Admin API phải sử dụng GraphQL. Tuyệt đối không dùng REST API (theo chuẩn mới nhất của Shopify).
- **Minimum Scopes**: Hiện tại MVP chỉ yêu cầu `read_products` (quét catalog). Không tự ý thêm write scopes hoặc các scopes thừa thãi.
- **Compliance Webhooks**: Bắt buộc phải duy trì 3 endpoints tuân thủ bảo mật và quyền riêng tư:
  - `/webhooks/customers/data_request`
  - `/webhooks/customers/redact`
  - `/webhooks/shop/redact`
- **Zero Secrets in Code**: Không bao giờ commit `.env` hoặc hardcode API Secrets, database passwords vào repository.
