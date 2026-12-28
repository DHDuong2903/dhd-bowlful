# Offers (Cross-sell): Technical spec v1

Trạng thái: **SPEC ONLY.** Chưa implement cho đến khi owner nói "implement O<n>". Dành cho agent. Đọc `docs/agent-workflow.md` trước.
Mục đánh dấu **VERIFY** phải kiểm tra với tài liệu Shopify và ghi kết quả vào `verified.md` trước khi code phần liên quan.

## 1. Tổng quan

```
Admin app (Polaris)  ──>  Backend (React Router)  ──>  Shopify Admin GraphQL (read_products)
                              │   ▲
Storefront block (JS) ──> App proxy ┘            Webhooks: products/create|update|delete
        │                         │
        └── /products/{handle}.js, /cart.js, /cart/add.js (API công khai của storefront)
```

Nguyên tắc: không gọi Admin API cho mỗi lượt khách xem. Nhóm sản phẩm được tính khi lưu offer và khi sản phẩm đổi, rồi lưu danh sách mã sản phẩm để phục vụ nhanh. Không có bản sao catalog đầy đủ.

## 2. Phạm vi và scope

- Scope: `read_products` (gồm collection: VERIFY), `write_app_proxy` cho app proxy, và `write_discounts` cho discount upsell. Owner đã duyệt `write_discounts` ngày 2026-12-28. Không thêm scope khác.
- Module: đổi `recommendations` thành `offers` trong `MODULE_NAMES`, thêm vào `IMPLEMENTED_MODULES`. Khi cài đặt, tạo `ModuleConfig(offers, enabled=true)`. App proxy kiểm tra `isModuleEnabled`.
- Không billing, không lưu dữ liệu cá nhân.

## 3. Mô hình dữ liệu (Prisma, tên tham khảo)

```prisma
model Offer {
  id                 String    @id @default(cuid())
  shopId             String
  shop               Shop      @relation(fields: [shopId], references: [id], onDelete: Cascade)
  type               String    @default("cross_sell")   // cross_sell | (sau) upsell | post_purchase
  name               String
  status             String    @default("inactive")     // inactive | active
  priority           Int
  trigger            Json                                 // Selector
  recommend          Json                                 // Selector
  orderMode          String    @default("auto")          // auto | manual
  order              Json      @default("[]")            // id số, có thứ tự, tối đa 50 (dùng khi manual)
  excludedIds        Json      @default("[]")
  limit              Int       @default(4)
  skipInCart         Boolean   @default(true)
  placements         Json                                 // ["product_page"] và tùy chọn "cart_page", "cart_drawer"
  discountType       String    @default("none")           // none | percent | amount
  discountValue      String?                              // percent: "10"; amount: số tiền shop currency
  title              String    @default("You might also need")
  firstViewAt        DateTime?
  membersDirty       Boolean   @default(true)
  membersRefreshedAt DateTime?
  membersRefreshingAt DateTime?                           // khóa mềm, quá 5 phút coi là hết hạn
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt
  members            OfferMember[]
  stats              OfferStatDaily[]
  @@index([shopId, status, priority])
  @@map("offers")
}

model OfferMember {
  offerId   String
  offer     Offer  @relation(fields: [offerId], references: [id], onDelete: Cascade)
  side      String            // "trigger" | "recommend"
  productId String            // id số của Shopify (chuỗi)
  handle    String?           // chỉ phía recommend, để storefront tải dữ liệu
  @@id([offerId, side, productId])
  @@index([offerId, side])
  @@map("offer_members")
}

model OfferStatDaily {
  offerId     String
  offer       Offer    @relation(fields: [offerId], references: [id], onDelete: Cascade)
  day         DateTime @db.Date
  impressions Int      @default(0)
  addToCarts  Int      @default(0)
  @@id([offerId, day])
  @@map("offer_stats_daily")
}
```

- Một migration duy nhất cho ticket dữ liệu. Migration phải tương thích ngược.
- Cascade từ `Shop` nên `shop/redact` xóa sạch. Có test xác nhận.
- Không bảng nào ở đây lưu dữ liệu nhận dạng khách hàng.

Kiểu Selector (kiểm tra bằng zod khi nhận từ client):

```ts
type ConditionField = "tag"|"product_type"|"vendor"|"title"|"collection";
type ConditionGroup = { field: ConditionField; values: string[] };
type ExceptSelector =
  | { mode: "products"; productIds: string[] }
  | { mode: "collection"; collectionIds: string[] };
type Selector =
  | { mode: "products"; productIds: string[] }
  | { mode: "collection"; collectionIds: string[] }
  | { mode: "conditions"; match: "all"|"any"; groups: ConditionGroup[]; exceptMode: ExceptSelector["mode"]; exceptProductIds: string[]; exceptCollectionIds: string[] };
```

