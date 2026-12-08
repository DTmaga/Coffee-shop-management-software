// Khôi phục mật khẩu tài khoản duy nhất có role Owner về owner123.
// Cách dùng: npm run owner:reset-default
import bcrypt from 'bcryptjs';
import { openDb, all, run } from '../src/db/index.js';
import { audit } from '../src/lib/audit.js';

openDb();
const owners = all(
  `SELECT DISTINCT u.* FROM users u JOIN user_roles r ON r.user_id = u.id WHERE r.role = 'owner'`,
);
if (owners.length !== 1) {
  console.error(`Cần đúng 1 tài khoản Owner để reset; tìm thấy ${owners.length}.`);
  process.exit(1);
}
const [owner] = owners;
const phone = owner.phone;

run(
  `UPDATE users SET password_hash = ?, must_change_password = 0, status = 'active', failed_attempts = 0, temp_locked_until = NULL WHERE id = ?`,
  bcrypt.hashSync('owner123', 10),
  owner.id,
);
run(`UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`, owner.id);
audit(null, 'account.owner_reset_default', 'user', owner.id, `Đặt lại mật khẩu Owner ${phone} về mật khẩu mặc định`);
console.log(`Đã đặt lại mật khẩu cho ${owner.full_name}. Mật khẩu: owner123`);
