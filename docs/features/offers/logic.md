# Offers (Cross-sell): Logic v1

Trạng thái: **SPEC ONLY, chờ owner duyệt.** Chưa implement.
Xem thêm: `ui.md` (giao diện), `tech.md` (kỹ thuật), `tickets.md` (việc cần làm).

## 1. Khái niệm

- **Offer**: một quy tắc "khi khách xem sản phẩm thuộc nhóm A thì gợi ý sản phẩm thuộc nhóm B".
- **Loại (type)**: v1 chỉ có `cross_sell`. Về sau: `upsell` (đổi sang bản tốt hơn) và `post_purchase` (extension riêng của Shopify, cần xin quyền). Giao diện và dữ liệu đã chừa chỗ cho các loại này.
- **Bộ chọn sản phẩm (Selector)**: cách merchant chỉ ra "nhóm A" và "nhóm B". Dùng chung một thành phần cho cả hai phía.
- **Vị trí (Placement)**: nơi gợi ý hiển thị. Product page, Cart page và Cart drawer bật hoặc tắt độc lập.
- Offer **không** lưu bản sao catalog. Nhóm sản phẩm được tính từ Shopify rồi lưu danh sách mã sản phẩm để phục vụ nhanh (xem `tech.md`).

## 2. Thuộc tính của một Offer

| Trường | Ý nghĩa | Ràng buộc |
|---|---|---|
| name | Tên nội bộ cho merchant | Bắt buộc, tối đa 60 ký tự |
| type | Loại offer | `cross_sell` |
| status | Trạng thái | `inactive`, `active` |
| priority | Thứ tự ưu tiên | Số nguyên, 0 là cao nhất, kéo thả để đổi |
| trigger | Nhóm A: khi khách xem sản phẩm thuộc nhóm này | Một Selector, bắt buộc |
| recommend | Nhóm B: sản phẩm được gợi ý | Một Selector, bắt buộc |
| orderMode | Cách sắp xếp nhóm B | Lưu `manual`. Merchant kéo thả thứ tự trên bảng sản phẩm. |
| order | Thứ tự do merchant sắp, chỉ dùng khi `manual` | Danh sách mã sản phẩm, tối đa 50 vị trí; phần còn lại theo sau theo thứ tự Shopify trả về |
| excluded | Sản phẩm bị loại thủ công khỏi nhóm B | Không giới hạn cứng; hiện ở mục "Removed" để khôi phục |
| limit | Số món hiển thị tối đa | 1 đến 8, mặc định 4 |
| skipInCart | Bỏ qua món đã có trong giỏ | Mặc định bật |
| placements | Nơi hiển thị | Bất kỳ tổ hợp nào của `product_page`, `cart_page`, `cart_drawer`, kể cả mảng rỗng. Offer mới mặc định `["product_page"]`. Product page và Cart page chỉ hiển thị qua **Upsell block** do merchant tự thêm. Chỉ Cart drawer được app embed tự chèn. |
| title | Tiêu đề khối hiển thị cho khách | Tối đa 60 ký tự, mặc định "You might also need" |
| discountType | Loại giảm giá cho sản phẩm Recommend | `none`, `percent`, `amount`. Offer mới mặc định `none`. |
| discountValue | Mức giảm | `percent`: số nguyên 1–100. `amount`: số tiền theo tiền tệ shop, lớn hơn 0. `none`: không dùng. |

## 3. Bộ chọn sản phẩm (Selector)

Ba chế độ, dùng được ở cả hai phía:

1. **Specific products**: chọn tay từng sản phẩm bằng bộ chọn sản phẩm có sẵn của Shopify (Resource Picker). Bảng đã chọn hiện ảnh, tên và số variant đã chọn. Chỉ nhóm Recommend cần kéo thả để đổi thứ tự; nhóm trigger không có thứ tự. Variant đã chọn được lưu cùng selector để hiện lại số lượng.
2. **Collections**: chọn một hoặc nhiều collection có sẵn bằng Resource Picker của Shopify. Sản phẩm khớp nếu thuộc ít nhất một collection được chọn; sản phẩm xuất hiện ở nhiều collection chỉ tính một lần. Các collection đã chọn hiện trong bảng với tên và số sản phẩm.
3. **Products that match**: đặt điều kiện.

### Điều kiện (chế độ 3)

