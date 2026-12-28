# Verified

Ngày: 2026-12-12
API đối chiếu: Admin GraphQL `2026-10`.

## O2. Bộ máy chọn sản phẩm

### Scope `read_products` gồm collection

Nguồn: https://shopify.dev/docs/api/usage/access-scopes và https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Collection

Kết quả: `read_products` cấp quyền đọc `Product`, `ProductVariant` và `Collection`. Object `Collection` ghi rõ `Requires read_products`. Không cần thêm scope.

### Đang bán và hiển thị trên cửa hàng online

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/products

Kết quả:
- Đang bán: `status:active`. Tài liệu ghi Shopify chỉ hiển thị sản phẩm `ACTIVE` trên online store, sales channel và app. Giá trị khác: `archived`, `draft`, `unlisted`.
- Hiển thị trên cửa hàng online: `published_status:published`. `published` và `visible` trả về resource đã publish lên online store. `unpublished` là chưa publish.
- Query luôn thêm `status:active AND published_status:published`.

### Ánh xạ trường tìm kiếm

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/products và https://shopify.dev/docs/api/usage/search-syntax

Kết quả:
- Tag: `tag:"x"`. Ví dụ tài liệu: `tag:my_tag`.
- Product type: `product_type:"x"`. Ví dụ: `product_type:snowboard`.
- Vendor: `vendor:"x"`. Ví dụ: `vendor:Snowdevil`.
- Title: `title:"x"`. Ví dụ: `title:The Minimal Snowboard`. Không có dấu nháy thì field chỉ áp dụng cho từ đầu.
- Collection: `collection_id:N`. Ví dụ: `collection_id:108179161409`.
- AND là mặc định khi không ghi connective. OR dùng để khớp bất kỳ. Nhóm điều kiện được bọc ngoặc trước khi AND với bộ lọc đang bán.
- Giá trị được bọc dấu nháy kép. Bên trong nháy, `\` và `"` được escape.

### Hành vi tìm theo title

Nguồn: https://shopify.dev/docs/api/usage/search-syntax

Kết quả tài liệu:
- Phrase query trên `title` khi bắt buộc hoặc nối bằng AND giữ đúng thứ tự từ và tính liền kề.
- Trong mệnh đề OR, các từ có thể khớp không cần liền kề.
- Tìm mặc định không phân biệt hoa thường.
- Tài liệu Admin không nói rõ số nhiều hay từ ghép có khớp một phần hay không. Hành vi "has the word" vì vậy dùng phrase trên `title`, không dùng chuỗi con.

Chưa chạy được trên dev store: bảng `Session` local đang trống, không có access token để gọi Admin API. Phần số nhiều, hoa thường và từ ghép cần thử lại khi app đã cài trên dev store.

Lệnh định chạy khi có session:

```graphql
query {
  products(first: 10, query: "title:\"puppy\" AND status:active AND published_status:published") {
    nodes { id handle title }
  }
}
```

### Giới hạn đếm `productsCount`

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/productsCount

Kết quả: mặc định tối đa 10.000. `limit: null` bỏ giới hạn. Khi chạm giới hạn, `precision` là `AT_LEAST`; `EXACT` nghĩa là đếm đủ. Preview dùng `limit: 10000` và đọc `count`.

### Collection thủ công và tự động

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/collection và https://shopify.dev/changelog/posts/new-collection_id-filter-added-to-products-query-filters

Kết quả: `collection_id` lọc sản phẩm thuộc một collection, không tách query theo loại collection. `collection.products` trả về thành viên của collection, gồm cả collection theo điều kiện và collection chọn tay. Engine dùng `collection_id` cùng bộ lọc đang bán, nên một cách truy vấn dùng cho cả hai loại. Chưa đối chiếu kết quả trên dev store vì chưa có session.

### Danh sách gợi ý

Nguồn:
- https://shopify.dev/docs/api/admin-graphql/2026-10/queries/collections
- https://shopify.dev/docs/api/admin-graphql/2026-10/queries/productTypes
- https://shopify.dev/docs/api/admin-graphql/2026-10/queries/productVendors
- https://shopify.dev/docs/api/admin-graphql/2026-10/queries/productTags

Kết quả: có sẵn `collections`, `productTypes`, `productVendors` và `productTags`, đều đọc được với `read_products`. `Collection.productsCount` cho số sản phẩm của collection. `productTypes` tối đa 1000 mỗi trang, `productTags` tối đa 5000, `productVendors` tối đa 1000.

### Chi phí truy vấn

Nguồn: https://shopify.dev/docs/apps/build/apis/graphql-admin/rate-limits

Kết quả: mỗi response có `extensions.cost` với `requestedQueryCost`, `actualQueryCost`, và `throttleStatus.maximumAvailable`, `currentlyAvailable`, `restoreRate`. Trước request kế tiếp, nếu `currentlyAvailable` nhỏ hơn `requestedQueryCost` của request trước thì chờ theo `restoreRate`. Khi bị throttle, chờ ít nhất 1 giây rồi thử lại.

