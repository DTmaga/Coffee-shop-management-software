import { Router } from 'express';
import { all, insert, one, run, tx, update } from '../db/index.js';
import { audit } from '../lib/audit.js';
import { allow, authenticate, isOwner } from '../lib/auth.js';
import { E } from '../lib/errors.js';
import { emit } from '../lib/events.js';
import { h, paginate, Where } from '../lib/http.js';
import { dayRangeUtc, localMonth, nowIso, toLocalIso, today } from '../lib/time.js';
import * as v from '../lib/validate.js';
import { z } from '../lib/validate.js';
import {
  afterStockChange, consume, createLot, cupRecipe, ingredientOut, inventoryAlerts, lastUnitCost, logTx,
  lotOut, stockSnapshot,
} from '../services/inventory.js';
import { isClosed } from '../services/payroll.js';
import { userRef } from '../services/users.js';

const r = Router();
const owner = [authenticate, allow('owner')];
const ob = [authenticate, allow('owner', 'barista')];
const barista = [authenticate, allow('barista')];

const getIng = (id) => { const i = one(`SELECT * FROM ingredients WHERE id = ?`, id); if (!i) throw E.notFound('Nguyên liệu'); return i; };
const reasonOf = (id, type) => {
  const x = one(`SELECT * FROM reasons WHERE id = ? AND type = ? AND is_active = 1`, id, type);
  if (!x) throw E.validation(`Lý do không hợp lệ (cần lý do loại ${type})`, { fields: { reason_id: 'Không hợp lệ' } });
  return x;
};
const range = (q, col) => {
  const w = [];
  if (q.from) w.push([`${col} >= ?`, dayRangeUtc(q.from)[0]]);
  if (q.to) w.push([`${col} < ?`, dayRangeUtc(q.to)[1]]);
  return w;
};
const DateRange = { from: v.date.optional(), to: v.date.optional() };

// ============================== Ingredients ==============================
const IngredientInput = z.object({
  name: z.string().trim().min(1).max(100), usage_unit: z.enum(['g', 'ml', 'piece']),
  purchase_unit: z.string().trim().min(1).max(30), conversion_factor: z.number().positive(),
  low_stock_threshold: v.qty, status: z.enum(['active', 'archived']).optional(),
});

r.get('/ingredients', ...ob, h((req, res) => {
  const q = v.parse(z.object({ status: z.enum(['active', 'archived']).optional(), low_only: v.bool.optional() }), req.query);
  const snap = stockSnapshot();
  let list = all(`SELECT * FROM ingredients WHERE status = ? ORDER BY name`, q.status ?? 'active')
    .map((i) => ingredientOut(i, snap, { owner: isOwner(req) }));
  if (q.low_only) list = list.filter((i) => i.stock_level !== 'ok');
  res.json(list);
}));

r.post('/ingredients', ...owner, h((req, res) => {
  const b = v.parse(IngredientInput, req.body);
  const id = insert('ingredients', { ...b, status: b.status ?? 'active', created_at: nowIso() });
  audit(req.auth.userId, 'inventory.ingredient_create', 'ingredient', id, `Thêm nguyên liệu "${b.name}" (${b.usage_unit})`, b);
  res.status(201).json(ingredientOut(getIng(id), stockSnapshot(), { owner: true }));
}));

r.get('/ingredients/:id', ...ob, h((req, res) => {
  res.json(ingredientOut(getIng(v.parse(v.id, req.params.id)), stockSnapshot(), { owner: isOwner(req) }));
}));

r.patch('/ingredients/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const cur = getIng(id);
  const b = v.parse(IngredientInput.partial(), req.body);
  if (b.usage_unit && b.usage_unit !== cur.usage_unit) {
    const used = one(`SELECT 1 FROM size_recipes WHERE ingredient_id = ? UNION SELECT 1 FROM topping_recipes WHERE ingredient_id = ?
                      UNION SELECT 1 FROM lots WHERE ingredient_id = ? LIMIT 1`, id, id, id);
    if (used) throw E.conflict('IN_USE', 'Nguyên liệu đã có trong recipe hoặc lô nhập, không đổi được đơn vị dùng');
  }
  update('ingredients', id, b);
  audit(req.auth.userId, 'inventory.ingredient_update', 'ingredient', id, `Sửa nguyên liệu "${cur.name}"`, { old: cur, new: b });
  afterStockChange();
  res.json(ingredientOut(getIng(id), stockSnapshot(), { owner: true }));
}));

