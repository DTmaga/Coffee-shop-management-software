// Ca làm, chấm công, "của tôi", kỳ lương
import { Router } from 'express';
import { all, insert, one, run, tx, update } from '../db/index.js';
import { audit } from '../lib/audit.js';
import { allow, allowMe, authenticate, deviceFromReq, isOwner, rolesOf } from '../lib/auth.js';
import { AppError, E } from '../lib/errors.js';
import { emit } from '../lib/events.js';
import { h } from '../lib/http.js';
import { addDays, localDate, localMonth, localToDate, now, nowIso, toLocalIso, today } from '../lib/time.js';
import * as v from '../lib/validate.js';
import { z } from '../lib/validate.js';
import {
  attendanceCalc, attendanceOut, computeUser, isClosed, payrollPeriod, payrollRules, periodStatus, shiftBounds,
  shiftOut, syncAbsences,
} from '../services/payroll.js';
import { userRef } from '../services/users.js';

const r = Router();
const owner = [authenticate, allow('owner')];

const closedGuard = (date) => {
  if (isClosed(date.slice(0, 7))) throw E.conflict('PAYROLL_PERIOD_CLOSED', `Kỳ lương ${date.slice(0, 7)} đã chốt`);
};
const attendanceEvent = (userId, a) => emit('attendance.updated', { id: a.id, user_id: userId, status: a.status }, ['owner', `user:${userId}`]);

// ============================== Shifts ==============================
const ShiftInput = z.object({
  user_id: v.id, position: z.enum(['staff', 'barista']), date: v.date, start_time: v.hhmm, end_time: v.hhmm,
}).refine((s) => ['06:00-10:00', '10:00-14:00', '14:00-18:00', '18:00-22:00'].includes(`${s.start_time}-${s.end_time}`), {
  message: 'Ca làm phải theo khung 4 tiếng: 06–10, 10–14, 14–18 hoặc 18–22', path: ['start_time'],
});

function checkShift(s, exceptId = 0) {
  const u = one(`SELECT * FROM users WHERE id = ?`, s.user_id);
  if (!u) throw E.validation('Nhân viên không tồn tại');
  if (u.status !== 'active') throw E.validation('Tài khoản nhân viên đang bị khóa');
  if (!rolesOf(u.id).includes(s.position)) throw E.validation(`Nhân viên không có vai trò ${s.position}`, { fields: { position: 'Không thuộc roles của nhân viên' } });
  closedGuard(s.date);
  const overlap = one(`SELECT * FROM shifts WHERE user_id = ? AND date = ? AND id <> ? AND start_time = ? AND end_time = ?`,
    s.user_id, s.date, exceptId, s.start_time, s.end_time);
  if (overlap) throw E.conflict('SHIFT_OVERLAP', `Trùng ca ${overlap.start_time}–${overlap.end_time} cùng ngày`, { shift_id: overlap.id });
}
const getShift = (id) => { const s = one(`SELECT * FROM shifts WHERE id = ?`, id); if (!s) throw E.notFound('Ca làm'); return s; };
/** Ca đã có check-in ⇒ IN_USE. Bản ghi "vắng" tự sinh (chưa check-in) thì được gỡ. */
function releaseShift(id) {
  const a = one(`SELECT * FROM attendance WHERE shift_id = ?`, id);
  if (a?.check_in_at || a?.is_adjusted) throw E.conflict('IN_USE', 'Ca đã có chấm công, không sửa/xóa được');
  if (a) run(`DELETE FROM attendance WHERE id = ?`, a.id);
}

const DateRange = z.object({ from: v.date.optional(), to: v.date.optional() });

function listShifts(userId, q) {
  const from = q.from ?? today(); const to = q.to ?? addDays(from, 13);
  const p = [from, to];
  let sql = `SELECT * FROM shifts WHERE date BETWEEN ? AND ?`;
  if (userId) { sql += ' AND user_id = ?'; p.push(userId); }
  return all(sql + ' ORDER BY date, start_time, id', ...p).map(shiftOut);
}

r.get('/shifts', authenticate, allow('owner', 'staff', 'barista'), h((req, res) => {
  const q = v.parse(DateRange.extend({ user_id: v.id.optional() }), req.query);
  res.json(listShifts(isOwner(req) ? q.user_id : req.auth.userId, q));
}));

r.post('/shifts', ...owner, h((req, res) => {
  const b = v.parse(ShiftInput, req.body);
  checkShift(b);
  const id = insert('shifts', { ...b, created_at: nowIso() });
  audit(req.auth.userId, 'hr.shift_create', 'shift', id, `Tạo ca ${b.date} ${b.start_time}–${b.end_time} (${b.position}) cho ${userRef(b.user_id).full_name}`);
  res.status(201).json(shiftOut(getShift(id)));
}));

