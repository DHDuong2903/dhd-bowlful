# Status

- Giữ cơ chế tải lại trang (`window.location.reload()`) sau khi thêm sản phẩm thành công trong `extensions/offers-block/assets/offers.js` để đảm bảo tương thích ổn định với các theme (Horizon, Refresh, Dawn...); `offers.js` dưới 10 KB.
- Chuyển trạng thái Offer về 2 trạng thái `Active` và `Inactive` (bỏ `Draft` và `Paused`).

## Đang làm

Danh sách Offers có ô tìm kiếm toàn chiều ngang với icon search và cụm nút lọc trạng thái bên dưới trong `s-button-group` `gap="none"` (All, Active, Inactive), cùng khoảng cách dọc `base` nhất quán giữa các phần. Phân trang 10 offer với hai nút tròn chevron Polaris căn giữa dưới bảng, cách bảng 16px. Sắp xếp kéo thả trong trang lưu lại toàn bộ thứ tự, không làm mất priority của các offer ngoài trang hoặc ngoài bộ lọc.

Sửa Recommend để xóa danh sách product cũ ngay khi selector thay đổi và chỉ nhận kết quả preview khớp selector hiện tại; đổi từ Specific products sang Collections không còn để lộ bảng sản phẩm stale.

Offer mới mặc định chọn Specific products cho cả Customer view và Recommend. Lỗi chưa chọn product/collection dùng inline error tùy chỉnh với cả icon và chữ màu đỏ, thay vì style error mặc định của ChoiceList.

O3 Products that match: dòng Match all/any đặt trên năm checkbox xếp dọc; field được chọn hiện input tìm kiếm mở dropdown giá trị khi focus và lọc theo ký tự. Title nhập từ tự do bằng Enter; chip xóa được. Giá trị trong field OR với nhau; Match all/any kết hợp giữa các field. Except chỉ có radio Specific products / Collections, mỗi lựa chọn dùng Shopify Resource Picker và loại trừ mục đã chọn; đổi radio giữ lại danh sách của từng mode. "Except products that match" là text thường duy nhất đứng trên nhóm radio. Heading Settings, When a customer views, Recommend và Show it on dùng cỡ `large`. Selector conditions cũ `rules` được chuẩn hóa khi đọc; điều kiện Except dạng cũ bị bỏ vì chỉ có dữ liệu dev.

O5 đã làm trên working tree, chưa commit. Khối offer và từng product card có viền, nội dung card căn giữa. Nút Save trên Save Bar hiện loading, toast Saved chỉ hiện một lần. Sau khi thêm sản phẩm trên storefront, trang tải lại. Bản extension `dhd-bowlful-dev-9` đã được phát hành.

Home hiển thị heading cỡ lớn bên ngoài section với lời chào "Welcome"; block App embed có badge On/Off cạnh nhãn và nút "Disable Bowlful" khi On / "Enable Bowlful" khi Off để mở Theme Editor. Shopify CLI từ chối `read_users` trên app dev, nên query tên chủ shop đã được bỏ. Trạng thái embed lấy từ App Bridge trên published theme, chưa xác nhận runtime trên dev store.

Nút hành động App embed dùng primary variant; Welcome, block embed và checklist dùng cùng khoảng cách dọc nhỏ (`gap="small"`, khoảng 8px). Đã kiểm tra tài liệu: App Bridge Admin không trả tên/email; GraphQL `currentStaffMember` có tên/email user đang đăng nhập nhưng cần `read_users`, scope này hiện bị Shopify từ chối cho app dev.

Owner chọn chờ Shopify xác nhận/bật `read_users` cho app trước khi khai báo lại. Cách dùng đúng nếu scope được chấp thuận là GraphQL `currentStaffMember { name }`; trạng thái chờ được ghi tại `docs/open-questions.md`.

Kiểm tra cập nhật giao diện/nghiên cứu: typecheck, build, 93/93 test và `git diff --check` thành công. Lint không có lỗi; còn warning hook dependency đã tồn tại tại `app/routes/app.offers.$id.tsx:322`.

Đã xác nhận sau khi bỏ scope `read_users`: `pnpm run typecheck`, `pnpm test` (93/93), và `git diff --check` thành công. `pnpm run lint` không có lỗi, còn một warning hook dependency đã tồn tại ở `app/routes/app.offers.$id.tsx:322`.

Đã xác nhận cập nhật nhãn nút app embed: typecheck thành công, 93/93 test pass, lint không có lỗi (còn warning hook dependency nêu trên), và `git diff --check` thành công.

Đã gom các khối Home vào một stack dọc với `gap="small"` để giữ khoảng cách đều khoảng 8px; typecheck, build, 93/93 test và `git diff --check` thành công. Lint không có lỗi, warning hook dependency vẫn còn ở `app/routes/app.offers.$id.tsx:322`.

Offer detail: placeholder không còn icon gạch chéo; khoảng cách cột Settings/Preview là 12px; trong Show it on, nút Theme Editor ở bên trái và badge bên phải; tiêu đề Show it on, Recommend và When a customer views không còn dấu ba chấm.

Đã điều chỉnh theo ảnh mới: placeholder dùng icon ảnh không gạch chéo; dùng `small-100` cho khoảng cách 12px giữa cột Settings/Preview, giữa các panel bên trái, và giữa heading OfferBlock với nội dung. OfferBlock dùng padding `base` mặc định.

