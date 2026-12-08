import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { insert, one, run } from '../db/index.js';
import { config } from '../config.js';
import { audit } from '../lib/audit.js';
import { authenticate, deviceFromReq, randomToken, rolesOf, sha256 } from '../lib/auth.js';
import { AppError, E } from '../lib/errors.js';
import { h } from '../lib/http.js';
import { now, nowIso, toLocalIso, today } from '../lib/time.js';
import { parse, z } from '../lib/validate.js';
import { userOut } from '../services/users.js';

export const hashPassword = (p) => bcrypt.hashSync(p, 10);
export const tempPassword = () => {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; for (let i = 0; i < 8; i++) s += abc[randomInt(abc.length)];
  return s;
};

// SSE ticket dùng một lần, sống 30 giây (giữ trong bộ nhớ)
export const sseTickets = new Map();
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60_000;
const LOGIN_MAX_ATTEMPTS = 30;
const pruneSseTickets = () => {
  const currentTime = now().getTime();
  for (const [ticket, data] of sseTickets) if (data.expires <= currentTime) sseTickets.delete(ticket);
};

const r = Router();

const LoginSchema = z.object({
  phone: z.string().trim().min(1),
  password: z.string().min(1),
  mode: z.enum(['work', 'personal']),
  position: z.enum(['staff', 'barista']).optional().nullable(),
});

function sessionOut(s, req) {
  return {
    mode: s.mode, position: s.position ?? null,
    device_trusted: !!deviceFromReq(req), expires_at: toLocalIso(s.expires_at),
  };
}

r.post('/auth/login', h((req, res) => {
  // Rate-limit par IP: défense supplémentaire sans modifier le verrouillage par compte.
  const ip = req.ip;
  const currentTime = Date.now();
  const attempts = loginAttempts.get(ip) || [];
  const recentAttempts = attempts.filter((at) => at > currentTime - LOGIN_WINDOW_MS);
  const b = parse(LoginSchema, req.body);
  if (recentAttempts.length >= LOGIN_MAX_ATTEMPTS) {
    loginAttempts.set(ip, recentAttempts);
    const limitedUser = one(`SELECT * FROM users WHERE phone = ?`, b.phone);
    if (!limitedUser || limitedUser.failed_attempts < config.maxFailedLogins - 1) {
      throw new AppError(429, 'IP_RATE_LIMITED', 'Quá nhiều lần đăng nhập từ địa chỉ IP này, vui lòng thử lại sau');
    }
  }
  const u = one(`SELECT * FROM users WHERE phone = ?`, b.phone);
  if (!u) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Sai số điện thoại hoặc mật khẩu');
  }
  if (u.temp_locked_until && u.temp_locked_until > nowIso()) {
    throw new AppError(429, 'ACCOUNT_TEMP_LOCKED', 'Đăng nhập sai quá nhiều lần, thử lại sau', { locked_until: toLocalIso(u.temp_locked_until) });
  }
  if (!bcrypt.compareSync(b.password, u.password_hash)) {
    if (recentAttempts.length < LOGIN_MAX_ATTEMPTS) recentAttempts.push(currentTime);
    loginAttempts.set(ip, recentAttempts);
    const n = u.failed_attempts + 1;
    if (n >= config.maxFailedLogins) {
      const until = new Date(now().getTime() + config.tempLockMinutes * 60000).toISOString();
      run(`UPDATE users SET failed_attempts = 0, temp_locked_until = ? WHERE id = ?`, until, u.id);
      audit(null, 'auth.temp_locked', 'user', u.id, `Khóa tạm ${config.tempLockMinutes} phút tài khoản ${u.phone} do sai mật khẩu ${n} lần`);
    } else {
      run(`UPDATE users SET failed_attempts = ? WHERE id = ?`, n, u.id);
      audit(null, 'auth.login_failed', 'user', u.id, `Đăng nhập sai mật khẩu (${n}/${config.maxFailedLogins}) – ${u.phone}`);
    }
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Sai số điện thoại hoặc mật khẩu');
  }
  if (u.status !== 'active') throw new AppError(403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa, liên hệ chủ quán');
  run(`UPDATE users SET failed_attempts = 0, temp_locked_until = NULL WHERE id = ?`, u.id);
  loginAttempts.delete(ip);

  const roles = rolesOf(u.id);
  let position = null;
  if (roles.includes('owner')) {
    if (b.mode !== 'work') throw E.validation('Tài khoản Owner chỉ dùng chế độ làm việc (work)');
  } else if (b.mode === 'work') {
    const staffRoles = roles.filter((x) => x === 'staff' || x === 'barista');
    if (b.position) {
      if (!staffRoles.includes(b.position)) throw E.forbidden(`Tài khoản không có vai trò ${b.position}`);
      position = b.position;
    } else {
      const active = one(`SELECT s.position FROM attendance a JOIN shifts s ON s.id = a.shift_id
        WHERE a.user_id = ? AND a.date = ? AND a.check_in_at IS NOT NULL AND a.check_out_at IS NULL`, u.id, today());
      const shift = active || one(`SELECT position FROM shifts WHERE user_id = ? AND date = ? ORDER BY start_time LIMIT 1`, u.id, today());
      if (shift && staffRoles.includes(shift.position)) position = shift.position;
      else if (staffRoles.length === 1) position = staffRoles[0];
      else throw E.validation('Hãy chọn vị trí làm việc hôm nay (position)', { allowed_positions: staffRoles });
    }
    // Vị trí làm việc không đổi giữa ca
    const active = one(`SELECT s.position FROM attendance a JOIN shifts s ON s.id = a.shift_id
                         WHERE a.user_id = ? AND a.date = ? AND a.check_in_at IS NOT NULL AND a.check_out_at IS NULL`, u.id, today());
    if (active && active.position !== position) {
      throw E.forbidden(`Bạn đang trong ca ở vị trí ${active.position}, không đổi vị trí giữa ca`, { current_position: active.position });
    }
  }
  const token = randomToken();
  const expires = new Date(now().getTime() + config.tokenTtlHours * 3600000).toISOString();
  const sid = insert('sessions', { token_hash: sha256(token), user_id: u.id, mode: b.mode, position, created_at: nowIso(), expires_at: expires });
  const s = one(`SELECT * FROM sessions WHERE id = ?`, sid);
  const fresh = one(`SELECT * FROM users WHERE id = ?`, u.id);
  res.json({
    token, user: userOut(fresh, { withPay: roles.includes('owner') }), session: sessionOut(s, req),
    must_change_password: !!fresh.must_change_password,
  });
}));

