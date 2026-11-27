# Coffee Shop Management System – Backend

Backend cho đồ án quản lý quán cà phê (Owner / Staff / Barista), bám theo **`openapi.yaml`** (API v1, đủ 96 operation) và tài liệu đặc tả `Coffee_Shop_Management_System.docx`.

- **Stack:** Node.js ≥ 20 · Express 4 · SQLite (better-sqlite3) · zod (validate) · bcryptjs
- **Base URL:** `http://localhost:8080/api/v1` · Frontend demo được phục vụ luôn tại `http://localhost:8080/`
- **Test:** 20 test tích hợp end-to-end (`npm test`), đã đối chiếu response với schema OpenAPI

## Chạy nhanh

```bash
cd coffee-shop-backend
npm install
npm start            # lần đầu tự tạo data/coffee.db và nạp dữ liệu mẫu
```

| Lệnh | Tác dụng |
|---|---|
| `npm start` / `npm run dev` | Chạy server (dev: tự khởi động lại khi sửa code) |
| `npm test` | Chạy test tích hợp (DB trong bộ nhớ, không đụng dữ liệu thật) |
| `npm run reset` | Xóa DB và nạp lại dữ liệu mẫu |
| `npm run backup` | Sao lưu DB ngay (server cũng tự sao lưu mỗi ngày vào `backups/`, giữ 14 bản) |
| `npm run owner:reset -- 0900000001` | Khôi phục tài khoản Owner (kênh ngoài hệ thống, chạy trên máy chủ) |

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
src/
  server.js          khởi động, tự seed, tác vụ định kỳ (tự hủy order quá hạn, đánh dấu vắng, backup)
  app.js             Express app, CORS, định dạng lỗi chung, phục vụ FE + /uploads
  config.js
  db/schema.sql      toàn bộ 31 bảng, trigger chặn sửa/xóa audit_logs
  db/seed.js         dữ liệu mẫu
  lib/               auth (token, phân quyền theo position), time (UTC+7), validate, audit, events (SSE)
  services/          nghiệp vụ lõi: inventory (FEFO, giữ chỗ, Sold out), orders, menu, payroll, reports
  routes/            auth · admin (users, devices, settings, reasons, option-groups) · menu · orders
                     inventory · hr (shifts, attendance, me, payroll) · reports (expenses, dashboard, audit, SSE)