r.get('/ingredients/:id/lots', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id); getIng(id);
  const q = v.parse(z.object({ include_empty: v.bool.optional() }), req.query);
  res.json(all(`SELECT * FROM lots WHERE ingredient_id = ? ${q.include_empty ? '' : 'AND quantity_remaining > 0'}
                ORDER BY (expiry_date IS NULL), expiry_date, received_at, id`, id).map(lotOut));
}));

// ============================== Stock in ==============================
function stockInOut(s) {
  return {
    id: s.id, ingredient_id: s.ingredient_id, ingredient_name: one(`SELECT name FROM ingredients WHERE id = ?`, s.ingredient_id)?.name,
    purchase_quantity: s.purchase_quantity, quantity_usage: s.quantity_usage, purchase_unit_price: s.purchase_unit_price,
    total_cost: s.total_cost, lot_id: s.lot_id, expiry_date: s.expiry_date, request_id: s.request_id, note: s.note,
    created_by: userRef(s.created_by), created_at: toLocalIso(s.created_at),
  };
}

r.post('/stock-in', ...owner, h((req, res) => {
  const b = v.parse(z.object({
    ingredient_id: v.id, purchase_quantity: z.number().positive(), purchase_unit_price: v.money,
    expiry_date: v.date.optional().nullable(), request_id: v.id.optional().nullable(), note: z.string().max(300).optional().nullable(),
  }), req.body);
  const ing = getIng(b.ingredient_id);
  if (ing.status !== 'active') throw E.validation('Nguyên liệu đã ẩn');
  if (b.expiry_date && b.expiry_date < today()) throw E.validation('Hạn sử dụng đã qua', { fields: { expiry_date: 'Phải từ hôm nay trở đi' } });
  const qtyUsage = Math.round(b.purchase_quantity * ing.conversion_factor);
  if (qtyUsage <= 0) throw E.validation('Số lượng quy đổi phải > 0');
  let reqRow = null;
  if (b.request_id) {
    reqRow = one(`SELECT * FROM stock_requests WHERE id = ?`, b.request_id);
    if (!reqRow) throw E.validation('Yêu cầu nhập hàng không tồn tại');
    if (reqRow.status !== 'pending') throw E.state(reqRow.status, 'Yêu cầu nhập hàng đã được xử lý');
    if (reqRow.ingredient_id !== ing.id) throw E.validation('Yêu cầu nhập hàng thuộc nguyên liệu khác');
  }
  const id = tx(() => {
    const total = Math.round(b.purchase_quantity * b.purchase_unit_price);
    const sid = insert('stock_ins', {
      ingredient_id: ing.id, purchase_quantity: b.purchase_quantity, quantity_usage: qtyUsage,
      purchase_unit_price: b.purchase_unit_price, total_cost: total, expiry_date: b.expiry_date ?? null,
      request_id: b.request_id ?? null, note: b.note ?? null, created_by: req.auth.userId, created_at: nowIso(),
    });
    const lotId = createLot({ ingredientId: ing.id, quantity: qtyUsage, unitCost: b.purchase_unit_price / ing.conversion_factor,
      expiryDate: b.expiry_date, source: 'stock_in', stockInId: sid });
    update('stock_ins', sid, { lot_id: lotId });
    logTx({ type: 'stock_in', ingredientId: ing.id, change: qtyUsage, cost: total, stockInId: sid, lotIds: [lotId], reason: b.note ?? null, by: req.auth.userId });
    if (reqRow) update('stock_requests', reqRow.id, { status: 'fulfilled', resolved_by: req.auth.userId, resolved_at: nowIso(), stock_in_id: sid });
    audit(req.auth.userId, 'inventory.stock_in', 'stock_in', sid,
      `Nhập ${b.purchase_quantity} ${ing.purchase_unit} ${ing.name} (+${qtyUsage} ${ing.usage_unit}) – ${total}đ`, b);
    return sid;
  });
  if (reqRow) emit('stock_request.updated', { id: reqRow.id, status: 'fulfilled' }, ['owner', `user:${reqRow.requested_by}`]);
  afterStockChange([ing.id]);
  res.status(201).json(stockInOut(one(`SELECT * FROM stock_ins WHERE id = ?`, id)));
}));

r.get('/stock-in', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({ ...DateRange, ingredient_id: v.id.optional() }), req.query);
  const w = new Where().if(q.ingredient_id, 'ingredient_id = ?', q.ingredient_id);
  for (const [c, p] of range(q, 'created_at')) w.add(c, p);
  res.json(paginate(`SELECT * FROM stock_ins${w.sql}`, w.params, q, 'created_at DESC, id DESC', stockInOut));
}));