r.post('/auth/logout', authenticate, h((req, res) => {
  run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, nowIso(), req.auth.session.id);
  res.status(204).end();
}));

r.get('/auth/me', authenticate, h((req, res) => {
  const u = one(`SELECT * FROM users WHERE id = ?`, req.auth.userId);
  res.json({ user: userOut(u, { withPay: req.auth.role === 'owner' }), session: sessionOut(req.auth.session, req) });
}));

r.post('/auth/change-password', authenticate, h((req, res) => {
  const b = parse(z.object({ current_password: z.string().min(1), new_password: z.string().min(8, 'Tối thiểu 8 ký tự') }), req.body);
  const u = one(`SELECT * FROM users WHERE id = ?`, req.auth.userId);
  if (!bcrypt.compareSync(b.current_password, u.password_hash)) {
    throw new AppError(400, 'INVALID_CREDENTIALS', 'Mật khẩu hiện tại không đúng');
  }
  if (b.current_password === b.new_password) throw E.validation('Mật khẩu mới phải khác mật khẩu hiện tại');
  run(`UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?`, hashPassword(b.new_password), u.id);
  // thu hồi các phiên khác
  run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id <> ? AND revoked_at IS NULL`, nowIso(), u.id, req.auth.session.id);
  audit(u.id, 'account.change_password', 'user', u.id, `${u.full_name} đổi mật khẩu`);
  res.status(204).end();
}));

r.post('/auth/sse-ticket', authenticate, h((req, res) => {
  pruneSseTickets();
  const ticket = randomToken(24);
  const a = req.auth;
  sseTickets.set(ticket, {
    userId: a.userId, sessionId: a.session.id,
    keys: [a.role ?? null, `user:${a.userId}`].filter(Boolean),
    expires: now().getTime() + config.sseTicketSeconds * 1000,
  });
  res.json({ ticket, expires_in_seconds: config.sseTicketSeconds });
}));

export default r;
