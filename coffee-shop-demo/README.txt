Coffee Shop Management – Demo dùng Backend API

Yêu cầu: Node.js 20 trở lên.

1. Mở terminal tại thư mục gốc dự án.
2. Chạy backend:
   cd coffee-shop-backend
   npm install
   npm start
3. Mở http://localhost:8080/ trong trình duyệt. Không mở index.html trực tiếp
   bằng file:// vì ứng dụng cần gọi API tại http://localhost:8080/api/v1.

Tài khoản demo:
Owner: 0900000001 / owner123
Nhân viên: 0900000002 / staff123
Barista: 0900000003 / barista123
Nhân viên hai vai trò: 0900000004 / both1234

Backend tạo database mẫu lần đầu chạy. Để làm mới dữ liệu, dừng server và chạy
"npm run reset" trong thư mục coffee-shop-backend.

Frontend gồm index.html, style.css và app.js; xác thực và dữ liệu nghiệp vụ
được phục vụ/đồng bộ qua Backend, không dùng localStorage làm nguồn dữ liệu.