Khi đọc selector cũ có `collectionId`, chuẩn hóa thành `collectionIds: [collectionId]`. Selector conditions cũ dùng `rules` được chuẩn hóa thành nhóm theo field. Giá trị trong cùng field OR với nhau; `match` kết hợp các field chính bằng AND/OR. `exceptMode` chọn danh sách sản phẩm cụ thể hoặc collection; các ID trong danh sách hiện hành sẽ bị loại. `exceptRules` của bản dev trước đây không còn được sử dụng.

## 4. Bộ máy chọn sản phẩm (selector engine)

Hàm thuần, có test:

- `buildGroupedSearchQuery(groups, match)` → chuỗi tìm kiếm của Shopify. OR giá trị trong cùng field, rồi AND/OR các field theo `match`. Luôn thêm điều kiện sản phẩm đang bán (VERIFY tên trường và cách lọc "đang bán" và "hiển thị trên cửa hàng online").
- **Escape**: bọc giá trị trong dấu nháy kép, escape `\` và `"`, bỏ ký tự điều khiển, giới hạn độ dài. Test với đầu vào cố ý chèn cú pháp (ví dụ `puppy OR vendor:x`).
- Ánh xạ trường (VERIFY từng cái): `tag:"x"`, `product_type:"x"`, `vendor:"x"`, `title:x` (tìm theo từ, kiểm tra hành vi: số nhiều, viết hoa, từ ghép), `collection_id:N`.
- **Loại trừ**: không dựa vào cú pháp phủ định. Tính tập khớp của điều kiện chính, lấy ID sản phẩm đã chọn hoặc truy vấn các collection đã chọn, rồi trừ tập trong code.
- `previewSelector(selector)` → `{ count, first10 }` dùng `productsCount(query, limit)` và `products(first: 10)` (VERIFY giới hạn đếm mặc định 10.000).
- `enumerateSelector(selector)` → danh sách `{ id, handle }`, phân trang `first: 250`, chỉ lấy `id` và `handle`, giới hạn 5.000, có backoff khi gần ngưỡng chi phí truy vấn (đọc `extensions.cost`, đừng đoán).
- Chế độ `products`: lấy theo danh sách id. Chế độ `collection`: lọc theo collection (VERIFY nếu collection thủ công cần truy vấn riêng).
- Danh sách gợi ý cho giao diện: đọc collection, loại sản phẩm, nhà cung cấp, tag của store (VERIFY truy vấn nào có sẵn; nếu không có thì tổng hợp từ lô sản phẩm đầu).

## 5. Làm mới danh sách thành viên (members)

- `refreshOfferMembers(offerId)`: tính tập trigger và recommend, rồi thay hàng loạt trong một giao dịch (xóa, `createMany` theo lô). Đặt `membersDirty=false`, `membersRefreshedAt=now`.
- Khóa mềm bằng `membersRefreshingAt` (chặn chạy trùng; quá 5 phút thì coi là hết hạn).
- Khi lưu offer: Save Bar chờ làm mới members hoàn tất trước khi báo Saved; không hiển thị nhãn "Updating...". Nếu một tiến trình làm mới khác đang giữ khóa, request Save chờ tiến trình đó xong rồi xác nhận dữ liệu đã sạch hoặc tự làm mới tiếp. Nếu refresh lỗi, trả lỗi rõ ràng thay vì báo thành công. Các refresh do webhook/app proxy vẫn chạy nền.
- Webhook `products/create`, `products/update`, `products/delete`: xác thực HMAC, trả 2xx ngay, chỉ `updateMany` đặt `membersDirty=true` cho các offer `active` của shop đó. Không gọi Admin API trong webhook.
- App proxy: nếu offer `membersDirty` và chưa có tiến trình làm mới, phục vụ dữ liệu cũ ngay và khởi chạy làm mới nền (không chờ). Dự phòng: làm mới nếu quá 30 phút (cho trường hợp collection đổi mà webhook không báo, VERIFY topic `collections/update` có báo thay đổi thành viên không).
- Gọi Admin API ở nền: dùng cơ chế token ngoại tuyến của thư viện. Token hết hạn: đọc tài liệu thư viện về cách làm mới và viết test; không coi 401 là "đã gỡ app".

## 6. App proxy