### Lấy sản phẩm theo id

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/nodes và https://shopify.dev/docs/api/admin-graphql/2026-10/objects/Product

Kết quả: `nodes(ids:)` nhận tối đa 250 id. Với sản phẩm chọn tay, giữ sản phẩm `status: ACTIVE` và có `publishedAt`, vì `publishedAt` là thời điểm publish lên online store. `onlineStoreUrl` bằng null khi chưa publish lên kênh online store.

## O3. Giao diện quản lý Offers

Ngày: 2026-12-12

### Save Bar

Nguồn: https://shopify.dev/docs/api/app-home/apis/user-interface-and-interactions/save-bar-api

Kết quả: hai cách, không dùng cùng lúc trên một form. `data-save-bar` gắn vào `form`. Cách lập trình dùng `ui-save-bar` với `id`, rồi `shopify.saveBar.show(id)` / `hide(id)`. Nút Save là `button` có `variant="primary"`. Nút không có variant là Discard. Editor dùng state React, không phải một `form` HTML, nên dùng component `SaveBar` của `@shopify/app-bridge-react` với `open` theo trạng thái chưa lưu. Không gắn `data-save-bar`.

### Resource Picker

Nguồn: https://shopify.dev/docs/api/app-home/latest/apis/user-interface-and-interactions/resource-picker-api và https://shopify.dev/docs/api/app-home/v2.0/apis/user-interface-and-interactions/resource-picker-api

Kết quả: `shopify.resourcePicker` nhận `type: "product" | "collection"`, `multiple`, `selectionIds` dạng `gid://shopify/Product/...`, và `filter` với `draft`, `archived`, `hidden`, `variants`, `query`. `draft: false` và `archived: false` ẩn sản phẩm nháp và đã lưu trữ. `hidden: false` chỉ giữ sản phẩm đã publish lên ít nhất một sales channel. `variants: false` chỉ chọn sản phẩm. Picker chỉ trả resource mà app và người dùng được phép đọc, nên `read_products` đủ, không thêm scope. Không truyền `filter.query` và không truyền `query`, để merchant vẫn lọc theo collection trong picker. Không dùng `published_status` trên picker vì cách đó đi qua query.

Ngày: 2026-12-13

Nguồn: https://shopify.dev/docs/api/app-home/latest/apis/user-interface-and-interactions/resource-picker-api

Kết quả: `multiple` nhận `boolean | number`; với `type: "collection"` và `multiple: true`, merchant có thể chọn nhiều collection. Kết quả picker là một mảng `Collection[]`; `selectionIds` nhận resource GID để preselect collection đã lưu. Không dùng `published_status` trên picker vì cách đó đi qua query.

### App nav

Nguồn: https://shopify.dev/docs/api/app-home/app-bridge-web-components/app-nav

Kết quả: `s-app-nav` chứa `s-link`. Link có `rel="home"` đặt trang gốc và bị ẩn khỏi menu. Menu chỉ hiện Offers và Settings. Trang gốc là `/app`.

### Deep link Theme Editor

Nguồn: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: thêm app block vào template JSON bằng `https://{shop}/admin/themes/current/editor?template={template}&addAppBlockId={api_key}/{handle}&target=newAppsSection`. `{api_key}` là `client_id`. `{handle}` là tên file Liquid không có đuôi. O3 dùng `template=product` và handle `offers`, khớp `blocks/offers.liquid` sẽ tạo ở O5. Deep link section group cần `read_themes`; deep link `newAppsSection` không yêu cầu scope đó trong tài liệu này. Khối chưa tồn tại cho đến O5, nên chưa bấm thử deep link trên theme editor.

### Sắp xếp

Nguồn: `@shopify/polaris-types` 2.0.0, và `ui.md` mục sắp xếp.

Kết quả: Polaris App Home không có thành phần kéo thả để đổi thứ tự. `s-ordered-list` chỉ để hiển thị. Không thêm thư viện. Danh sách dùng kéo thả HTML và nút Up/Down để sắp bằng bàn phím.

Chưa mở được admin trong trình duyệt tự động: trang preview chuyển sang đăng nhập Shopify, không có phiên đăng nhập trong trình duyệt đó.

### Tên merchant đang đăng nhập trên Home

Ngày: 2026-12-14

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/currentStaffMember, https://shopify.dev/docs/api/admin-graphql/2026-10/objects/StaffMember, và https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/user-api

Kết quả: Shopify Admin App Bridge `shopify.user()` chỉ trả `accountAccess` và `locale`; không trả tên hoặc email, nên không thể lấy lời chào từ email qua API này và không nên suy diễn tên từ email. Admin GraphQL `currentStaffMember` đại diện nhân viên đang thực hiện request; trả `name`, `firstName`, `lastName` và `email`, nhưng có thể trả `null` nếu request không được thực hiện thay mặt staff member. `StaffMember` yêu cầu scope `read_users`, và Shopify giới hạn scope này cho finance embedded app hoặc app cài trên Shopify Plus/Advanced, cần Shopify Support bật. Thử nghiệm thực tế ngày 2026-12-13: `pnpm run dev` trên `dhd-bowlful-dev` bị từ chối với `app_access: read_users`; `shopify app deploy` bị từ chối tạo version với `scopes: read_users`. Do đó Home tiếp tục dùng lời chào chung "Welcome" và không truy vấn thông tin cá nhân; chỉ cân nhắc `currentStaffMember` nếu Shopify cho phép scope trên app/store này.

