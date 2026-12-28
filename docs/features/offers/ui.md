# Offers (Cross-sell): UI/UX v1

Trạng thái: **SPEC ONLY, chờ owner duyệt.** Chưa implement.
Admin dùng Polaris web components (`s-page`, `s-section`, `s-button`...). Microcopy tiếng Anh. Phần giải thích tiếng Việt.

## 1. Nguyên tắc

1. Mỗi màn một việc, một nút chính. Mỗi màn giải thích được bằng một câu.
2. Từ lúc cài đến khi có offer đầu tiên chạy trên store thật: mục tiêu dưới 10 phút (đo khi test, chưa phải cam kết).
3. Một thành phần chọn sản phẩm duy nhất, dùng lại ở mọi nơi. Học một lần là dùng được mọi chỗ.
4. Luôn có **xem trước** để merchant thấy sản phẩm sẽ được gợi ý.
5. Ngôn ngữ đời thường: "products that match", "recommend". Không dùng từ kỹ thuật (selector, query, metafield).
6. Mọi màn có đủ bốn trạng thái: đang tải (skeleton), trống (có hướng dẫn và nút hành động), lỗi (nói rõ việc cần làm, store có bị ảnh hưởng không), thành công (toast ngắn).
7. Dùng mẫu cố định cho mọi loại offer sau này: Chọn sản phẩm, Chọn nơi hiển thị, Xem trước, Bật, Xem kết quả. Thêm loại mới không đổi cấu trúc điều hướng.

## 2. Điều hướng

Menu trái (v1): **Offers**, **Settings**. **Không có mục "Home" trong menu**: trang gốc `/app` mở ra khi merchant bấm tên app trong sidebar, và liên kết `rel="home"` của app nav được Shopify ẩn khỏi menu (đã xác minh trong tài liệu App nav). Nhãn menu ngắn, dùng danh từ. Bỏ danh sách module và các nút bật/tắt module khỏi trang gốc cho đến khi có từ hai tính năng trở lên.

## 3. Trang gốc của app (Home)

Trang này mở khi merchant bấm tên app trong sidebar. Không tạo mục "Home" riêng trong menu.

Trong nội dung trang, bên ngoài section, hiển thị heading cỡ lớn "Welcome". Dùng khoảng cách dọc nhỏ, đồng đều (8px, token `small`) giữa heading, block App embed và section checklist. Không dùng tên store thay tên merchant.
Block App embed có nhãn "App embed", badge "On" hoặc "Off", và nút primary "Disable Bowlful" khi On hoặc "Enable Bowlful" khi Off. Nút mở Theme Editor để merchant bật/tắt embed trên published theme. Khi không tải được trạng thái, hiện lỗi và nút "Try again"; không hiển thị heading "Current published theme".

Một câu: "Set up your first offer and see it on your store."

Checklist ba bước, mỗi bước một nút:

1. Create your first offer → mở editor.
2. Add the block to your product page → mở Theme Editor bằng deep link (agent đọc tài liệu Shopify về deep link cho app block).
3. Check that it works → trạng thái chuyển từ "Not added" thành "Added" sau impression đầu tiên.

Sau impression đầu tiên, Home đổi thành tóm tắt 7 ngày gần nhất: Views, Added to cart (kèm ghi chú "counted by Bowlful, may include bot traffic"), và liên kết tới Offers.

## 4. Danh sách Offers

```
Offers                                              [ Create offer ]

  Name                When viewing → Recommends     Type         Views  Added  Status
  Puppy food → treats  Puppy food → Puppy treats    Cross-sell    1,204   86    [Active]
  Cat food → toys      Cat food → Cat toys          Cross-sell      312   12    [Inactive]
```

