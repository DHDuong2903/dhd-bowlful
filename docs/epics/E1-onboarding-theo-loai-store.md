## E1. Onboarding theo loại hàng của store (TRẠNG THÁI: tạm hoãn, chưa làm)

### Mục tiêu

Khi merchant mở app lần đầu, hỏi một câu đơn giản "Store bạn bán gì?" rồi gợi ý đúng các
bước nên cài đặt, thay vì để họ tự mò trong tất cả tính năng. Đồng thời cho ta biết các merchant
đang bán nhóm hàng nào để quyết định mở rộng gì tiếp.

### Câu hỏi (chọn một hoặc nhiều)

Thức ăn / Đồ ăn vặt / Đồ chơi / Phụ kiện (vòng cổ, dây dắt, quần áo) / Giường và nhà /
Chăm sóc và vệ sinh / Cát vệ sinh / Thủy sinh / Khác (có ô tự gõ)
Luôn có "Bỏ qua, để tôi tự xem". Merchant đổi được câu trả lời trong Settings.

### Vì sao chưa làm

- Hiện app chỉ có một tính năng (Offers), nên chưa có gì để gợi ý theo loại hàng.
- "Cách setup tốt nhất" cho từng nhóm hàng chưa được nghiên cứu. Không viết theo cảm tính.

### Điều kiện để bắt đầu

- Offers cross-sell đã chạy trên một store thật.
- Đã nghiên cứu xong "format setup" cho ít nhất hai nhóm hàng đầu tiên.

### Việc nghiên cứu cần làm trước (cho mỗi nhóm hàng, ra một trang)

- Khách thường lo điều gì khi mua nhóm này?
- Có mua lặp lại không, chu kỳ thế nào?
- Có nhạy cảm về kích cỡ, loài, độ tuổi không?
- Những cặp bán kèm nào hợp lý? Đặt khối gợi ý ở đâu?
- Mẫu quy tắc điền sẵn nên là gì?
  Nguồn: phân tích các store pet có sẵn, tài liệu công khai, rồi đối chiếu bằng dữ liệu dùng thật của app.
  Mọi kết luận ghi rõ là giả định cho đến khi có dữ liệu dùng thật.

### Dữ liệu lưu (khi làm)

Mã shop, danh sách nhóm hàng đã chọn, thời điểm. Không có dữ liệu khách hàng. Cần nêu trong
chính sách quyền riêng tư. Lưu ý: số liệu chỉ phản ánh merchant đã cài app, không phải cả thị trường.

### Khi bắt đầu epic này, nhớ sửa

- docs/ux.md màn S1 onboarding. Khi bắt đầu E1, màn này hỏi "Store bạn bán gì?" thay vì dẫn merchant vào Finder hay Bundles.
