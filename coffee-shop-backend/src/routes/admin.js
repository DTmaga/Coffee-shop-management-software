// Users, Devices, Settings, Reasons, Option groups
import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { all, insert, one, run, tx, update } from '../db/index.js';
import { config } from '../config.js';
import { audit } from '../lib/audit.js';
import { allow, authenticate, randomToken, sha256 } from '../lib/auth.js';
import { AppError, E } from '../lib/errors.js';
import { h, paginate, Where } from '../lib/http.js';
import { now, nowIso, toLocalIso } from '../lib/time.js';
import * as v from '../lib/validate.js';
import { z } from '../lib/validate.js';
import { getSetting } from '../services/inventory.js';
import { isClosed } from '../services/payroll.js';
import { payRateOut, rateHistory, userOut } from '../services/users.js';
import { hashPassword, tempPassword } from './auth.js';

const r = Router();
const owner = [authenticate, allow('owner')];

// ============================== Audit log ==============================
r.get('/audit-logs', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({ action: z.string().trim().min(1).optional() }), req.query);
  const w = new Where().if(q.action, 'a.action LIKE ?', `${q.action}%`);
  res.json(paginate(
    `SELECT a.*, u.full_name AS actor_name FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id${w.sql}`,
    w.params, q, 'a.created_at DESC, a.id DESC',
    (row) => ({
      id: row.id,
      created_at: toLocalIso(row.created_at),
      actor: row.actor_id ? { id: row.actor_id, full_name: row.actor_name || 'Tài khoản đã xóa' } : null,
      action: row.action,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      summary: row.summary,
      details: row.details ? JSON.parse(row.details) : null,
    }),
  ));
}));

// ============================== Users ==============================
const PayRateInput = z.object({ pay_type: z.enum(['hourly', 'monthly']), amount: v.money, effective_from: v.date });
const StaffRoles = z.array(z.enum(['staff', 'barista'])).min(1, 'Cần ít nhất 1 vai trò');

const getUser = (id) => { const u = one(`SELECT * FROM users WHERE id = ?`, id); if (!u) throw E.notFound('Tài khoản'); return u; };
const isOwnerUser = (id) => !!one(`SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'owner'`, id);

r.get('/users', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({ status: z.enum(['active', 'locked']).optional(), role: z.enum(['owner', 'staff', 'barista']).optional() }), req.query);
  const w = new Where().if(q.status, 'u.status = ?', q.status)
    .if(q.role, 'EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = ?)', q.role);
  res.json(paginate(`SELECT u.* FROM users u${w.sql}`, w.params, q, 'u.id', (u) => userOut(u)));
}));

r.post('/users', ...owner, h((req, res) => {
  const b = v.parse(z.object({
    phone: z.string().trim().regex(/^0\d{9,10}$/, 'Số điện thoại không hợp lệ'),
    full_name: z.string().trim().min(1).max(100), roles: StaffRoles, initial_pay_rate: PayRateInput.optional(),
  }), req.body);
  if (one(`SELECT 1 FROM users WHERE phone = ?`, b.phone)) throw E.conflict('DUPLICATE_PHONE', 'Số điện thoại đã được dùng');
  if (!b.initial_pay_rate) throw E.validation('Cần nhập mức lương ban đầu');
  const pw = b.roles.includes('staff') ? 'staff123' : 'barista123';
  const id = tx(() => {
    const id = insert('users', { phone: b.phone, full_name: b.full_name, password_hash: hashPassword(pw), must_change_password: 1, created_at: nowIso() });
    for (const role of new Set(b.roles)) insert('user_roles', { user_id: id, role });
    if (b.initial_pay_rate) insert('pay_rates', { user_id: id, ...b.initial_pay_rate, created_at: nowIso() });
    audit(req.auth.userId, 'account.create', 'user', id, `Tạo tài khoản ${b.full_name} (${b.phone}) – ${b.roles.join(', ')}`);
    return id;
  });
  res.status(201).json({ user: userOut(getUser(id)), temporary_password: pw });
}));