- Cột: icon kéo ở đầu dòng, Status, tên, tóm tắt "A → B", Type, lượt xem, lượt thêm vào giỏ, Actions. Cột Status chỉ hiện công tắc, không hiện chữ Active/Inactive cạnh công tắc. Không có tiêu đề cột Reorder. Kéo bằng icon, chính dòng đó được nhấc lên và đi theo con trỏ theo chiều dọc, các dòng khác trượt sang để nhường chỗ, thả ra thì dòng trượt vào vị trí mới. Tên hiện dạng chữ thường và gạch chân khi hover. Cột Actions có icon thùng rác đỏ để mở modal xác nhận xóa của Polaris Web Components, với nút Cancel và Delete.
- Cột Type hiện loại offer (v1 chỉ "Cross-sell"). Cờ "Needs attention" nằm cạnh tên nếu có.
- Kéo thả dùng `@dnd-kit`. Không có nút Up và Down. Danh sách Offers dùng bảng Polaris.
- Phía trên bảng có ô tìm kiếm toàn chiều ngang, icon search ở đầu và placeholder "Search by offer name"; label "Search offers" chỉ dành cho accessibility, không hiện trên UI. Ngay dưới là cụm nút lọc trạng thái All, Active và Inactive trong `s-button-group` với `gap="none"`; trạng thái đang chọn có icon check. Tìm kiếm không phân biệt chữ hoa/thường; nếu không có kết quả, hiện "No offers match your search or filters." và nút "Clear search and filters".
- Bảng phân trang 10 offer mỗi trang; dùng hai nút tròn icon chevron trái/phải của Polaris, căn giữa dưới bảng. Có khoảng cách nhỏ giữa hai nút và khoảng cách 16px phía trên; nút đầu/cuối trang bị vô hiệu hóa tương ứng. Đổi tìm kiếm/lọc sẽ quay về trang đầu. Không thêm dòng đếm kết quả riêng.
- Các phần dọc trong section danh sách (mô tả ưu tiên, tìm kiếm, filter, bảng và phân trang) dùng cùng khoảng cách `base`.
- Bấm dòng để sửa. Dòng đầu danh sách có ưu tiên cao nhất, giải thích bằng một dòng chữ nhỏ: "If several offers match a product, the first one wins."
- Trống: tiêu đề "Show the right products at the right moment", mô tả "Create your first offer. It takes about 5 minutes.", nút "Create offer".

## 5. Editor (tạo và sửa offer)

Bố cục: cột trái là form, cột phải là xem trước, cách nhau 12px (`columnGap="small-100"`; trên màn hẹp, xem trước nằm dưới). Các panel bên trái cách nhau 12px; OfferBlock dùng padding `base`, heading Settings, When a customer views, Recommend và Show it on dùng cỡ `large`, tiêu đề cách nội dung 12px (`small-100`). Dòng "Except products that match" là text thường (không bold). Dùng **Save Bar có sẵn của App Bridge** thay cho nút lưu tự làm (VERIFY API hiện hành). Dùng **Resource Picker của Shopify** để chọn sản phẩm và collection thay vì tự làm bộ chọn (xem mục Thành phần chọn sản phẩm).