Query theo tài liệu:

```graphql
query CurrentStaffMember {
  currentStaffMember {
    name
    email
  }
}
```

### `Product.variantsCount`

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/objects/Product

Kết quả: `variantsCount` là `Count`, số variant gắn với sản phẩm. Bảng sản phẩm đã chọn dùng số variant merchant chọn trong Resource Picker khi có. Khi mở lại offer, nếu chưa có danh sách variant đã lưu thì hiện `variantsCount`.

## O4. Phục vụ gợi ý

Ngày: 2026-12-12

### Scope `write_app_proxy`

Nguồn: https://shopify.dev/docs/apps/build/online-store/app-proxies và https://shopify.dev/docs/api/usage/access-scopes

Kết quả: tài liệu app proxy ghi "Configuring an app proxy requires the `write_app_proxy` access scope." Danh sách scope mô tả `write_app_proxy` là quyền cấu hình app proxy. Owner đã duyệt thêm scope này cùng `read_products`.

### Cấu hình app proxy

Nguồn: https://shopify.dev/docs/apps/build/online-store/app-proxies và https://shopify.dev/docs/apps/build/cli-for-apps/app-configuration

Kết quả: `[app_proxy]` cần `url`, `prefix`, và `subpath`. `prefix` dùng `apps`. `subpath` là `bowlful`. `url` tương đối `/apps/bowlful`, nên `/apps/bowlful/offer` và `/apps/bowlful/event` tới route cùng đường dẫn của app. Child path được chuyển tiếp.

### Xác thực chữ ký app proxy

Nguồn: https://shopify.dev/docs/apps/build/online-store/app-proxies/authenticate-app-proxies và `@shopify/shopify-app-react-router` `authenticate.public.appProxy`

Kết quả: thư viện kiểm tra HMAC query bằng `signator: "appProxy"`. Chữ ký là HMAC-SHA256 hex của các tham số đã sắp xếp, dùng app secret. Chữ ký sai làm thư viện ném Response 400. Route đổi thành 401 theo spec. Test chữ ký sai trả 401. Test chữ ký đúng phục vụ offer.

### Webhook sản phẩm

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/enums/WebhookSubscriptionTopic

Kết quả: `products/create`, `products/update`, và `products/delete` đều cần `read_products`. `products/update` cũng xảy ra khi sản phẩm được đặt hàng hoặc variant đổi. Topic trong TOML dùng dạng `products/create`. Route `/webhooks/products` xác thực HMAC, trả 401 khi sai, và chỉ đặt `membersDirty` cho offer `active`.

### `collections/update` và thành viên collection

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/enums/WebhookSubscriptionTopic

Kết quả: `collections/update` xảy ra khi collection được cập nhật, gồm khi sản phẩm được thêm hoặc bỏ thủ công, hoặc khi rule của collection đổi. Nó không fire khi thay đổi thuộc tính sản phẩm làm sản phẩm khớp hoặc không khớp rule. Vì vậy dữ liệu cũ vẫn được phục vụ, và offer được làm mới lại nếu `membersRefreshedAt` quá 30 phút. Không đăng ký topic collection trong O4 vì ticket chỉ yêu cầu webhook sản phẩm.

### Token ngoại tuyến hết hạn

Nguồn: https://shopify.dev/docs/apps/build/authentication-authorization/migrate-to-expiring-offline-access-tokens và https://shopify.dev/docs/api/shopify-app-react-router/latest/unauthenticated/unauthenticated-admin

Kết quả: `future.expiringOfflineAccessTokens` đang bật. `unauthenticated.admin(shop)` dùng session ngoại tuyến và thư viện làm mới token khi đã hết hạn hoặc sắp hết hạn trong 5 phút, rồi lưu lại. Làm mới nền gọi hàm này thay vì đọc token thô. Lỗi 401 hoặc thiếu session không đánh dấu shop đã gỡ. Test giữ `uninstalledAt` là null sau lỗi 401 và sau lần làm mới nền không có session.

Chưa gọi app proxy trên storefront thật: khối theme thuộc O5, và cấu hình proxy trên dev store cần app được cài lại hoặc CLI cập nhật config sau khi scope mới được chấp nhận.

## O5. Khối hiển thị trên storefront

Ngày: 2026-12-12

### Cấu trúc theme app block

