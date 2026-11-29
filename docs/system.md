# System Specification: Bowlful – Pet Store Upsell

## 1. Module System Architecture
Hệ thống Bowlful xây dựng theo kiến trúc modular. Mọi tính năng upsell đều xoay quanh các module độc lập được quản lý bởi bảng `ModuleConfig`.

### Các module hệ thống:
- `finder`: Pet Product Quiz / Recommendation Quiz dành cho khách ghé thăm store.
- `bundles`: Tính năng Fixed Bundle trên trang sản phẩm hoặc giỏ hàng.
- `recommendations` *(Post-MVP)*.
- `pet_profile` *(Post-MVP)*.
- `reorder` *(Post-MVP)*.

## 2. Kế hoạch phân bổ Access Scopes (Scope Roadmap)
Để tránh bắt merchant phải tái cấp quyền nhiều lần khi phát hành tính năng, bảng kế hoạch scope:

| Giai đoạn | Scope | Lý do & Module sử dụng |
| :--- | :--- | :--- |
| **MVP v1 (Hiện tại)** | `read_products` | Quét danh mục sản phẩm của store, phục vụ AI auto-tag pet taxonomy |
| **MVP v1 (Bundles)** | `write_discounts` *(khi release bundle)* | Tạo mã giảm giá tự động khi khách mua theo Bundle |
| **MVP v1 (Analytics)** | `read_orders` *(khi release attribution)* | Tính toán doanh thu và tỷ lệ chuyển đổi gắn liền với Upsell / Bundle / Finder |
| **Post-MVP (Reorder)** | `read_customers` *(khi release profile)* | Quản lý danh sách khách hàng đăng ký nhắc lịch mua lại đồ ăn pet |

## 3. Data Model Requirements
Mọi dữ liệu nghiệp vụ phải liên kết với `Shop` và có `shop_id` được index:
- `Shop`: Lưu trạng thái cài đặt của cửa hàng (`domain`, `plan`, `installed_at`, `uninstalled_at`).
- `ModuleConfig`: Cấu hình bật/tắt và settings dạng JSON của từng module theo shop.