```
Offer name  [ Puppy food → treats and toys                      ]

1  When a customer views
   (•) Specific products   ( ) Collections   ( ) Products that match
   Match [ all ▾ ] of these conditions
   [✓] Tag
     [ Search                                        ]
     [ puppy × ] [ kitten × ]
   [✓] Vendor
     [ Search                                        ]
     [ Bowlful × ]
   [ ] Product type
   [ ] Title
   [ ] Collection
   Except products that match
   (•) Specific products   ( ) Collections
   [ Select products ]
   ☐  Puppy treats                                  [ Remove ]
   ☐  Dental chew                                   [ Remove ]
2  Recommend
   (•) Specific products   ( ) Collections   ( ) Products that match
   ... (cùng bộ chọn như trên) ...
   Bảng sản phẩm đã chọn hoặc đang khớp dùng bảng Polaris: ảnh, tên, và số variant dạng "1/2 variant" dưới tên. Bảng có chiều cao giới hạn, dài thì cuộn. Kéo thả để đổi thứ tự.
   ⠿ 1  Rubber chew toy                         [ Remove ]
   ⠿ 2  Training treats 200g                    [ Remove ]
   ⠿ 3  Dental chew                             [ Remove ]
   ⠿ 4  Puppy teething ring                     [ Remove ]
   ─ ─ ─  Customers see the first 4. The rest are backups.  ─ ─ ─
   ⠿ 5  Large snack bag                         [ Remove ]
   Show up to dùng number field của Polaris, từ 1 đến 8.        [✓] Skip items already in the cart
   Discount    ( ) None   (•) Percentage   ( ) Amount
   [ 10 ]

3  Show it on
   [✓] Product page
       [ Add block ]
   [✓] Cart page
       [ Edit block ] [Added]
   [ ] Cart drawer

Preview nằm bên phải và dính theo khi cuộn trang. Chữ Preview nằm trong block, cùng cách với chữ Settings. Preview hiện skeleton trang sản phẩm lớn và dài hơn, rồi khối gợi ý có viền ngoài. Product cards rộng cố định 140px và nằm trên một hàng; nếu vượt khung thì cuộn ngang với scrollbar mảnh. Mỗi card có nội dung căn giữa: ảnh nhỏ dạng vuông, tên, giá, dropdown chọn biến thể nếu có nhiều biến thể, và nút Add cố định ở đáy card. Khi offer có discount, preview hiện giá gốc gạch ngang và giá sau giảm. Dropdown hiển thị tên biến thể; biến thể hết hàng bị vô hiệu hóa. Khi Save, Save Bar tiếp tục loading trong lúc cập nhật danh sách sản phẩm của offer; chỉ hiện toast Saved khi hoàn tất, không hiện dòng "Updating...".

Cột trái có tiêu đề Settings, công tắc trạng thái nằm cuối cùng hàng đó và xuất hiện cả khi tạo offer mới. Offer mới mặc định Inactive; merchant có thể bật Active trước khi lưu. Với offer đã lưu, tắt công tắc chuyển sang Inactive. Không hiển thị dòng giải thích rằng offer mới sẽ được lưu ở trạng thái tắt. Nút quay lại của trang chi tiết đi về danh sách Offers.

   Save Bar của Shopify (hiện khi có thay đổi chưa lưu):   [ Discard ]  [ Save ]
```

### Thành phần chọn sản phẩm (dùng ở bước 1 và 2)

- Ba lựa chọn dạng nút chọn: Specific products, Collections, Products that match. Offer mới mặc định chọn Specific products cho cả When a customer views và Recommend.
- **Specific products**: nút "Select products" mở Resource Picker của Shopify (chọn nhiều, chọn sẵn các món đã chọn, hiện variant). Bảng đã chọn hiện bên dưới với ảnh, tên, số variant đã chọn dạng "1/2 variant" dưới tên và icon thùng rác không có text. Sản phẩm không có ảnh dùng placeholder vuông có viền, cùng kích thước thumbnail nhỏ. Bảng cao tối đa 280px, dài hơn thì cuộn bằng thanh mỏng. Chỉ bảng ở phía Recommend kéo thả để đổi thứ tự; phía When a customer views không cần thứ tự.
- Trong phần Show it on, cả ba checkbox đều bật/tắt được. Offer mới chỉ chọn Product page. Khi chọn Product page hoặc Cart page, ngay dưới checkbox hiện nút **Add block** nếu published theme chưa có Upsell block trên template tương ứng. Nếu chưa có, hiện badge đỏ **Not added** cạnh nút **Add block**. Nếu đã có, nút là **Edit block** kèm badge **Added** và mở template đó mà không thêm block trùng. Cart drawer không có nút thêm block.
- **Collections**: nút "Select collections" mở Resource Picker loại collection, cho phép chọn nhiều collection. Các collection đã chọn hiện trong bảng với ảnh, tên, số sản phẩm và nút Remove. Collection không có ảnh dùng cùng placeholder vuông có viền.
- Bảng thứ tự sản phẩm trong Recommend luôn phản ánh bộ chọn hiện tại. Khi đổi lựa chọn hoặc đổi chế độ, danh sách sản phẩm cũ được xóa trong lúc chờ kết quả mới, không để merchant nhầm sản phẩm từ chế độ trước với kết quả hiện tại.
- **Products that match**: dòng Match all/any nằm trên năm checkbox field xếp dọc. Chỉ field được chọn mới hiện ô tìm kiếm ngay bên dưới; click hoặc focus mở dropdown giá trị, gõ để lọc, và không hiện nhãn field/search thừa. Tag, vendor, product type và collection chọn nhiều giá trị; các giá trị đã chọn hiện thành chip có thể xóa. Title nhận từ tự do; merchant nhập một từ rồi nhấn Enter để tạo chip.
- Giá trị trong cùng field khớp theo OR. `Match all/any` áp dụng giữa các field đã chọn. Trong phần Except, dùng radio để chọn Specific products hoặc Collections; Resource Picker cho phép chọn nhiều mục trong loại đã chọn. Sản phẩm thuộc danh sách đã chọn sẽ bị loại. Để không loại trừ mục nào, để danh sách rỗng.
- Hạn chế của picker: không có "chọn tất cả"; khi truyền sẵn `filter.query` thì bộ lọc theo collection trong picker không dùng được (báo lỗi trên diễn đàn dev), nên không truyền `filter.query` nếu muốn merchant lọc trong picker. Lọc sản phẩm chưa xuất bản bằng `published_status` nếu cần (VERIFY).
- Ô giá trị của điều kiện tự gợi ý từ dữ liệu thật của store (tag, loại sản phẩm, nhà cung cấp, collection).
- Dòng số lượng cập nhật ngay khi đổi điều kiện (có độ trễ ngắn để tránh gọi quá nhiều).

