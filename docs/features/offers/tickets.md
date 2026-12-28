# Offers (Cross-sell): Danh sách ticket

Trạng thái: **SPEC ONLY.** Không ticket nào được implement cho đến khi owner nói rõ "implement O<n>". Làm tuần tự. Mỗi ticket vừa một phiên làm việc. Báo cáo theo định dạng trong `docs/agent-workflow.md`.

Mỗi ticket có hai phần: phần đời thường (cho owner duyệt) và phần kỹ thuật (cho agent). Chi tiết kỹ thuật nằm ở `tech.md`.

---

## O0. Tài liệu và quy trình (chỉ tài liệu, không code)

Đời thường: đưa bộ tài liệu đặc tả vào repo để mọi agent đọc cùng một nguồn.
Xong khi: các file trong `docs/` đúng cấu trúc, `AGENTS.md` trỏ tới `docs/agent-workflow.md`, có `docs/status.md` và `docs/open-questions.md`, `docs/features/offers/verified.md` (trống, chờ ghi kết quả VERIFY).
Kỹ thuật: không thay đổi code. Chạy `git status`, `lint` để chắc không vỡ gì.

## O1. Dữ liệu cho Offers

Đời thường: chưa có gì để merchant thấy. Chuẩn bị chỗ lưu offer.
Xong khi: migration chạy trên Postgres local, test có DB pass, `shop/redact` xóa sạch dữ liệu offer.
Kỹ thuật:
- Thêm model `Offer`, `OfferMember`, `OfferStatDaily` theo `tech.md` mục 3. Một migration, tương thích ngược.
- Đổi `recommendations` thành `offers` trong `MODULE_NAMES`, thêm vào `IMPLEMENTED_MODULES`; tạo `ModuleConfig(offers, enabled=true)` khi cài đặt.
- Test: cascade từ `Shop`, kiểm tra schema Selector bằng zod, không lưu dữ liệu cá nhân.
- Không thêm scope.

## O2. Bộ máy chọn sản phẩm (không có giao diện)

Đời thường: app biết "tìm các sản phẩm khớp điều kiện" và đếm được, dùng trực tiếp dữ liệu của Shopify.
Xong khi: có hàm xem trước, đếm, liệt kê id và handle; có test; `verified.md` ghi kết quả các mục VERIFY.
Kỹ thuật:
- Làm các mục VERIFY ở `tech.md` mục 4 trước (trường tìm kiếm, hành vi tìm theo tiêu đề, collection, lọc đang bán, đếm tối đa, truy vấn danh sách gợi ý). Thử thật trên dev store, ghi kết quả.
- Cài `buildSearchQuery` (escape, AND/OR), `previewSelector`, `enumerateSelector`, tập loại trừ trừ trong code.
- Test unit kỹ cho escape và kết hợp điều kiện.
- Chỉ đọc, scope `read_products`.

## O3. Giao diện quản lý Offers

Đời thường: merchant tạo, sửa, bật, tắt và sắp thứ tự offer; thấy xem trước; chưa có gì hiện trên storefront.
Xong khi: tạo được một offer hoàn chỉnh theo `ui.md`, đủ bốn trạng thái ở mọi màn, microcopy đúng ngân hàng, owner tự thử và bấm giờ.
Kỹ thuật:
- Route: Home (checklist, chưa có số liệu), danh sách, editor, Settings tối giản.
- Thành phần chọn sản phẩm dùng chung (ba chế độ), dùng Resource Picker của Shopify cho Specific products và nhiều Collections, Save Bar của App Bridge cho mọi form.
- Sắp xếp phía gợi ý: công tắc Automatic hoặc tự chọn, danh sách kéo thả có đường phân cách và cách sắp bằng bàn phím, Remove và Removed, số món tối đa, bỏ món trong giỏ.
- Menu chỉ có Offers và Settings; trang gốc không có mục Home trong menu.
- Lưu offer rồi chạy làm mới members bất đồng bộ (O4 hoàn thiện phần này; ở O3 có thể gọi `enumerateSelector` và lưu).
- Ẩn danh sách module khỏi Home.
- Test: kiểm tra form, trạng thái lỗi, kéo thả priority lưu đúng.

## O4. Phục vụ gợi ý (app proxy và làm mới)