// ============================== Adjustments / transactions ==============================
const txOut = (t, ownerView) => {
  const o = {
    id: t.id, type: t.type, ingredient_id: t.ingredient_id, ingredient_name: one(`SELECT name FROM ingredients WHERE id = ?`, t.ingredient_id)?.name,
    quantity_change: t.quantity_change, order_id: t.order_id, waste_id: t.waste_id, lot_ids: JSON.parse(t.lot_ids || '[]'),
    reason: t.reason, performed_by: userRef(t.performed_by), created_at: toLocalIso(t.created_at),
  };
  if (ownerView) o.total_cost = t.total_cost;
  return o;
};

r.post('/inventory/adjustments', ...owner, h((req, res) => {
  const b = v.parse(z.object({ ingredient_id: v.id, counted_quantity: v.qty, reason_id: v.id, note: z.string().max(300).optional().nullable() }), req.body);
  const ing = getIng(b.ingredient_id);
  const reason = reasonOf(b.reason_id, 'adjustment');
  const txId = tx(() => {
    const onHand = stockSnapshot().get(ing.id)?.on_hand ?? 0;
    const diff = b.counted_quantity - onHand;
    const label = reason.label + (b.note ? ` – ${b.note}` : '');
    let id;
    if (diff > 0) {
      const cost = lastUnitCost(ing.id) ?? 0;
      const lotId = createLot({ ingredientId: ing.id, quantity: diff, unitCost: cost, source: 'adjustment' });
      id = logTx({ type: 'adjustment', ingredientId: ing.id, change: diff, cost: diff * cost, lotIds: [lotId], reason: label, by: req.auth.userId });
    } else if (diff < 0) {
      const c = consume(ing.id, -diff);
      id = logTx({ type: 'adjustment', ingredientId: ing.id, change: -c.consumed, cost: -c.cost, lotIds: c.lotIds, reason: label, by: req.auth.userId });
    } else {
      id = logTx({ type: 'adjustment', ingredientId: ing.id, change: 0, cost: 0, lotIds: [], reason: label, by: req.auth.userId });
    }
    update('ingredients', ing.id, { needs_recount: 0 });
    audit(req.auth.userId, 'inventory.adjustment', 'ingredient', ing.id,
      `Kiểm kê ${ing.name}: sổ sách ${onHand} → thực tế ${b.counted_quantity} ${ing.usage_unit} (${diff >= 0 ? '+' : ''}${diff}) – ${reason.label}`,
      { book: onHand, counted: b.counted_quantity, diff, note: b.note });
    return id;
  });
  afterStockChange([ing.id]);
  res.status(201).json(txOut(one(`SELECT * FROM inventory_transactions WHERE id = ?`, txId), true));
}));

r.get('/inventory/transactions', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({ ...DateRange, type: z.enum(['stock_in', 'sale', 'waste', 'adjustment']).optional(), ingredient_id: v.id.optional() }), req.query);
  const w = new Where().if(q.type, 'type = ?', q.type).if(q.ingredient_id, 'ingredient_id = ?', q.ingredient_id);
  for (const [c, p] of range(q, 'created_at')) w.add(c, p);
  res.json(paginate(`SELECT * FROM inventory_transactions${w.sql}`, w.params, q, 'created_at DESC, id DESC', (t) => txOut(t, true)));
}));

r.get('/inventory/alerts', ...ob, h((req, res) => res.json(inventoryAlerts({ owner: isOwner(req) }))));

// ============================== Waste ==============================
const WasteItem = z.object({
  target_type: z.literal('item'), menu_item_id: v.id, size_code: z.string().trim().min(1),
  topping_ids: z.array(v.id).optional().default([]), quantity: z.number().int().min(1).max(50),
  reason_id: v.id, note: z.string().max(300).optional().nullable(),
});
const WasteIngredient = z.object({
  target_type: z.literal('ingredient'), ingredient_id: v.id, quantity: z.number().int().min(1),
  lot_id: v.id.optional().nullable(), reason_id: v.id, note: z.string().max(300).optional().nullable(),
});
const WasteCreate = z.discriminatedUnion('target_type', [WasteItem, WasteIngredient]);

const wasteOut = (w, ownerView) => {
  const o = {
    id: w.id, target_type: w.target_type, description: w.description, reason: w.reason,
    deducts_salary: !!w.deducts_salary, salary_deduction: w.salary_deduction,
    reported_by: userRef(w.reported_by), business_date: w.business_date, created_at: toLocalIso(w.created_at),
  };
  if (ownerView) o.cost = w.cost;
  return o;
};

