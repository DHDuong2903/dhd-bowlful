# Product vision: Bowlful (Pet Store Upsell)

Trạng thái: v0.2 · Chủ sở hữu: DHD · Đọc file này trước khi làm bất kỳ ticket nào.

## 1. Mục đích

Giúp store pet bán được nhiều hơn bằng cách gợi ý đúng sản phẩm cho đúng khách, rồi bán thêm và giữ khách quay lại.

Tầng 1: gỡ nỗi đau bán hàng của merchant.
Tầng 2: tốt đến mức nếu gỡ app đi, merchant thấy ngay doanh thu và công việc của họ tệ đi.

Nguyên tắc làm việc: làm nhỏ nhưng chạy thật, làm đến đâu chắc đến đó, không xây hạ tầng cho quy mô chưa tới, không thêm lựa chọn cấu hình nếu có mặc định tốt.

## 2. Nỗi đau của merchant (GIẢ ĐỊNH từ nguồn công khai, chưa kiểm chứng bằng merchant thật)

| Nỗi đau                                        | Hướng giải quyết            |
| :--------------------------------------------- | :-------------------------- |
| Khách mua một món rồi đi, merchant khó bán kèm | Offers (cross-sell, upsell) |
| Khách không biết chọn món nào cho thú cưng     | Pet Finder, Pet Facts (sau) |
| Trang sản phẩm thiếu thông tin quan trọng      | Pet Facts (sau)             |
| Khách mua thức ăn rồi không quay lại           | Nhắc mua lại (sau)          |
| Merchant không biết catalog thiếu gì           | Báo cáo lỗ hổng (sau)       |

## 3. Khoảng trống so với Shopify

Shopify có app Search & Discovery (miễn phí): related products tự sinh và không sửa được; complementary products ("Pair it with") phải chọn tay cho từng sản phẩm, tối đa 10 món mỗi sản phẩm. Với store vài trăm sản phẩm thì việc này rất mất công, và sản phẩm mới phải làm lại.

Giá trị của chúng ta: đặt quy tắc một lần cho cả nhóm sản phẩm, tự áp dụng cho sản phẩm mới, có ghim và loại trừ, có số liệu hiệu quả, và có công cụ "kiểm tra một sản phẩm" để merchant hiểu vì sao hiện hoặc không hiện.

Rủi ro: Search & Discovery miễn phí và Shopify có thể cải thiện nó. Ta phải thắng bằng độ dễ dùng.

## 4. Lộ trình (mỗi bước chỉ bắt đầu khi bước trước đã chạy thật trên một store thật)

1. Offers: Cross-sell (đang đặc tả, xem `docs/features/offers/`)
2. Offers: Upsell (đổi sang bản tốt hơn, ví dụ bao lớn hơn)
3. Offers: thêm vị trí hiển thị (trang giỏ hàng, trang cảm ơn)
4. Offers: Post-purchase upsell (extension riêng của Shopify, cần xin quyền, nằm ngoài kế hoạch gần)
5. Pet Facts, Pet Finder, Bundles, nhắc mua lại (theo thứ tự này, cần nghiên cứu riêng)

## 5. Quyết định đã chốt (không đảo ngược nếu chưa có lý do rõ)

- Không có tính năng "Scan catalog". App đọc trực tiếp từ Shopify bằng cú pháp tìm kiếm sản phẩm.
- Không dùng AI ở giai đoạn đầu. Mọi luật do merchant đặt.
- "Product Group" không phải một tính năng riêng. Nó chỉ là bộ chọn sản phẩm nằm bên trong Offer.
- Một danh sách "Offers" chung cho mọi loại (cross-sell, upsell, post-purchase...). Mỗi dòng có nhãn loại.
- Bản v1 chỉ hiển thị ở trang sản phẩm.
- Chưa có billing, chưa đăng lên App Store cho đến khi v1 chạy thật.
- Scope chỉ `read_products` cho đến khi một ticket nói khác và owner duyệt.
- Dữ liệu cá nhân của khách hàng không được lưu.

## 6. Ngoài phạm vi hiện tại

Bundles, checkout, post-purchase, email, hồ sơ thú cưng, AI sinh nội dung, phân tích doanh thu theo đơn hàng. Discount upsell cho sản phẩm Recommend đã implement ở O14.

## 7. Epic E1 (TẠM HOÃN, chưa làm): Onboarding theo loại hàng của store

Mục tiêu: lần đầu mở app, hỏi một câu đơn giản "Store bạn bán gì?" rồi gợi ý các bước cài đặt phù hợp, đồng thời cho ta biết merchant đang bán nhóm hàng nào.

Câu hỏi (chọn một hoặc nhiều): Thức ăn / Đồ ăn vặt / Đồ chơi / Phụ kiện (vòng cổ, dây dắt, quần áo) / Giường và nhà / Chăm sóc và vệ sinh / Cát vệ sinh / Thủy sinh / Khác. Luôn có "Bỏ qua". Đổi được trong Settings.

Vì sao chưa làm: hiện app chỉ có một tính năng, và "cách setup tốt nhất" cho từng nhóm hàng chưa được nghiên cứu.

Điều kiện bắt đầu: Offers cross-sell chạy trên một store thật, và đã nghiên cứu xong "format setup" cho ít nhất hai nhóm hàng. Mỗi nhóm cần một trang: khách lo gì, có mua lặp lại không, nhạy cảm kích cỡ/loài/tuổi không, các cặp bán kèm hợp lý, vị trí đặt khối gợi ý, mẫu quy tắc điền sẵn.

Dữ liệu lưu khi làm: mã shop, nhóm hàng đã chọn, thời điểm. Không có dữ liệu khách hàng. Số liệu chỉ phản ánh merchant đã cài app, không phải cả thị trường.

Khi bắt đầu E1: sửa màn S1 trong `docs/ux.md` (hiện ghi "What do you want to set up first? Finder hay Bundles", đã lỗi thời).
