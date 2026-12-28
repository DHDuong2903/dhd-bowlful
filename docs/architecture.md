# Architecture & Compliance Guide: dhd-bowlful

## 1. Compliance Webhooks (Bắt buộc theo chuẩn Shopify App Store)

App triển khai đầy đủ 3 webhooks quyền riêng tư và bảo vệ dữ liệu (GDPR / Privacy Law Compliance):

| Topic                    | Endpoint                           | Mục đích                                                 | Thời hạn xử lý     |
| :----------------------- | :--------------------------------- | :------------------------------------------------------- | :----------------- |
| `customers/data_request` | `/webhooks/customers/data_request` | Cung cấp dữ liệu cá nhân của khách hàng khi được yêu cầu | Trong vòng 30 ngày |
| `customers/redact`       | `/webhooks/customers/redact`       | Xóa dữ liệu cá nhân của khách hàng                       | Trong vòng 30 ngày |
| `shop/redact`            | `/webhooks/shop/redact`            | Xóa toàn bộ dữ liệu cửa hàng sau khi gỡ app 48 giờ       | Ngay lập tức       |

### Quy tắc xử lý:

- Sử dụng `authenticate.webhook(request)` từ `@shopify/shopify-app-react-router`. Hàm này tự động xác thực chữ ký số HMAC của Shopify; nếu HMAC không hợp lệ sẽ trả về lỗi `401 Unauthorized`.
- Xử lý thành công phải phản hồi HTTP status `200` để Shopify xác nhận webhook đã được tiếp nhận.
- Logic nghiệp vụ của `shop/redact` nằm trong `app/compliance.server.ts` (`handleShopRedact`) để unit test độc lập; route chỉ là lớp vận chuyển.

### Chính sách `shop/redact` (đơn giản, không dò Admin API):

- Shopify gửi `shop/redact` khoảng **48 giờ sau khi merchant gỡ app**.
- Khi nhận `shop/redact`, `handleShopRedact(shop)` **xóa toàn bộ `Session` và `Shop` (cascade sang `ModuleConfig` và các bảng theo `shop_id`) trong một transaction** — bất kể `uninstalledAt` đã được ghi hay chưa (phủ luôn trường hợp webhook `app/uninstalled` bị thất lạc).
- **Idempotent:** Gọi lặp lại khi Shopify retry trả về `"noop"` và không bao giờ ném lỗi.
- **Đánh đổi có chủ đích:** Không gọi Admin API để dò trạng thái cài đặt (tránh toàn bộ rủi ro nhầm lẫn giữa token hết hạn 401, thiếu quyền 403, hay lỗi mạng). Trong trường hợp hiếm merchant gỡ rồi cài lại trong vòng 48 giờ, cấu hình Offer sẽ bị xóa và merchant tạo lại.
- **Quy tắc cho bảng mới chứa PII:** Bất kỳ PR nào thêm bảng lưu dữ liệu nhận dạng khách hàng bắt buộc phải cập nhật luôn xử lý `customers/data_request` và `customers/redact`.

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

- Phạm vi hiện tại: `read_products` và `write_app_proxy`.
- Khai báo tập trung tại `app/scopes.ts` (`APP_SCOPES`) và đồng bộ với 3 file TOML (được assert trong `test/config.test.ts`).
- Lý do: `read_products` đọc sản phẩm để Offer chọn và hiển thị gợi ý. `write_app_proxy` được owner duyệt cho O4 vì tài liệu Shopify yêu cầu scope này khi cấu hình app proxy. Không ghi ngược lên sản phẩm của merchant.

## 5. Module System

`app/modules.server.ts` là nguồn sự thật duy nhất cho danh sách module:

```ts
export const MODULE_NAMES = [
  "finder",
  "bundles",
  "offers",
  "pet_profile",
  "reorder",
] as const;
export type ModuleName = (typeof MODULE_NAMES)[number];
export const IMPLEMENTED_MODULES: readonly ModuleName[] = ["offers"];
```

- `isModuleName(value)` — type guard runtime, dùng để validate module trước khi ghi vào DB.
- `isModuleImplemented(module)` — chỉ module đã có code mới được hiện nút toggle trên Dashboard và cho phép action bật/tắt; các module khác hiển thị `Coming soon`.
- `setModuleEnabled(shop, module, enabled)` — bật/tắt module (tự tạo shop record nếu cần).
- `ensureShopRecord(shop)` — **read-then-write**: chỉ ghi DB khi shop chưa tồn tại (cài mới) hoặc `uninstalledAt !== null` (cài lại). Loader admin chạy mỗi lần mở trang nên không được `upsert` vô điều kiện.