- Merchant chọn field bằng năm checkbox xếp dọc; field được chọn mới hiện ô tìm kiếm và dropdown giá trị ngay bên dưới.
- Trong mỗi field, khớp bất kỳ giá trị nào đã chọn (OR). "Match all" (AND) hoặc "Match any" (OR) áp dụng giữa các field đã chọn.
- Có thêm phần **"Except products that match"** với radio Specific products / Collections. Merchant chọn nhiều sản phẩm hoặc nhiều collection bằng Resource Picker; sản phẩm có ID được chọn hoặc thuộc bất kỳ collection nào đã chọn sẽ bị loại. Danh sách rỗng nghĩa là không loại trừ.
- Tag, product type, vendor và collection dùng giá trị từ danh sách store có thể tìm kiếm và chọn nhiều. Title cho phép nhập từ tự do; nhấn Enter để thêm từng từ làm chip có thể xóa.

| Trường | Phép so sánh | Ghi chú |
|---|---|---|
| Tag | is | Gợi ý giá trị từ các tag có trong store |
| Product type | is | Gợi ý từ các loại sản phẩm có trong store |
| Vendor | is | Gợi ý từ các nhà cung cấp có trong store |
| Title | has the word | Tìm theo từ, không phải chuỗi con. Chưa chắc khớp mọi kiểu viết, xem VERIFY trong `tech.md` |
| Collection | is | Chọn từ danh sách collection |

- Luôn tự thêm điều kiện ẩn: chỉ lấy sản phẩm **đang bán** (trạng thái active) và hiển thị được trên cửa hàng online (VERIFY cách lọc).
- Ít nhất một field chính và một giá trị trong mỗi field đã chọn. Không cho phép "khớp tất cả sản phẩm" trừ khi merchant chọn rõ "All products".
- Tối đa 10 giá trị mỗi phần. Giá trị không rỗng, tối đa 100 ký tự.
- Hiển thị ngay số sản phẩm khớp và 10 sản phẩm đầu để xem trước.
- Nếu khớp hơn 5.000 sản phẩm: cảnh báo "Very broad selection" và chỉ dùng 5.000 đầu.

### Gợi ý từ store của merchant

Khi mở bộ chọn, hiện các lối tắt từ chính dữ liệu của store: collection và loại sản phẩm, kèm số sản phẩm. Bấm "Use" thì điền sẵn bộ chọn. Giúp một store đã tổ chức tốt có nhóm chỉ bằng một cú bấm.

## 4. Offer nào được áp dụng cho một sản phẩm đang xem

1. Lấy các offer `active` của shop, theo `priority` tăng dần.
2. Offer **đầu tiên** mà sản phẩm đang xem thuộc nhóm A sẽ thắng. Mỗi trang chỉ hiển thị một offer (v1).
3. Ứng viên = nhóm B, trừ sản phẩm bị loại, trừ chính sản phẩm đang xem.
4. Sắp xếp: theo thứ tự merchant đã kéo thả, các sản phẩm còn lại theo sau. Offer lưu `orderMode` là `manual`.
5. Phía khách (storefront) lọc tiếp: hết hàng, đã có trong giỏ (nếu bật `skipInCart`), không tải được. Lấy `limit` món đầu tiên còn lại. Các món xếp sau vị trí `limit` là **dự phòng**: chúng thay thế khi món phía trước bị lọc.
6. Nếu không còn món nào: **ẩn hoàn toàn khối**, không để khung trống.

## 4.1 Offer nào được áp dụng trên cart page

1. Chỉ offer `active` có `cart_page` trong placements mới được xét. Offer chỉ có `product_page` không hiện trên cart.
2. Giỏ trống thì không hiện khối. Khi khách xóa món cuối trên cart page mà theme không tải lại trang, khối cũng phải ẩn.
3. Hiện offer nếu **bất kỳ món nào trong giỏ** thuộc nhóm A. Nhiều offer khớp thì offer priority cao nhất thắng. Mỗi trang chỉ hiện một offer.
4. Ứng viên = nhóm B, trừ sản phẩm bị loại, **luôn trừ mọi món đã có trong giỏ** (kể cả khi merchant tắt Skip items already in the cart).
5. Storefront lọc tiếp hết hàng, không tải được, rồi lấy `limit` món. Không còn món thì ẩn khối.
6. Product page chỉ phục vụ offer có `product_page`, độc lập với checkbox Cart page.

## 4.2 Offer nào được áp dụng trên cart drawer