### Sắp xếp phía gợi ý ("Order")

- Không có lựa chọn Automatic hay I'll choose the order. Thứ tự do merchant kéo thả.
- Bảng sản phẩm gợi ý có tay cầm kéo thả, ảnh, tên, số variant dạng "1/2 variant" dưới tên, và **đường phân cách** sau vị trí "Show up to N": phía trên là các món khách thấy, phía dưới là dự phòng khi món trên hết hàng hoặc đã trong giỏ. Khi Recommend là Specific products, bảng đã chọn chính là thứ tự đó. Bảng cao tối đa 280px và cuộn bằng thanh mỏng khi dài.
- Chỉ sắp được 50 vị trí đầu; còn lại theo sau tự động ("Showing the first 50. Others follow automatically.").
- Mỗi dòng có icon thùng rác để loại khỏi gợi ý. Không hiện mục Removed.
- Kéo thả dùng thư viện `@dnd-kit`, gồm sắp bằng bàn phím của thư viện. Không hiện nút Up và Down.
- Danh sách Offers dùng cùng cơ chế kéo thả để đổi priority.
- Nếu 0 khớp: "No products match yet. Check the spelling or try fewer conditions."
- Nếu quá rộng: "Very broad selection. We'll use the first 5,000 products."

### Công cụ "Check a product"

Công cụ này thuộc O7 và không hiện trên Preview của editor. Chọn một sản phẩm, hiện một trong ba kết quả:

- "This offer applies. Shoppers would see:" kèm các thẻ sản phẩm.
- "This offer doesn't apply. The product isn't in 'When a shopper views'." (kèm gợi ý điều kiện nào chưa khớp.)
- "Another offer applies first: <tên offer> (priority 1)." kèm nút mở offer đó.

### Quy tắc kiểm tra form

Tên bắt buộc; hai bộ chọn bắt buộc; thứ tự thủ công tối đa 50 vị trí; số món từ 1 đến 8. Bật offer bằng công tắc trạng thái ở đầu trang; công tắc bị vô hiệu kèm lý do nếu nhóm A hoặc nhóm B khớp 0 sản phẩm. Offer mới mặc định Inactive nhưng có thể được bật Active ngay khi tạo; chỉ lưu Active khi selector hợp lệ và có sản phẩm khớp. Thoát khi chưa lưu thì hỏi xác nhận (Save Bar lo phần này).