r.get('/users/:id', ...owner, h((req, res) => res.json(userOut(getUser(v.parse(v.id, req.params.id))))));

r.patch('/users/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const u = getUser(id);
  const b = v.parse(z.object({ phone: z.string().trim().regex(/^0\d{9,10}$/, 'Số điện thoại không hợp lệ').optional(), full_name: z.string().trim().min(1).max(100).optional(), roles: StaffRoles.optional(), initial_pay_rate: PayRateInput.optional() }), req.body);
  if (b.phone && b.phone !== u.phone && one(`SELECT 1 FROM users WHERE phone = ? AND id != ?`, b.phone, id)) throw E.conflict('DUPLICATE_PHONE', 'Số điện thoại đã được dùng');
  if (b.roles && isOwnerUser(id)) throw E.validation('Không đổi vai trò của tài khoản Owner');
  tx(() => {
    if (b.full_name) update('users', id, { full_name: b.full_name });
    if (b.phone) update('users', id, { phone: b.phone });
    if (b.roles) {
      run(`DELETE FROM user_roles WHERE user_id = ?`, id);
      for (const role of new Set(b.roles)) insert('user_roles', { user_id: id, role });
    }
    if (b.initial_pay_rate) {
      if (isClosed(b.initial_pay_rate.effective_from.slice(0, 7))) throw E.conflict('PAYROLL_PERIOD_CLOSED', `Kỳ lương ${b.initial_pay_rate.effective_from.slice(0, 7)} đã chốt, chọn ngày hiệu lực ở kỳ đang mở`);
      insert('pay_rates', { user_id: id, ...b.initial_pay_rate, created_at: nowIso() });
    }
    audit(req.auth.userId, 'account.update', 'user', id, `Sửa tài khoản ${u.full_name}`, b);
  });
  res.json(userOut(getUser(id)));
}));

r.post('/users/:id/reset-password', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const u = getUser(id);
  if (id === req.auth.userId) throw E.validation('Owner đổi mật khẩu của mình qua /auth/change-password');
  const roles = one(`SELECT group_concat(role) AS roles FROM user_roles WHERE user_id = ?`, id)?.roles?.split(',') ?? [];
  const pw = roles.includes('staff') ? 'staff123' : 'barista123';
  tx(() => {
    update('users', id, { password_hash: hashPassword(pw), must_change_password: 0, failed_attempts: 0, temp_locked_until: null });
    run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`, nowIso(), id);
    audit(req.auth.userId, 'account.reset_password', 'user', id, `Reset mật khẩu ${u.full_name}`);
  });
  res.json({ temporary_password: pw });
}));

r.post('/users/:id/set-password', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const u = getUser(id);
  if (!isOwnerUser(id) || id !== req.auth.userId) throw E.validation('Chỉ được đổi mật khẩu của tài khoản Owner đang đăng nhập');
  const b = v.parse(z.object({ new_password: z.string().min(6, 'Tối thiểu 6 ký tự').max(100) }), req.body);
  tx(() => {
    update('users', id, { password_hash: hashPassword(b.new_password), must_change_password: 0, failed_attempts: 0, temp_locked_until: null });
    run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`, nowIso(), id);
    audit(req.auth.userId, 'account.change_password', 'user', id, `Owner đổi mật khẩu ${u.full_name}`);
  });
  res.status(204).end();
}));