1. Chỉ offer `active` có `cart_drawer` trong placements mới được xét. Bật Cart page không tự bật drawer, và ngược lại.
2. Logic khớp giỏ giống mục 4.1: giỏ trống thì ẩn; bất kỳ món nào trong giỏ thuộc nhóm A thì hiện; nhiều offer thì priority cao nhất thắng; luôn trừ mọi món đã có trong giỏ.
3. Khối gắn **trên cùng footer** của cart drawer, phía trên estimated total và nút checkout.
4. Theme không có cart drawer thì bỏ qua, không hiện lỗi.
5. App embed phải bật. Merchant không thêm app block vào drawer.

## 4.3 Discount upsell

1. Mỗi offer có một mức giảm chung cho mọi sản phẩm Recommend. Merchant chọn phần trăm hoặc số tiền. Tắt discount thì sản phẩm giữ giá thường.
2. Discount chỉ áp dụng cho dòng giỏ được thêm bằng nút Add trong khối upsell của offer đó. Khách tự thêm cùng sản phẩm từ trang sản phẩm thì không được giảm.
3. Function chỉ giảm khi offer đang `active`, sản phẩm thuộc nhóm Recommend của offer đó, và dòng giỏ có property ẩn `_bowlful_offer` bằng id offer. Property do trình duyệt gửi có thể bị sửa, nên Function không tin property nếu sản phẩm không thuộc Recommend.
4. Card trên preview admin và storefront hiện giá gốc gạch ngang và giá sau giảm khi offer có discount. Đổi variant thì tính lại giá sau giảm theo giá variant đang chọn.
5. Số tiền cố định không làm giá xuống dưới 0. Function nhận phần trăm từ 0 đến 100. Card làm tròn giá sau giảm tới đơn vị nhỏ nhất của tiền tệ đang hiện. Số tiền merchant nhập theo tiền shop; Function nhân với `presentmentCurrencyRate` trước khi giảm.
6. Offer `inactive`, bị xóa, hoặc tắt discount thì Function không giảm các dòng còn trong giỏ ở lần tính tiếp theo.

## 5. Các trường hợp biên

| Tình huống | Cách xử lý |
|---|---|
| Sản phẩm thuộc nhiều offer | Offer có priority cao nhất thắng; công cụ kiểm tra nói rõ offer nào thắng |
| Nhóm B trống sau khi lọc | Ẩn khối; offer hiện cảnh báo "No products to recommend" |
| Nhóm A khớp 0 sản phẩm | Cảnh báo "No products match" khi lưu; vẫn cho lưu ở trạng thái `inactive`, không cho bật |
| Sản phẩm trong danh sách thứ tự đã xóa, ẩn hoặc không bán | Bỏ qua; editor hiện cảnh báo |
| Collection bị xóa | Offer chuyển trạng thái "Needs attention", ngừng phục vụ |
| Sản phẩm đang xem nằm trong nhóm B | Loại khỏi danh sách gợi ý |
| Sản phẩm có nhiều biến thể | Hiện dropdown trong card, mặc định chọn biến thể còn bán đầu tiên; biến thể hết hàng bị vô hiệu hóa. "Add" thêm biến thể đang chọn; trên storefront, giá cập nhật theo lựa chọn. |
| Sản phẩm một biến thể | Nút "Add" thêm thẳng vào giỏ |
| Sản phẩm hết hàng | Ẩn |
| Offer ở trạng thái inactive | Không phục vụ |
| Merchant xóa hoặc đổi tên sản phẩm | Cập nhật khi nhận webhook; trong lúc chờ vẫn phục vụ dữ liệu cũ |
| Điều kiện chứa ký tự đặc biệt | Escape trước khi dựng truy vấn (xem `tech.md`) |
| Theme Editor (chế độ thiết kế) | Hiện khối mẫu có chữ giả để merchant thấy vị trí |
| Store có nhiều thị trường, nhiều ngôn ngữ | Giá hiển thị đúng thị trường (VERIFY); đường dẫn có tiền tố ngôn ngữ |

## 6. Đo lường