Không hiện dấu sao ở field bắt buộc. Chỉ hiện lỗi validation khi merchant bấm Save. Khi Save, kiểm tra ngay trên draft; nếu không hợp lệ thì không gửi request và hiện lỗi cạnh field hoặc bộ chọn tương ứng. Chưa tự động focus hoặc cuộn tới field lỗi; để xem xét tích hợp sau. Mọi lỗi thiếu giá trị dùng chung nội dung "This field is required." và giao diện lỗi chuẩn của Polaris (icon đỏ, chữ đỏ nhỏ). Nếu merchant sửa bất kỳ field nào sau khi thấy lỗi, ẩn toàn bộ lỗi validation; chỉ hiện lại khi bấm Save lần nữa. Server vẫn chạy cùng validation trước khi lưu. Với selector, lỗi thiếu field hoặc giá trị hiển thị ngay dưới nhóm checkbox, bộ chọn hoặc chip tương ứng; lỗi chưa chọn product hoặc collection dùng cùng giao diện lỗi của Polaris.

## 6. Khối hiển thị trên storefront (block)

- Tiêu đề là tiêu đề của offer. Product cards rộng cố định 140px, nằm trên một hàng và cuộn ngang bằng scrollbar mảnh nếu vượt khung block. Chiều rộng card storefront khớp với card trong admin preview.
- Thẻ: ảnh (tỷ lệ cố định để không nhảy bố cục), tên (cắt 2 dòng), giá, nút. Tên sản phẩm là link tới trang chi tiết sản phẩm; hover hiện con trỏ tay và gạch chân. Khi offer có discount, giá gốc gạch ngang và giá sau giảm hiện cạnh nhau. Nếu hai giá không vừa chiều ngang card thì giá sau giảm xuống dòng dưới. Đổi variant thì cập nhật cả hai giá.
- Khối gợi ý có viền ngoài. Mỗi sản phẩm nằm trong card có viền, nội dung căn giữa, nền mặc định trắng (`#ffffff`).
- Các card có cùng chiều cao tối thiểu và nút "Add" luôn nằm ở đáy card dù sản phẩm có dropdown variant hay không. Sản phẩm một biến thể có nút "Add"; sản phẩm nhiều biến thể có dropdown ngay trong card, chọn sẵn biến thể còn bán đầu tiên và vô hiệu hóa biến thể hết hàng. Chữ và chevron trong dropdown cách viền trái/phải 10px. Nút "Add" thêm biến thể đang chọn; đổi lựa chọn cập nhật giá theo biến thể. Khi đang thêm, nút hiện loading. Lỗi: "Couldn't add. Try again." Sau khi thêm thành công, trang tải lại để giỏ hiện sản phẩm vừa thêm. Giá lấy từ Ajax product API theo presentment currency của market hiện tại, rồi định dạng theo mã tiền đó. Ảnh sản phẩm trên khối là hình vuông nhỏ.
- Kế thừa phông và màu từ theme qua biến CSS (`--bf-*`) có giá trị dự phòng; thử trên ít nhất ba theme.
- Không có khung trống khi không có món nào (ẩn hoàn toàn).
- Trong Theme Editor: hiện khối mẫu với chữ giả, có ghi "Preview only".
- Product page và cart page chỉ hiện offer khi merchant tự thêm **Upsell block** vào template tương ứng và offer bật vị trí đó. App embed `Dhd Bowlful` chỉ tự chèn offer vào Cart drawer khi offer bật Cart drawer. Khối trên storefront tải offer ngay khi trang mở, kể cả khi khối đang ẩn trước lúc có sản phẩm.
- Nền cả khối mặc định trắng (`#ffffff`) khi merchant chưa chọn màu nền.
- Trợ năng: danh sách có ngữ nghĩa, nút có nhãn đọc được, vòng focus rõ, tôn trọng `prefers-reduced-motion`, ảnh có alt.
- Hiệu năng: tải chậm khi khối vào vùng nhìn; không chặn render; mục tiêu JS dưới 10 KB gzip (giả định của dự án).