- Cấu hình `[app_proxy]` trong `shopify.app.dev.toml`, `shopify.app.toml` và `shopify.app.production.toml` (prefix `apps`, subpath `bowlful`, `url` trỏ tới route proxy của app). Cập nhật test cấu hình.
- Mọi request xác thực chữ ký của app proxy (VERIFY hàm của thư viện, ví dụ `authenticate.public.appProxy`). Chữ ký sai → 401.
- `GET /apps/bowlful/offer?product_id=<id>`:
  - Tìm offer thắng (mục 4 của `logic.md`), trả `{ offerId, title, titleRuns, buttonText, buttonRuns, style, limit, skipInCart, orderMode, candidates: [{ id, handle }] }` với tối đa 24 ứng viên đã xếp thứ tự (manual: theo `order` rồi phần còn lại; auto: chọn ngẫu nhiên từ nhóm B).
  - Không có offer hoặc module tắt → `{ offerId: null }`.
  - Header `Cache-Control` ngắn (30 đến 60 giây).
- `GET /apps/bowlful/offer?placement=cart_page&product_ids=<id,id,...>`:
  - `product_ids` là danh sách id số, tối đa 100, bỏ trùng và giá trị không phải số. Rỗng hoặc thiếu shop → 400 `{ offerId: null }`.
  - Tìm offer thắng theo mục 4.1 của `logic.md`. Cùng payload với product page. Không có offer → `{ offerId: null }`.
- `GET /apps/bowlful/offer?placement=cart_drawer&product_ids=<id,id,...>`:
  - Cùng kiểm tra `product_ids` như cart page.
  - Tìm offer thắng theo mục 4.2 của `logic.md` (chỉ offer có `cart_drawer`). Cùng payload. Không có offer → `{ offerId: null }`.
- `POST /apps/bowlful/event` với `{ offerId, type: "impression"|"add_to_cart" }`: kiểm tra offer thuộc shop, tăng số đếm theo ngày (UTC) bằng upsert, đặt `firstViewAt` khi impression đầu tiên. Giới hạn tốc độ theo shop. Không lưu IP hay định danh.
- Mọi đầu vào được kiểm tra bằng schema. Phản hồi không chứa dữ liệu nội bộ.

## 7. Theme App Extension

Thư mục `extensions/theme-app-extension/` chứa toàn bộ phần storefront của app. Giữ `handle = "offers-block"` và `uid` cũ để Shopify vẫn nhận đây là extension đã deploy.

