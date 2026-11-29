import crypto from 'node:crypto';
import { one, run } from '../db/index.js';
import { AppError, E } from './errors.js';
import { nowIso } from './time.js';

export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

export const rolesOf = (userId) =>
  one(`SELECT group_concat(role) AS r FROM user_roles WHERE user_id = ?`, userId)?.r?.split(',').filter(Boolean) ?? [];

/** Đọc X-Device-Token, trả device active hoặc null (đồng thời cập nhật last_seen_at). */
export function deviceFromReq(req) {
  const t = req.get('X-Device-Token');
  if (!t) return null;
  const d = one(`SELECT * FROM devices WHERE token_hash = ? AND status = 'active'`, sha256(t));
  if (d) run(`UPDATE devices SET last_seen_at = ? WHERE id = ?`, nowIso(), d.id);
  return d ?? null;
}

/** Xác thực Bearer token. Gắn req.auth. */
export function authenticate(req, _res, next) {
  const m = /^Bearer\s+(.+)$/i.exec(req.get('Authorization') || '');
  if (!m) return next(E.unauth());
  const s = one(
    `SELECT s.*, u.status AS user_status, u.must_change_password
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?`,
    sha256(m[1]), nowIso());
  if (!s) return next(E.unauth());
  if (s.user_status !== 'active') return next(new AppError(403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa'));
  const roles = rolesOf(s.user_id);
  const isOwner = roles.includes('owner');
  req.auth = {
    userId: s.user_id,
    roles,
    session: s,
    mode: s.mode,
    // vai trò hiệu lực của phiên: Owner ⇒ 'owner'; nhân viên ⇒ position; chế độ cá nhân ⇒ null
    role: s.mode === 'work' ? (isOwner ? 'owner' : s.position) : null,
  };
  const path = req.path;
  if (s.must_change_password && !['/auth/change-password', '/auth/logout'].includes(path)) {
    return next(new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Bạn cần đổi mật khẩu trước khi tiếp tục'));
  }
  next();
}

/** Chỉ cho phép các vị trí làm việc (theo session.position, không theo roles). */
export const allow = (...roles) => (req, _res, next) => {
  const a = req.auth;
  if (a.mode === 'personal') return next(E.forbidden('Chế độ xem cá nhân chỉ dùng để xem ca, chấm công và lương của bạn'));
  if (!roles.includes(a.role)) return next(E.forbidden());
  next();
};

/** Endpoint /me/*: nhân viên ở cả hai chế độ (kiểm theo roles tài khoản). */
export const allowMe = ({ personalOnly = false } = {}) => (req, _res, next) => {
  const a = req.auth;
  if (!a.roles.some((r) => r === 'staff' || r === 'barista')) return next(E.forbidden());
  if (personalOnly && a.mode !== 'personal') {
    return next(new AppError(403, 'PERSONAL_MODE_REQUIRED', 'Chỉ xem được ở chế độ đăng nhập xem cá nhân'));
  }
  next();
};

export const isOwner = (req) => req.auth?.role === 'owner';
