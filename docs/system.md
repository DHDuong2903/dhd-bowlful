# System Specification: Bowlful – Pet Store Upsell

Nguồn định hướng sản phẩm: [`docs/product-vision.md`](./product-vision.md) (v0.2).

## 1. Phạm vi kỹ thuật hiện tại

Tính năng sản phẩm đầu tiên là **Offers**, bắt đầu từ cross-sell. App đọc sản phẩm trực tiếp từ Shopify bằng cú pháp tìm kiếm sản phẩm. Không có tính năng Scan catalog, không lưu snapshot catalog, không dựng Product Group như một màn hình riêng.

"Product Group" chỉ là bộ chọn sản phẩm nằm bên trong Offer. Điều kiện chọn dựa trên dữ liệu gốc của sản phẩm. Mọi luật do merchant đặt. Không dùng AI ở giai đoạn đầu.

Một danh sách Offers chung cho mọi loại. Mỗi dòng có nhãn loại. Bản v1 chỉ hiển thị ở trang sản phẩm.

`ModuleConfig` vẫn là nơi lưu trạng thái bật/tắt theo shop. Chỉ module đã có code thật mới hiện nút bật/tắt trên Dashboard.

## 2. Thứ tự làm

Mỗi bước chỉ bắt đầu khi bước trước đã chạy thật trên một store thật.

1. **Offers: Cross-sell** — đang đặc tả, xem `docs/features/offers/`.
2. **Offers: Upsell** — đổi sang bản tốt hơn, ví dụ bao lớn hơn.
3. **Offers: thêm vị trí hiển thị** — trang giỏ hàng, trang cảm ơn.
4. **Offers: Post-purchase upsell** — extension riêng của Shopify, cần xin quyền, nằm ngoài kế hoạch gần.
5. **Pet Facts, Pet Finder, Bundles, nhắc mua lại** — theo thứ tự này, cần nghiên cứu riêng.

Epic E1 (onboarding theo loại hàng) tạm hoãn. Xem [`docs/epics/E1-onboarding-theo-loai-store.md`](./epics/E1-onboarding-theo-loai-store.md).

## 3. Access Scopes

Scope chỉ `read_products` cho đến khi một ticket nói khác và owner duyệt. Owner đã duyệt thêm `write_app_proxy` cho cấu hình app proxy ở O4, và `write_discounts` cho discount upsell ở O14 (2026-12-28). O14 đã thêm `write_discounts` vào app.

| Giai đoạn    | Scope              | Lý do                                                                                               |
| :----------- | :----------------- | :-------------------------------------------------------------------------------------------------- |
| **Hiện tại** | `read_products`    | Đọc sản phẩm từ Shopify để Offer chọn và hiển thị gợi ý. Không ghi ngược lên sản phẩm của merchant. |
| **Hiện tại** | `write_app_proxy`  | Cấu hình app proxy để storefront hỏi offer. Owner đã duyệt khi làm O4.                               |
| **Hiện tại** | `write_discounts` | Tạo automatic discount và Discount Function cho sản phẩm Recommend. Owner duyệt 2026-12-28. |

## 4. Data Model Requirements

Mọi dữ liệu nghiệp vụ phải liên kết với `Shop` (`onDelete: Cascade`) và có `shop_id` được index:

- `Shop`: Lưu trạng thái cài đặt của cửa hàng (`domain`, `plan`, `installed_at`, `uninstalled_at`).
- `ModuleConfig`: Cấu hình bật/tắt và settings dạng JSON của từng module theo shop.
- Dữ liệu Offer, khi làm: luật do merchant đặt, bộ chọn sản phẩm nằm trong Offer, ghim và loại trừ, số liệu hiệu quả. Không lưu dữ liệu cá nhân của khách hàng.

**Hạ tầng giữ tối giản:** Chỉ dùng PostgreSQL + ứng dụng Node/React Router trên Render. Không đưa Redis hay hệ thống hàng đợi riêng vào kiến trúc cho tới khi tải thực tế yêu cầu. Không xây hạ tầng cho quy mô chưa tới.

## 5. Ngoài phạm vi hiện tại

Bundles, checkout, post-purchase, email, hồ sơ thú cưng, AI sinh nội dung, phân tích doanh thu theo đơn hàng. Discount upsell cho sản phẩm Recommend đã implement ở O14. Chưa có billing và chưa đăng App Store cho đến khi v1 chạy thật.
