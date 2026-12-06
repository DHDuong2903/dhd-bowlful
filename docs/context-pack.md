# Context pack: Bowlful – Pet Store Upsell

## 1. Bản chất sản phẩm
- **Sản phẩm:** Shopify App chuyên biệt cho ngành hàng **Thú cưng (Pet Store Upsell)**.
- **Tên app:** `Bowlful` (Mã dự án: `dhd-bowlful`).
- **KHÔNG PHẢI:** Ứng dụng quản lý bát ăn, nhà hàng hay đồ gia dụng.
- **Đối tượng sử dụng:**
  - **Merchant (Admin):** Chủ store bán đồ thú cưng (chó, mèo, đồ ăn, phụ kiện, thực phẩm chức năng).
  - **Khách mua (Storefront):** Chủ nuôi thú cưng (pet parents).

## 2. Kiến trúc Module (Bật/Tắt độc lập)
- **MVP v1:**
  1. **Lõi (Core):** Pet taxonomy (loài, kích cỡ, độ tuổi, nhu cầu dinh dưỡng), AI auto-tag sản phẩm, Onboarding, Billing, Analytics tối thiểu.
  2. **Finder (Quiz):** Bộ câu hỏi trắc nghiệm tư vấn sản phẩm/thức ăn phù hợp theo đặc tính thú cưng của khách hàng.
  3. **Bundles:** Gói sản phẩm bổ trợ (bundle cố định) giúp tăng AOV (Average Order Value).
- **Giai đoạn tiếp theo (Post-MVP):**
  - Recommendations (Gợi ý thông minh theo lịch sử/giỏ hàng).
  - Pet Profile (Hồ sơ thú cưng của khách hàng).
  - Reorder (Nhắc mua lại thức ăn/vật tư định kỳ).

## 3. Các nguyên tắc bắt buộc (Core Principles)
- **Module độc lập:** Từng module (`finder`, `bundles`, v.v.) có thể bật/tắt riêng biệt qua `ModuleConfig`. Khi tắt, không ảnh hưởng đến các module khác.
- **AI Human-in-the-loop:** AI chỉ đưa ra đề xuất tag/phân loại pet, Merchant duyệt trước khi áp dụng vào catalog.
- **Scope tối thiểu:** Chỉ xin scope cần thiết theo từng giai đoạn; có kế hoạch scope rõ ràng.
- **Storefront via Theme App Extension:** Storefront chỉ can thiệp qua Theme App Extension / App Embed Blocks, tuyệt đối không chèn trực tiếp mã vào liquid theme của merchant.
- **Bảo mật dữ liệu cá nhân:** Không bao giờ gửi dữ liệu định danh cá nhân (PII) của merchant hoặc người mua vào mô hình LLM.
- **GraphQL Only:** Mọi giao tiếp với Shopify Admin API phải sử dụng GraphQL.
- **Webhook chuẩn mực:** Trả về `200 OK` ngay lập tức, xử lý logic ở background, đảm bảo tính idempotent theo webhook ID.
- **UI:** Ngôn ngữ tiếng Anh, giao diện chuẩn Shopify Polaris.
