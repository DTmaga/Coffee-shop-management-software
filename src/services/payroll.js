import { all, insert, one } from '../db/index.js';
import { config } from '../config.js';
import {
  daysInMonth, localMonth, localToDate, minutesBetween, monthDays, now, toLocalIso, today,
} from '../lib/time.js';
import { getSetting } from './inventory.js';
import { rateOn, userRef } from './users.js';

// ---------------------------------------------------------------------------
// Chấm công
// ---------------------------------------------------------------------------
export const shiftBounds = (s) => ({ start: localToDate(s.date, s.start_time), end: localToDate(s.date, s.end_time) });

/** Tính trạng thái + giờ công (đã cắt theo cửa sổ ca, không OT) */
export function attendanceCalc(a, s) {
  const { start, end } = shiftBounds(s);
  const ci = a.check_in_at ? new Date(a.check_in_at) : null;
  const co = a.check_out_at ? new Date(a.check_out_at) : null;
  let status;
  if (!ci) status = 'absent';
  else if (co) status = 'completed';
  else status = now() > new Date(end.getTime() + config.missingCheckoutAfterMinutes * 60000) ? 'missing_checkout' : 'in_progress';
  let counted = 0;
  if (status === 'completed') {
    const from = Math.max(ci, start); const to = Math.min(co, end);
    counted = Math.max(0, Math.round((to - from) / 60000));
  }
  return {
    status,
    counted_minutes: counted,
    late_minutes: ci ? Math.max(0, minutesBetween(start, ci)) : 0,
    early_leave_minutes: co ? Math.max(0, minutesBetween(co, end)) : 0,
  };
}

export function attendanceOut(a) {
  const s = one(`SELECT * FROM shifts WHERE id = ?`, a.shift_id);
  const c = attendanceCalc(a, s);
  return {
    id: a.id, user: userRef(a.user_id), shift_id: a.shift_id, date: a.date,
    check_in_at: toLocalIso(a.check_in_at), check_out_at: toLocalIso(a.check_out_at),
    ...c, is_adjusted: !!a.is_adjusted, adjusted_by: userRef(a.adjusted_by), adjust_reason: a.adjust_reason,
  };
}

/** Tạo bản ghi "vắng" cho các ca đã qua giờ kết thúc mà không có check-in. */
export function syncAbsences() {
  const pending = all(`SELECT s.* FROM shifts s LEFT JOIN attendance a ON a.shift_id = s.id
                        WHERE a.id IS NULL AND s.date <= ?`, today());
  for (const s of pending) {
    if (shiftBounds(s).end < now()) insert('attendance', { user_id: s.user_id, shift_id: s.id, date: s.date });
  }
}

export const shiftOut = (s) => ({
  id: s.id, user: userRef(s.user_id), position: s.position, date: s.date, start_time: s.start_time, end_time: s.end_time,
});

// ---------------------------------------------------------------------------
// Lương
// ---------------------------------------------------------------------------
export const payrollRules = () => getSetting('payroll_rules');

export function periodStatus(month) {
  return one(`SELECT * FROM payroll_periods WHERE month = ?`, month) ?? { month, status: 'open' };
}
export const isClosed = (month) => periodStatus(month).status === 'closed';

/** Ngày cuối được tính của kỳ: kỳ quá khứ = hết tháng, kỳ hiện tại = hôm nay, kỳ tương lai = trước ngày đầu */
function asOfDate(month) {
  const cur = localMonth(now());
  if (month < cur) return monthDays(month).at(-1);
  if (month === cur) return today();
  return `${month}-00`;
}

/**
 * Tính lương 1 nhân viên trong kỳ. Trả {line, byDay} — byDay là chi phí lương
 * phân bổ theo ngày (dùng cho báo cáo lợi nhuận), chưa gồm khoản điều chỉnh.
 */