for (const [path, status, label] of [['lock', 'locked', 'Khóa'], ['unlock', 'active', 'Mở khóa']]) {
  r.post(`/users/:id/${path}`, ...owner, h((req, res) => {
    const id = v.parse(v.id, req.params.id);
    const u = getUser(id);
    if (isOwnerUser(id)) throw E.validation('Không khóa/mở tài khoản Owner trong hệ thống');
    tx(() => {
      update('users', id, { status, ...(status === 'active' ? { failed_attempts: 0, temp_locked_until: null } : {}) });
      if (status === 'locked') run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`, nowIso(), id);
      audit(req.auth.userId, `account.${path}`, 'user', id, `${label} tài khoản ${u.full_name}`);
    });
    res.json(userOut(getUser(id)));
  }));
}

r.get('/users/:id/pay-rates', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id); getUser(id);
  res.json(rateHistory(id).map(payRateOut));
}));

r.post('/users/:id/pay-rates', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const u = getUser(id);
  const b = v.parse(PayRateInput, req.body);
  if (isClosed(b.effective_from.slice(0, 7))) {
    throw E.conflict('PAYROLL_PERIOD_CLOSED', `Kỳ lương ${b.effective_from.slice(0, 7)} đã chốt, chọn ngày hiệu lực ở kỳ đang mở`);
  }
  const rid = insert('pay_rates', { user_id: id, ...b, created_at: nowIso() });
  audit(req.auth.userId, 'payroll.rate_change', 'user', id, `Mức lương ${u.full_name}: ${b.amount}đ/${b.pay_type === 'hourly' ? 'giờ' : 'tháng'} từ ${b.effective_from}`, b);
  res.status(201).json(payRateOut(one(`SELECT * FROM pay_rates WHERE id = ?`, rid)));
}));

// ============================== Devices ==============================
const deviceOut = (d) => ({ id: d.id, name: d.name, status: d.status, last_seen_at: toLocalIso(d.last_seen_at), created_at: toLocalIso(d.created_at) });
const activationCode = () => String(randomInt(100000, 1000000));

r.get('/devices', ...owner, h((_req, res) => res.json(all(`SELECT * FROM devices ORDER BY id`).map(deviceOut))));

r.post('/devices', ...owner, h((req, res) => {
  const b = v.parse(z.object({ name: z.string().trim().min(1).max(100) }), req.body);
  const code = activationCode();
  const exp = new Date(now().getTime() + config.deviceActivationMinutes * 60000).toISOString();
  const id = insert('devices', { name: b.name, status: 'pending', activation_code_hash: sha256(code), activation_expires_at: exp, created_by: req.auth.userId, created_at: nowIso() });
  audit(req.auth.userId, 'device.create', 'device', id, `Đăng ký thiết bị quầy "${b.name}"`);
  res.status(201).json({ device: deviceOut(one(`SELECT * FROM devices WHERE id = ?`, id)), activation_code: code, activation_expires_at: toLocalIso(exp) });
}));

r.post('/devices/:id/revoke', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const d = one(`SELECT * FROM devices WHERE id = ?`, id);
  if (!d) throw E.notFound('Thiết bị');
  update('devices', id, { status: 'revoked', token_hash: null, activation_code_hash: null });
  audit(req.auth.userId, 'device.revoke', 'device', id, `Thu hồi thiết bị quầy "${d.name}"`);
  res.json(deviceOut(one(`SELECT * FROM devices WHERE id = ?`, id)));
}));

r.post('/devices/activate', h((req, res) => {
  const b = v.parse(z.object({ activation_code: z.string().trim().min(1) }), req.body);
  const d = one(`SELECT * FROM devices WHERE status = 'pending' AND activation_code_hash = ? AND activation_expires_at > ?`, sha256(b.activation_code), nowIso());
  if (!d) throw new AppError(404, 'NOT_FOUND', 'Mã kích hoạt sai hoặc đã hết hạn');
  const token = randomToken();
  update('devices', d.id, { status: 'active', token_hash: sha256(token), activation_code_hash: null, activation_expires_at: null, last_seen_at: nowIso() });
  audit(null, 'device.activate', 'device', d.id, `Kích hoạt thiết bị quầy "${d.name}"`);
  res.json({ device: deviceOut(one(`SELECT * FROM devices WHERE id = ?`, d.id)), device_token: token });
}));

// ============================== Settings ==============================
const SettingsSchema = z.object({
  shop_name: z.string().trim().min(1).max(100),
  unpaid_order_timeout_minutes: z.number().int().min(1).max(240).default(15),
  expiry_warning_days: z.number().int().min(0).max(365).default(7),
  bank: z.object({ bank_bin: z.string().trim(), account_number: z.string().trim(), account_name: z.string().trim() }).partial().optional().nullable(),
});

r.get('/settings', authenticate, allow('owner', 'staff', 'barista'), h((_req, res) => res.json(getSetting('general'))));

r.put('/settings', ...owner, h((req, res) => {
  const b = v.parse(SettingsSchema, req.body);
  const old = getSetting('general');
  const val = { ...b, bank: b.bank === undefined ? (old.bank ?? null) : b.bank };
  run(`INSERT OR REPLACE INTO settings (key, value) VALUES ('general', ?)`, JSON.stringify(val));
  audit(req.auth.userId, 'settings.update', 'settings', null, 'Cập nhật cấu hình quán', { old, new: val });
  res.json(val);
}));

// ============================== Reasons ==============================
const REASON_TYPES = ['cancel', 'waste', 'sold_out', 'adjustment', 'stock_request', 'request_reject', 'attendance_edit'];
const reasonOut = (x) => ({ id: x.id, type: x.type, label: x.label, deducts_salary: !!x.deducts_salary, is_active: !!x.is_active, sort_order: x.sort_order });
const ReasonInput = z.object({
  type: z.enum(REASON_TYPES), label: z.string().trim().min(1).max(100),
  deducts_salary: z.boolean().optional(), is_active: z.boolean().optional(), sort_order: z.number().int().optional(),
});

r.get('/reasons', authenticate, h((req, res) => {
  const q = v.parse(z.object({ type: z.enum(REASON_TYPES).optional(), active_only: v.bool.default(true) }), req.query);
  const w = new Where().if(q.type, 'type = ?', q.type);
  if (q.active_only) w.add('is_active = 1');
  res.json(all(`SELECT * FROM reasons${w.sql} ORDER BY type, sort_order, id`, ...w.params).map(reasonOut));
}));

r.post('/reasons', ...owner, h((req, res) => {
  const b = v.parse(ReasonInput, req.body);
  const id = insert('reasons', {
    type: b.type, label: b.label, deducts_salary: b.type === 'waste' ? !!b.deducts_salary : false,
    is_active: b.is_active ?? true, sort_order: b.sort_order ?? 0,
  });
  audit(req.auth.userId, 'reason.create', 'reason', id, `Thêm lý do [${b.type}] "${b.label}"`);
  res.status(201).json(reasonOut(one(`SELECT * FROM reasons WHERE id = ?`, id)));
}));

r.patch('/reasons/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = one(`SELECT * FROM reasons WHERE id = ?`, id);
  if (!cur) throw E.notFound('Lý do');
  const b = v.parse(ReasonInput.partial(), req.body);
  const type = b.type ?? cur.type;
  update('reasons', id, {
    type, label: b.label ?? cur.label,
    deducts_salary: type === 'waste' ? (b.deducts_salary ?? !!cur.deducts_salary) : false,
    is_active: b.is_active ?? !!cur.is_active, sort_order: b.sort_order ?? cur.sort_order,
  });
  audit(req.auth.userId, 'reason.update', 'reason', id, `Sửa lý do "${cur.label}"`, b);
  res.json(reasonOut(one(`SELECT * FROM reasons WHERE id = ?`, id)));
}));

// ============================== Option groups ==============================
r.get('/option-groups', authenticate, h((_req, res) => {
  res.json(all(`SELECT * FROM option_groups ORDER BY code DESC`).map((o) => ({ code: o.code, values: JSON.parse(o.values_json) })));
}));

r.put('/option-groups/:code', ...owner, h((req, res) => {
  const code = v.parse(z.enum(['sugar', 'ice']), req.params.code);
  const b = v.parse(z.object({ values: z.array(z.string().trim().min(1).max(30)).min(1) }), req.body);
  run(`INSERT OR REPLACE INTO option_groups (code, values_json) VALUES (?, ?)`, code, JSON.stringify([...new Set(b.values)]));
  audit(req.auth.userId, 'menu.option_group_update', 'option_group', null, `Cập nhật tùy chọn ${code}: ${b.values.join(', ')}`);
  res.json({ code, values: [...new Set(b.values)] });
}));

export default r;