const nextMonth = (m) => { let [y, mo] = m.split('-').map(Number); mo++; if (mo > 12) { mo = 1; y++; } return `${y}-${String(mo).padStart(2, '0')}`; };

r.post('/waste', ...barista, h((req, res) => {
  const b = v.parse(WasteCreate, req.body);
  const reason = reasonOf(b.reason_id, 'waste');
  const touched = [];
  const id = tx(() => {
    let description; let cost = 0; const parts = [];
    let extra = {};
    if (b.target_type === 'item') {
      const mi = one(`SELECT * FROM menu_items WHERE id = ?`, b.menu_item_id);
      if (!mi) throw E.validation('Món không tồn tại');
      const size = one(`SELECT * FROM menu_item_sizes WHERE menu_item_id = ? AND size_code = ?`, mi.id, b.size_code);
      if (!size) throw E.validation(`Món "${mi.name}" không có size ${b.size_code}`);
      const tops = [...new Set(b.topping_ids)].map((tid) => {
        const t = one(`SELECT * FROM toppings WHERE id = ?`, tid);
        if (!t) throw E.validation(`Topping #${tid} không tồn tại`);
        return t;
      });
      description = `${b.quantity} × ${mi.name} ${size.size_code}${tops.length ? ' (+' + tops.map((t) => t.name).join(', +') + ')' : ''}`;
      for (const [ing, q] of cupRecipe(size.id, tops.map((t) => t.id))) parts.push({ ing, qty: q * b.quantity });
      extra = { menu_item_id: mi.id, size_code: size.size_code, topping_ids: JSON.stringify(tops.map((t) => t.id)) };
    } else {
      const ing = getIng(b.ingredient_id);
      if (b.lot_id) {
        const lot = one(`SELECT * FROM lots WHERE id = ? AND ingredient_id = ?`, b.lot_id, ing.id);
        if (!lot) throw E.validation('Lô không thuộc nguyên liệu này');
        if (lot.quantity_remaining < b.quantity) throw E.validation(`Lô #${lot.id} chỉ còn ${lot.quantity_remaining} ${ing.usage_unit}`, { fields: { quantity: 'Vượt số lượng còn trong lô' }, remaining: lot.quantity_remaining });
      } else {
        const onHand = stockSnapshot().get(ing.id)?.on_hand ?? 0;
        if (onHand < b.quantity) throw E.validation(`Tồn sổ sách chỉ còn ${onHand} ${ing.usage_unit}`, { fields: { quantity: 'Vượt tồn sổ sách' }, on_hand: onHand });
      }
      description = `${b.quantity} ${ing.usage_unit} ${ing.name}${b.lot_id ? ` (lô #${b.lot_id})` : ''}`;
      parts.push({ ing: ing.id, qty: b.quantity, lotId: b.lot_id });
      extra = { ingredient_id: ing.id, lot_id: b.lot_id ?? null };
    }
    const consumed = parts.map((p) => ({ ...p, c: consume(p.ing, p.qty, { lotId: p.lotId }) }));
    cost = Math.round(consumed.reduce((s, p) => s + p.c.cost, 0));
    const deducts = !!reason.deducts_salary;
    const bdate = today();
    const wid = insert('waste', {
      target_type: b.target_type, description, ...extra, quantity: b.quantity, reason_id: reason.id, reason: reason.label,
      deducts_salary: deducts, cost, salary_deduction: deducts ? cost : null, note: b.note ?? null,
      reported_by: req.auth.userId, business_date: bdate, created_at: nowIso(),
    });
    for (const p of consumed) {
      touched.push(p.ing);
      logTx({ type: 'waste', ingredientId: p.ing, change: -p.c.consumed, cost: p.c.cost, wasteId: wid, lotIds: p.c.lotIds, reason: `${reason.label}: ${description}`, by: req.auth.userId });
      if (p.c.shortage > 0) run(`UPDATE ingredients SET needs_recount = 1 WHERE id = ?`, p.ing);
    }
    // Kỳ lương của ngày báo đã chốt ⇒ đưa khoản trừ sang kỳ kế tiếp dưới dạng điều chỉnh
    if (deducts && cost > 0 && isClosed(localMonth())) {
      insert('payroll_adjustments', { user_id: req.auth.userId, month: nextMonth(localMonth()), amount: -cost,
        reason: `Báo hỏng ${bdate}: ${description} (phát sinh sau khi chốt kỳ)`, created_by: null, created_at: nowIso() });
    }
    audit(req.auth.userId, 'inventory.waste', 'waste', wid, `Báo hỏng ${description} – ${reason.label} (${cost}đ)${deducts ? ' – trừ lương' : ''}`, b);
    return wid;
  });
  afterStockChange(touched);
  res.status(201).json(wasteOut(one(`SELECT * FROM waste WHERE id = ?`, id), false));
}));

r.get('/waste', ...ob, h((req, res) => {
  const q = v.parse(v.page.extend(DateRange), req.query);
  const w = new Where().if(q.from, 'business_date >= ?', q.from).if(q.to, 'business_date <= ?', q.to);
  if (!isOwner(req)) w.add('reported_by = ?', req.auth.userId);
  res.json(paginate(`SELECT * FROM waste${w.sql}`, w.params, q, 'created_at DESC, id DESC', (x) => wasteOut(x, isOwner(req))));
}));

// ============================== Stock requests ==============================
const reqOut = (x) => ({
  id: x.id, ingredient_id: x.ingredient_id, ingredient_name: one(`SELECT name FROM ingredients WHERE id = ?`, x.ingredient_id)?.name,
  reason: x.reason, suggested_quantity: x.suggested_quantity, note: x.note, status: x.status, reject_reason: x.reject_reason,
  requested_by: userRef(x.requested_by), created_at: toLocalIso(x.created_at), resolved_by: userRef(x.resolved_by),
  resolved_at: toLocalIso(x.resolved_at), stock_in_id: x.stock_in_id,
});
export const stockRequestOut = reqOut;

r.post('/stock-requests', ...barista, h((req, res) => {
  const b = v.parse(z.object({ ingredient_id: v.id, reason_id: v.id, suggested_quantity: v.qty.optional().nullable(), note: z.string().max(300).optional().nullable() }), req.body);
  const ing = getIng(b.ingredient_id);
  const reason = reasonOf(b.reason_id, 'stock_request');
  const id = insert('stock_requests', {
    ingredient_id: ing.id, reason: reason.label, suggested_quantity: b.suggested_quantity ?? null, note: b.note ?? null,
    status: 'pending', requested_by: req.auth.userId, created_at: nowIso(),
  });
  audit(req.auth.userId, 'inventory.stock_request', 'stock_request', id, `Yêu cầu nhập ${ing.name} – ${reason.label}`);
  const out = reqOut(one(`SELECT * FROM stock_requests WHERE id = ?`, id));
  emit('stock_request.created', out, ['owner']);
  res.status(201).json(out);
}));

r.get('/stock-requests', ...ob, h((req, res) => {
  const q = v.parse(v.page.extend({ status: z.enum(['pending', 'fulfilled', 'rejected']).optional() }), req.query);
  const w = new Where().if(q.status, 'status = ?', q.status);
  if (!isOwner(req)) w.add('requested_by = ?', req.auth.userId);
  res.json(paginate(`SELECT * FROM stock_requests${w.sql}`, w.params, q, 'created_at DESC, id DESC', reqOut));
}));

function resolveRequest(req, id, set, summary) {
  const x = one(`SELECT * FROM stock_requests WHERE id = ?`, id);
  if (!x) throw E.notFound('Yêu cầu nhập hàng');
  const n = run(`UPDATE stock_requests SET status = ?, reject_reason = ?, stock_in_id = ?, resolved_by = ?, resolved_at = ?
                  WHERE id = ? AND status = 'pending'`, set.status, set.reject_reason ?? null, set.stock_in_id ?? null, req.auth.userId, nowIso(), id).changes;
  if (!n) throw E.state(x.status, 'Yêu cầu đã được xử lý');
  audit(req.auth.userId, `inventory.stock_request_${set.status}`, 'stock_request', id, summary);
  const out = reqOut(one(`SELECT * FROM stock_requests WHERE id = ?`, id));
  emit('stock_request.updated', out, ['owner', `user:${x.requested_by}`]);
  return out;
}

r.post('/stock-requests/:id/fulfill', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const b = v.parse(z.object({ stock_in_id: v.id.optional().nullable() }), req.body ?? {});
  if (b.stock_in_id && !one(`SELECT 1 FROM stock_ins WHERE id = ?`, b.stock_in_id)) throw E.validation('Lần nhập kho không tồn tại');
  res.json(resolveRequest(req, id, { status: 'fulfilled', stock_in_id: b.stock_in_id }, `Đánh dấu đã nhập yêu cầu #${id}`));
}));

r.post('/stock-requests/:id/reject', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const b = v.parse(z.object({ reason_id: v.id }), req.body);
  const reason = reasonOf(b.reason_id, 'request_reject');
  res.json(resolveRequest(req, id, { status: 'rejected', reject_reason: reason.label }, `Từ chối yêu cầu nhập #${id} – ${reason.label}`));
}));

export default r;