Nguồn: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: extension nằm trong `extensions/offers-block/`, với `shopify.extension.toml` kiểu `theme`, `blocks`, `assets`, và `locales`. Schema app block cần `name` và `target`. `name` nên dưới 25 ký tự. `target: "content"` là giá trị hiện tại cho app block. `section` vẫn được hỗ trợ và hoạt động giống `content`, nhưng block mới nên dùng `content`. `javascript` và `stylesheet` trỏ tới file trong `assets`. `enabled_on.templates` giới hạn template. Block dùng tên `Offers`, target `content`, và chỉ template `product`. Spec ghi "target section" theo nghĩa block gắn vào section của trang sản phẩm, không phải giá trị schema cũ `section`.

### Deep link Theme Editor

Nguồn: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: thêm app block vào template JSON bằng `template=product&addAppBlockId={api_key}/{handle}&target=newAppsSection`. `{handle}` là tên file Liquid không có đuôi, nên handle là `offers` từ `blocks/offers.liquid`. Link hiện có trong admin đã dùng handle này. Chưa bấm deep link trên theme editor trong phiên này.

### App embed cho trang sản phẩm

Ngày: 2026-12-13

Nguồn: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: app block không được theme thêm sẵn sau khi cài app. Merchant phải thêm block từ Theme Editor. App embed dùng `target: "body"` và mặc định tắt sau khi cài. Deep link bật embed là `https://{shop}/admin/themes/current/editor?context=apps&template={template}&activateAppId={api_key}/{handle}`, với `{handle}` là tên file Liquid. File `blocks/offers-embed.liquid` có handle `offers-embed`, chỉ render trên trang sản phẩm. Nút mở Theme Editor dùng deep link này. Chưa bật embed trên theme editor trong phiên này.

### `request.design_mode` và `routes.root_url`

Nguồn: https://shopify.dev/docs/api/liquid/objects/request và https://shopify.dev/docs/api/liquid/objects/routes

Kết quả: `request.design_mode` là true trong theme editor. `routes.root_url` là đường dẫn gốc của storefront, ví dụ `/`. Block ghi id sản phẩm, `routes.root_url`, và cờ design mode vào `data-*`.

### Ajax product, cart, và thị trường

Nguồn: https://shopify.dev/docs/api/ajax/reference/product, https://shopify.dev/docs/api/ajax/reference/cart, https://shopify.dev/docs/api/ajax, và https://shopify.dev/docs/storefronts/themes/markets/multiple-currencies-languages

Kết quả: `GET /{locale}/products/{handle}.js` trả JSON sản phẩm. Giá là số nguyên theo đơn vị nhỏ nhất của tiền tệ, ví dụ `12900`. Mọi thuộc tính tiền được trả theo presentment currency của khách. `available` cho biết sản phẩm còn bán. `variants` có `id`, `title`, `price`, `available` và tối đa 250 variant. `GET /{locale}/cart.js` trả `items` và `currency`. `POST /{locale}/cart/add.js` nhận `{ items: [{ id, quantity }] }`, trong đó `id` là id variant. Request Ajax dùng `window.Shopify.routes.root`, giá trị luôn kết thúc bằng `/`, để giữ tiền tố ngôn ngữ hoặc thị trường.

### Variant trong Admin GraphQL preview

Ngày: 2026-12-14

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/objects/Product và https://shopify.dev/docs/api/admin-graphql/2026-10/objects/ProductVariant

Kết quả: `Product.variants(first: 250)` trả connection các variant. `ProductVariant` cung cấp `id`, `title` và `availableForSale`; query này dùng scope hiện có `read_products`. Admin preview tải variant cho tối đa 8 card đang hiển thị. Đối chiếu tài liệu Shopify; chưa chạy truy vấn trên dev store trong phiên này.

### Định dạng giá

Nguồn: https://shopify.dev/docs/api/ajax/reference/product và https://shopify.dev/docs/storefronts/themes/pricing-payments/currency-formatting

Kết quả: tài liệu theme định dạng tiền bằng filter Liquid `money`, không công bố `Shopify.formatMoney` như API bắt buộc. Giá từ `/{locale}/products/{handle}.js` đã theo presentment currency của market hiện tại, nên không nhân thêm `Shopify.currency.rate`. Block định dạng số tiền đó bằng `Intl.NumberFormat` với `Shopify.currency.active`, hoặc `cart.currency` khi không có mã tiền đang chọn.

### Làm mới giỏ sau khi thêm

Ngày: 2026-12-13

Nguồn: https://shopify.dev/docs/api/ajax/reference/cart và https://shopify.dev/docs/storefronts/themes/best-practices/performance/use-section-rendering-api

Kết quả: Cart API hỗ trợ bundled section rendering, tối đa năm section. Section trả về HTML trong `sections`. Section lỗi trả `null`. Thay toàn bộ HTML của section làm cart drawer trống cho tới khi tải lại trang. Block giờ hỏi `getSectionsToRender` của `cart-drawer` hoặc `cart-notification`, gửi các section đó trong `cart/add.js`, rồi gọi `renderContents` của theme với phản hồi. Nếu theme không có hàm đó, block chỉ cập nhật số lượng giỏ và gửi `cart:refresh`. Bản `dhd-bowlful-dev-8` đã deploy. Chưa thêm sản phẩm trên storefront từ phiên này vì cửa hàng đang khóa bằng mật khẩu.