## 7. Ngân hàng microcopy (tiếng Anh)

| Chỗ                               | Nội dung                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| Home, tiêu đề                     | Set up your first offer and see it on your store.                                          |
| Bước 1                            | Create your first offer                                                                    |
| Bước 2                            | Add the block to your product page                                                         |
| Bước 3                            | Check that it works                                                                        |
| Offers, trống                     | Show the right products at the right moment                                                |
| Offers, trống, mô tả              | Create your first offer. It takes about 5 minutes.                                         |
| Ghi chú priority                  | If several offers match a product, the first one wins.                                     |
| Editor, mục 1                     | When a customer views                                                                      |
| Editor, mục 2                     | Recommend                                                                                  |
| Editor, mục 3                     | Show it on                                                                                 |
| Loại trừ                          | Except products that...                                                                    |
| Giới hạn                          | Show up to                                                                                 |
| Thứ tự                            | Order                                                                                      |
| Tự động                           | Automatic (mixed)                                                                          |
| Tự chọn                           | I'll choose the order                                                                      |
| Đường phân cách                   | Customers see the first {n}. The rest are backups.                                         |
| Chọn sản phẩm                     | Select products                                                                            |
| Chọn collections                  | Select collections                                                                         |
| Bỏ món trong giỏ                  | Skip items already in the cart                                                             |
| Tiêu đề mặc định                  | You might also need                                                                        |
| Nhãn tiêu đề                      | Title upsell                                                                               |
| Nhãn nút                          | Add button                                                                                 |
| Discount                          | Discount                                                                                   |
| Không giảm                        | None                                                                                       |
| Giảm phần trăm                    | Percentage                                                                                 |
| Giảm số tiền                      | Amount                                                                                     |
| Lỗi phần trăm                     | Enter a percentage from 1 to 100.                                                          |
| Lỗi số tiền                       | Enter an amount greater than 0.                                                            |
| Discount quá nhiều sản phẩm       | This discount covers too many products. Narrow the Recommend list.                         |
| Block chưa thêm vào template      | Add block / Not added (badge đỏ)                                                           |
| Block đã thêm vào template        | Edit block / Added                                                                         |
| Lỗi tải trạng thái block          | Couldn't load the theme block status. / Try again                                          |
| Chip, chưa có impression đầu tiên | Not added                                                                                  |
| Chip, đã có impression đầu tiên   | Added                                                                                      |
| 0 khớp                            | No products match yet. Check the spelling or try fewer conditions.                         |
| Quá rộng                          | Very broad selection. We'll use the first 5,000 products.                                  |
| Lỗi tải sản phẩm                  | We couldn't load your products. Try again.                                                 |
| Lỗi tải variant                   | Couldn't load variant options.                                                             |
| Nút app embed đang bật            | Disable Bowlful                                                                            |
| Nút app embed đang tắt            | Enable Bowlful                                                                             |
| Badge app embed đang bật          | On                                                                                         |
| Badge app embed đang tắt          | Off                                                                                        |
| Lỗi tải trạng thái app embed      | Couldn't load the app embed status. / Try again                                            |
| Lỗi từ phía app                   | Something went wrong on our side. Your store isn't affected. Try again or contact support. |
| Cần chú ý                         | Needs attention                                                                            |
| Món bị thiếu                      | One product in your list is no longer available.                                           |
| Lưu                               | Save                                                                                       |
| Hủy thay đổi                      | Discard                                                                                    |
| Bật offer                         | Active                                                                                     |
| Tắt offer                         | Inactive                                                                                   |
| Thoát chưa lưu                    | You have unsaved changes. Leave without saving?                                            |
| Storefront, nút                   | Add / Added / View cart                                                                    |
| Storefront, dropdown              | Choose a variant for {product}                                                             |
| Storefront, lỗi                   | Couldn't add. Try again.                                                                   |

## 8. Tiêu chí hoàn thành giao diện

