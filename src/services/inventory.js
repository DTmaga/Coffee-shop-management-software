import { all, insert, one, run } from '../db/index.js';
import { emit } from '../lib/events.js';
import { addDays, nowIso, toLocalIso, today } from '../lib/time.js';

// ---------------------------------------------------------------------------
// Tồn kho: on_hand = tổng lô còn hạn; reserved = định mức của order đang mở
// (unpaid / paid / making); available = on_hand − reserved.
// ---------------------------------------------------------------------------
export const OPEN_STATUSES = ['unpaid', 'paid', 'making'];

const notExpired = `(l.expiry_date IS NULL OR l.expiry_date >= ?)`;

export function onHandMap() {
  const m = new Map();
  for (const r of all(`SELECT l.ingredient_id AS id, SUM(l.quantity_remaining) AS q FROM lots l
                        WHERE l.quantity_remaining > 0 AND ${notExpired} GROUP BY l.ingredient_id`, today())) {
    m.set(r.id, r.q);
  }
  return m;
}

export function reservedMap() {
  const m = new Map();
  for (const r of all(`SELECT oii.ingredient_id AS id, SUM(oii.quantity * oi.quantity) AS q
                         FROM order_item_ingredients oii
                         JOIN order_items oi ON oi.id = oii.order_item_id
                         JOIN orders o ON o.id = oi.order_id
                        WHERE o.status IN ('unpaid','paid','making')
                        GROUP BY oii.ingredient_id`)) {
    m.set(r.id, r.q);
  }
  return m;
}

/** Ảnh chụp tồn: Map ingredient_id → {on_hand, reserved, available} */
export function stockSnapshot() {
  const oh = onHandMap(); const rs = reservedMap();
  const snap = new Map();
  for (const { id } of all(`SELECT id FROM ingredients`)) {
    const on_hand = oh.get(id) ?? 0; const reserved = rs.get(id) ?? 0;
    snap.set(id, { on_hand, reserved, available: Math.max(0, on_hand - reserved) });
  }
  return snap;
}

export const lastUnitCost = (ingredientId) =>
  one(`SELECT unit_cost FROM lots WHERE ingredient_id = ? ORDER BY received_at DESC, id DESC LIMIT 1`, ingredientId)?.unit_cost ?? null;

export function stockLevel(onHand, threshold) {
  if (threshold > 0 && onHand <= threshold / 2) return 'critical';
  if (onHand <= threshold) return 'low';
  return 'ok';
}

export function ingredientOut(row, snap, { owner }) {
  const s = snap.get(row.id) ?? { on_hand: 0, reserved: 0, available: 0 };
  const out = {
    id: row.id, name: row.name, usage_unit: row.usage_unit, purchase_unit: row.purchase_unit,
    conversion_factor: row.conversion_factor, low_stock_threshold: row.low_stock_threshold,
    on_hand: s.on_hand, reserved: s.reserved, available: s.available,
    stock_level: stockLevel(s.on_hand, row.low_stock_threshold),
    needs_recount: !!row.needs_recount, status: row.status,
  };
  if (owner) out.last_unit_cost = lastUnitCost(row.id);
  return out;
}

export const lotOut = (l) => ({
  id: l.id, ingredient_id: l.ingredient_id, received_at: toLocalIso(l.received_at),
  quantity_received: l.quantity_received, quantity_remaining: l.quantity_remaining,
  unit_cost: l.unit_cost, expiry_date: l.expiry_date, source: l.source,
  stock_in_id: l.stock_in_id, is_expired: !!(l.expiry_date && l.expiry_date < today()),
});

// ---------------------------------------------------------------------------
// Xuất kho FEFO: hạn gần nhất trước, cùng hạn (hoặc không hạn) thì nhập trước.
// Lô hết hạn không được xuất (trừ khi chỉ định lot_id khi báo hỏng).
// Giá vốn lượt xuất = số lượng đã xuất × đơn giá CAO NHẤT trong các lô bị chạm;
// phần thiếu so với sổ sách tính theo đơn giá lô gần nhất.
// ---------------------------------------------------------------------------
export function consume(ingredientId, quantity, { lotId } = {}) {
  let need = quantity;
  const touched = [];
  const lots = lotId
    ? all(`SELECT * FROM lots WHERE id = ? AND ingredient_id = ? AND quantity_remaining > 0`, lotId, ingredientId)
    : all(`SELECT * FROM lots l WHERE l.ingredient_id = ? AND l.quantity_remaining > 0 AND ${notExpired}
            ORDER BY (l.expiry_date IS NULL), l.expiry_date, l.received_at, l.id`, ingredientId, today());
  for (const lot of lots) {
    if (need <= 0) break;
    const take = Math.min(need, lot.quantity_remaining);
    run(`UPDATE lots SET quantity_remaining = quantity_remaining - ? WHERE id = ?`, take, lot.id);
    touched.push(lot); need -= take;
  }
  const consumed = quantity - need;
  const maxCost = touched.reduce((m, l) => Math.max(m, l.unit_cost), 0);
  const shortage = need;
  const cost = consumed * maxCost + (shortage > 0 ? shortage * (lastUnitCost(ingredientId) ?? 0) : 0);
  return { consumed, shortage, cost, lotIds: touched.map((l) => l.id) };
}