r.patch('/shifts/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = getShift(id);
  const raw = v.parse(z.object({ user_id: v.id, position: z.enum(['staff', 'barista']), date: v.date, start_time: v.hhmm, end_time: v.hhmm }).partial(), req.body);
  const b = v.parse(ShiftInput, { ...cur, ...raw });
  closedGuard(cur.date);
  tx(() => {
    releaseShift(id);
    checkShift(b, id);
    update('shifts', id, { user_id: b.user_id, position: b.position, date: b.date, start_time: b.start_time, end_time: b.end_time });
    audit(req.auth.userId, 'hr.shift_update', 'shift', id, `Sửa ca #${id}`, { old: cur, new: b });
  });
  res.json(shiftOut(getShift(id)));
}));

r.delete('/shifts/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = getShift(id);
  closedGuard(cur.date);
  tx(() => {
    releaseShift(id);
    run(`DELETE FROM shifts WHERE id = ?`, id);
    audit(req.auth.userId, 'hr.shift_delete', 'shift', id, `Xóa ca ${cur.date} ${cur.start_time}–${cur.end_time} của ${userRef(cur.user_id).full_name}`);
  });
  res.status(204).end();
}));

// ============================== Check-in / out ==============================
const requireDevice = (req, _res, next) => {
  const d = deviceFromReq(req);
  if (!d) return next(new AppError(403, 'DEVICE_NOT_TRUSTED', 'Chỉ check-in/check-out trên thiết bị quầy của quán'));
  req.device = d; next();
};

r.post('/attendance/check-in', authenticate, allow('staff', 'barista'), requireDevice, h((req, res) => {
  const uid = req.auth.userId;
  const t = today();
  const a = tx(() => {
    const open = one(`SELECT * FROM attendance WHERE user_id = ? AND date = ? AND check_in_at IS NOT NULL AND check_out_at IS NULL`, uid, t);
    if (open) throw E.conflict('ALREADY_CHECKED_IN', 'Bạn đã check-in, chưa check-out', { attendance_id: open.id });
    const { checkin_window_minutes: win } = payrollRules();
    const shifts = all(`SELECT s.* FROM shifts s LEFT JOIN attendance a ON a.shift_id = s.id
                         WHERE s.user_id = ? AND s.date = ? AND s.position = ? AND a.check_in_at IS NULL
                         ORDER BY s.start_time`, uid, t, req.auth.role);
    const n = now();
    const ok = shifts.find((s) => { const b = shiftBounds(s); return n >= new Date(b.start.getTime() - win * 60000) && n < b.end; });
    if (!ok) {
      const next = shifts.find((s) => n < shiftBounds(s).start);
      throw E.conflict('NO_SHIFT_TODAY', next
        ? `Chưa tới giờ check-in ca ${next.start_time}–${next.end_time} (được check-in sớm tối đa ${win} phút)`
        : `Không có ca hôm nay ở vị trí ${req.auth.role} để check-in`, next ? { shift_id: next.id, start_time: next.start_time } : undefined);
    }
    closedGuard(t);
    const ex = one(`SELECT * FROM attendance WHERE shift_id = ?`, ok.id);
    const id = ex
      ? (update('attendance', ex.id, { check_in_at: nowIso(), device_id: req.device.id }), ex.id)
      : insert('attendance', { user_id: uid, shift_id: ok.id, date: t, check_in_at: nowIso(), device_id: req.device.id });
    return one(`SELECT * FROM attendance WHERE id = ?`, id);
  });
  const out = attendanceOut(a);
  attendanceEvent(uid, out);
  res.status(201).json(out);
}));

r.post('/attendance/check-out', authenticate, allow('staff', 'barista'), requireDevice, h((req, res) => {
  const uid = req.auth.userId;
  const open = one(`SELECT * FROM attendance WHERE user_id = ? AND date = ? AND check_in_at IS NOT NULL AND check_out_at IS NULL`, uid, today());
  if (!open) throw E.conflict('NOT_CHECKED_IN', 'Bạn chưa check-in ca nào hôm nay');
  update('attendance', open.id, { check_out_at: nowIso() });
  const out = attendanceOut(one(`SELECT * FROM attendance WHERE id = ?`, open.id));
  attendanceEvent(uid, out);
  res.json(out);
}));

