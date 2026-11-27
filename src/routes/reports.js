// Chi phí, Dashboard, Báo cáo, Audit log, Realtime (SSE), Health
import { Router } from 'express';
import { all, insert, one, update } from '../db/index.js';
import { audit } from '../lib/audit.js';
import { allow, authenticate } from '../lib/auth.js';
import { E } from '../lib/errors.js';
import { addClient, since } from '../lib/events.js';
import { h, paginate, Where } from '../lib/http.js';
import { dayRangeUtc, localMonth, now, nowIso, toLocalIso, today } from '../lib/time.js';
import * as v from '../lib/validate.js';
import { z } from '../lib/validate.js';
import { inventoryAlerts } from '../services/inventory.js';
import { attendanceOut, syncAbsences } from '../services/payroll.js';
import * as rep from '../services/reports.js';
import { userRef } from '../services/users.js';
import { stockRequestOut } from './inventory.js';
import { sseTickets } from './auth.js';

const r = Router();
const owner = [authenticate, allow('owner')];

// ============================== Expenses ==============================
const ExpenseBase = z.object({
  name: z.string().trim().min(1).max(100), category: z.enum(['rent', 'maintenance', 'utilities', 'other']),
  kind: z.enum(['monthly', 'one_time']), amount: v.money,
  month: v.month.optional().nullable(), date: v.date.optional().nullable(), note: z.string().max(300).optional().nullable(),
});
const checkExpense = (e) => {
  if (e.kind === 'monthly' && !e.month) throw E.validation('Chi phí hằng tháng cần "month"', { fields: { month: 'Bắt buộc khi kind=monthly' } });
  if (e.kind === 'one_time' && !e.date) throw E.validation('Chi phí phát sinh cần "date"', { fields: { date: 'Bắt buộc khi kind=one_time' } });
  return { ...e, month: e.kind === 'monthly' ? e.month : null, date: e.kind === 'one_time' ? e.date : null };
};
const expOut = (e) => ({
  id: e.id, name: e.name, category: e.category, kind: e.kind, amount: e.amount, month: e.month ?? undefined,
  date: e.date ?? undefined, note: e.note ?? undefined, created_by: userRef(e.created_by), created_at: toLocalIso(e.created_at),
});
const getExp = (id) => { const e = one(`SELECT * FROM expenses WHERE id = ? AND status = 'active'`, id); if (!e) throw E.notFound('Chi phí'); return e; };

r.get('/expenses', ...owner, h((req, res) => {
  const q = v.parse(z.object({ month: v.month.optional() }), req.query);
  const rows = q.month
    ? all(`SELECT * FROM expenses WHERE status = 'active' AND ((kind = 'monthly' AND month = ?) OR (kind = 'one_time' AND date BETWEEN ? AND ?))
           ORDER BY COALESCE(date, month || '-01'), id`, q.month, `${q.month}-01`, `${q.month}-31`)
    : all(`SELECT * FROM expenses WHERE status = 'active' ORDER BY COALESCE(date, month || '-01') DESC, id DESC`);
  res.json(rows.map(expOut));
}));

r.post('/expenses', ...owner, h((req, res) => {
  const b = checkExpense(v.parse(ExpenseBase, req.body));
  const id = insert('expenses', { ...b, created_by: req.auth.userId, created_at: nowIso() });
  audit(req.auth.userId, 'finance.expense_create', 'expense', id, `Nhập chi phí "${b.name}" ${b.amount}đ (${b.kind === 'monthly' ? 'tháng ' + b.month : b.date})`, b);
  res.status(201).json(expOut(getExp(id)));
}));

r.patch('/expenses/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = getExp(id);
  const patch = v.parse(ExpenseBase.partial(), req.body);
  const b = checkExpense({ ...cur, ...patch });
  update('expenses', id, { name: b.name, category: b.category, kind: b.kind, amount: b.amount, month: b.month, date: b.date, note: b.note });
  audit(req.auth.userId, 'finance.expense_update', 'expense', id, `Sửa chi phí "${cur.name}"`, { old: cur, new: patch });
  res.json(expOut(getExp(id)));
}));

