# Thiết lập Secrets cho CI/CD

Deploy workflow cần 2 secret trên GitHub. Tài liệu này hướng dẫn từng bước: lấy ở đâu, dán vào đâu.

> **Lưu ý về phiên bản Shopify CLI**
> Repo hiện dùng `@shopify/cli` **4.9.4**. Từ CLI 5.0.0, Shopify đã thay _App Automation Token_ bằng _Service Account_ và đổi tên biến môi trường từ `SHOPIFY_APP_AUTOMATION_TOKEN` → `SHOPIFY_SERVICE_ACCOUNT_TOKEN`.
>
> | CLI version     | Cách làm             | Env var                         |
> | :-------------- | :------------------- | :------------------------------ |
> | 4.x (hiện tại)  | App Automation Token | `SHOPIFY_APP_AUTOMATION_TOKEN`  |
> | 5.x (tương lai) | Service Account      | `SHOPIFY_SERVICE_ACCOUNT_TOKEN` |
>
> Không được đặt cả hai cùng lúc — Shopify CLI sẽ báo lỗi. Hướng dẫn dưới đây dùng CLI 4.x.

---

## 1. `SHOPIFY_APP_AUTOMATION_TOKEN` — quyền deploy lên Shopify

Token này cho phép CI chạy `shopify app deploy` (đẩy app config + extensions lên Dev Dashboard).

### Lấy token

1. Mở **Shopify Dev Dashboard**: https://shopify.dev/apps/dashboard
2. Chọn app **`dhd-bowlful`** (Client ID `54646a05142ce854ac02d8529c690a33`).
   - ⚠️ **Chọn đúng app production.** App `dhd-bowlful-dev` (Client ID `5ab2229262eea4e0d50ebd18895ae421`) là app dev — deploy nhầm app sẽ hỏng.
3. Vào tab **Settings**.
4. Tìm mục **App Automation Token**.
5. Chọn thời hạn hết hạn: **6 months** (dài nhất, giảm số lần phải xoay token).
6. Bấm **Generate token**.
7. **Copy token ngay** — Shopify chỉ hiện đúng 1 lần. Mất rồi thì phải revoke và tạo cái mới.

Token có dạng `shpat_...` hoặc `shpca_...` (dài ~40 ký tự).

### Dán vào GitHub

1. Mở repo trên GitHub: https://github.com/DHDuong2903/dhd-bowlful
2. Vào **Settings** → **Secrets and variables** → **Actions** (hoặc vào tab **Secrets and variables** phía cạnh repo).
3. Bấm **New repository secret**.
4. Điền:
   - **Name**: `SHOPIFY_APP_AUTOMATION_TOKEN`
   - **Secret**: dán token vừa copy
5. Bấm **Add secret**.

### Xác minh

Trong tab **Actions**, chạy workflow `CI/CD` bằng nút **Run workflow** → xem log job `deploy-extension`. Nếu token sai, log sẽ báo lỗi authentication.

---

## 2. `RENDER_DEPLOY_HOOK_URL` — trigger deploy web app lên Render

URL này là "công tắc" để bảo Render build & deploy image mới.

### Lấy URL

1. Mở **Render Dashboard**: https://dashboard.render.com
2. Chọn service **`dhd-bowlful-app`** (không phải database `dhd-bowlful-db`).
3. Vào tab **Settings** → kéo xuống mục **Deploy** → **Deploy Hook**.
4. Bấm vào **Deploy Hook** → copy URL. URL có dạng:
   ```
   https://api.render.com/deploy/srv-XXXXXXXX?key=YYYYYYYYYYYY
   ```
5. ⚠️ URL này **chứa secret token** (`key=...`). Ai có URL là deploy được app của bạn. Không commit, không paste vào chat/issue.
   - Nếu lỡ lộ → bấm **Regenerate hook** trên Render để tạo URL mới.

### Dán vào GitHub

