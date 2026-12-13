# Serena Jewelry

Ứng dụng Expo / React Native kết nối MongoDB qua Express API sẵn có tại `BACKEND`. Dữ liệu trang sức nằm trong cùng database MongoDB mà `BACKEND/.env` cấu hình; không cần Supabase hoặc schema SQL.

> Giá sản phẩm mẫu chỉ để minh họa, không phải giá vàng giao dịch trực tiếp. Thanh toán là demo, app không thu thập thông tin thẻ.

## Chạy MongoDB API

Giữ nguyên file `BACKEND/.env` hiện có. Nếu cần tạo cấu hình mới, sao chép `BACKEND/.env.example` thành `BACKEND/.env` rồi đặt `MONGODB_URI` và tên database.

```powershell
cd BACKEND
npm install
npm start
```

Khi `products` còn trống, backend tự tạo collection và thêm 6 sản phẩm mẫu. `npm run seed:demo` có thể chạy thủ công để bổ sung sản phẩm mẫu còn thiếu. API lắng nghe ở cổng `4000`.

## Chạy ứng dụng Expo

```powershell
cd GOLDEN_DIAMOND
npm install
Copy-Item .env.example .env
npx expo start --lan
```

Để `EXPO_PUBLIC_API_URL` trống, app tự lấy địa chỉ LAN hiện tại mà Expo đang dùng rồi gọi API ở cổng `4000`. Khi đổi Wi-Fi, hãy đảm bảo điện thoại và máy tính cùng mạng, khởi động lại Expo bằng `npx expo start --lan` rồi quét lại QR; không cần sửa IP trong `.env`. Nếu muốn ghi đè địa chỉ tự động, đặt `EXPO_PUBLIC_API_URL=http://<IP-máy-chạy-backend>:4000` và khởi động lại Expo. Backend lắng nghe trên mọi giao diện mạng; nếu không kết nối được, cho phép Node.js qua Windows Firewall trên mạng Private và kiểm tra `http://<IP-máy-tính>:4000/api/health` từ điện thoại. Không đưa `MONGODB_URI` vào app; thông tin kết nối MongoDB chỉ nằm phía backend.

## Tài khoản và quyền admin

- Đăng ký/đăng nhập sử dụng `POST /api/auth/register` và `POST /api/auth/login` có sẵn; token được lưu phía app và gửi qua Bearer token.
- Để cấp quyền cho tài khoản admin đã có trong collection `users`, dùng Mongo Shell trên đúng database:

```javascript
db.users.updateOne(
  { email: "admin@example.com" },
  { $set: { isAdmin: true } }
)
```

- Hoặc đặt email admin trong biến `ADMIN_EMAILS` của `BACKEND/.env` (danh sách phân tách bằng dấu phẩy). Khởi động lại backend sau khi đổi biến.
- API kiểm tra quyền admin phía server; không dựa vào giao diện app để bảo vệ các thao tác.

## Tính năng và đồng bộ

- Sản phẩm, đánh giá, bài viết tin tức, đơn hàng, voucher, banner khuyến mãi, tài khoản và push token được lưu trong MongoDB.
- Trang chủ gom sản phẩm theo nhóm Vàng, Bạc và Kim cương & đá quý, sau đó lọc tiếp theo kiểu dáng như dây chuyền, vòng, lắc tay, nhẫn và bông tai. Admin chọn nhóm và loại sản phẩm riêng; dữ liệu cũ được suy luận loại từ tên/danh mục khi có thể.
- Quản trị viên chọn ảnh JPEG, PNG hoặc WebP trực tiếp từ thư viện ảnh của thiết bị; ảnh được tải lên `BACKEND/uploads/products` thay vì nhập URL.
- Khi đặt hàng, khách nhập địa chỉ nhận hàng; đơn lưu địa chỉ cùng bản chụp sản phẩm, số lượng, giá và tổng tiền. Khách mở một đơn trong Lịch sử đơn hàng để xem chi tiết.
- Các thay đổi qua API được gửi ngay tới app bằng WebSocket `/api/live`. App tự làm mới mỗi 10 giây làm phương án dự phòng.
- Để nhận thay đổi trực tiếp từ một công cụ khác ghi thẳng vào MongoDB, database cần hỗ trợ Change Streams (replica set, như MongoDB Atlas). Nếu MongoDB đang chạy standalone, API sẽ tự dùng làm mới định kỳ.
- Backend phục vụ các chức năng Serena Jewelry qua `/api/products`, `/api/reviews`, `/api/orders`, `/api/auth` và `/api/admin`.
- Thông báo push yêu cầu EAS project ID và development/production build. Expo push token đăng ký với backend sau khi đăng nhập.
- Admin tự tạo, chỉnh sửa, đăng nháp/đăng công khai và xóa bài viết; khách chỉ xem bài đã đăng.
- Admin quản lý voucher giảm theo phần trăm/số tiền và điều kiện áp dụng; backend xác minh voucher và tính chiết khấu khi tạo đơn. Banner khuyến mãi có ảnh, nội dung, nút điều hướng và bật lên mỗi lần khách mở app; chỉ một banner được bật cùng lúc.
- Tab Tạp chí hiển thị biểu đồ XAU/USD bằng USD/ounce, cập nhật qua backend tối đa mỗi phút và lưu lịch sử tạm thời trong bộ nhớ máy chủ. Giá vàng trong nước được liên kết tới trang giá SJC chính thức; app không quy đổi giá quốc tế thành giá nội địa.

## Cấu trúc

```text
BACKEND/
  server.js              Express, xác thực và API Serena Jewelry
  seed-demo.js           Thêm sản phẩm mẫu vào MongoDB
GOLDEN_DIAMOND/src/
  app/                   Các màn hình Expo Router
  components/            UI dùng chung và product card
  context/               Auth, giỏ hàng, dữ liệu và cập nhật trực tiếp
  services/              REST API, notifications, sample products
  types/                 Kiểu dữ liệu dùng chung
```
