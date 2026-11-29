import { all, insert, one, run, tx } from '../db/index.js';
import { audit } from '../lib/audit.js';
import { E } from '../lib/errors.js';
import { emit } from '../lib/events.js';
import { localDate, now, nowIso, toLocalIso, today } from '../lib/time.js';
import {
  afterStockChange, consume, cupRecipe, getSetting, ingredientName, logTx, stockSnapshot,
} from './inventory.js';
import { userRef } from './users.js';

// ---------------------------------------------------------------------------
// Serialize
// ---------------------------------------------------------------------------
export function orderOut(o, { owner = false } = {}) {
  const items = all(`SELECT * FROM order_items WHERE order_id = ? ORDER BY id`, o.id).map((it) => {
    const out = {
      id: it.id, menu_item_id: it.menu_item_id, item_name: it.item_name, size_code: it.size_code,
      toppings: all(`SELECT topping_id, name, price FROM order_item_toppings WHERE order_item_id = ?`, it.id),
      sugar: it.sugar, ice: it.ice, note: it.note, quantity: it.quantity,
      unit_price: it.unit_price, line_total: it.line_total,
    };
    if (owner) out.unit_cost = it.unit_cost;
    return out;
  });
  const out = {
    id: o.id, order_number: String(o.order_seq).padStart(3, '0'), status: o.status,
    customer_name: o.customer_name, payment_method: o.payment_method, total_amount: o.total_amount,
    items, business_date: o.business_date,
    created_at: toLocalIso(o.created_at), created_by: userRef(o.created_by),
    paid_at: toLocalIso(o.paid_at), paid_by: userRef(o.paid_by),
    started_at: toLocalIso(o.started_at), started_by: userRef(o.started_by),
    ready_at: toLocalIso(o.ready_at), ready_by: userRef(o.ready_by),
    delivered_at: toLocalIso(o.delivered_at), delivered_by: userRef(o.delivered_by),
    cancelled_at: toLocalIso(o.cancelled_at), cancelled_by: userRef(o.cancelled_by),
    cancel_reason: o.cancel_reason, auto_cancelled: !!o.auto_cancelled,
    refund_required: !!o.refund_required, refund_amount: o.refund_amount,
  };
  if (owner) out.total_cost = o.total_cost;
  return out;
}

export const getOrder = (id) => {
  const o = one(`SELECT * FROM orders WHERE id = ?`, id);
  if (!o) throw E.notFound('Order');
  return o;
};

