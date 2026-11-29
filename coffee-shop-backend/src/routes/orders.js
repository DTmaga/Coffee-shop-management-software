import { Router } from 'express';
import { allow, authenticate, isOwner } from '../lib/auth.js';
import { E } from '../lib/errors.js';
import { h, paginate, Where } from '../lib/http.js';
import { dayRangeUtc } from '../lib/time.js';
import * as v from '../lib/validate.js';
import { z } from '../lib/validate.js';
import * as svc from '../services/orders.js';

const r = Router();
const staff = [authenticate, allow('staff')];
const barista = [authenticate, allow('barista')];

const STATUSES = ['unpaid', 'paid', 'making', 'ready', 'done', 'cancelled'];
const OrderItemInput = z.object({
  menu_item_id: v.id, size_code: z.string().trim().min(1),
  topping_ids: z.array(v.id).max(10).optional().default([]),
  sugar: z.string().trim().optional().nullable(), ice: z.string().trim().optional().nullable(),
  note: z.string().max(200).optional().nullable(),
  quantity: z.number().int().min(1).max(50),
});
const OrderCreate = z.object({
  customer_name: z.string().trim().max(50).optional().nullable(),
  items: z.array(OrderItemInput).min(1, 'Order phải có ít nhất 1 món').max(50),
});

const out = (req, o) => svc.orderOut(o, { owner: isOwner(req) });

r.post('/orders', ...staff, h((req, res) => {
  const b = v.parse(OrderCreate, req.body);
  const key = req.get('Idempotency-Key');
  if (key && key.length > 64) throw E.validation('Idempotency-Key tối đa 64 ký tự');
  const { order, replay } = svc.createOrder(req.auth.userId, b, key || null);
  res.status(replay ? 200 : 201).json(out(req, order));
}));

r.get('/orders', authenticate, allow('owner', 'staff', 'barista'), h((req, res) => {
  const q = v.parse(v.page.extend({
    status: z.union([z.string(), z.array(z.string())]).optional()
      .transform((s) => (s == null ? undefined : [].concat(s).flatMap((x) => x.split(',')).map((x) => x.trim()).filter(Boolean)))
      .pipe(z.array(z.enum(STATUSES)).optional()),
    date: v.date.optional(),
    mine: v.bool.optional(),
  }), req.query);
  const w = new Where();
  if (q.status?.length) w.add(`status IN (${q.status.map(() => '?').join(',')})`, ...q.status);
  if (q.date) { const [a, b] = dayRangeUtc(q.date); w.add('created_at >= ? AND created_at < ?', a, b); }
  if (q.mine && req.auth.role === 'staff') w.add('(created_by = ? OR paid_by = ? OR delivered_by = ?)', req.auth.userId, req.auth.userId, req.auth.userId);
  if (q.mine && req.auth.role === 'barista') w.add('(started_by = ? OR ready_by = ?)', req.auth.userId, req.auth.userId);
  res.json(paginate(`SELECT * FROM orders${w.sql}`, w.params, q, 'created_at ASC, id ASC', (o) => out(req, o)));
}));

r.get('/orders/:id', authenticate, allow('owner', 'staff', 'barista'), h((req, res) => {
  res.json(out(req, svc.getOrder(v.parse(v.id, req.params.id))));
}));

r.put('/orders/:id', ...staff, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  res.json(out(req, svc.updateOrder(req.auth.userId, id, v.parse(OrderCreate, req.body))));
}));

r.post('/orders/:id/confirm-payment', ...staff, h((req, res) => {
  res.json(out(req, svc.confirmPayment(req.auth.userId, v.parse(v.id, req.params.id))));
}));

r.post('/orders/:id/start', ...barista, h((req, res) => {
  res.json(out(req, svc.startOrder(req.auth.userId, v.parse(v.id, req.params.id))));
}));

r.post('/orders/:id/ready', ...barista, h((req, res) => {
  const { order, warnings } = svc.readyOrder(req.auth.userId, v.parse(v.id, req.params.id));
  res.json({ ...out(req, order), stock_warnings: warnings });
}));

r.post('/orders/:id/deliver', ...staff, h((req, res) => {
  res.json(out(req, svc.deliverOrder(req.auth.userId, v.parse(v.id, req.params.id))));
}));

r.post('/orders/:id/cancel', ...staff, h((req, res) => {
  const b = v.parse(z.object({ reason_id: v.id }), req.body);
  res.json(out(req, svc.cancelOrder(req.auth.userId, v.parse(v.id, req.params.id), b.reason_id)));
}));

export default r;