- `blocks/offers.liquid`: app block tên **Upsell block** trong Theme Editor, dùng cho template `product` và `cart` (`enabled_on.templates`). Trên product truyền `data-product-id`. Trên cart (`request.page_type == "cart"`) truyền `data-bf-page="cart"`. Cả hai truyền `routes.root_url` và `request.design_mode`. Không có thiết lập phức tạp.
- `blocks/offers-embed.liquid`: embed `target: body`, bật trên mọi template (`enabled_on.templates: ["*"]`) vì cart drawer mở từ Home/Catalog/Product. Embed chỉ phục vụ Cart drawer; không tự chèn vào product page hoặc cart page. Merchant tự thêm **Upsell block** vào product template hoặc cart template. Drawer proto `data-bf-page="cart_drawer"` luôn render, JS clone vào đầu footer drawer, gọi `placement=cart_drawer`. Không thấy drawer thì bỏ qua.
- `assets/bowlful-cart-drawer.js`: chỉ app embed tải. Tìm nút checkout, đi ngược lên để xác định cart drawer theo tên thẻ, id, class, data attribute (Dawn/Refresh, Horizon, mini-cart, sidebar, slideout...) hoặc theo dialog/aside/phần tử fixed chứa sản phẩm trong giỏ. Dừng khi gặp `main` để không chèn vào cart page. Ưu tiên đầu footer/summary; nếu không có thì chèn trước vùng tổng tiền hoặc checkout. `MutationObserver` gắn lại khối khi theme thay HTML drawer và khởi tạo app block mới xuất hiện. Theo dõi cả fetch và XMLHttpRequest cập nhật giỏ.
- Cart drawer: chỉ offer có `cart_drawer`; cùng khớp giỏ như cart page.
- `assets/bowlful.js` và `assets/bowlful.css`, nhỏ gọn, không thư viện ngoài. Khi app embed đang bật, `bowlful.js` ghi một lần `[Bowlful] App embed loaded` vào Console lúc khởi tạo trang. Chỉ thêm app block mà không bật embed thì không ghi log này.
- JS:
  1. Dùng `IntersectionObserver` để chỉ khởi tạo khi gần vùng nhìn.
  2. Product page gọi `GET /apps/bowlful/offer?product_id=...`. Cart page và cart drawer đọc `GET <root>cart.js`, lấy `product_id` của từng line item, rồi gọi `GET /apps/bowlful/offer?placement=cart_page|cart_drawer&product_ids=...`. Giỏ trống hoặc không có offer thì ẩn khối và xóa nội dung. Theme Refresh/Dawn cập nhật cart bằng Ajax (`/cart/change`, `/cart/update`, `/cart/add`, `section_id`); JS bắt các request đó rồi đọc lại giỏ và ẩn hoặc render lại khối cart/drawer.
  3. Với ứng viên: tải `<root>products/<handle>.js` (tối đa 6 yêu cầu song song), bỏ món không có sẵn (`available === false`) hoặc lỗi 404.
  4. Trên cart page và cart drawer luôn bỏ món đã trong giỏ. Trên product page, nếu `skipInCart` thì tải `<root>cart.js` và bỏ món đã trong giỏ.
  5. Nếu `orderMode = auto`: xáo trộn với hạt giống lưu trong `sessionStorage` (bọc try/catch, nếu không được thì dùng bộ nhớ trong). Nếu `manual`: giữ nguyên thứ tự server. Lấy `limit` món đầu tiên còn lại; các món phía sau là dự phòng. Tải dữ liệu sản phẩm theo thứ tự ưu tiên và dừng khi đủ `limit`.
  6. Render bằng DOM API và `textContent` (không dùng `innerHTML`) để tránh XSS. Tên sản phẩm là thẻ `<a>` tới `<root>products/<handle>`.
  7. Sản phẩm có nhiều biến thể: dựng dropdown bằng DOM API từ `variants` (tối đa 250 biến thể do Ajax Product API trả về), chọn sẵn biến thể đầu tiên còn bán và disable biến thể hết hàng. Cập nhật giá theo biến thể được chọn. Khi offer có discount, hiện giá gốc gạch ngang và giá sau giảm. Nút "Add" gửi ID variant đã chọn tới `POST <root>cart/add.js`, kèm `properties._bowlful_offer` bằng `offerId`; sản phẩm một biến thể tiếp tục thêm trực tiếp. Không có discount thì không gửi property này.
  8. Gửi impression khi khối được nhìn thấy (một nửa trong khung nhìn), một lần mỗi lần tải trang; gửi add_to_cart sau khi thêm thành công. Dùng `navigator.sendBeacon`, có dự phòng `fetch` với `keepalive`.
- Đường dẫn dùng `window.Shopify.routes.root` để đúng tiền tố ngôn ngữ.
- Định dạng giá: VERIFY hành vi của `/products/<handle>.js` với nhiều thị trường; ưu tiên `Shopify.formatMoney` nếu theme có, nếu không dùng `Intl.NumberFormat` với tiền tệ hiện hành.
- Chế độ thiết kế (Theme Editor): hiện khối mẫu, không gọi proxy, không gửi sự kiện.
- Hiệu năng (yêu cầu của Shopify: không làm giảm điểm Lighthouse của store quá 10 điểm): đo trước và sau trên ít nhất ba theme (Dawn và hai theme khác), di động, lấy trung bình nhiều lần. Chú ý CLS: giữ khối ở dưới nút mua; nếu cần, đặt `min-height` sau khi có offer.
- Deep link thêm block vào Theme Editor: `https://{shop}/admin/themes/current/editor?template=product|cart&addAppBlockId={api_key}/offers&target=...`. Product dùng `target=mainSection`, cart dùng `target=newAppsSection`.
- Trạng thái block trong editor: App Bridge `shopify.app.extensions()` trên published theme, đọc block handle `offers` và các `activations[].target` dạng `template--product...` hoặc `template--cart...`, gồm cả alternate template. Không cần thêm scope.

## 7.1 Discount Function