### Hiệu năng storefront

Nguồn: https://shopify.dev/docs/apps/build/performance/storefront

Kết quả: Shopify đo Lighthouse trước và sau khi cài app, trên trang chủ, trang sản phẩm, và trang collection. Ticket yêu cầu điểm không giảm quá 10 và đo trên ít nhất ba theme, gồm Dawn. `offers.js` sau khi thu gọn là 9883 byte, gzip 2939 byte. Chưa đo Lighthouse trên dev store vì chưa mở được storefront với block đã thêm vào ba theme.

### Deploy app dev

Lệnh: `shopify app deploy --allow-updates --no-input`

Kết quả: lần đầu theme check báo `offers.js` 11457 B vượt ngưỡng 10000 B, nhưng version vẫn được phát hành. Sau khi thu gọn file, lần deploy sau qua theme check và phát hành `dhd-bowlful-dev-4`. Bản lint sạch được deploy lại sau đó.

## Điều hướng quay lại trang chi tiết offer

Ngày: 2026-12-13

Nguồn: https://shopify.dev/docs/api/app-home/latest/web-components/layout-and-structure/page và https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/breadcrumbs

Kết quả: `s-page` nhận liên kết quay lại qua slot `breadcrumb-actions`. Trong app nhúng, title bar của Shopify admin hiện chữ của liên kết đầu tiên. Nhãn nên là tên trang cha. Trang chi tiết offer dùng `s-link` với `href="/app/offers"` và nhãn `Offers`. Khi form chưa lưu, điều hướng chờ xác nhận rời trang nếu Save Bar đang hiện.

## App embed trang sản phẩm

Ngày: 2026-12-13

Nguồn: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: app embed dùng `target` là `body`, `head`, hoặc `compliance_head`. Embed bị tắt sau khi cài app. Merchant bật trong Theme settings > App embeds, rồi lưu theme. Deep link kích hoạt embed là `https://{shop}/admin/themes/current/editor?context=apps&template={template}&activateAppId={api_key}/{handle}`. Handle là tên file Liquid không có phần mở rộng. `enabled_on` giới hạn embed theo template. File `blocks/offers-embed.liquid` dùng target `body` và handle `offers-embed`. Tên hiện trong theme editor là `Dhd Bowlful`. Nút mở theme editor dùng deep link này với template `product`. Embed chỉ có phạm vi Liquid toàn cục của trang. Trên trang sản phẩm, object `product` có sẵn. Chưa bấm deep link trong theme editor vì trình duyệt kiểm tra bị chuyển tới trang đăng nhập Shopify.

Khối storefront dùng thuộc tính `hidden` trước khi có sản phẩm. Phần tử `hidden` không có hộp layout, nên IntersectionObserver không chạy và khối không tải offer. Script giờ gọi tải offer ngay khi khối có mặt. Bản `dhd-bowlful-dev-6` đã deploy và theme check đã chạy trong lệnh deploy. Storefront dev đang khóa bằng mật khẩu, nên chưa mở trang sản phẩm từ phiên kiểm tra này. Offer `test` đang active, member trigger là sản phẩm `11116847694135`, và hai member gợi ý đã có handle.

## Home: tên merchant và trạng thái app embed

Ngày: 2026-12-13

Nguồn: https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/user-api, https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/app-api, và https://shopify.dev/docs/api/admin-graphql/latest/objects/StaffMember

Kết quả: App Bridge `shopify.user()` trên Shopify Admin không trả tên merchant; kết quả chỉ có `accountAccess` và `locale`. GraphQL `StaffMember` có `name`, nhưng yêu cầu `read_users`; Shopify giới hạn scope này cho finance embedded app hoặc store Shopify Plus/Advanced và cần Shopify Support bật. `shopify.app.extensions()` trả activations của theme app extension; tài liệu xác nhận dữ liệu này chỉ lấy từ published theme và không cần thêm scope. Embed được nhận diện bằng handle `offers-embed`, target `body`, với status `active` tương ứng "On". Chỉ xác minh qua tài liệu Shopify; chưa mở app trên dev store để xác nhận response runtime.

## O12. Rich text title bằng TipTap

Ngày: 2026-12-23

Nguồn: https://tiptap.dev/docs/editor/getting-started/install/react, https://www.npmjs.com/package/@tiptap/react, https://tiptap.dev/docs/editor/extensions/marks/text-style, https://tiptap.dev/docs/editor/extensions/marks/color

Kết quả: Dùng TipTap v3 (ProseMirror) cho ô "Title upsell" và ô "Add button" (button không emoji; `parseButtonRuns` strip `\p{Extended_Pictographic}` và cap 24). Deps cài ở workspace root: `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-text-style`, `@tiptap/extension-color` (đều `^3.35.3`, MIT, hỗ trợ React 19). TipTap là **headless — không có component toolbar dựng sẵn**; mình tự dựng toolbar bằng Polaris web components.