scripts/             backup.js, reset-owner.js
test/api.test.js     test tích hợp
openapi.yaml         bản sao hợp đồng API (test dùng để kiểm đủ route)
```

## Điểm nghiệp vụ chính đã hiện thực

- **Phiên & quyền:** token opaque (lưu hash), hạn 12 giờ, logout thu hồi được. Quyền kiểm theo `session.position`, không theo `roles`. Sai mật khẩu 5 lần → khóa 15 phút. Tài khoản mới/reset bắt buộc đổi mật khẩu (`PASSWORD_CHANGE_REQUIRED`). Khóa tài khoản thu hồi mọi phiên.
- **Order:** chuyển trạng thái bằng `UPDATE … WHERE status = …` trong transaction (2 Barista nhận cùng lúc → một bên 409). Giá bán snapshot lúc tạo, giá vốn snapshot lúc Sẵn sàng. `Idempotency-Key` chống bấm đúp (24 giờ). Order chưa thanh toán quá 15 phút tự hủy.
- **Giữ chỗ nguyên liệu:** mỗi dòng order lưu định mức 1 ly (size + topping) vào `order_item_ingredients`. Tồn khả dụng = tồn lô còn hạn − định mức của order `unpaid/paid/making`. Hủy hoặc Sẵn sàng là tự nhả, không cần bảng giữ chỗ riêng.
- **Kho:** lô nhập, xuất **FEFO**; giá vốn lượt xuất = số lượng × đơn giá cao nhất trong các lô bị chạm; thiếu sổ sách → trừ về 0, phần thiếu tính theo lô gần nhất, gắn `needs_recount` và trả `stock_warnings`. Kiểm kê tăng tạo lô điều chỉnh, giảm trừ FEFO.
- **Sold out:** tự động tính riêng từng size và topping; thủ công theo món/topping, bắt buộc lý do, không tự bật lại khi nhập hàng.
- **Chấm công:** chỉ trên thiết bị quầy, phải có ca khớp position, check-in sớm tối đa 30 phút; giờ công cắt theo khung ca (không OT).
- **Lương:** lương giờ = giờ công × đơn giá (không trừ thêm khi trễ); lương tháng chia theo ngày, trừ phạt phút vượt du di và ngày vắng; trừ báo hỏng lỗi pha chế; khoản điều chỉnh; chốt kỳ lưu snapshot.
- **Báo cáo:** doanh thu/giá vốn theo `business_date`; chi phí tháng chia đều theo ngày; Net Profit theo công thức trong spec; Dashboard gom đủ các khối.
- **Audit log:** bảng chỉ thêm (trigger SQLite chặn UPDATE/DELETE), ghi mọi thao tác yêu cầu trong spec.
- **Realtime:** SSE qua ticket dùng một lần; sự kiện lọc theo position (`owner`/`staff`/`barista`) và theo người (`user:<id>`); hỗ trợ `last_event_id`.

## Quyết định thiết kế (chỗ đặc tả còn trống hoặc docx và OpenAPI chưa khớp)

Khi docx và OpenAPI khác nhau, backend theo **OpenAPI** vì đó là bản đã chốt giữa FE và BE.

| # | Vấn đề | Quyết định |
|---|---|---|
| 1 | Docx ghi FIFO, OpenAPI ghi FEFO | **FEFO** (lô không có hạn dùng thì xếp sau, cùng hạn thì nhập trước, nên vẫn là FIFO khi không có hạn). |
| 2 | Docx cho sửa order tới trước Đang pha, OpenAPI chỉ cho khi `unpaid` | Chỉ sửa khi `unpaid`. Order đã thanh toán thì hủy, hoàn tiền rồi tạo order mới (docx cũng yêu cầu như vậy). |
| 3 | Khi nào coi là "thiếu check-out" | Sau giờ kết thúc ca **60 phút** mà chưa check-out → `missing_checkout`. Trong ngày vẫn tự check-out được. |
| 4 | Ca vắng không có bản ghi | Khi ca đã qua giờ kết thúc mà không check-in, hệ thống tự tạo bản ghi `absent`, để Owner sửa công trên chính bản ghi đó. |
| 5 | Chốt kỳ lương lúc nào | Chỉ chốt được tháng đã kết thúc, và còn ca thiếu check-out thì không cho chốt (409 kèm danh sách). |
| 6 | "Lương tính đến thời điểm hiện tại" | Lương tháng của kỳ hiện tại tính tới hôm nay. Báo cáo tháng hiện tại cũng chia chi phí cố định tới hôm nay để Net Profit nhất quán. |
| 7 | Chế độ xem cá nhân được gọi gì | Chỉ `/auth/*`, `/me/*` và các danh sách tra cứu (reasons, categories, option-groups). Endpoint khác trả 403 `FORBIDDEN`. |
| 8 | "Vị trí làm việc không đổi giữa ca" | Đang trong ca (đã check-in, chưa check-out) mà đăng nhập với position khác → 403. |
| 9 | Sửa/xóa ca đã có bản ghi vắng tự sinh | Cho phép (gỡ bản ghi vắng). Ca đã có check-in hoặc đã sửa công → 409 `IN_USE`. |
| 10 | Báo hỏng nguyên liệu vượt tồn | 422 `VALIDATION_ERROR` (OpenAPI không khai báo 409 cho `/waste`). Báo hỏng cả ly mà sổ sách thiếu thì xử lý như lúc bán: trừ về 0 và gắn cần kiểm kê. |
| 11 | Báo hỏng trừ lương khi kỳ đã chốt | Tự tạo khoản điều chỉnh âm ở kỳ kế tiếp. |
| 12 | `DELETE /expenses/{id}` | Xóa mềm (`status = archived`), đúng nguyên tắc không xóa cứng. |
| 13 | Khôi phục Owner "qua kênh ngoài hệ thống" | Script `npm run owner:reset` chạy trên máy chủ, có ghi Audit log. |
| 14 | Đổi recipe khi order đang mở | Order giữ định mức đã chụp lúc tạo, nên đổi recipe không làm lệch order đang chờ. |
| 15 | Gửi lại `Idempotency-Key` | Trả order cũ với status 200 (lần đầu là 201). |
| 16 | `menu.availability_changed` | Phát sau mọi thay đổi có thể ảnh hưởng tồn khả dụng; FE nhận thì gọi lại `GET /menu`. |
| 17 | Lưu ảnh món | Lưu file vào `uploads/menu/`, `image_url` dạng `/uploads/menu/<file>`. Ảnh mẫu trỏ tới `/images/*.jpg` của FE. |
| 18 | Vì sao SQLite | Không cần cài DB server, transaction đồng bộ nên chuyển trạng thái order luôn nguyên tử, sao lưu chỉ là chép file. SQL viết theo chuẩn, chuyển sang PostgreSQL khi cần. |

Ghi chú cho OpenAPI: `Session.position` khai báo `nullable` nhưng enum chưa có `null`. Backend trả `null` cho Owner và chế độ cá nhân, đúng như mô tả. Nên thêm `null` vào enum để validator phía FE không báo lỗi.

## Gợi ý nối frontend

FE demo hiện vẫn dùng `localStorage`. Khi nối API:

1. `POST /auth/login` (`mode` = `work` | `personal`, kèm `position` nếu tài khoản có 2 vai trò), lưu `token`, gửi `Authorization: Bearer <token>`.
2. Màn tạo order: `GET /menu` (đã có `available` và `sold_out`) → `POST /orders` kèm `Idempotency-Key` → `POST /orders/{id}/confirm-payment`.
3. Hàng chờ Barista: `GET /orders?status=paid,making` + SSE (`POST /auth/sse-ticket` → `new EventSource('/api/v1/events?ticket=...')`). Mỗi lần kết nối lại phải gọi lại danh sách.
4. Máy quầy lưu `device_token` và gửi `X-Device-Token` cho check-in/out.
5. Lỗi luôn có dạng `{"error": {"code", "message", "details"}}`; `message` đã là tiếng Việt, hiển thị trực tiếp được.