export function logTx({ type, ingredientId, change, cost, orderId, wasteId, stockInId, lotIds, reason, by }) {
  return insert('inventory_transactions', {
    type, ingredient_id: ingredientId, quantity_change: change,
    total_cost: cost == null ? null : Math.round(cost), order_id: orderId ?? null, waste_id: wasteId ?? null,
    stock_in_id: stockInId ?? null, lot_ids: JSON.stringify(lotIds ?? []), reason: reason ?? null,
    performed_by: by ?? null, created_at: nowIso(),
  });
}

/** Tạo lô mới */
export function createLot({ ingredientId, quantity, unitCost, expiryDate, source, stockInId }) {
  return insert('lots', {
    ingredient_id: ingredientId, received_at: nowIso(), quantity_received: quantity,
    quantity_remaining: quantity, unit_cost: unitCost, expiry_date: expiryDate ?? null,
    source, stock_in_id: stockInId ?? null,
  });
}

// ---------------------------------------------------------------------------
// Recipe
// ---------------------------------------------------------------------------
export const sizeRecipe = (sizeId) =>
  all(`SELECT r.ingredient_id, r.quantity, i.name AS ingredient_name FROM size_recipes r
        JOIN ingredients i ON i.id = r.ingredient_id WHERE r.size_id = ? ORDER BY i.name`, sizeId);
export const toppingRecipe = (toppingId) =>
  all(`SELECT r.ingredient_id, r.quantity, i.name AS ingredient_name FROM topping_recipes r
        JOIN ingredients i ON i.id = r.ingredient_id WHERE r.topping_id = ? ORDER BY i.name`, toppingId);

/** Định mức 1 ly = recipe size + recipe từng topping. Map ingredient_id → qty */
export function cupRecipe(sizeId, toppingIds = []) {
  const m = new Map();
  for (const r of sizeRecipe(sizeId)) m.set(r.ingredient_id, (m.get(r.ingredient_id) ?? 0) + r.quantity);
  for (const t of toppingIds) for (const r of toppingRecipe(t)) m.set(r.ingredient_id, (m.get(r.ingredient_id) ?? 0) + r.quantity);
  for (const [k, v] of m) if (v <= 0) m.delete(k);
  return m;
}

/** Nguyên liệu thiếu để làm `cups` ly theo recipe, dựa trên snapshot available */
export function missingFor(recipe, snap, cups = 1) {
  const miss = [];
  for (const [ing, q] of recipe) if ((snap.get(ing)?.available ?? 0) < q * cups) miss.push(ing);
  return miss;
}

export const ingredientName = (id) => one(`SELECT name FROM ingredients WHERE id = ?`, id)?.name ?? `#${id}`;

// ---------------------------------------------------------------------------
// Cảnh báo
// ---------------------------------------------------------------------------
export function inventoryAlerts({ owner }) {
  const snap = stockSnapshot();
  const rows = all(`SELECT * FROM ingredients WHERE status = 'active' ORDER BY name`);
  const out = rows.map((r) => ingredientOut(r, snap, { owner }));
  const res = { low_stock: out.filter((i) => i.stock_level !== 'ok') };
  if (owner) {
    res.needs_recount = out.filter((i) => i.needs_recount);
    const { expiry_warning_days } = getSetting('general');
    const limit = addDays(today(), expiry_warning_days);
    res.expiring_lots = all(
      `SELECT l.*, i.name AS ingredient_name FROM lots l JOIN ingredients i ON i.id = l.ingredient_id
        WHERE l.quantity_remaining > 0 AND l.expiry_date IS NOT NULL AND l.expiry_date <= ? AND i.status = 'active'
        ORDER BY l.expiry_date`, limit,
    ).map((l) => ({
      lot: lotOut(l), ingredient_name: l.ingredient_name,
      days_left: Math.round((Date.parse(l.expiry_date) - Date.parse(today())) / 86400000),
    }));
  }
  return res;
}

/** Sau khi tồn thay đổi: phát stock.alert cho ingredient chạm ngưỡng + báo menu đổi trạng thái */
export function afterStockChange(ingredientIds = []) {
  if (ingredientIds.length) {
    const snap = stockSnapshot();
    const ids = [...new Set(ingredientIds)];
    const rows = all(`SELECT * FROM ingredients WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids);
    const low = rows.map((r) => ingredientOut(r, snap, { owner: false })).filter((i) => i.stock_level !== 'ok' || i.needs_recount);
    if (low.length) {
      emit('stock.alert', {
        ingredients: low.map((i) => ({ id: i.id, name: i.name, on_hand: i.on_hand, stock_level: i.stock_level, needs_recount: i.needs_recount })),
      }, ['owner', 'barista']);
    }
  }
  emit('menu.availability_changed', { at: toLocalIso(nowIso()) }, ['owner', 'staff', 'barista']);
}

// settings (đặt ở đây để tránh vòng import)
export function getSetting(key) {
  const r = one(`SELECT value FROM settings WHERE key = ?`, key);
  return r ? JSON.parse(r.value) : null;
}
