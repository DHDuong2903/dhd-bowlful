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
- Logic nghiệp vụ của `shop/redact` nằm trong `app/compliance.server.ts` (`handleShopRedact`) để có thể unit test được, route chỉ là lớp vận chuyển.

### Guard khi webhook `app/uninstalled` bị lỡ:
`shop/redact` được Shopify gửi ~48 giờ sau khi gỡ app. Nếu webhook `app/uninstalled` bị mất (server ngủ, timeout 5s, deploy restart...), `uninstalledAt` vẫn là `NULL` và guard cũ sẽ bỏ qua redaction vĩnh viễn — dữ liệu merchant không bao giờ bị xoá (vi phạm GDPR).

Vì vậy khi `uninstalledAt === null`, app gọi Admin API để dò trạng thái cài đặt (`probeInstallState` trong `app/compliance.server.ts`):

| Kết quả dò | Hành động |
| :--- | :--- |
| `installed` (gọi API thành công) | Merchant đã cài lại → **giữ** dữ liệu |
| `uninstalled` (401/403 hoặc không có offline session) | Đã gỡ app → **xoá** dữ liệu (và đánh dấu `uninstalledAt`) |
| `unknown` (lỗi mạng, GraphQL error) | **Giữ** dữ liệu — không bao giờ xoá khi chưa chắc chắn |

Nguồn sự thật là offline access token: khi app bị gỡ, Shopify thu hồi token nên Admin API trả về 401.

## 2. API Version
App dùng **2026-10** (stable), thống nhất ở cả 3 file TOML (`api_version`) và trong code (`ApiVersion.October26` trong `app/shopify.server.ts` và `.graphqlrc.ts`).

Enum `ApiVersion` của `@shopify/shopify-api` chỉ có tới `October26 = "2026-10"`, nên `2027-01` (release candidate) không dùng được cho production. Cần nâng cấp lên `2027-01` sau 01/01/2027 khi bản đó trở thành stable.

## 3. Phân tách môi trường (Environments)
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

## 4. Access Scopes
- Phạm vi tối thiểu cho MVP: `read_products`.
- Lý do: Chỉ đọc thông tin danh mục sản phẩm (catalog) phục vụ tính năng core, không có luồng ghi sản phẩm nào trong MVP.

## 5. Module System
`app/modules.server.ts` là nguồn sự thật duy nhất cho danh sách module:

```ts
export const MODULE_NAMES = ["finder", "bundles", "recommendations", "pet_profile", "reorder"] as const;
export type ModuleName = (typeof MODULE_NAMES)[number];
```

- `isModuleName(value)` — type guard runtime, dùng để validate module trước khi ghi vào DB.
- `setModuleEnabled(shop, module, enabled)` — bật/tắt module (tự tạo shop record nếu cần).
- `ensureShopRecord(shop)` — **read-then-write**: chỉ ghi DB khi shop chưa tồn tại (cài mới) hoặc `uninstalledAt !== null` (cài lại). Loader admin chạy mỗi lần mở trang nên không được `upsert` vô điều kiện.

## 6. Cổng xác minh (Verification Gate)
Mọi ticket phải kèm kết quả lệnh thật. Test tự động hiện có:

| File test | Phủ |
| :--- | :--- |
| `test/config.test.ts` | Mỗi `uri`/`compliance_topics` trong 3 file TOML đều có route file tương ứng; `api_version` đồng bộ; scope chỉ `read_products` |
| `test/webhooks.test.ts` | HMAC sai → 401, đúng → 200; guard redact xử lý cả trường hợp lỡ webhook uninstall; `ModuleName` constants |
| `test/modules.test.ts` | Logic `Shop` / `ModuleConfig` |

Lệnh chuẩn: `pnpm test`, `pnpm run typecheck`, `pnpm run build`.

## 7. CI/CD: 1 workflow, 3 job

Shopify app có 2 "hệ thống" đích khác nhau, nên deploy cũng phải tách:

| Hệ thống đích | Deploy cái gì | Job | Công cụ |
| :--- | :--- | :--- | :--- |
| Render (web app) | React Router admin app: Admin UI, API routes, webhook handlers | `deploy-admin` | Docker build + Render deploy hook |
| Shopify (app version) | App config (scopes, webhooks, URLs) **+** Theme App Extensions | `deploy-extension` | `shopify app deploy` |
| — | Verify: lint, typecheck, test, build | `verify` | Không deploy gì |

Tất cả nằm trong **1 file**: `.github/workflows/ci-cd.yml`, chia làm 4 job (`changes` + 3 job trên).

### Ranh giới quan trọng
`shopify app deploy` deploy **tất cả cùng lúc**: app config và extensions được versionize thành **một app version duy nhất**. Shopify CLI **không** hỗ trợ deploy riêng config, cũng không deploy riêng từng extension. Vì vậy "deploy-extension" theo nghĩa: config + tất cả extensions đi chung.

### Path filter
GitHub Actions chỉ hỗ trợ `paths` ở cấp trigger (`on.push.paths`), **không có job-level**. Nên workflow dùng job `changes` với [`dorny/paths-filter`](https://github.com/dorny/paths-filter) để tính ra output, rồi 2 job deploy gate bằng `if: needs.changes.outputs.<x> == 'true'`.

- `admin` filter: `app/**`, `prisma/**`, `public/**`, `Dockerfile`, `package.json`, `pnpm-lock.yaml`, `render.yaml`, config build…
- `extension` filter: `extensions/**`, `shopify.app.production.toml`, `shopify.app.toml`

### Điều kiện chạy
| Job | Điều kiện |
| :--- | :--- |
| `verify` | push/PR vào `main` hoặc `develop` |
| `deploy-admin` | `verify` pass **và** ref là `main` **và** có thay đổi trong `admin` filter (hoặc dispatch tay) |
| `deploy-extension` | `verify` pass **và** ref là `main` **và** có thay đổi trong `extension` filter (hoặc dispatch tay) |

Cả 2 job deploy dùng `always() && needs.verify.result == 'success'` để job bị skip vì path filter không làm workflow bị báo fail.

### Secrets cần cấu hình trên GitHub
| Secret | Dùng cho |
| :--- | :--- |
| `SHOPIFY_APP_AUTOMATION_TOKEN` | `deploy-extension` — tạo ở Dev Dashboard → Settings → App Automation Token (thay cho Partner token cũ) |
| `RENDER_DEPLOY_HOOK_URL` | `deploy-admin` — Deploy Hook trong Render dashboard (URL chứa token, không được commit) |

👉 **Hướng dẫn lấy và dán 2 secret này: [`docs/secrets-setup.md`](./secrets-setup.md)**

### Lệnh local tương ứng
```bash
pnpm run config:validate     # validate shopify.app.production.toml
pnpm run deploy:admin        # build web app
pnpm run deploy:extension    # build + deploy config & extensions
pnpm run deploy:prod         # shopify app deploy --config production
```

### Ghi chú
- `--allow-updates` bật sẵn trong CI (cho phép add/update config & extension).
- `--allow-deletes` **không** bật mặc định vì có thể xoá extension khỏi app đang chạy. Chạy tay qua `workflow_dispatch` với input `allow_deletes=true`.
- `--no-release` tạo app version nhưng chưa release tới merchant; dùng khi muốn kiểm tra trước.
- `deploy-admin` build Docker image và boot smoke test trước khi bấm Render deploy hook, để image hỏng fail ở CI chứ không fail ở production.