`StarterKit` **không** gồm `textStyle`; `@tiptap/extension-text-style` v3 export `TextStyle`, `Color`, **`FontSize`** (và BackgroundColor/FontFamily/LineHeight) dưới dạng named exports — không cần extension-color/font-size riêng. `FontSize` thêm command `setFontSize`/`unsetFontSize` và lưu trên mark `textStyle` attr `fontSize`. SSR: phải đặt `immediatelyRender: false` trong `useEditor` để tránh hydration mismatch.

Toolbar dùng Polaris: nút Bold/Italic là `s-button` với icon chuẩn `text-bold`/`text-italic`. Font size dùng `s-button` + `s-menu` (`commandFor`) liệt kê px `12/14/16/18/20/24/28/32` — không `s-select`. Màu dùng swatch `s-button` mở `s-popover`: `s-color-picker` (`change` trả hex) rồi `s-text-field` hex bên dưới. Tài liệu Color picker: https://shopify.dev/docs/api/app-home/v2.0/web-components/forms/color-picker ; Popover: https://shopify.dev/docs/api/app-home/v2.0/web-components/overlays/popover ; Menu: https://shopify.dev/docs/api/app-home/latest/web-components/actions/menu. Swatch luôn hiện màu default khi chưa chọn (`#303030` chữ, `#ffffff` nền). Fill Title upsell ghi `style.backgroundColor`; Add button ghi `style.buttonBackground`.

Title **không lưu HTML**: ProseMirror doc được convert sang model "runs" an toàn `{ text, bold?, italic?, color?, size?, custom? }` (`docToRuns`), server sanitize qua `parseTitleRuns` (chỉ giữ bold/italic/custom true + color hex + size trong allowlist `["12px","14px","16px","18px","20px","24px","28px","32px"]`, cap 60 ký tự). `custom` đánh dấu chữ đã chỉnh lúc bôi đen; toolbar khi không selection bỏ qua các run đó. Preview/storefront bỏ qua `custom`. và cả preview (React, không `innerHTML`) lẫn storefront (`offers.js`, dùng `createTextNode`/`textContent` + `style.color`/`style.fontSize`) dựng lại từ runs → không có bề mặt XSS (size chỉ nhận giá trị allowlist nên gán thẳng vào `style.fontSize` an toàn). Plain `title` vẫn được derive từ runs (`runsToPlainText`) để giữ validation cũ và fallback. Nút Add trên preview và storefront wrap chữ dài trong card (`overflow-wrap: anywhere`). Save offer trước đó fail vì process `shopify app dev` giữ PrismaClient tạo trước `prisma generate` nên không nhận `buttonText`/`buttonRich`; cần restart dev sau generate.

## O10. Color field của Polaris App Home

Ngày: 2026-12-23

Nguồn: https://shopify.dev/docs/api/app-home/latest/web-components/forms/color-field, https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/color-picker

Kết quả (cập nhật 2026-12-24): năm hàng `s-color-field` trong Appearance đã bỏ. Style còn `backgroundColor` và `buttonBackground`, chọn trên toolbar Title upsell / Add button. Map `--bf-bg` / `--bf-btn-bg`. Default swatch `#ffffff` không lưu vào DB khi merchant chưa chọn. Product card CSS fallback `#ffffff` (trước đó `transparent`). Nền cả khối CSS fallback cũng `#ffffff` (trước đó `transparent`). Nút Reset trên heading Appearance đưa title/button/style về default. `parseOfferStyle` bỏ `textColor`, `cardBackground`, `buttonTextColor` nếu còn trong JSON cũ.

## O11. Show on cart page

Ngày: 2026-12-24

### App block trên cart template

Nguồn: https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks, https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates, https://shopify.dev/docs/storefronts/themes/architecture/templates/cart, https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: JSON templates hỗ trợ mọi template type trừ gift_card và các file agent. `cart` là template hợp lệ, render `/cart`. App block gắn vào section hỗ trợ `@app`, hoặc merchant thêm block vào Apps wrapper trên JSON template. `enabled_on.templates` giới hạn template. Một block `Offers` dùng `enabled_on.templates: ["product", "cart"]`; không cần block riêng. App embed dùng cùng danh sách template.

### Context Liquid cart page

Nguồn: https://shopify.dev/docs/api/liquid/objects/cart, https://shopify.dev/docs/api/liquid/objects/line_item, https://shopify.dev/docs/api/liquid/objects/request

Kết quả: `request.page_type` gồm `cart`. Object `cart` có `items` (mảng `line_item`), `item_count`, `empty?`. Mỗi `line_item` có `product_id`. Trên cart page không có object `product` của trang sản phẩm, nên block không đọc `product.id`. Block cart chỉ gắn `data-bf-page="cart"`; JS lấy danh sách product id từ Ajax cart.

### Lấy product id trong giỏ ở storefront JS