r.delete('/expenses/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = getExp(id);
  update('expenses', id, { status: 'archived' }); // không xóa cứng
  audit(req.auth.userId, 'finance.expense_delete', 'expense', id, `Xóa chi phí "${cur.name}" ${cur.amount}đ`);
  res.status(204).end();
}));

// ============================== Dashboard & reports ==============================
r.get('/dashboard', ...owner, h((_req, res) => {
  syncAbsences();
  const m = localMonth();
  const attendance = all(`SELECT * FROM attendance WHERE date = ? ORDER BY id`, today()).map(attendanceOut);
  const missing = all(`SELECT * FROM attendance WHERE check_in_at IS NOT NULL AND check_out_at IS NULL ORDER BY date DESC`)
    .map(attendanceOut).filter((a) => a.status === 'missing_checkout');
  res.json({
    month: rep.monthly(m), today: rep.daily(today()), top_items: rep.topItems(m, 5), alerts: inventoryAlerts({ owner: true }),
    pending_stock_requests: all(`SELECT * FROM stock_requests WHERE status = 'pending' ORDER BY created_at`).map(stockRequestOut),
    attendance_today: attendance, missing_checkouts: missing,
  });
}));

r.get('/reports/months', ...owner, h((_req, res) => res.json(rep.months())));
r.get('/reports/months/:month', ...owner, h((req, res) => res.json(rep.monthly(v.parse(v.month, req.params.month)))));
r.get('/reports/months/:month/days', ...owner, h((req, res) => res.json(rep.monthDays_(v.parse(v.month, req.params.month)))));
r.get('/reports/daily/:date', ...owner, h((req, res) => res.json(rep.daily(v.parse(v.date, req.params.date)))));
r.get('/reports/top-items', ...owner, h((req, res) => {
  const q = v.parse(z.object({ month: v.month.optional(), limit: z.coerce.number().int().min(1).max(50).default(10) }), req.query);
  res.json(rep.topItems(q.month ?? localMonth(), q.limit));
}));

// ============================== Audit log ==============================
r.get('/audit-logs', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({
    actor_id: v.id.optional(), action: z.string().optional(), entity_type: z.string().optional(), from: v.date.optional(), to: v.date.optional(),
  }), req.query);
  const w = new Where().if(q.actor_id, 'actor_id = ?', q.actor_id).if(q.action, 'action LIKE ?', `${q.action}%`).if(q.entity_type, 'entity_type = ?', q.entity_type);
  if (q.from) w.add('created_at >= ?', dayRangeUtc(q.from)[0]);
  if (q.to) w.add('created_at < ?', dayRangeUtc(q.to)[1]);
  res.json(paginate(`SELECT * FROM audit_logs${w.sql}`, w.params, q, 'created_at DESC, id DESC', (a) => ({
    id: a.id, created_at: toLocalIso(a.created_at), actor: userRef(a.actor_id), action: a.action, entity_type: a.entity_type,
    entity_id: a.entity_id, summary: a.summary, details: a.details ? JSON.parse(a.details) : {},
  })));
}));

// ============================== Realtime ==============================
r.get('/events', h((req, res) => {
  const q = v.parse(z.object({ ticket: z.string().min(1), last_event_id: z.string().optional() }), req.query);
  const t = sseTickets.get(q.ticket);
  sseTickets.delete(q.ticket); // dùng một lần
  if (!t || t.expires < now().getTime()) throw E.unauth('Ticket SSE không hợp lệ hoặc đã hết hạn');
  const s = one(`SELECT * FROM sessions WHERE id = ? AND revoked_at IS NULL AND expires_at > ?`, t.sessionId, nowIso());
  if (!s) throw E.unauth();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
  });
  const write = (ev) => res.write(`id: ${ev.id}\nevent: ${ev.event}\ndata: ${JSON.stringify(ev.data)}\n\n`);
  res.write('retry: 5000\n\n');
  const client = { keys: t.keys, send: write };
  const last = q.last_event_id ?? req.get('Last-Event-ID');
  if (last) for (const ev of since(last)) if (ev.to.some((k) => t.keys.includes(k))) write(ev);
  const remove = addClient(client);
  const beat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(beat); remove(); });
}));

r.get('/health', (_req, res) => res.json({ status: 'ok', time: toLocalIso(nowIso()) }));

export default r;