1. Vào **Settings** → **Secrets and variables** → **Actions**.
2. Bấm **New repository secret**.
3. Điền:
   - **Name**: `RENDER_DEPLOY_HOOK_URL`
   - **Secret**: dán URL deploy hook (giữ nguyên cả phần `?key=...`)
4. Bấm **Add secret**.

### Xác minh

Chạy workflow `CI/CD` tay → job `deploy-admin` → bước "Trigger Render deploy" sẽ in `Render deploy triggered.` nếu thành công. Sau đó vào Render dashboard kiểm tra có deploy mới không.

---

## 3. (Render) Biến môi trường cho web app

Deploy hook chỉ kích hoạt build — Render vẫn cần đúng env vars để app chạy được. Kiểm tra trong Render: service `dhd-bowlful-app` → **Environment**:

| Key                  | Bắt buộc | Giá trị                                    | Ghi chú                                                           |
| :------------------- | :------- | :----------------------------------------- | :---------------------------------------------------------------- |
| `SHOPIFY_APP_URL`    | ✅       | `https://dhd-bowlful.onrender.com`         | Phải khớp `application_url` trong `shopify.app.production.toml`   |
| `SHOPIFY_API_KEY`    | ✅       | Client ID của app production               | `54646a05142ce854ac02d8529c690a33`                                |
| `SHOPIFY_API_SECRET` | ✅       | App secret (Settings → Client credentials) | Lấy từ Dev Dashboard, giống `shopify app env show`                |
| `DATABASE_URL`       | ✅       | Neon pooled connection string              | Có thể lấy từ Render database, nhưng production nên dùng Neon     |
| `DIRECT_URL`         | ✅       | Neon **direct** connection string          | Bắt buộc cho `prisma migrate deploy`. KHÔNG dùng pooled URL ở đây |

**Không cần** đặt thêm các biến sau:

| Biến       | Vì sao không cần                                                                                                                                                                                                                       |
| :--------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`     | Render tự inject `PORT` (mặc định `10000`). App đọc `process.env.PORT` qua `react-router-serve`. **Không** hardcode `PORT=3000` — nếu container listen ở 3000 còn Render proxy vào 10000 thì deploy fail với "No open ports detected". |
| `NODE_ENV` | Đã set sẵn trong Dockerfile (`ENV NODE_ENV=production`).                                                                                                                                                                               |
| `SCOPES`   | App dùng Shopify-managed installation (token exchange). Scope được khai báo trong `shopify.app.*.toml` và apply khi deploy config. Code đọc từ `app/scopes.ts` (`APP_SCOPES`), không đọc env var.                                      |

Lấy `SHOPIFY_API_SECRET` chính xác nhất bằng lệnh:

```bash
pnpm exec shopify app env show --config production
```

---

## 4. Checklist trước khi merge `develop` → `main`

- [ ] `SHOPIFY_APP_AUTOMATION_TOKEN` đã tạo trong GitHub Actions secrets
- [ ] `RENDER_DEPLOY_HOOK_URL` đã tạo trong GitHub Actions secrets
- [ ] Render service có 5 env vars ở bảng mục 3 (không cần `PORT`, `NODE_ENV`, `SCOPES`)
- [ ] `DIRECT_URL` trên Render là **direct** connection (không phải pooled)
- [ ] `shopify.app.production.toml` có `application_url = "https://dhd-bowlful.onrender.com"`
- [ ] Đã chạy `pnpm run config:validate` → valid
- [ ] CI trên `develop` xanh

## 5. Xoay token định kỳ

App Automation Token có thời hạn (tối đa 6 tháng). Hết hạn thì job `deploy-extension` fail với lỗi authentication.

1. Dev Dashboard → app `dhd-bowlful` → Settings → App Automation Token → **Generate token** mới (hoặc **Rotate**)
2. Copy token mới
3. GitHub → Settings → Secrets and variables → Actions → `SHOPIFY_APP_AUTOMATION_TOKEN` → **Update** → dán token mới
4. Token cũ tự hết hạn hoặc revoke trên Dev Dashboard

> Render deploy hook **không cần xoay** trừ khi bị lộ.