// ============================== Attendance (Owner) ==============================
r.get('/attendance', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({
    user_id: v.id.optional(), from: v.date.optional(), to: v.date.optional(),
    status: z.enum(['in_progress', 'completed', 'missing_checkout', 'absent']).optional(),
  }), req.query);
  syncAbsences();
  const p = []; let sql = `SELECT * FROM attendance WHERE 1 = 1`;
  if (q.user_id) { sql += ' AND user_id = ?'; p.push(q.user_id); }
  if (q.from) { sql += ' AND date >= ?'; p.push(q.from); }
  if (q.to) { sql += ' AND date <= ?'; p.push(q.to); }
  let items = all(sql + ' ORDER BY date DESC, id DESC', ...p).map(attendanceOut);
  if (q.status) items = items.filter((a) => a.status === q.status);
  res.json({ items: items.slice((q.page - 1) * q.page_size, q.page * q.page_size), page: q.page, page_size: q.page_size, total: items.length });
}));

r.patch('/attendance/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = one(`SELECT * FROM attendance WHERE id = ?`, id);
  if (!cur) throw E.notFound('Bản ghi chấm công');
  const b = v.parse(z.object({ check_in_at: v.datetime.optional(), check_out_at: v.datetime.optional(), reason_id: v.id, note: z.string().max(300).optional().nullable() }), req.body);
  closedGuard(cur.date);
  const reason = one(`SELECT * FROM reasons WHERE id = ? AND type = 'attendance_edit' AND is_active = 1`, b.reason_id);
  if (!reason) throw E.validation('Lý do sửa công không hợp lệ', { fields: { reason_id: 'Cần lý do loại attendance_edit' } });
  const ci = b.check_in_at ? new Date(b.check_in_at).toISOString() : cur.check_in_at;
  const co = b.check_out_at ? new Date(b.check_out_at).toISOString() : cur.check_out_at;
  if (co && !ci) throw E.validation('Cần giờ check-in trước khi bổ sung check-out');
  for (const [k, val] of [['check_in_at', ci], ['check_out_at', co]]) {
    if (val && localDate(val) !== cur.date) throw E.validation(`${k} phải thuộc ngày ${cur.date} (không có ca qua nửa đêm)`);
  }
  if (ci && co && co <= ci) throw E.validation('Giờ check-out phải sau giờ check-in');
  if ((ci && new Date(ci) > now()) || (co && new Date(co) > now())) throw E.validation('Không bổ sung giờ ở tương lai');
  const shift = one(`SELECT * FROM shifts WHERE id = ?`, cur.shift_id);
  const before = attendanceCalc(cur, shift);
  tx(() => {
    update('attendance', id, { check_in_at: ci, check_out_at: co, is_adjusted: 1, adjusted_by: req.auth.userId,
      adjust_reason: reason.label + (b.note ? ` – ${b.note}` : ''), note: b.note ?? cur.note });
    audit(req.auth.userId, 'hr.attendance_edit', 'attendance', id,
      `Sửa công ${userRef(cur.user_id).full_name} ngày ${cur.date}: ${toLocalIso(cur.check_in_at) ?? '–'}/${toLocalIso(cur.check_out_at) ?? '–'} → ${toLocalIso(ci) ?? '–'}/${toLocalIso(co) ?? '–'} – ${reason.label}`,
      { old: { ...cur, status: before.status }, new: { check_in_at: ci, check_out_at: co }, note: b.note });
  });
  const out = attendanceOut(one(`SELECT * FROM attendance WHERE id = ?`, id));
  attendanceEvent(cur.user_id, out);
  res.json(out);
}));

// ============================== Của tôi ==============================
r.get('/me/shifts', authenticate, allowMe(), h((req, res) => {
  res.json(listShifts(req.auth.userId, v.parse(DateRange, req.query)));
}));

r.get('/me/attendance', authenticate, allowMe({ personalOnly: true }), h((req, res) => {
  const q = v.parse(z.object({ month: v.month.optional() }), req.query);
  const m = q.month ?? localMonth();
  syncAbsences();
  res.json(all(`SELECT * FROM attendance WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date, id`,
    req.auth.userId, `${m}-01`, `${m}-31`).map(attendanceOut));
}));

r.get('/me/payroll', authenticate, allowMe({ personalOnly: true }), h((req, res) => {
  const q = v.parse(z.object({ month: v.month.optional() }), req.query);
  const m = q.month ?? localMonth();
  const p = periodStatus(m);
  let line;
  if (p.status === 'closed') line = JSON.parse(p.snapshot_json).find((l) => l.user.id === req.auth.userId) ?? null;
  else { syncAbsences(); line = computeUser(req.auth.userId, m).line; }
  res.json({ month: m, is_provisional: p.status !== 'closed', line });
}));