## 6. Cổng xác minh (Verification Gate)

Mọi ticket phải kèm kết quả lệnh thật. Test tự động hiện có:

| File test               | Phủ                                                                                                                                                                                          |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test/config.test.ts`   | Mỗi `uri`/`compliance_topics` trong 3 file TOML đều có route file tương ứng; `api_version` đồng bộ; scope `read_products` và `write_app_proxy` khớp `app/scopes.ts`; `[app_proxy]` và webhook sản phẩm có route |
| `test/webhooks.test.ts` | HMAC sai → 401, đúng → 200 cho cả 3 compliance webhook; `handleShopRedact` xóa sạch kể cả khi `uninstalledAt` null hoặc có session mồ côi, idempotent; `ModuleName` và `IMPLEMENTED_MODULES` |
| `test/modules.test.ts`  | Logic `Shop` / `ModuleConfig` và `handleShopRedact`                                                                                                                                          |

Lệnh chuẩn: `pnpm test`, `pnpm run typecheck`, `pnpm run lint`, `pnpm run build`.

## 7. CI/CD: 1 workflow, 3 job

Shopify app có 2 "hệ thống" đích khác nhau, nên deploy cũng tách theo đích:

| Hệ thống đích         | Deploy cái gì                                                  | Job                | Công cụ                           |
| :-------------------- | :------------------------------------------------------------- | :----------------- | :-------------------------------- |
| Render (web app)      | React Router admin app: Admin UI, API routes, webhook handlers | `deploy-admin`     | Docker build + Render deploy hook |
| Shopify (app version) | App config (scopes, webhooks, URLs) **+** Theme App Extensions | `deploy-extension` | `shopify app deploy`              |
| —                     | Verify: lint, typecheck, test, build                           | `verify`           | Không deploy gì                   |

Tất cả nằm trong **1 file**: `.github/workflows/ci-cd.yml`, chia làm 4 job (`changes` + 3 job trên). Render tắt auto-deploy (`autoDeployTrigger: off` trong `render.yaml`) để chỉ còn một luồng deploy duy nhất qua GitHub Actions deploy hook.

### Ranh giới quan trọng

`shopify app deploy` deploy **tất cả cùng lúc**: app config và extensions được versionize thành **một app version duy nhất**. Shopify CLI **không** hỗ trợ deploy riêng config, cũng không deploy riêng từng extension. Vì vậy "deploy-extension" theo nghĩa: config + tất cả extensions đi chung.

### Path filter

GitHub Actions chỉ hỗ trợ `paths` ở cấp trigger (`on.push.paths`), **không có job-level**. Nên workflow dùng job `changes` với [`dorny/paths-filter`](https://github.com/dorny/paths-filter) để tính ra output, rồi 2 job deploy gate bằng `if: needs.changes.outputs.<x> == 'true'`.

- `admin` filter: `app/**`, `prisma/**`, `public/**`, `Dockerfile`, `package.json`, `pnpm-lock.yaml`, `render.yaml`, config build…
- `extension` filter: `extensions/**`, `shopify.app.production.toml`, `shopify.app.toml`

### Điều kiện chạy

| Job                | Điều kiện                                                                                          |
| :----------------- | :------------------------------------------------------------------------------------------------- |
| `verify`           | push/PR vào `main` hoặc `develop`                                                                  |
| `deploy-admin`     | `verify` pass **và** ref là `main` **và** có thay đổi trong `admin` filter (hoặc dispatch tay)     |
| `deploy-extension` | `verify` pass **và** ref là `main` **và** có thay đổi trong `extension` filter (hoặc dispatch tay) |

Cả 2 job deploy dùng `always() && needs.verify.result == 'success'` để job bị skip vì path filter không làm workflow bị báo fail.

### Secrets cần cấu hình trên GitHub

| Secret                         | Dùng cho                                                                                               |
| :----------------------------- | :----------------------------------------------------------------------------------------------------- |
| `SHOPIFY_APP_AUTOMATION_TOKEN` | `deploy-extension` — tạo ở Dev Dashboard → Settings → App Automation Token (thay cho Partner token cũ) |
| `RENDER_DEPLOY_HOOK_URL`       | `deploy-admin` — Deploy Hook trong Render dashboard (URL chứa token, không được commit)                |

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