Đời thường: app có thể trả lời "với sản phẩm này thì gợi ý gì" nhanh và đúng.
Xong khi: gọi endpoint với một sản phẩm cho kết quả đúng thuật toán; sản phẩm đổi thì dữ liệu được làm mới.
Kỹ thuật:
- Cấu hình `[app_proxy]` ở ba file toml, xác thực chữ ký, endpoint `offer` và `event`.
- Webhook `products/create|update|delete` (đăng ký trong toml, route, test, `config.test.ts` pass).
- `refreshOfferMembers`, khóa mềm, làm mới nền khi dirty, dự phòng 30 phút.
- Thuật toán chọn offer theo `logic.md` mục 4.
- Test theo `tech.md` mục 9. Kiểm tra token ngoại tuyến hết hạn khi chạy nền.

## O5. Khối hiển thị trên storefront

Đời thường: khách thấy khối gợi ý trên trang sản phẩm thật và thêm vào giỏ được.
Xong khi: khối hiển thị trên dev store với ít nhất ba theme; thêm vào giỏ thành công; ẩn khi rỗng; Lighthouse không giảm quá 10 điểm; Theme Editor hiện khối mẫu.
Kỹ thuật:
- Theme App Extension `offers-block`, JS và CSS theo `tech.md` mục 7, XSS-safe, trợ năng, CLS.
- Deep link mở Theme Editor (VERIFY).
- `shopify app deploy` (config và extension) lên app dev để thử.

## O6. Số liệu và trạng thái Added

Đời thường: merchant thấy lượt xem, lượt thêm vào giỏ, và biết khối đã hoạt động chưa.
Xong khi: sau khi xem trang thật trên dev store, chip chuyển từ "Not added" sang "Added", số đếm tăng đúng, Home hiển thị tóm tắt 7 ngày.
Kỹ thuật: endpoint `event`, upsert số đếm theo ngày, `firstViewAt`, giao diện danh sách và Home, ghi chú về bot. Test giới hạn tốc độ và tính đúng của số đếm.

## O7. Công cụ "Check a product"

Đời thường: merchant chọn một sản phẩm và biết offer có áp dụng không, vì sao, khách sẽ thấy gì.
Xong khi: ba kết quả (áp dụng, không áp dụng kèm lý do, offer khác thắng) đúng trong test.
Kỹ thuật: tái sử dụng thuật toán chọn offer ở O4 (không có lọc phía storefront), thêm giải thích điều kiện nào chưa khớp. Test.

## O8. Hoàn thiện và kiểm thử trên store thật

Đời thường: chạy thử trọn vẹn như một merchant, sửa những chỗ lộ ra.
Xong khi: checklist dưới đây đạt trên dev store, tài liệu đồng bộ, CI xanh.
Checklist thủ công (owner chạy):
1. Cài app từ bản production lên dev store, mở app, không lỗi.
2. Import 200+ sản phẩm pet giả (agent tạo CSV; chỉ dùng cho dev store).
3. Tạo offer đầu tiên bằng gợi ý từ store; bấm giờ; mục tiêu dưới 10 phút.
4. Thêm khối vào trang sản phẩm; thấy trạng thái chuyển từ "Not added" sang "Added" sau impression đầu tiên.
5. Thử thêm vào giỏ (sản phẩm một và nhiều biến thể), món đã trong giỏ bị bỏ, món hết hàng bị ẩn.
6. Sửa tag của một sản phẩm, xem offer cập nhật.
7. "Check a product" cho ba kết quả.
8. Hai offer cùng khớp, kéo đổi priority.
9. Gỡ rồi cài lại; chạy `shop/redact` thử, dữ liệu bị xóa.
10. Lighthouse trước và sau trên ba theme.
Kỹ thuật: sửa lỗi phát sinh, cập nhật `docs/`, `CHANGELOG.md`.

---

## O9. Editor dạng tabs (tái cấu trúc UX)

Đời thường: editor không bị dài và rối khi thêm style; merchant luôn thấy xem trước.
Xong khi: cột trái thành hai tab (Offer = Customer view + Recommend; Display = Show on + Appearance), Offer name và công tắc Active/Inactive nằm trên dải tabs (header chung, bỏ tiêu đề "Settings"), Preview sticky hiện ở cả hai tab; đủ bốn trạng thái; Save Bar chung hoạt động; lỗi validation chỉ tới đúng tab.
Kỹ thuật:
- VERIFY tên component tabs của Polaris web components hiện hành, khả năng gắn badge/chỉ báo lỗi lên nhãn tab. Ghi `verified.md`.
- Di chuyển các panel hiện có vào tab, không đổi hành vi bộ chọn sản phẩm (mục 5 `ui.md`).
- Không thêm scope. Test: chuyển tab giữ state; Save/Discard; lỗi validation ở tab ẩn.