Offer block hiện hỗ trợ chọn variant ngay trong card: storefront và admin preview dùng dropdown, variant hết hàng bị vô hiệu hóa; storefront thêm variant đang chọn và cập nhật giá. Đã đối chiếu Shopify API docs. Typecheck, build, Shopify app build, 95/95 test và kiểm tra cú pháp JS thành công; lint không lỗi, còn warning hook dependency có sẵn. Chưa thử live trên dev store.

Save offer giờ chờ làm mới OfferMember hoàn tất trước khi hiện toast Saved; Save Bar giữ loading trong suốt thao tác. Đã bỏ dòng "Updating...". Đây là cập nhật danh sách thành viên trong database, không phải metafield sync.

Storefront và admin preview dùng product card cố định 140px trên một hàng, cuộn ngang với scrollbar mảnh khi vượt khung; nút Add được neo ở đáy card để không bị đẩy theo dropdown variant.

Đã kiểm tra Offer detail: typecheck, build, 93/93 test và `git diff --check` thành công. Lint không có lỗi; còn warning hook dependency đã tồn tại tại `app/routes/app.offers.$id.tsx:322`.

Collection đã chọn trong Offer editor hiển thị trong bảng với tên và số sản phẩm, tương tự trường hợp chọn sản phẩm cụ thể.

Editor và checklist impression dùng trạng thái "Added" / "Not added"; badge ở editor đứng cùng hàng với nút Open theme editor. Home dùng badge "On" / "Off" và nút hành động tương ứng cho app embed.

Xóa offer từ bảng Offers dùng modal xác nhận có sẵn của Polaris Web Components.

Trong chế độ Products that match, dòng Match / all-or / of these conditions được bố trí cùng hàng; select được giới hạn chiều rộng để không chiếm nguyên dòng.

Offer selector hỗ trợ chọn nhiều collections; sản phẩm thuộc bất kỳ collection nào được chọn sẽ khớp. Selector cũ có `collectionId` được chuẩn hóa khi đọc.

Bảng sản phẩm đã chọn và bảng gợi ý đều có icon thùng rác không kèm text cho từng dòng.

Bảng Specific products của “When a customer views” không hiện drag handle và không hỗ trợ kéo-thả.

Sản phẩm và collection không có ảnh dùng placeholder vuông có viền, cùng kích thước với thumbnail nhỏ; placeholder sản phẩm cũng hiện trong drag overlay.

Offer editor chỉ hiện lỗi validation khi bấm Save; không hiện dấu sao required, lỗi thiếu field dùng chung "This field is required." và selector dùng giao diện lỗi chuẩn của Polaris. Khi merchant chỉnh field sau lần Save có lỗi, ẩn toàn bộ lỗi cho đến lần bấm Save tiếp theo. Invalid draft bị chặn ở client. Chưa tự động focus/scroll tới field lỗi; để xem xét tích hợp sau. Server vẫn validate trước khi lưu.

Offer mới có công tắc trạng thái Active/Inactive ngay trong Settings, mặc định Inactive nhưng merchant có thể chọn Active trước khi lưu; đã bỏ dòng “New offers are saved as drafts.” Backend lưu status merchant chọn và vẫn xác thực selector trước khi tạo offer Active.

Kiểm tra thay đổi này: typecheck thành công, 105/105 test pass, lint không có lỗi (còn warning hook dependency đã tồn tại tại `app/routes/app.offers.$id.tsx:410`), và `git diff --check` thành công.

## Xong

- O0: bộ đặc tả Offers, `docs/status.md`, `docs/open-questions.md`, `verified.md`, mục Workflow trong `AGENTS.md`.
- O1: model `Offer`, `OfferMember`, `OfferStatDaily`; migration `add_offers`; `recommendations` đổi thành `offers`; `ModuleConfig(offers, enabled=true)` khi cài đặt; schema Selector bằng zod; test cascade, `shop/redact`, và không có cột dữ liệu cá nhân.
- O2: `buildSearchQuery`, `previewSelector`, `enumerateSelector`, loại trừ trừ trong code, danh sách gợi ý. Kết quả VERIFY nằm trong `docs/features/offers/verified.md`. Hành vi title trên dev store chưa chạy vì chưa có session.
- O3: Home checklist, danh sách Offers, editor, Settings tối giản, bộ chọn sản phẩm ba chế độ, Save Bar, xem trước, sắp xếp bằng `@dnd-kit`, làm mới members sau khi lưu. Source `app/offers` tách thành `model`, `engine`, `server`, và `components`. Test kiểm tra form, trạng thái lỗi, và lưu priority sau khi kéo thả.
- O4: `[app_proxy]` với `write_app_proxy`, endpoint `offer` và `event`, webhook `products/create|update|delete`, khóa mềm khi làm mới members, làm mới nền khi dirty hoặc quá 30 phút, thuật toán chọn offer. Kết quả VERIFY nằm trong `verified.md`.
- O5: theme app extension `offers-block`, block trang sản phẩm, app embed trang sản phẩm, JS và CSS storefront, khối mẫu trong Theme Editor. Đã deploy lên app dev tới bản `dhd-bowlful-dev-9`. Kết quả VERIFY nằm trong `verified.md`.

## Bị chặn

Không có.

## Bước kế

Chạy lại `pnpm run dev` để xác nhận preview khởi động không còn lỗi `app_access: read_users`; sau đó mở Home để xác nhận badge trạng thái embed khi bật/tắt trên published theme; tiếp tục kiểm tra phần số liệu O6.