- Mỗi màn có đủ bốn trạng thái và đúng microcopy.
- Một người chưa từng dùng app tạo được offer đầu tiên, thấy nó trên store thật, trong dưới 10 phút, không đọc hướng dẫn (owner tự thử và bấm giờ).
- Dùng được bằng bàn phím; đạt kiểm tra trợ năng tự động.
- Không có lỗi hay trang lỗi nào khi Shopify review.

## 9. Editor dạng tabs + Appearance + Cart page (đã implement)

Mục tiêu: editor không bị dài và rối khi thêm style.

### 9.1 Bố cục tabs

- Cột trái đổi từ các panel xếp dọc sang **hai tab**. Polaris App Home **không có** `s-tabs`, nên tabs dựng bằng `s-stack direction="inline"` chứa hai `s-button` (nút đang chọn `variant="primary"`, nút kia `tertiary`). Cột phải giữ **Preview sticky, hiện xuyên suốt cả hai tab**.
- **Dải tabs nằm trên cùng** cột trái (không có header chung phía trên). Hai tab, theo thứ tự:
  1. **Offer** — **Offer name**, rồi When a customer views + Recommend (bộ chọn sản phẩm ở mục 5).
  2. **Display** — Show it on (Product page, Cart page, Cart drawer) + nút thêm hoặc sửa block + Appearance (mục 9.2).
- Công tắc **Active/Inactive** nằm **cùng hàng với hai tab**, canh phải. Offer name nằm trong tab Offer.
- Save Bar của App Bridge vẫn chung cho cả hai tab. Lỗi validation hiện ở tab chứa field lỗi; nếu field lỗi ở tab khác tab đang mở, hiện chỉ báo trên nhãn tab đó (VERIFY khả năng badge trên tab).
- Trên màn hẹp: tabs ở trên, Preview xuống dưới như hiện tại.

### 9.2 Appearance (đã implement)

Nằm trong tab Display, dưới "Show it on". Khối chỉ còn **Title upsell** và **Add button** (mục 9.4). Góc phải trên heading Appearance có nút **Reset**: đưa title về `You might also need`, nút về `Add`, bỏ định dạng rich text, xóa màu nền khối/nút về default. Nhãn Title upsell và Add button in đậm. Chữ trong ô Title upsell mặc định đậm (`font-weight: 700`); chữ trong ô Add button mặc định thường (`font-weight: 400`) và chỉ đậm khi merchant bật in đậm. Cả hai ô có màu mặc định `#111111`; màu từng ký tự vẫn ghi đè khi merchant chọn màu riêng.

Màu nền khối và nền nút chọn trên toolbar của từng editor. Lưu trong cột JSON `style` của `Offer` (`backgroundColor`, `buttonBackground`); server `parseOfferStyle` chỉ giữ hex hợp lệ. Default hiển thị trên swatch: `#ffffff` cho cả hai nền, `#303030` cho màu chữ. Default **không** ghi vào DB khi merchant chưa chọn; swatch vẫn hiện đúng màu default. Nền cả khối và product card mặc định `#ffffff` (preview và storefront) khi merchant chưa chọn màu. Mọi thay đổi phản ánh ngay trên Preview. Storefront set `--bf-bg` / `--bf-btn-bg` khi có giá trị; để trống thì CSS fallback trắng. Các control khác (button style, corner, layout, border) để phase sau.

### 9.4 Title upsell và Add button — rich text (đã implement, O12)

Ô **Title upsell** và **Add button** dùng cùng editor rich text (TipTap). TipTap headless nên toolbar tự dựng bằng Polaris web components, gọn trên một dòng. Bôi đen rồi chỉnh thì chỉ vùng chọn đổi, và vùng đó bị khóa custom riêng. Không bôi đen mà bấm Bold/Italic/cỡ/màu thì áp cho mọi chữ **chưa** bị custom riêng; chữ đã custom lúc bôi đen giữ nguyên.

