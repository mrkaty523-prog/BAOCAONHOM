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



 - 📱 Một Số Hình Ảnh App


<h3 align="center">Giao diện chính</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/9888b8b8-5136-489c-ae8a-e5b24545ca50" alt="Giao diện chính" width="85%" />
</p>

<h3 align="center">Trang Chi Tiết Sản Phẩm</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/b0042522-4ae0-4951-8b1f-1724792a5fa3" alt="Trang Chi Tiết Sản Phẩm" width="85%" />
</p>

<h3 align="center">Trang Đánh Giá</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/7051006a-c1b9-4e00-abe9-fcd4b27a04e6" alt="Trang Đánh Giá" width="85%" />
</p>

<h3 align="center">Trang Tìm Kiếm</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/7ba0087e-9183-4158-b126-a86d057ddd89" alt="Trang Tìm Kiếm" width="85%" />
</p>

<h3 align="center">Trang Giỏ Hàng</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/0275759b-fa0f-4c29-811c-08e6d608f3eb" alt="Trang Giỏ Hàng" width="85%" />
</p>

<h3 align="center">Trang Tin Tức</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/4dbdc1e1-c681-4410-8347-99257848e3e0" alt="Trang Tin Tức" width="85%" />
</p>

<h3 align="center">Trang Tài Khoản</h3>
<p align="center">
  <img src="https://github.com/user-attachments/assets/cf5f2792-33e6-441b-aae0-2b20e748f032" alt="Trang Tài Khoản" width="85%" />
</p>