// ---------------------------------------------------------------------------
// Dựng dòng order + kiểm Sold out / tồn khả dụng (đã trừ giữ chỗ)
// ---------------------------------------------------------------------------
function buildLines(items) {
  const opt = Object.fromEntries(all(`SELECT * FROM option_groups`).map((g) => [g.code, JSON.parse(g.values_json)]));
  const soldOut = [];
  const lines = items.map((inp, index) => {
    const mi = one(`SELECT * FROM menu_items WHERE id = ?`, inp.menu_item_id);
    if (!mi || mi.status !== 'active') throw E.validation(`Món #${inp.menu_item_id} không tồn tại hoặc đã ẩn`, { index });
    const size = one(`SELECT * FROM menu_item_sizes WHERE menu_item_id = ? AND size_code = ? AND is_active = 1`, mi.id, inp.size_code);
    if (!size) throw E.validation(`Món "${mi.name}" không có size ${inp.size_code}`, { index });
    const topIds = [...new Set(inp.topping_ids ?? [])];
    const tops = topIds.map((tid) => {
      const t = one(`SELECT * FROM toppings WHERE id = ?`, tid);
      if (!t || t.status !== 'active') throw E.validation(`Topping #${tid} không tồn tại hoặc đã ẩn`, { index });
      return t;
    });
    for (const k of ['sugar', 'ice']) {
      if (inp[k] != null && opt[k] && !opt[k].includes(inp[k])) {
        throw E.validation(`Giá trị ${k} "${inp[k]}" không có trong nhóm tùy chọn`, { index, allowed: opt[k] });
      }
    }
    const reasons = [];
    if (mi.manual_sold_out) reasons.push(`Sold out thủ công: ${mi.manual_so_reason ?? ''}`.trim());
    for (const t of tops) if (t.manual_sold_out) reasons.push(`Topping "${t.name}" Sold out thủ công`);
    if (reasons.length) soldOut.push({ index, menu_item_id: mi.id, name: mi.name, size_code: size.size_code, reason: reasons.join('; ') });
    const unitPrice = size.price + tops.reduce((s, t) => s + t.price, 0);
    return {
      mi, size, tops, recipe: cupRecipe(size.id, topIds), quantity: inp.quantity, unitPrice,
      sugar: inp.sugar ?? null, ice: inp.ice ?? null, note: inp.note?.trim() || null, index,
    };
  });
  if (soldOut.length) throw E.conflict('ITEM_SOLD_OUT', 'Có món đang Sold out', { items: soldOut });

  // Kiểm tồn khả dụng (tồn − giữ chỗ của các order đang mở khác)
  const snap = stockSnapshot();
  const autoSold = [];
  for (const l of lines) {
    const miss = [...l.recipe].filter(([ing, q]) => (snap.get(ing)?.available ?? 0) < q);
    if (miss.length) {
      autoSold.push({
        index: l.index, menu_item_id: l.mi.id, name: l.mi.name, size_code: l.size.size_code,
        reason: 'Thiếu: ' + miss.map(([ing]) => ingredientName(ing)).join(', '),
      });
    }
  }
  if (autoSold.length) throw E.conflict('ITEM_SOLD_OUT', 'Có món đang Sold out (không đủ nguyên liệu)', { items: autoSold });
  const need = new Map();
  for (const l of lines) for (const [ing, q] of l.recipe) need.set(ing, (need.get(ing) ?? 0) + q * l.quantity);
  const short = [...need].filter(([ing, q]) => (snap.get(ing)?.available ?? 0) < q)
    .map(([ing, q]) => ({ ingredient_id: ing, name: ingredientName(ing), required: q, available: snap.get(ing)?.available ?? 0 }));
  if (short.length) throw E.conflict('INSUFFICIENT_STOCK', 'Không đủ nguyên liệu cho số lượng đã chọn', { ingredients: short });
  return lines;
}

function insertLines(orderId, lines) {
  let total = 0;
  for (const l of lines) {
    const lineTotal = l.unitPrice * l.quantity;
    total += lineTotal;
    const itemId = insert('order_items', {
      order_id: orderId, menu_item_id: l.mi.id, size_id: l.size.id, item_name: l.mi.name,
      size_code: l.size.size_code, sugar: l.sugar, ice: l.ice, note: l.note, quantity: l.quantity,
      unit_price: l.unitPrice, line_total: lineTotal,
    });
    for (const t of l.tops) insert('order_item_toppings', { order_item_id: itemId, topping_id: t.id, name: t.name, price: t.price });
    for (const [ing, q] of l.recipe) insert('order_item_ingredients', { order_item_id: itemId, ingredient_id: ing, quantity: q });
  }
  return total;
}

function deleteLines(orderId) {
  const ids = all(`SELECT id FROM order_items WHERE order_id = ?`, orderId).map((r) => r.id);
  for (const id of ids) {
    run(`DELETE FROM order_item_toppings WHERE order_item_id = ?`, id);
    run(`DELETE FROM order_item_ingredients WHERE order_item_id = ?`, id);
  }
  run(`DELETE FROM order_items WHERE order_id = ?`, orderId);
}

const ALL_VIEWERS = ['owner', 'staff', 'barista'];
const notify = (event, o) => emit(event, { id: o.id, order_number: String(o.order_seq).padStart(3, '0'), status: o.status },
  event === 'order.created' ? ['owner', 'staff'] : ALL_VIEWERS);