- Extension Discount Function, target `cart.lines.discounts.generate.run`. Tạo một automatic app discount bằng `discountAutomaticAppCreate` khi shop có ít nhất một offer active kèm discount. Lưu cấu hình vào metafield của discount: danh sách `{ offerId, type, value, productIds }` với `productIds` là member Recommend. Mỗi metafield Function đọc được tối đa 10.000 byte, nên cấu hình được chia thành `bowlful-1` đến `bowlful-8`.
- Input query đọc `cart.lines.attribute(key: "_bowlful_offer")`, product id của dòng, và metafield cấu hình.
- Chỉ giảm dòng có attribute khớp một offer trong cấu hình và product id nằm trong `productIds` của offer đó. `percent` dùng percentage từ 0 đến 100. `amount` dùng `fixedAmount.amount` theo tiền giỏ và `appliesToEachItem: true`, sau khi nhân `presentmentCurrencyRate`.
- Khi lưu offer, bật/tắt status, hoặc làm mới members: cập nhật metafield. Khi không còn offer nào có discount: deactivate discount.
- Payload proxy trả thêm `discountType` và `discountValue` để storefront hiện giá. Không tin giá do trình duyệt gửi.
- `write_discounts` phải có trong cả ba file toml và `app/scopes.ts`. Merchant đã cài app phải chấp nhận scope mới.
- Đã VERIFY 2026-12-28: metafield Function trên 10.000 byte không được trả về; line attribute đọc bằng `attribute(key:)`; percentage từ 0 đến 100; `fixedAmount.appliesToEachItem`; `presentmentCurrencyRate` đổi discount từ tiền shop sang tiền khách.

## 8. Giao diện admin (route)

`app/routes/`: `app._index.tsx` (Home và checklist), `app.offers._index.tsx` (danh sách), `app.offers.$id.tsx` (editor; `new` cho tạo mới), `app.settings.tsx`. Xem `ui.md` cho bố cục và microcopy. Preview trong admin lấy dữ liệu sản phẩm thật qua GraphQL (ảnh, tên, giá), không cần đọc theme.

Preview tải tên và trạng thái bán của variant bằng `Product.variants(first: 250) { nodes { id title availableForSale } }` cho các card đang nhìn thấy (tối đa 8). Hiện cùng dropdown và trạng thái Add như storefront; đây chỉ là preview, không thêm hàng vào giỏ.

**Thành phần có sẵn của Shopify (đã quyết định dùng):**
- **Resource Picker của App Bridge** (`shopify.resourcePicker`) cho chế độ Specific products (`type: 'product'`, `multiple`, `selectionIds` để chọn sẵn) và Collections (`type: 'collection'`, `multiple: true`, `selectionIds` để chọn sẵn). Kết quả trả về gồm mã, tên, ảnh, handle; lưu handle để khỏi gọi Admin API chỉ để lấy handle. VERIFY: picker có cần thêm scope ngoài `read_products` không; hành vi khi truyền `filter.query`.
- **Save Bar của App Bridge** cho mọi form (VERIFY API và cách dùng với React Router).
- **Menu**: `<s-app-nav>` chỉ chứa Offers và Settings; trang gốc dùng `<s-link href="/app" rel="home">` (bị ẩn khỏi menu, tên app là liên kết tới trang gốc).
- **Danh sách kéo thả** (thứ tự sản phẩm gợi ý, priority offer): kiểm tra Polaris có thành phần sắp xếp sẵn không; phải có cách sắp bằng bàn phím. Hỏi owner trước khi thêm thư viện.

## 9. Kiểm thử

- Unit: `buildSearchQuery` (AND, OR, escape, chuỗi chèn cú pháp), thuật toán chọn offer (priority, thứ tự thủ công và tự động, phần dự phòng sau vị trí `limit`, loại trừ, bỏ sản phẩm đang xem, rỗng), xáo trộn ổn định.
- Có DB: tạo, sửa, xóa offer; làm mới members idempotent; webhook (401 khi sai chữ ký, 200 khi đúng, đặt dirty); sự kiện tăng đúng số đếm và `firstViewAt`; `shop/redact` xóa sạch; hai tiến trình làm mới đồng thời bị chặn.
- App proxy: chữ ký sai 401; không có offer trả `null`; module tắt trả `null`.
- Cấu hình: `config.test.ts` xác nhận mọi webhook và `[app_proxy]` có route tương ứng.
- Thủ công trên dev store có từ 200 sản phẩm pet (agent tạo CSV giả, chỉ import vào dev store): checklist trong `tickets.md` (O8).

## 10. Rủi ro đã biết

- Collection thủ công và tự động có thể cần cách truy vấn khác nhau.
- Tìm theo tiêu đề có thể không khớp như merchant kỳ vọng. Giao diện nói rõ là "has the word".
- Giỏ trượt của theme không tự cập nhật sau khi thêm. Ghi vào ghi chú phát hành, không cố sửa ở v1.
- Số đếm có thể gồm bot.
- Theme cũ (không dùng block cho app) cần thêm khối thủ công; nằm ngoài v1.
