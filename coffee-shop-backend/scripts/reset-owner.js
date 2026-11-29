// Khôi phục tài khoản Owner qua kênh ngoài hệ thống (người quản trị chạy trên máy chủ).
// Cách dùng: npm run owner:reset -- 0900000001
import bcrypt from 'bcryptjs';
import { openDb, one, run } from '../src/db/index.js';
import { audit } from '../src/lib/audit.js';
import { tempPassword } from '../src/routes/auth.js';

const phone = process.argv[2];
if (!phone) { console.error('Cách dùng: npm run owner:reset -- <số điện thoại Owner>'); process.exit(1); }
openDb();
const u = one(`SELECT u.* FROM users u JOIN user_roles r ON r.user_id = u.id AND r.role = 'owner' WHERE u.phone = ?`, phone);
if (!u) { console.error('Không tìm thấy tài khoản Owner với số này'); process.exit(1); }
const pw = tempPassword();
run(`UPDATE users SET password_hash = ?, must_change_password = 1, status = 'active', failed_attempts = 0, temp_locked_until = NULL WHERE id = ?`,
  bcrypt.hashSync(pw, 10), u.id);
run(`UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`, u.id);
audit(null, 'account.owner_recovery', 'user', u.id, `Khôi phục tài khoản Owner ${phone} qua kênh quản trị`);
console.log(`Mật khẩu tạm cho ${u.full_name}: ${pw}  (bắt buộc đổi khi đăng nhập)`);