// ---------------------------------------------------------------------------
// Nghiệp vụ
// ---------------------------------------------------------------------------
export function createOrder(userId, body, idemKey) {
  const o = tx(() => {
    if (idemKey) {
      const prev = one(`SELECT order_id FROM idempotency_keys WHERE user_id = ? AND key = ? AND created_at > ?`,
        userId, idemKey, new Date(now().getTime() - 86400000).toISOString());
      if (prev) return { replay: true, order: getOrder(prev.order_id) };
    }
    const lines = buildLines(body.items);
    const date = today();
    const seq = (one(`SELECT MAX(order_seq) AS m FROM orders WHERE order_date = ?`, date).m ?? 0) + 1;
    const id = insert('orders', {
      order_date: date, order_seq: seq, status: 'unpaid', customer_name: body.customer_name?.trim() || null,
      payment_method: 'QR', total_amount: 0, created_at: nowIso(), created_by: userId,
    });
    const total = insertLines(id, lines);
    run(`UPDATE orders SET total_amount = ? WHERE id = ?`, total, id);
    if (idemKey) run(`INSERT OR REPLACE INTO idempotency_keys (user_id, key, order_id, created_at) VALUES (?,?,?,?)`, userId, idemKey, id, nowIso());
    audit(userId, 'order.create', 'order', id, `Tạo order #${String(seq).padStart(3, '0')} (${total}đ)`, { total });
    return { replay: false, order: getOrder(id) };
  });
  if (!o.replay) { notify('order.created', o.order); afterStockChange(); }
  return o;
}

export function updateOrder(userId, id, body) {
  const o = tx(() => {
    const cur = getOrder(id);
    if (cur.status !== 'unpaid') throw E.state(cur.status, 'Chỉ sửa được order Chưa thanh toán');
    deleteLines(id); // nhả giữ chỗ cũ trước khi kiểm lại
    const lines = buildLines(body.items);
    const total = insertLines(id, lines);
    run(`UPDATE orders SET total_amount = ?, customer_name = ? WHERE id = ?`, total, body.customer_name?.trim() || null, id);
    audit(userId, 'order.update', 'order', id, `Sửa order #${String(cur.order_seq).padStart(3, '0')}: ${cur.total_amount}đ → ${total}đ`,
      { old_total: cur.total_amount, new_total: total });
    return getOrder(id);
  });
  notify('order.updated', o); afterStockChange();
  return o;
}

/** Chuyển trạng thái nguyên tử: UPDATE ... WHERE status = from */
function transition(id, from, to, set) {
  const cols = Object.keys(set);
  const r = run(`UPDATE orders SET status = ?, ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND status IN (${from.map(() => '?').join(',')})`,
    to, ...cols.map((c) => set[c]), id, ...from);
  if (r.changes === 0) {
    const cur = getOrder(id);
    throw E.state(cur.status);
  }
}

export function confirmPayment(userId, id) {
  const o = tx(() => {
    transition(id, ['unpaid'], 'paid', { paid_at: nowIso(), paid_by: userId });
    const cur = getOrder(id);
    audit(userId, 'order.payment_confirmed', 'order', id, `Xác nhận thanh toán QR order #${String(cur.order_seq).padStart(3, '0')} (${cur.total_amount}đ)`, { amount: cur.total_amount });
    return cur;
  });
  notify('order.updated', o);
  return o;
}

export function startOrder(userId, id) {
  const o = tx(() => {
    transition(id, ['paid'], 'making', { started_at: nowIso(), started_by: userId });
    return getOrder(id);
  });
  notify('order.updated', o);
  return o;
}