## O10. Appearance (style block, toàn Polaris)

Đời thường: merchant đổi màu nút, kiểu nút, bo góc, layout, viền của khối gợi ý; xem trước ngay.
Xong khi: sáu control theo `ui.md` mục 9.2, mặc định theo theme, Preview và storefront phản ánh đúng; lưu không có HTML tự do.
Kỹ thuật:
- Thêm cột token đơn giản vào `Offer` (màu, button style, corner, layout, border) — một migration tương thích ngược, có `shop_id` cascade; không PII.
- Storefront map token sang CSS variables đã có; không chèn HTML thô (không XSS).
- VERIFY component màu của Polaris; nếu không có dùng input màu native + ô hex, validate hex ở server.
- Không thêm scope. Test: round-trip token, giá trị mặc định, validate hex.

## O11. Show on cart page — ĐÃ IMPLEMENT (working tree)

> Owner yêu cầu xử lý Show on cart page. Dùng default đã đề xuất: khớp nếu bất kỳ món trong giỏ khớp trigger; loại món đã có trong giỏ; nhiều offer theo priority. VERIFY nằm trong `verified.md`. Live trên theme Refresh của local-store: khối hiện trên cart, loại món đã trong giỏ, ẩn khi xóa món cuối. Hai theme còn lại chưa mở trong phiên này.

Đời thường: khối gợi ý hiện cả trên trang giỏ hàng dựa trên các món trong giỏ.
Xong khi: checkbox Cart page là thật; trên dev store ít nhất ba theme, khối hiện trên cart page, gợi ý loại các món đã trong giỏ, ẩn khi rỗng, thêm vào giỏ chạy đúng.
Kỹ thuật:
- VERIFY (ghi `verified.md`): gắn app block vào cart template/section; context Liquid cart page; lấy product/variant id trong giỏ ở JS; dùng một block với `enabled_on.templates` gồm `cart` hay block riêng.
- Logic cart-context theo `logic.md` mục 4.1.
- Không thêm scope (chỉ `read_products`, app proxy đã có). Test thuật toán cart-context và loại trùng.

## O12. Rich text cho title (bold/italic/màu per-character + emoji) — ĐÃ IMPLEMENT

> Đã làm (working tree, chưa commit). Khác spec gốc: emoji dùng picker tự viết (lưới nhỏ) thay cho `emoji-mart`; `extension-text-style` v3 đã kèm cả `Color` và `FontSize`; giới hạn title 60. Nhãn đổi thành **Title upsell**, chuyển vào Appearance cùng editor **Add button** (không emoji, tối đa 24 ký tự, cột `button_rich`/`button_text`). Font size px qua `s-menu`; màu qua swatch + popover (hex nằm dưới picker); đã bỏ năm hàng màu Appearance. Chi tiết `verified.md` mục O12, `ui.md` mục 9.4. Test: `test/title-runs.test.ts`.