Nguồn: https://shopify.dev/docs/api/ajax/reference/cart, https://shopify.dev/docs/api/ajax

Kết quả: `GET /{locale}/cart.js` trả `items`, mỗi item có `product_id`. Request dùng `window.Shopify.routes.root`. Form cart theo tài liệu cart template có `action="{{ routes.cart_url }}"`. Theme Refresh trên local-store có form `/cart` trong cart drawer và form chính; embed cart chỉ chèn sau `main form[action*='/cart']` hoặc `#MainContent form[action*='/cart']`. Refresh đổi số lượng/xóa món bằng Ajax, không full reload; JS đọc lại `cart.js` sau `/cart/change`, `/cart/update`, `/cart/add` hoặc request `section_id`.

### Deep link Theme Editor

Nguồn: https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration

Kết quả: deep link app block nhận `{template}` của JSON template, gồm cart nếu theme có `cart.json`. Deep link app embed chỉ liệt kê `product`, `collection`, `article`, `blog`. Nút Open theme editor giữ template `product`. Merchant thêm block Offers trên cart template trong Theme Editor.

`validate.mjs` của skill Liquid không chạy được trong môi trường này vì thiếu `@shopify/theme-check-common`. Fallback `pnpm exec shopify theme check --path extensions/offers-block`. Live Refresh local-store (2026-12-24): cart có Chew Toy thì khối hiện dưới line items, nền trắng, không gợi ý lại Chew Toy. Xóa món cuối bằng icon thùng rác (theme cập nhật Ajax, không full reload): sau khoảng 2 giây khối biến mất, trang còn "Your cart is empty". Giỏ trống khi tải lại `/cart` cũng không hiện khối.

### Cart drawer (chưa implement, 2026-12-24)

Nguồn: https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks, https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration, https://github.com/Shopify/dawn/blob/main/sections/cart-drawer.liquid, https://github.com/Shopify/dawn/blob/main/sections/main-cart-footer.liquid

Kết quả: App block chỉ gắn được vào section JSON template hoặc section hỗ trợ `@app`. Dawn `main-cart-footer` (cart page) có `@app`. Dawn `sections/cart-drawer.liquid` không có schema, chỉ `{%- render 'cart-drawer' -%}` — merchant không thêm app block vào drawer. App embed `target: body` inject trước `</body>` và có thể giới hạn `enabled_on.templates`. Embed hiện tại chỉ `product` và `cart`, nên trang collection/home không có embed; drawer vẫn mở được từ các trang đó. Muốn hiện offer trong drawer phải dùng embed + JS chèn vào footer drawer, bật embed trên mọi template có drawer, và gắn lại sau khi theme replace HTML drawer.

### O13. Cart drawer footer selector (2026-12-24)

Nguồn: Dawn `snippets/cart-drawer.liquid` tải từ https://raw.githubusercontent.com/Shopify/dawn/main/snippets/cart-drawer.liquid; live Refresh trên `local-store-brl3nsp2.myshopify.com` (drawer mở trên trang Aquarium Heater 50 W); Shopify section schema `enabled_on.templates` nhận `["*"]` tại https://shopify.dev/docs/storefronts/themes/architecture/sections/section-schema

Kết quả: Dawn footer là `<div class="drawer__footer">` chứa note tùy chọn rồi `<div class="cart-drawer__footer">` với totals và checkout. Live Refresh cùng hai class: console trả `DIV.drawer__footer | DIV.cart-drawer__footer`; `.cart-drawer__footer` nằm trong `.drawer__footer`, con trực tiếp là `DIV.totals` rồi tax note. Gắn khối làm con đầu của `.drawer__footer` đặt offer trên cùng footer, phía trên estimated total và Checkout. Theme không có hai node đó thì JS bỏ qua. Embed drawer cần `enabled_on.templates: ["*"]` vì drawer mở từ Home/Catalog/Product.

## O13. Show on cart drawer

Ngày: 2026-12-24

Nguồn: live Refresh `local-store-brl3nsp2.myshopify.com`; Dawn `snippets/cart-drawer.liquid`; https://shopify.dev/docs/storefronts/themes/architecture/sections/section-schema

Kết quả VERIFY selector: xem mục O11 Cart drawer footer selector. JS gắn clone vào đầu `.drawer__footer`, dự phòng `.cart-drawer__footer`. Không có hai node đó thì bỏ qua.

Live Refresh local-store (2026-12-24), offer test123 bật Cart drawer: drawer trên product page và Home hiện khối trên cùng footer, phía trên Estimated total; không gợi ý lại Aquarium Heater đang trong giỏ. Xóa món cuối: drawer còn "Your cart is empty", không còn khối. Thêm lại bằng Add to cart: drawer mở lại và khối hiện. Trên `/cart`, khối cart page vẫn hiện dưới line items; mở drawer thì khối drawer cũng hiện. Dawn chưa mở live; selector lấy từ source snippet.

## O9. Component tabs của Polaris App Home

Ngày: 2026-12-23

