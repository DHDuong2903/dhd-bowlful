# UI/UX Specification: Bowlful – Pet Store Upsell

Nguồn định hướng sản phẩm: [`docs/product-vision.md`](./product-vision.md) (v0.2).

## 1. Design System & Principles

- Toàn bộ giao diện Admin của Bowlful sử dụng **Shopify Polaris Design System** (thông qua Polaris Web Components và App Bridge).
- **Ngôn ngữ:** 100% tiếng Anh chuyên nghiệp, tự nhiên, đúng thuật ngữ ngành e-commerce và pet retail.
- **Trung thực với chức năng hiện có:** Không hiển thị nút bật/tắt hoặc điều khiển giả cho tính năng chưa triển khai.
- **Mặc định tốt:** Không thêm lựa chọn cấu hình nếu đã có mặc định tốt.

## 2. Navigation & Experience

- **Dashboard (Home):**
  - Hiển thị trạng thái kết nối store.
  - Chỉ hiển thị nút Enable/Disable cho các module đã có triển khai thực tế (`IMPLEMENTED_MODULES`).
  - Các module chưa triển khai hiển thị trong mục `Coming soon` không thể bật/tắt.
- **Offers:**
  - Một danh sách Offers chung cho mọi loại. Mỗi dòng có nhãn loại.
  - Merchant đặt quy tắc một lần cho cả nhóm sản phẩm.
  - Bộ chọn sản phẩm nằm bên trong Offer, không phải một màn Product Groups riêng.
  - Có xem trước, ghim và loại trừ.
  - Có số liệu hiệu quả.
  - Có công cụ kiểm tra một sản phẩm, để merchant hiểu vì sao sản phẩm hiện hoặc không hiện.
- **Không có màn Scan catalog.** App đọc sản phẩm trực tiếp từ Shopify khi merchant chọn sản phẩm cho Offer.

## 3. Storefront

- Bản v1 chỉ hiển thị ở trang sản phẩm.
- Tích hợp qua Theme App Extension, dùng block trên trang sản phẩm. Không dùng App Embed toàn theme cho v1.
- Không chỉnh sửa code Liquid của theme.
- Hoạt động trong Theme Editor, có hướng dẫn thêm block và deep link khi tính năng storefront được làm.
- Không ảnh hưởng tốc độ tải trang sản phẩm.

## 4. Màn hình chưa làm

- Màn S1 onboarding ("What do you want to set up first?") thuộc epic E1, đang tạm hoãn. Khi bắt đầu E1 thì sửa màn này theo câu hỏi "Store bạn bán gì?".
