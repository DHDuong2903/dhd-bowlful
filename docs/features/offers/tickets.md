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

## Sau v1 (chưa lên kế hoạch chi tiết)

Upsell (cùng khuôn Offers, thêm bộ lọc "giá cao hơn món đang xem"), vị trí trang giỏ hàng, trang cảm ơn, post-purchase (extension riêng, cần xin quyền), epic E1, công thức dựng sẵn theo ngành hàng.