Nguồn: https://shopify.dev/docs/api/app-home/latest/web-components

Kết quả: Thư viện Polaris App Home web components **không có component tabs** (không `s-tabs`). Danh sách Layout and structure chỉ có Box, Divider, Grid, Ordered/Unordered list, Page, Query container, Section, Stack, Table. Vì vậy editor dựng "tabs" bằng `s-button-group gap="none"` với hai nút Offer/Display (nút đang chọn dùng `variant="primary"`, nút kia `secondary`; nút có lỗi validation đổi `tone="critical"`), nội dung mỗi tab bọc trong `<div hidden={...}>` để giữ nguyên state/effect của ProductSelector khi chuyển tab. Tiện thể xác nhận cho O10: Polaris **có** `Color field` và `Color picker` (mục Forms), dùng được cho phần Appearance sau này.

## Khai báo network access (`[network_access]`)

Ngày: 2026-12-23

Nguồn: https://shopify.dev/docs/apps/build/security/storefront/declare-network-access và https://shopify.dev/docs/apps/build/cli-for-apps/app-configuration

Kết quả: Từ 2026-12-08, app chạy code trên online store (theme app extension/app embed hoặc app proxy) bắt buộc khai báo `allowed_sources` trong section `[network_access]` của `shopify.app.toml`. `allowed_sources` là mảng các origin HTTPS/WSS bên ngoài mà code storefront tải về hoặc gửi request tới. Shopify tự phục vụ file trong `assets/` và trang app proxy phục vụ từ chính domain store, nên không liệt kê. Code storefront của app chỉ gọi cùng domain store (app proxy `/apps/bowlful/*`, `/products/*.js`, `/cart.js`, `/cart/add.js`), không có server bên ngoài, nên khai báo `allowed_sources = [ ]` (list rỗng vẫn tính là một khai báo hợp lệ). Đã thêm `[network_access]` vào cả ba file toml (base/dev/production). `shopify app dev` đã chạy qua và báo "dev preview is ready" không còn lỗi.

## Manual blocks và cart drawer nhiều theme (2026-12-28)

Nguồn: https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/app-api, https://shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration, https://github.com/Shopify/dawn/blob/main/snippets/cart-drawer.liquid, https://github.com/Shopify/horizon/blob/main/snippets/cart-drawer.liquid, https://github.com/Shopify/Timber/blob/master/snippets/ajax-cart-template.liquid

Kết quả: `shopify.app.extensions()` trả vị trí của từng theme app block trên published theme, ví dụ `template--product.custom/main/my_app_product_rating_GPzUYy`, không cần thêm scope. Deep link `addAppBlockId` thêm app block vào JSON template product hoặc cart; mở template không kèm `addAppBlockId` để sửa block đã có. Dawn đặt footer drawer trong `.drawer__footer`; Horizon đặt trong `#cart-drawer .cart-drawer__summary` (flex column, align-items center); Timber dùng `.ajaxcart__footer`. Đối chiếu thêm danh sách selector drawer của nhiều theme trong dự án snap-cart-drawer trên máy. JS tách phần nhận diện drawer sang `bowlful-cart-drawer.js` để mỗi file dưới 10 KB.

## O14. Discount upsell

Ngày: 2026-12-28
API đối chiếu: Admin GraphQL `2026-07`/`2026-10`, Discount Function `2026-10`.

Nguồn: https://shopify.dev/docs/api/usage/access-scopes, https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/discountAutomaticAppCreate, https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/discountAutomaticAppUpdate, https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/discountAutomaticDeactivate, https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/discountAutomaticActivate, https://shopify.dev/docs/api/functions/2026-10/discount, https://shopify.dev/docs/api/functions/2026-10, https://shopify.dev/docs/apps/build/discounts/build-discount-function, https://shopify.dev/docs/api/ajax/reference/cart

Kết quả:
- `write_discounts` bắt buộc để tạo và sửa automatic app discount. Scope này cũng cho đọc `discountNodes`.
- `discountAutomaticAppCreate` nhận `functionHandle`, `discountClasses: [PRODUCT]`, `startsAt`, và metafield JSON. Handle function là `bowlful-discount`.
- Function đọc line property bằng `attribute(key: "_bowlful_offer")`. Ajax `/cart/add.js` nhận `properties`.
- Percentage trong Function là số từ 0 đến 100, không phải 0 đến 1.
- Fixed amount dùng `fixedAmount.amount` và `appliesToEachItem`. `presentmentCurrencyRate` đổi discount từ tiền shop sang tiền khách.
- Metafield Function trên 10.000 byte không được trả về. Cấu hình được chia thành 8 metafield, mỗi cái dưới 9.500 byte.
- Giá Ajax product theo presentment currency. Card nhân số tiền shop với `Shopify.currency.rate` khi tiền khách khác tiền shop. Tỷ giá này có trên storefront qua `content_for_header`; trang tham chiếu shopify.dev không mô tả object đó. Checkout dùng `presentmentCurrencyRate` của Function.