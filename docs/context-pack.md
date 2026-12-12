# Context pack: Bowlful – Pet Store Upsell

Nguồn định hướng sản phẩm: [`docs/product-vision.md`](./product-vision.md) (v0.2). Đọc file đó trước khi làm bất kỳ ticket nào.

## 1. Bản chất sản phẩm

- **Sản phẩm:** Shopify App chuyên biệt cho ngành hàng **Thú cưng (Pet Store Upsell)**.
- **Tên app:** `Bowlful` (Mã dự án: `dhd-bowlful`).
- **KHÔNG PHẢI:** Ứng dụng quản lý bát ăn, nhà hàng hay đồ gia dụng.
- **Đối tượng sử dụng:**
  - **Merchant (Admin):** Chủ store bán đồ thú cưng (chó, mèo, đồ ăn, phụ kiện, thực phẩm chức năng).
  - **Khách mua (Storefront):** Chủ nuôi thú cưng (pet parents).
- **Mục đích:** Giúp store pet bán được nhiều hơn bằng cách gợi ý đúng sản phẩm cho đúng khách, rồi bán thêm và giữ khách quay lại.

## 2. Tính năng đầu tiên: Offers

Làm nhỏ nhưng chạy thật. Tính năng đầu tiên là **Offers**, bắt đầu từ cross-sell.

- Merchant đặt quy tắc một lần cho cả nhóm sản phẩm. Quy tắc tự áp dụng cho sản phẩm mới.
- Có ghim và loại trừ.
- Có số liệu hiệu quả.
- Có công cụ "kiểm tra một sản phẩm" để merchant hiểu vì sao sản phẩm hiện hoặc không hiện.
- **Product Group** không phải một tính năng riêng. Nó chỉ là bộ chọn sản phẩm nằm bên trong Offer.
- Một danh sách **Offers** chung cho mọi loại. Mỗi dòng có nhãn loại.
- Bản v1 chỉ hiển thị ở trang sản phẩm.
- App đọc sản phẩm trực tiếp từ Shopify bằng cú pháp tìm kiếm sản phẩm. Không có tính năng "Scan catalog".
- Không dùng AI ở giai đoạn đầu. Mọi luật do merchant đặt.

Đặc tả Offers cross-sell nằm ở `docs/features/offers/` khi được viết.

## 3. Các nguyên tắc bắt buộc

- **Làm nhỏ nhưng chạy thật:** làm đến đâu chắc đến đó, không xây hạ tầng cho quy mô chưa tới, không thêm lựa chọn cấu hình nếu có mặc định tốt.
- **Mỗi bước chỉ bắt đầu khi bước trước đã chạy thật trên một store thật.**
- **Không AI ở giai đoạn đầu:** mọi luật do merchant đặt; không gọi LLM; không ghi dữ liệu ngược lên sản phẩm của merchant.
- **Scope tối thiểu:** chỉ `read_products` cho đến khi một ticket nói khác và owner duyệt.
- **Storefront via Theme App Extension:** Storefront chỉ can thiệp qua Theme App Extension, tuyệt đối không chỉnh sửa trực tiếp mã Liquid của theme. v1 chỉ hiện trên trang sản phẩm, bằng block trên trang đó.
- **Bảo mật dữ liệu cá nhân:** Không lưu dữ liệu cá nhân của khách hàng. Nếu về sau thêm bảng chứa PII, bắt buộc cập nhật `customers/data_request` và `customers/redact` trong cùng PR.
- **GraphQL Only:** Mọi giao tiếp với Shopify Admin API phải sử dụng GraphQL.
- **Webhook chuẩn mực:** Trả về `200 OK` nhanh, idempotent khi Shopify gửi trùng.
- **UI:** Ngôn ngữ tiếng Anh, giao diện chuẩn Shopify Polaris.
- **Chưa billing, chưa đăng App Store** cho đến khi v1 chạy thật.
- **Module chưa có code** không hiện nút bật/tắt trên Dashboard.

## 4. Ngoài phạm vi hiện tại

Bundles, giảm giá, checkout, post-purchase, email, hồ sơ thú cưng, AI sinh nội dung, phân tích doanh thu theo đơn hàng.