// ============================== Payroll ==============================
const RulesSchema = z.object({
  late_grace_minutes: z.number().int().min(0).max(120).default(5),
  penalty_per_minute: v.money,
  checkin_window_minutes: z.number().int().min(0).max(240).default(30),
});

r.get('/payroll/rules', ...owner, h((_req, res) => res.json(payrollRules())));
r.put('/payroll/rules', ...owner, h((req, res) => {
  const b = v.parse(RulesSchema, req.body);
  const old = payrollRules();
  run(`INSERT OR REPLACE INTO settings (key, value) VALUES ('payroll_rules', ?)`, JSON.stringify(b));
  audit(req.auth.userId, 'payroll.rules_update', 'payroll_rules', null, 'Cập nhật quy tắc lương (đi trễ/về sớm, giờ check-in)', { old, new: b });
  res.json(b);
}));

const summaryOf = (p) => ({ month: p.month, status: p.status, total_net_pay: p.total_net_pay, closed_at: p.closed_at, closed_by: p.closed_by });

r.get('/payroll/periods', ...owner, h((_req, res) => {
  const cur = localMonth();
  const first = one(`SELECT MIN(m) AS m FROM (SELECT substr(effective_from,1,7) AS m FROM pay_rates UNION SELECT substr(date,1,7) FROM shifts
                     UNION SELECT month FROM payroll_periods)`).m ?? cur;
  const out = [];
  let [y, mo] = cur.split('-').map(Number);
  while (out.length < 24) {
    const k = `${y}-${String(mo).padStart(2, '0')}`;
    if (k < first) break;
    out.push(summaryOf(payrollPeriod(k)));
    if (--mo === 0) { mo = 12; y--; }
  }
  res.json(out);
}));

r.get('/payroll/periods/:month', ...owner, h((req, res) => res.json(payrollPeriod(v.parse(v.month, req.params.month)))));

r.post('/payroll/periods/:month/close', ...owner, h((req, res) => {
  const month = v.parse(v.month, req.params.month);
  if (isClosed(month)) throw E.conflict('PAYROLL_PERIOD_CLOSED', `Kỳ ${month} đã chốt`);
  if (month >= localMonth()) throw E.conflict('CONFLICT', 'Chỉ chốt được kỳ lương đã kết thúc (tháng trước trở về trước)');
  syncAbsences();
  const missing = all(`SELECT * FROM attendance WHERE date BETWEEN ? AND ? AND check_in_at IS NOT NULL AND check_out_at IS NULL`, `${month}-01`, `${month}-31`);
  if (missing.length) {
    throw E.conflict('CONFLICT', `Còn ${missing.length} ca thiếu check-out, cần bổ sung trước khi chốt`, { attendance_ids: missing.map((a) => a.id) });
  }
  const p = payrollPeriod(month);
  tx(() => {
    run(`INSERT OR REPLACE INTO payroll_periods (month, status, closed_at, closed_by, snapshot_json) VALUES (?, 'closed', ?, ?, ?)`,
      month, nowIso(), req.auth.userId, JSON.stringify(p.lines));
    audit(req.auth.userId, 'payroll.close', 'payroll_period', null, `Chốt kỳ lương ${month} – tổng ${p.total_net_pay}đ`, { month, total: p.total_net_pay });
  });
  res.json(payrollPeriod(month));
}));

r.post('/payroll/adjustments', ...owner, h((req, res) => {
  const b = v.parse(z.object({ user_id: v.id, month: v.month, amount: z.number().int().refine((x) => x !== 0, 'Khác 0'), reason: z.string().trim().min(3).max(300) }), req.body);
  if (!one(`SELECT 1 FROM users WHERE id = ?`, b.user_id)) throw E.validation('Nhân viên không tồn tại');
  if (isClosed(b.month)) throw E.conflict('PAYROLL_PERIOD_CLOSED', `Kỳ ${b.month} đã chốt – tạo điều chỉnh ở kỳ đang mở`);
  insert('payroll_adjustments', { ...b, created_by: req.auth.userId, created_at: nowIso() });
  audit(req.auth.userId, 'payroll.adjustment', 'user', b.user_id, `Điều chỉnh lương ${userRef(b.user_id).full_name} kỳ ${b.month}: ${b.amount > 0 ? '+' : ''}${b.amount}đ – ${b.reason}`, b);
  res.status(201).json({ type: 'adjustment', date: null, description: b.reason, amount: b.amount });
}));

export default r;