/** Sẵn sàng: trừ kho FEFO, chụp giá vốn, ghi nhận doanh thu vào business_date */
export function readyOrder(userId, id) {
  const warnings = [];
  const touchedIngredients = [];
  const o = tx(() => {
    const at = nowIso();
    transition(id, ['making'], 'ready', { ready_at: at, ready_by: userId, business_date: localDate(at) });
    const cur = getOrder(id);
    let orderCost = 0;
    for (const it of all(`SELECT * FROM order_items WHERE order_id = ?`, id)) {
      let lineCost = 0;
      for (const r of all(`SELECT * FROM order_item_ingredients WHERE order_item_id = ?`, it.id)) {
        const need = r.quantity * it.quantity;
        const c = consume(r.ingredient_id, need);
        lineCost += c.cost;
        touchedIngredients.push(r.ingredient_id);
        logTx({ type: 'sale', ingredientId: r.ingredient_id, change: -c.consumed, cost: c.cost, orderId: id,
          lotIds: c.lotIds, reason: `Order #${String(cur.order_seq).padStart(3, '0')}: ${it.quantity} × ${it.item_name} ${it.size_code}`, by: userId });
        if (c.shortage > 0) {
          run(`UPDATE ingredients SET needs_recount = 1 WHERE id = ?`, r.ingredient_id);
          const name = ingredientName(r.ingredient_id);
          warnings.push(`${name}: thiếu ${c.shortage} so với sổ sách, đã trừ về 0 – cần kiểm kê`);
          audit(userId, 'inventory.shortage', 'ingredient', r.ingredient_id, `Thiếu ${c.shortage} ${name} khi hoàn tất order #${String(cur.order_seq).padStart(3, '0')}`, { order_id: id, shortage: c.shortage });
        }
      }
      lineCost = Math.round(lineCost);
      orderCost += lineCost;
      run(`UPDATE order_items SET line_cost = ?, unit_cost = ? WHERE id = ?`, lineCost, Math.round(lineCost / it.quantity), it.id);
    }
    run(`UPDATE orders SET total_cost = ? WHERE id = ?`, orderCost, id);
    return getOrder(id);
  });
  notify('order.updated', o);
  afterStockChange(touchedIngredients);
  return { order: o, warnings };
}

export function deliverOrder(userId, id) {
  const o = tx(() => {
    transition(id, ['ready'], 'done', { delivered_at: nowIso(), delivered_by: userId });
    const cur = getOrder(id);
    audit(userId, 'order.deliver', 'order', id, `Giao order #${String(cur.order_seq).padStart(3, '0')}${cur.customer_name ? ' cho ' + cur.customer_name : ''}`);
    return cur;
  });
  notify('order.updated', o);
  return o;
}

export function cancelOrder(userId, id, reasonId) {
  const o = tx(() => {
    const reason = one(`SELECT * FROM reasons WHERE id = ? AND type = 'cancel' AND is_active = 1`, reasonId);
    if (!reason) throw E.validation('Lý do hủy không hợp lệ', { fields: { reason_id: 'Phải là lý do loại cancel đang dùng' } });
    const cur = getOrder(id);
    const wasPaid = cur.status === 'paid';
    transition(id, ['unpaid', 'paid'], 'cancelled', {
      cancelled_at: nowIso(), cancelled_by: userId, cancel_reason: reason.label,
      refund_required: wasPaid ? 1 : 0, refund_amount: wasPaid ? cur.total_amount : null,
    });
    audit(userId, wasPaid ? 'order.cancel_refund' : 'order.cancel', 'order', id,
      `Hủy order #${String(cur.order_seq).padStart(3, '0')} – ${reason.label}${wasPaid ? ` – hoàn ${cur.total_amount}đ (QR thủ công)` : ''}`,
      { reason: reason.label, refund_amount: wasPaid ? cur.total_amount : 0 });
    return getOrder(id);
  });
  notify('order.updated', o); afterStockChange();
  return o;
}

/** Tự hủy order Chưa thanh toán quá hạn (chạy định kỳ). Trả số order đã hủy. */
export function autoCancelExpired() {
  const { unpaid_order_timeout_minutes: mins } = getSetting('general');
  const limit = new Date(now().getTime() - mins * 60000).toISOString();
  const expired = all(`SELECT * FROM orders WHERE status = 'unpaid' AND created_at <= ?`, limit);
  const done = [];
  for (const cur of expired) {
    const ok = tx(() => {
      const r = run(`UPDATE orders SET status = 'cancelled', cancelled_at = ?, cancelled_by = NULL, auto_cancelled = 1,
                     cancel_reason = ? WHERE id = ? AND status = 'unpaid'`, nowIso(), `Quá ${mins} phút chưa thanh toán (hệ thống tự hủy)`, cur.id);
      if (r.changes) audit(null, 'order.auto_cancel', 'order', cur.id, `Hệ thống tự hủy order #${String(cur.order_seq).padStart(3, '0')} (quá hạn thanh toán)`);
      return r.changes > 0;
    });
    if (ok) done.push(getOrder(cur.id));
  }
  for (const o of done) notify('order.updated', o);
  if (done.length) afterStockChange();
  return done.length;
}
