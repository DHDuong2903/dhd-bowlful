# Open questions

## O4. Scope cho app proxy

Ngày: 2026-12-12

Owner chọn thêm `write_app_proxy` cùng `read_products`, rồi làm O4.

## Home. Tên merchant đang đăng nhập

Ngày: 2026-12-14

Tài liệu Shopify xác nhận Admin GraphQL `currentStaffMember { name email }` là cách lấy thông tin staff member đang thực hiện request. App Bridge `shopify.user()` trong Admin chỉ trả `accountAccess` và `locale`; không có tên hoặc email. `StaffMember` cần `read_users`, scope này chỉ dành cho finance embedded app hoặc app cài trên Shopify Plus/Advanced và cần Shopify Support bật.

Shopify CLI đã từ chối `read_users` khi chạy `pnpm run dev` và khi tạo app version cho `dhd-bowlful-dev`. Owner chọn chờ Shopify xác nhận/bật scope cho app trước khi khai báo lại. Tạm giữ lời chào chung "Welcome"; không suy diễn tên từ email, không dùng tên store.

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/currentStaffMember, https://shopify.dev/docs/api/admin-graphql/2026-10/objects/StaffMember, https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/user-api

## O11. Logic hiển thị offer trên cart page

Ngày: 2026-12-23

Trên trang sản phẩm, trigger là "sản phẩm đang xem". Cart page không có một sản phẩm đang xem, chỉ có các món trong giỏ. Đề xuất default: hiện offer nếu **bất kỳ món nào trong giỏ** khớp "When a customer views"; gợi ý là nhóm Recommend của offer, **loại các món đã có trong giỏ**; nhiều offer khớp thì theo priority, hiện một.

Cần owner chốt: (a) match theo "bất kỳ món nào trong giỏ" hay chỉ món mới thêm gần nhất; (b) khi nhiều món trong giỏ khớp nhiều offer khác nhau, có gộp hay chỉ hiện offer priority cao nhất.

Cập nhật 2026-12-24: owner yêu cầu xử lý Show on cart page. Code dùng default đề xuất ở trên (bất kỳ món nào trong giỏ; loại món đã có trong giỏ; nhiều offer thì priority cao nhất thắng, hiện một). Nếu owner muốn đổi match hoặc gộp offer, ghi lại ở đây trước khi đổi hành vi.

## Cart drawer

Ngày: 2026-12-24

Owner hỏi làm luôn cart drawer, gắn trên cùng footer drawer. Spec hiện để giỏ trượt ngoài v1. Cart drawer Dawn không nhận app block; phải dùng app embed. Chưa code.

Owner chốt 2026-12-24: (a) checkbox **Cart drawer** riêng; (b) vị trí trên cùng footer drawer; (c) theme không có drawer thì bỏ qua. Spec nằm ở `logic.md` mục 4.2, `ui.md` mục 9.5, ticket O13. Đã implement cùng ngày sau `implement O13`.

## Discount và rich text (hoãn)

Ngày: 2026-12-23

Owner hoãn: (1) Discount khi thêm sản phẩm upsell — cần scope `write_discounts` và chọn kiến trúc (Shopify Discount Function vs tạo discount code qua Admin API). (2) Ô input rich text cho heading (bold/italic/màu/emoji) — rủi ro stored XSS, cần editor nhúng + sanitize; tạm dùng field Polaris thường. Cả hai chờ owner mở lại.

Cập nhật 2026-12-28: owner yêu cầu thêm discount upsell cho sản phẩm Recommend. Tài liệu Shopify đã kiểm tra:

- Tạo hoặc sửa discount cần scope `write_discounts`. App hiện chỉ có `read_products,write_app_proxy`.
- `discountAutomaticBasicCreate` tạo discount tự động "amount off" theo product hoặc collection. Discount này áp dụng cho mọi lần mua các món đó, không chỉ khi khách thêm từ khối upsell.
- Discount Function (`discountAutomaticAppCreate`) đọc được line item property. Ajax Cart `/cart/add.js` nhận `properties`. Property có tên bắt đầu bằng `_` được ẩn với khách ở checkout.
- Nguồn: https://shopify.dev/docs/api/usage/access-scopes, https://shopify.dev/docs/api/admin-graphql/latest/mutations/discountAutomaticBasicCreate, https://shopify.dev/docs/api/admin-graphql/latest/input-objects/DiscountItemsInput, https://shopify.dev/docs/apps/build/discounts/build-discount-function, https://shopify.dev/docs/api/ajax/reference/cart, https://shopify.dev/docs/api/liquid/objects/line_item, https://shopify.dev/docs/api/functions/latest/discount

Owner chốt 2026-12-28: (1) duyệt `write_discounts`; (2) một mức chung cho cả offer, phần trăm hoặc số tiền; (3) chỉ khi khách bấm Add trong khối upsell; (4) card hiện giá gạch ngang và giá sau giảm. Spec nằm ở `logic.md` mục 4.3, `ui.md` mục 9.6, `tech.md` mục 7.1, ticket O14. Đã implement cùng ngày. Merchant đã cài app phải chấp nhận scope `write_discounts`.