- **Bold / Italic** — `s-button` icon chuẩn `text-bold`/`text-italic`; nút sáng `variant="primary"` khi mark đang bật ở vùng chọn.
- **Font size** — nút hiện giá trị px đang chọn, mở `s-menu` liệt kê `12px`, `14px`, `16px`, `18px`, `20px`, `24px`, `28px`, `32px`. Không dùng `s-select`. Title mặc định `16px`, Add button mặc định `14px`. Chọn cỡ mặc định thì bỏ mark size.
- **Text color** — swatch tròn trên toolbar. Bấm mở `s-popover`: `s-color-picker` phía trên, ô hex phía dưới. Swatch luôn hiện màu đang dùng, mặc định `#303030`. Chọn lại đúng default thì bỏ mark màu.
- **Fill color** — swatch thứ hai, cùng popover. Title upsell: nền cả khối (`style.backgroundColor`, default `#ffffff`). Add button: nền nút (`style.buttonBackground`, default `#ffffff`).
- **Emoji** — chỉ hiện trên Title upsell. Mở popover lưới emoji (ưu tiên thú cưng + phổ biến), chèn tại con trỏ. Add button không có nút emoji; server cũng bỏ emoji nếu merchant dán vào.

Title và button đều **một dòng** trong editor (Enter bị chặn). Trên preview và storefront, chữ nút Add dài thì xuống dòng trong khung nút, không tràn ra ngoài card. Không lưu HTML: title lưu runs trong `title_rich`, button lưu runs trong `button_rich`; `size` chỉ nhận allowlist `12px/14px/16px/18px/20px/24px/28px/32px`. Cột `title` và `button_text` (plain) vẫn được derive để validation (title bắt buộc ≤ 60, button bắt buộc ≤ 24, mặc định `Add`) và làm fallback. Preview và storefront (`bowlful.js`) dựng lại từ runs bằng text node + `style.color`/`style.fontSize` → không có bề mặt XSS. Offer cũ seed runs từ chuỗi thường khi mở editor. Sau khi thêm vào giỏ, nút vẫn hiện `Added` như trước.

### 9.3 Cart page

- Ba checkbox Product page, Cart page và Cart drawer độc lập. Offer mới mặc định chỉ Product page.
- Khi bật Cart page, hiện nút **Add block** hoặc **Edit block** theo trạng thái của cart template trên published theme. Merchant tự thêm **Upsell block**; app không tự chèn vào cart page.
- Logic: trên cart page, hiện offer nếu **bất kỳ món nào trong giỏ** khớp "When a customer views". Gợi ý vẫn là nhóm Recommend của offer đó, **luôn loại các món đã có trong giỏ**. Nhiều offer khớp thì theo priority, chỉ hiện một. Giỏ trống thì ẩn khối, kể cả khi theme cập nhật giỏ bằng Ajax mà không tải lại trang.
- Microcopy title/button không đổi; vẫn dùng Title của offer.

### 9.5 Cart drawer

- Checkbox **Cart drawer** độc lập. Offer mới mặc định tắt Cart drawer.
- Cart drawer là vị trí duy nhất app tự chèn block, thông qua app embed. Không hiện dòng hướng dẫn dưới checkbox.
- Vị trí mặc định: trên cùng footer cart drawer, phía trên estimated total và Checkout.
- Logic khớp giỏ giống Cart page. Theme không có drawer thì bỏ qua, không báo lỗi.
- Đã implement: checkbox Cart drawer độc lập với Cart page.

### 9.6 Discount upsell

- Nằm trong tab Offer, dưới Recommend, sau Show up to và Skip items already in the cart.
- Ba radio nằm ngang: None, Percentage, Amount. Offer mới mặc định None. Percentage hiện ô số từ 1 đến 100, có ký hiệu `%` ở cuối ô. Amount hiện ô số tiền theo tiền tệ shop, có ký hiệu tiền tệ của shop ở đầu ô.
- Preview cập nhật giá gạch ngang ngay khi đổi mức giảm.
- Nút Add trên storefront gửi property ẩn `_bowlful_offer`. Khách không thấy property này ở checkout.