Đời thường: merchant tô đậm, in nghiêng, đổi màu từng ký tự trong "Title customers see", chèn emoji (store thú cưng nên cần sự dễ thương).
Xong khi: editor title trong tab Display cho phép bold/italic/màu theo vùng chọn và emoji; Preview + storefront render đúng; offer cũ (title chuỗi thường) vẫn hiển thị bình thường.
Kỹ thuật:
- Thư viện: **TipTap** (ProseMirror, MIT) — `@tiptap/react`, extensions tối thiểu `Document/Paragraph/Text`, `Bold`, `Italic`, `TextStyle` + `Color`. Emoji chèn như ký tự Unicode qua một picker nhẹ (ví dụ `emoji-mart`); emoji là text thường nên không cần mark riêng.
- **Model lưu an toàn — runs**: `[{ text: string, bold?: boolean, italic?: boolean, color?: string }]`. KHÔNG lưu/định dạng HTML thô. `color` validate hex (dùng lại regex ở `offer-style`). Giới hạn tổng độ dài text (ví dụ 120). Hàm `parseTitleRuns` sanitize ở server.
- **Schema**: thêm cột `titleRich Json @default("[]")` vào `Offer` (một migration backward-compatible, có `shop_id` cascade sẵn). Giữ cột `title` chuỗi thường: khi Save, derive `title` = nối `text` của các run (dùng cho danh sách Offers, breadcrumb, a11y, và fallback). `titleRich` rỗng → render `title` thường.
- **Admin UI**: thay `s-text-field` title trong tab Display bằng editor TipTap nhỏ + toolbar (Bold, Italic, color, emoji), label "Title customers see". Đủ bốn trạng thái; dùng được bàn phím; picker emoji trợ năng.
- **Preview + storefront**: render runs bằng `createElement` + `textContent` + `<strong>`/`<em>`/`span.style.color` (tuyệt đối không `innerHTML`) → zero XSS. `serveOffer` thêm `titleRuns`; `offers.js` thêm helper `renderRuns` (giữ bundle < 10KB). Preview (`OfferPreview`) render từ runs.
- VERIFY (ghi `verified.md`): TipTap tương thích React 19; kích thước bundle admin; license + size của picker emoji; xác nhận runs render an toàn.
- Không thêm scope Shopify. Test: `parseTitleRuns` (giữ bold/italic, validate màu, bỏ field sai, giới hạn độ dài), derive plain title, render runs.

---

## O13. Show on cart drawer — đã implement

> Owner chốt 2026-12-24: checkbox **Cart drawer** riêng, không đi cùng Cart page. Vị trí trên cùng footer drawer. Theme không có drawer thì bỏ qua. Owner nói `implement O13` cùng ngày.

Đời thường: merchant bật Cart drawer thì khối gợi ý hiện trong giỏ trượt, dựa trên các món trong giỏ.
Xong khi: checkbox Cart drawer là thật và độc lập với Cart page; trên theme có drawer, khối hiện trên cùng footer drawer; loại món đã trong giỏ; ẩn khi giỏ rỗng; theme không drawer thì không lỗi.
Kỹ thuật:
- `placements` thêm `cart_drawer`. Offer mới không gồm giá trị này.
- Proxy `placement=cart_drawer&product_ids=`. Logic `logic.md` mục 4.2.
- App embed trên mọi template; JS chèn vào footer drawer. Không thêm app block drawer vì Dawn cart drawer không hỗ trợ `@app`.
- Không thêm scope. Test parse placements, chọn offer theo `cart_drawer`, bỏ qua khi không có drawer.
- VERIFY lại selector footer drawer trên Refresh và Dawn trước khi code phần gắn vị trí; ghi `verified.md`.

---

## O14. Discount upsell cho sản phẩm Recommend — đã implement

> Owner chốt 2026-12-28: duyệt `write_discounts`; một mức chung cho cả offer, phần trăm hoặc số tiền; chỉ áp dụng khi khách bấm Add trong khối upsell; card hiện giá gạch ngang và giá sau giảm. Owner nói `implement O14` cùng ngày.

Đời thường: merchant đặt một mức giảm cho sản phẩm Recommend. Khách thấy giá sau giảm trên card. Giảm giá chỉ vào giỏ khi khách thêm từ khối upsell.
Xong khi: offer lưu được None / Percentage / Amount; preview và storefront hiện đúng giá; Add từ khối upsell được giảm trong giỏ và checkout; thêm cùng sản phẩm từ trang sản phẩm thì không giảm; offer tắt hoặc tắt discount thì không còn giảm.
Kỹ thuật:
- Cột `discountType`, `discountValue` trên `Offer`.
- Scope `write_discounts`. Discount Function + một automatic app discount. Metafield chứa offer id, loại giảm, mức giảm, và product id Recommend.
- Storefront gửi `properties._bowlful_offer`. Function kiểm tra lại sản phẩm thuộc Recommend.
- Test validation mức giảm, payload proxy, và Function bỏ qua dòng không có property hoặc sản phẩm ngoài Recommend.
- VERIFY metafield discount, line attribute trong Function, và đơn vị percentage trước khi code.

---

## Sau v1 (chưa lên kế hoạch chi tiết)

Upsell (cùng khuôn Offers, thêm bộ lọc "giá cao hơn món đang xem"), trang cảm ơn, post-purchase (extension riêng, cần xin quyền), epic E1, công thức dựng sẵn theo ngành hàng.
