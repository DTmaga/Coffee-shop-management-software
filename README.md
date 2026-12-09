# Coffee Shop Management System – Backend

Backend cho đồ án quản lý quán cà phê (Owner / Staff / Barista), bám theo **`openapi.yaml`** (API v1, đủ 96 operation) và tài liệu đặc tả `Coffee_Shop_Management_System.docx`.

- **Stack:** Node.js ≥ 20 · Express 4 · SQLite (better-sqlite3) · zod (validate) · bcryptjs · multer
- **Base URL API:** `http://localhost:8080/api/v1`
- **Frontend demo:** nằm riêng trong thư mục `coffee-shop-demo/` (tự phục vụ tại `http://localhost:8080/` khi chạy backend)
- **Test:** 24 test tích hợp end-to-end (`npm test`), kèm kiểm tra đủ route theo `openapi.yaml`

## Chạy nhanh

Backend nằm trong thư mục `coffee-shop-backend/`. Mở terminal tại thư mục dự án, sau đó chạy:

```bash
cd coffee-shop-backend
npm install
npm start            # lần đầu tự tạo data/coffee.db và nạp dữ liệu mẫu
```

Sau khi server chạy, mở trình duyệt tại `http://localhost:8080/` để dùng giao diện demo (không mở trực tiếp `coffee-shop-demo/index.html` bằng `file://` vì giao diện gọi API từ backend).

| Lệnh | Tác dụng |
|---|---|
| `npm start` | Khởi chạy server nền; xem log tại `coffee-shop-backend/logs/server.log` |
| `npm run dev` | Chạy server trực tiếp, tự khởi động lại khi sửa code (nhấn Ctrl+C để dừng) |
| `npm run stop` | Dừng Coffee Shop backend đang chạy trên Windows (không dừng tiến trình khác) |
| `npm test` | Chạy test tích hợp (DB trong bộ nhớ, không đụng dữ liệu thật) |
| `npm run reset` | Xóa DB và nạp lại dữ liệu mẫu |
| `npm run backup` | Sao lưu DB ngay (server cũng tự sao lưu mỗi ngày vào `backups/`, giữ 14 bản) |
| `npm run owner:reset` | Đặt lại mật khẩu tài khoản Owner duy nhất về `owner123`; thu hồi các phiên đăng nhập hiện tại |

Biến môi trường (tùy chọn, xem `.env.example`): `PORT`, `DB_FILE`, `UPLOAD_DIR`, `BACKUP_DIR`, `BACKUP_KEEP`, `FRONTEND_DIR`, `CORS_ORIGIN`, `DISABLE_SCHEDULERS`.

### Tài khoản mẫu

| Vai trò | SĐT | Mật khẩu | Lương |
|---|---|---|---|
| Owner | 0900000001 | owner123 | – |
| Staff | 0900000002 | staff123 | 25.000đ/giờ |
| Barista | 0900000003 | barista123 | 7.000.000đ/tháng |
| Staff + Barista | 0900000004 | both1234 | 27.000đ/giờ |

Dữ liệu mẫu khớp với FE demo: 26 nguyên liệu (có lô sắp hết hạn), 18 món (size M/L), 7 topping, lý do chọn nhanh cho mọi loại, ca làm 7 ngày tới (07:00–15:00, 15:00–22:00), chi phí tháng. *Syrup dâu* chỉ còn 20 ml để thấy ngay Sold out tự động.

**Thiết bị quầy (dev):** đã có sẵn một thiết bị active, gửi header `X-Device-Token: dev-counter-device-token` để check-in/out. Môi trường thật: Owner gọi `POST /devices` → lấy mã → máy quầy gọi `POST /devices/activate`.

## Cấu trúc

```
coffee-shop-backend/
  package.json
  package-lock.json
  openapi.yaml       hợp đồng API v1 (test dùng để kiểm đủ route)
  src/
    server.js        khởi động, tự seed, tác vụ định kỳ (tự hủy order quá hạn, đánh dấu vắng, backup)
    app.js           Express app, CORS, định dạng lỗi chung, phục vụ FE + /uploads
    config.js        đọc cấu hình từ .env (thư mục gốc) và giá trị mặc định
    db/
      index.js       kết nối SQLite (WAL, foreign_keys) và helper transaction/query
      schema.sql     toàn bộ 31 bảng, trigger chặn sửa/xóa audit_logs
      seed.js        dữ liệu mẫu
    lib/             auth (token, phân quyền theo position), time (UTC+7), validate, audit, events (SSE)
    services/        nghiệp vụ lõi: inventory (FEFO, giữ chỗ, Sold out), orders, menu, payroll, reports
    routes/          auth · admin (users, devices, settings, reasons, option-groups) · menu · orders
                     inventory · hr (shifts, attendance, me, payroll) · reports (expenses, dashboard, audit, SSE)
  scripts/           backup.js, reset-owner-default.js, stop.js
  test/api.test.js   test tích hợp
coffee-shop-demo/    frontend demo tĩnh (index.html, style.css, app.js, images/)
```