export function computeUser(userId, month) {
  const rules = payrollRules();
  const dim = daysInMonth(month);
  const asOf = asOfDate(month);
  const days = monthDays(month).filter((d) => d <= asOf);
  const byDay = new Map();
  const add = (d, v) => byDay.set(d, (byDay.get(d) ?? 0) + v);
  const deductions = [];
  let base = 0; let lateEarly = 0; let absent = 0; let waste = 0; let adj = 0; let counted = 0;

  // lương tháng: chia đều theo ngày
  for (const d of days) {
    const r = rateOn(userId, d);
    if (r?.pay_type === 'monthly') { const v = r.amount / dim; base += v; add(d, v); }
  }
  // chấm công
  const atts = all(`SELECT a.*, s.date AS sdate, s.start_time, s.end_time FROM attendance a JOIN shifts s ON s.id = a.shift_id
                     WHERE a.user_id = ? AND a.date BETWEEN ? AND ? ORDER BY a.date`, userId, `${month}-01`, `${month}-31`);
  for (const a of atts) {
    const c = attendanceCalc(a, { date: a.sdate, start_time: a.start_time, end_time: a.end_time });
    const r = rateOn(userId, a.date);
    if (!r) continue;
    if (c.status === 'completed') counted += c.counted_minutes;
    if (r.pay_type === 'hourly') {
      if (c.status === 'completed') { const v = (c.counted_minutes * r.amount) / 60; base += v; add(a.date, v); }
      continue; // lương giờ: đi trễ đã mất giờ, không trừ thêm
    }
    if (c.status === 'absent') {
      const v = Math.round(r.amount / dim); absent += v; add(a.date, -v);
      deductions.push({ type: 'absent', date: a.date, description: `Vắng ca ${a.start_time}–${a.end_time}`, amount: v });
      continue;
    }
    const overLate = Math.max(0, c.late_minutes - rules.late_grace_minutes);
    const overEarly = c.status === 'completed' ? Math.max(0, c.early_leave_minutes - rules.late_grace_minutes) : 0;
    if (overLate + overEarly > 0) {
      const v = (overLate + overEarly) * rules.penalty_per_minute;
      lateEarly += v; add(a.date, -v);
      const parts = [];
      if (overLate) parts.push(`đi trễ ${c.late_minutes} phút`);
      if (overEarly) parts.push(`về sớm ${c.early_leave_minutes} phút`);
      deductions.push({ type: 'late_early', date: a.date,
        description: `${parts.join(', ')} (vượt ${overLate + overEarly} phút du di ${rules.late_grace_minutes}′ × ${rules.penalty_per_minute}đ)`, amount: v });
    }
  }
  // báo hỏng bị trừ lương
  for (const w of all(`SELECT * FROM waste WHERE reported_by = ? AND deducts_salary = 1 AND business_date BETWEEN ? AND ? ORDER BY id`,
    userId, `${month}-01`, `${month}-31`)) {
    if (!w.salary_deduction) continue;
    waste += w.salary_deduction; add(w.business_date, -w.salary_deduction);
    deductions.push({ type: 'waste', date: w.business_date, description: `Báo hỏng: ${w.description} – ${w.reason}`, amount: w.salary_deduction });
  }
  // khoản điều chỉnh
  for (const x of all(`SELECT * FROM payroll_adjustments WHERE user_id = ? AND month = ? ORDER BY id`, userId, month)) {
    adj += x.amount;
    deductions.push({ type: 'adjustment', date: null, description: x.reason, amount: x.amount });
  }

  const cur = rateOn(userId, days.at(-1) ?? `${month}-01`) ?? rateOn(userId, monthDays(month).at(-1));
  base = Math.round(base);
  const line = {
    user: userRef(userId), pay_type: cur?.pay_type ?? 'hourly', rate: cur?.amount ?? 0, counted_minutes: counted,
    base_pay: base, late_early_deduction: lateEarly, absent_deduction: absent, waste_deduction: waste,
    adjustments: adj, net_pay: base - lateEarly - absent - waste + adj, deductions,
  };
  return { line, byDay, hasData: !!cur || atts.length > 0 || deductions.length > 0 };
}

/** Nhân viên thuộc kỳ: có mức lương hiệu lực trước cuối tháng hoặc có phát sinh trong tháng */
function payrollUsers(month) {
  const end = monthDays(month).at(-1);
  return all(`SELECT DISTINCT u.id FROM users u
               WHERE EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role IN ('staff','barista'))
                 AND (EXISTS (SELECT 1 FROM pay_rates p WHERE p.user_id = u.id AND p.effective_from <= ?)
                   OR EXISTS (SELECT 1 FROM payroll_adjustments x WHERE x.user_id = u.id AND x.month = ?))
               ORDER BY u.id`, end, month).map((r) => r.id);
}

/** Bảng lương kỳ (chốt ⇒ đọc snapshot) */
export function payrollPeriod(month) {
  const p = periodStatus(month);
  let lines;
  if (p.status === 'closed') lines = JSON.parse(p.snapshot_json);
  else {
    syncAbsences();
    lines = payrollUsers(month).map((u) => computeUser(u, month)).filter((r) => r.hasData).map((r) => r.line);
  }
  return {
    month, status: p.status, is_provisional: p.status !== 'closed', lines,
    total_net_pay: lines.reduce((s, l) => s + l.net_pay, 0),
    closed_at: toLocalIso(p.closed_at ?? null), closed_by: userRef(p.closed_by ?? null),
  };
}

/** Chi phí lương phân bổ theo ngày của cả quán (Map date → VND, chưa làm tròn) */
export function salaryByDay(month) {
  syncAbsences();
  const m = new Map();
  for (const u of payrollUsers(month)) {
    for (const [d, v] of computeUser(u, month).byDay) m.set(d, (m.get(d) ?? 0) + v);
  }
  return m;
}
