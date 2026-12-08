import { all, one } from '../db/index.js';
import { toLocalIso } from '../lib/time.js';
import { userRef } from './users.js';
import {
  cupRecipe, ingredientName, missingFor, sizeRecipe, stockSnapshot, toppingRecipe,
} from './inventory.js';

const manualState = (row) => (row.manual_sold_out
  ? { type: 'manual', reason: row.manual_so_reason, set_by: userRef(row.manual_so_by), set_at: toLocalIso(row.manual_so_at) }
  : null);

const NONE = { type: 'none', reason: null, set_by: null, set_at: null };

export const sizesOf = (menuItemId, { activeOnly = false } = {}) => all(
  `SELECT * FROM menu_item_sizes WHERE menu_item_id = ? ${activeOnly ? 'AND is_active = 1' : ''} ORDER BY sort_order, id`, menuItemId);

export function menuItemOut(row) {
  return {
    id: row.id, name: row.name, category_id: row.category_id, image_url: row.image_url ?? null,
    status: row.status, manual_sold_out: manualState(row) ?? NONE,
    sizes: sizesOf(row.id).map((s) => ({
      size_code: s.size_code, price: s.price, is_active: !!s.is_active,
      recipe: sizeRecipe(s.id),
    })),
  };
}

export function toppingOut(row) {
  return {
    id: row.id, name: row.name, price: row.price, status: row.status,
    recipe: toppingRecipe(row.id), manual_sold_out: manualState(row) ?? NONE,
  };
}

/** Trạng thái Sold out hiện tại của một món (thủ công ưu tiên, sau đó tự động) */
export function itemAvailability(row, snap = stockSnapshot()) {
  const manual = manualState(row);
  const sizes = sizesOf(row.id, { activeOnly: true }).map((s) => {
    const miss = missingFor(cupRecipe(s.id), snap);
    return { size_code: s.size_code, price: s.price, available: !manual && miss.length === 0, miss };
  });
  const anySize = sizes.some((s) => s.miss.length === 0);
  const missingIds = anySize ? [] : [...new Set(sizes.flatMap((s) => s.miss))];
  const missingNames = missingIds.map(ingredientName);
  const sold_out = manual
    ?? (sizes.length && !anySize ? { type: 'auto', reason: 'Thiếu: ' + missingNames.join(', '), set_by: null, set_at: null }
      : !sizes.length ? { type: 'auto', reason: 'Chưa có size đang bán', set_by: null, set_at: null } : NONE);
  return {
    sizes: sizes.map(({ miss, ...s }) => s),
    available: !manual && anySize,
    sold_out,
    missing_ingredients: missingNames,
  };
}

export function toppingAvailability(row, snap = stockSnapshot()) {
  const manual = manualState(row);
  const recipe = new Map(toppingRecipe(row.id).map((r) => [r.ingredient_id, r.quantity]));
  const miss = missingFor(recipe, snap);
  const sold_out = manual ?? (miss.length
    ? { type: 'auto', reason: 'Thiếu: ' + miss.map(ingredientName).join(', '), set_by: null, set_at: null } : NONE);
  return { available: !manual && miss.length === 0, sold_out };
}

/** Menu cho màn tạo order */
export function posMenu() {
  const snap = stockSnapshot();
  const cats = all(`SELECT * FROM categories WHERE status = 'active' ORDER BY sort_order, id`);
  const categories = cats.map((c) => ({
    id: c.id, name: c.name,
    items: all(`SELECT * FROM menu_items WHERE category_id = ? AND status = 'active' ORDER BY id`, c.id).map((m) => {
      const a = itemAvailability(m, snap);
      return {
        id: m.id, name: m.name, image_url: m.image_url ?? null,
        ...a,
        sizes: sizesOf(m.id, { activeOnly: true }).map((s) => ({
          size_code: s.size_code, price: s.price, recipe: sizeRecipe(s.id),
        })),
      };
    }),
  }));
  const toppings = all(`SELECT * FROM toppings WHERE status = 'active' ORDER BY id`).map((t) => ({
    id: t.id, name: t.name, price: t.price, recipe: toppingRecipe(t.id), ...toppingAvailability(t, snap),
  }));
  const options = all(`SELECT * FROM option_groups ORDER BY code DESC`).map((o) => ({ code: o.code, values: JSON.parse(o.values_json) }));
  return { categories, toppings, options };
}

export const getMenuItem = (id) => one(`SELECT * FROM menu_items WHERE id = ?`, id);
export const getTopping = (id) => one(`SELECT * FROM toppings WHERE id = ?`, id);