- **Impression**: khối được nhìn thấy (ít nhất một nửa khối trong khung nhìn), tính một lần cho mỗi offer mỗi lần tải trang.
- **Add to cart**: khách bấm "Add" trong khối và thêm thành công.
- Lưu **số đếm theo ngày** cho mỗi offer. Không lưu định danh khách, không lưu IP.
- Lưu thời điểm impression đầu tiên của mỗi offer (để hiện trạng thái theme "Not added" rồi "Added").
- Hạn chế đã biết: số đếm có thể gồm lưu lượng từ bot. Ghi chú trong giao diện, không hứa số liệu tuyệt đối.
- Không gắn với đơn hàng thật ở v1 (cần thêm quyền đọc đơn).

## 7. Trạng thái của Offer

- `inactive`: không phục vụ (giữ nguyên cấu hình).
- `active`: đang phục vụ.
- Offer mới mặc định `inactive`; merchant có thể chọn `active` ngay khi tạo. Server chỉ lưu `active` khi selector hợp lệ và có sản phẩm khớp.
- Cờ phụ "Needs attention": collection bị xóa, nhóm A hoặc B rỗng.
- Chip trạng thái theme: "Not added" / "Added". Chuyển sang "Added" khi nhận impression đầu tiên; đây là tín hiệu hoạt động thực tế, không phải kiểm tra trực tiếp cấu hình theme và không cần quyền đọc theme.

## 7.1. Trạng thái app embed trên Home

- Lời chào Home hiện dùng "Welcome". App Bridge User API trong Shopify Admin không trả tên/email. Admin GraphQL `currentStaffMember` có thể trả tên và email của nhân viên đang đăng nhập, nhưng cần `read_users`; Shopify từ chối scope đó cho app dev hiện tại. Không suy diễn tên từ email và không dùng tên store thay thế.
- Block trạng thái Home dùng App Bridge `shopify.app.extensions()` để nhận biết app embed `offers-embed` đang active trên published theme. Hiển thị badge "On"/"Off"; nút mở Theme Editor ghi "Disable Bowlful" khi On và "Enable Bowlful" khi Off. Không dùng impression làm đại diện cho trạng thái cấu hình.
- Khi API không trả lời được, hiện lỗi và cho phép thử lại; không giả định trạng thái.

## 8. Ngoài phạm vi v1

Upsell, trang cảm ơn, checkout, post-purchase, bundle, công thức dựng sẵn theo ngành hàng (thuộc epic E1), tự động ưu tiên món bán chạy hoặc biên lợi nhuận, lọc theo tồn kho số lượng, billing và gói trả phí, và nhắm đối tượng theo khách hàng (xem mục 9). Cart page đã nằm trong phạm vi khi merchant bật Cart page. Cart drawer nằm trong phạm vi khi merchant bật Cart drawer.

## 9. Nhắm đối tượng theo khách hàng (segment, tag khách hàng): KHÔNG làm ở v1

Quyết định của owner dựa trên các lý do sau (đã kiểm tra tài liệu Shopify; mục nào chưa chắc thì ghi rõ):

1. **Phạm vi hẹp.** Đối tượng `customer` trong Liquid chỉ có khi khách đã đăng nhập. Một câu trả lời trên diễn đàn Shopify cho biết nó có thể là null khi dùng đăng nhập Shop (CHƯA kiểm chứng chính thức). Khách vãng lai sẽ không được lọc.
2. **Segment tốn kém.** Thành viên segment không có ở API phía storefront (chỉ có tag và metafield), chỉ có ở Admin API, cần scope `read_customers` và thuộc nhóm dữ liệu khách hàng được bảo vệ. Nghĩa là thêm scope, thêm bước duyệt của Shopify, và gửi mã khách về server mỗi lượt xem, trái nguyên tắc không xử lý dữ liệu cá nhân của v1.
3. **Tín hiệu tốt hơn đã có.** Sản phẩm khách đang xem (nhóm A) cho biết ngữ cảnh mua và áp dụng được cho cả khách vãng lai.

Khi nào xem lại: khi có hồ sơ thú cưng, hoặc nhiều merchant yêu cầu. Thứ tự từ rẻ đến đắt:
1. Lịch hiển thị (ngày bắt đầu và kết thúc).
2. Điều kiện theo giỏ hàng (giỏ có sản phẩm thuộc nhóm X, hoặc giá trị giỏ). Đọc từ `cart.js` trên trình duyệt, không có dữ liệu cá nhân.
3. Tag khách hàng, đọc từ Liquid ngay trên trình duyệt, không gửi về server, chỉ có tác dụng khi khách đã đăng nhập.
4. Segment (cần scope, duyệt dữ liệu khách hàng được bảo vệ, tra cứu phía server).
