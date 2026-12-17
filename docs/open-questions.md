# Open questions

## O4. Scope cho app proxy

Ngày: 2026-12-12

Owner chọn thêm `write_app_proxy` cùng `read_products`, rồi làm O4.

## Home. Tên merchant đang đăng nhập

Ngày: 2026-12-14

Tài liệu Shopify xác nhận Admin GraphQL `currentStaffMember { name email }` là cách lấy thông tin staff member đang thực hiện request. App Bridge `shopify.user()` trong Admin chỉ trả `accountAccess` và `locale`; không có tên hoặc email. `StaffMember` cần `read_users`, scope này chỉ dành cho finance embedded app hoặc app cài trên Shopify Plus/Advanced và cần Shopify Support bật.

Shopify CLI đã từ chối `read_users` khi chạy `pnpm run dev` và khi tạo app version cho `dhd-bowlful-dev`. Owner chọn chờ Shopify xác nhận/bật scope cho app trước khi khai báo lại. Tạm giữ lời chào chung "Welcome"; không suy diễn tên từ email, không dùng tên store.

Nguồn: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/currentStaffMember, https://shopify.dev/docs/api/admin-graphql/2026-10/objects/StaffMember, https://shopify.dev/docs/api/app-home/latest/apis/authentication-and-data/user-api

