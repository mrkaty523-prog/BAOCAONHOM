Đây là 1 app demo về Bán Trang Sức(Vàng,Bạc,Đá Quý)
- Có những chức năng Đầy đủ như:
* Tài Khoản Admin:
+ Thêm , sửa , xoá (sản phẩm mới và những sản phẩm cũ thì có thể sửa , xoá khi cần)
+ Quản Lý Đánh giá , comment
+ Thêm Vourcher khi cần
+ Xác nhân đơn hàng đang được sử lí
+ Các nhận đơn đang giao
+ Xác nhận những đơn đã giao thành công
+ Quản lý tin tức (những tin nào đang nổi hoặc sắp nổi )
+ thêm Banner ngay đầu trang khi ta vô App
* Tài Khoản Thường:
+ Có để mua hàng
+ Đánh Giá
+ Xác nhận đơn đã giao thành công
+ xem tin tức mới khi Admin đăng
+ tìm kiếm sản phẩm

Hướng Dẫn Cách Dùng khi Tải
Cần Tạo ra môi trường .env cho Folder backend và Folder GOLDEN_DIAMOND

- Chạy trên máy tính những lệnh này trc
git clone https://github.com/mrkaty523-prog/BAOCAONHOM.git
cd BAOCAONHOM
Copy-Item BACKEND\.env.example BACKEND\.env
Copy-Item GOLDEN_DIAMOND\.env.example GOLDEN_DIAMOND\.env

- Mở BACKEND\.env, cấu hình MONGODB_URI cho MongoDB của họ. Sau đó mở hai cửa sổ PowerShell:
cd BACKEND
npm install
npm start
cd GOLDEN_DIAMOND
npm install
npm run web

- Backend mặc định chạy cổng 4000; có thể kiểm tra tại http://localhost:4000/api/health. MongoDB local dùng được với URI mẫu; nếu dùng Atlas thì cần thay URI bằng chuỗi kết nối của Atlas.

- Chạy trên điện thoại
Thay npm run web bằng:
npx expo start --lan

- Tài khoản quản trị và lưu ý:
Người dùng đăng ký tài khoản trong app. Muốn cấp quyền admin, thêm email vào ADMIN_EMAILS trong BACKEND\.env rồi khởi động lại backend, hoặc cấp quyền trong MongoDB theo README.
Không gửi file .env hoặc thông tin MongoDB cho người khác; mỗi người nên dùng cấu hình và database riêng, trừ khi nhóm chủ động triển khai một backend/database dùng chung.
Tải source về chưa phải app cài sẵn cho khách thông thường. Muốn ai cũng cài không cần chạy lệnh thì cần build và phát hành app, đồng thời triển khai backend/database truy cập qua Internet.
Thanh toán trong dự án hiện là demo, không thu tiền thật.

- Một Số Hình Ảnh App:
giao diện chính

  <img width="395" height="775" alt="image" src="https://github.com/user-attachments/assets/d3069ab0-397b-4a8f-a62e-70d7f8e148e8" />

Trang Chi Tiết Sản Phẩm & Đánh Giá

<img width="395" height="782" alt="image" src="https://github.com/user-attachments/assets/3efb065c-436d-4fe5-8dd5-5b08a8e370be" />


Trang  Đánh Giá
<img width="395" height="776" alt="image" src="https://github.com/user-attachments/assets/3cc1e308-906e-47a3-9472-b4ab73c2603f" />

