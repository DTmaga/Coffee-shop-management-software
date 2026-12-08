import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { all, insert, one, run, tx, update } from '../db/index.js';
import { config } from '../config.js';
import { audit } from '../lib/audit.js';
import { allow, authenticate } from '../lib/auth.js';
import { E } from '../lib/errors.js';
import { h, paginate, Where } from '../lib/http.js';
import { nowIso } from '../lib/time.js';
import * as v from '../lib/validate.js';
import { z } from '../lib/validate.js';
import { afterStockChange } from '../services/inventory.js';
import {
  getMenuItem, getTopping, itemAvailability, menuItemOut, posMenu, toppingAvailability, toppingOut,
} from '../services/menu.js';

const r = Router();
const owner = [authenticate, allow('owner')];
const anyPos = [authenticate, allow('owner', 'staff', 'barista')];

// ---------- schemas ----------
const RecipeLine = z.object({ ingredient_id: v.id, ingredient_name: z.string().optional(), quantity: v.qty });
const Recipe = z.array(RecipeLine).default([]).superRefine((lines, ctx) => {
  const seen = new Set();
  for (const l of lines) {
    if (seen.has(l.ingredient_id)) ctx.addIssue({ code: 'custom', message: `Nguyên liệu #${l.ingredient_id} bị lặp trong recipe` });
    seen.add(l.ingredient_id);
  }
});
const SizeSchema = z.object({ size_code: z.string().trim().min(1).max(10), price: v.money, is_active: z.boolean().optional(), recipe: Recipe });
const Sizes = z.array(SizeSchema).min(1, 'Cần ít nhất 1 size').superRefine((s, ctx) => {
  const codes = s.map((x) => x.size_code);
  if (new Set(codes).size !== codes.length) ctx.addIssue({ code: 'custom', message: 'size_code bị trùng' });
});

function checkIngredients(lines) {
  for (const l of lines) {
    const i = one(`SELECT status FROM ingredients WHERE id = ?`, l.ingredient_id);
    if (!i) throw E.validation(`Nguyên liệu #${l.ingredient_id} không tồn tại`);
    if (i.status !== 'active') throw E.validation(`Nguyên liệu #${l.ingredient_id} đã ẩn`);
  }
}
const checkCategory = (id) => { if (!one(`SELECT 1 FROM categories WHERE id = ?`, id)) throw E.validation(`Danh mục #${id} không tồn tại`); };
const mustItem = (id) => { const m = getMenuItem(id); if (!m) throw E.notFound('Món'); return m; };
const mustTopping = (id) => { const t = getTopping(id); if (!t) throw E.notFound('Topping'); return t; };

/** Thay size + recipe (giữ hàng size cũ để order cũ còn tham chiếu; size bỏ đi ⇒ is_active = 0) */
function replaceSizes(menuItemId, sizes) {
  sizes.forEach((s) => checkIngredients(s.recipe));
  const existing = all(`SELECT * FROM menu_item_sizes WHERE menu_item_id = ?`, menuItemId);
  const keep = new Set(sizes.map((s) => s.size_code));
  for (const ex of existing) if (!keep.has(ex.size_code)) update('menu_item_sizes', ex.id, { is_active: 0 });
  sizes.forEach((s, idx) => {
    const ex = existing.find((e) => e.size_code === s.size_code);
    const sid = ex
      ? (update('menu_item_sizes', ex.id, { price: s.price, is_active: s.is_active ?? true, sort_order: idx }), ex.id)
      : insert('menu_item_sizes', { menu_item_id: menuItemId, size_code: s.size_code, price: s.price, is_active: s.is_active ?? true, sort_order: idx });
    run(`DELETE FROM size_recipes WHERE size_id = ?`, sid);
    for (const l of s.recipe) if (l.quantity > 0) insert('size_recipes', { size_id: sid, ingredient_id: l.ingredient_id, quantity: l.quantity });
  });
}

function setRecipe(toppingId, recipe) {
  checkIngredients(recipe);
  run(`DELETE FROM topping_recipes WHERE topping_id = ?`, toppingId);
  for (const l of recipe) if (l.quantity > 0) insert('topping_recipes', { topping_id: toppingId, ingredient_id: l.ingredient_id, quantity: l.quantity });
}

// ---------- POS menu ----------
r.get('/menu', ...anyPos, h((_req, res) => res.json(posMenu())));

// ---------- Categories ----------
const catOut = (c) => ({ id: c.id, name: c.name, sort_order: c.sort_order, status: c.status });
const CategoryInput = z.object({ name: z.string().trim().min(1).max(60), sort_order: z.number().int().optional(), status: z.enum(['active', 'archived']).optional() });

r.get('/categories', authenticate, h((_req, res) => res.json(all(`SELECT * FROM categories ORDER BY sort_order, id`).map(catOut))));

r.post('/categories', ...owner, h((req, res) => {
  const b = v.parse(CategoryInput, req.body);
  const id = insert('categories', { name: b.name, sort_order: b.sort_order ?? 0, status: b.status ?? 'active' });
  audit(req.auth.userId, 'menu.category_create', 'category', id, `Thêm danh mục "${b.name}"`);
  res.status(201).json(catOut(one(`SELECT * FROM categories WHERE id = ?`, id)));
}));

r.patch('/categories/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const c = one(`SELECT * FROM categories WHERE id = ?`, id);
  if (!c) throw E.notFound('Danh mục');
  const b = v.parse(CategoryInput.partial(), req.body);
  update('categories', id, b);
  audit(req.auth.userId, 'menu.category_update', 'category', id, `Sửa danh mục "${c.name}"`, b);
  afterStockChange();
  res.json(catOut(one(`SELECT * FROM categories WHERE id = ?`, id)));
}));

// ---------- Menu items ----------
r.get('/menu-items', ...owner, h((req, res) => {
  const q = v.parse(v.page.extend({ category_id: v.id.optional(), status: z.enum(['active', 'archived']).optional() }), req.query);
  const w = new Where().if(q.category_id, 'category_id = ?', q.category_id).if(q.status, 'status = ?', q.status);
  res.json(paginate(`SELECT * FROM menu_items${w.sql}`, w.params, q, 'category_id, id', menuItemOut));
}));

r.post('/menu-items', ...owner, h((req, res) => {
  const b = v.parse(z.object({ name: z.string().trim().min(1).max(100), category_id: v.id, sizes: Sizes }), req.body);
  checkCategory(b.category_id);
  const id = tx(() => {
    const id = insert('menu_items', { name: b.name, category_id: b.category_id, status: 'active', created_at: nowIso() });
    replaceSizes(id, b.sizes);
    audit(req.auth.userId, 'menu.item_create', 'menu_item', id, `Thêm món "${b.name}"`, { sizes: b.sizes });
    return id;
  });
  afterStockChange();
  res.status(201).json(menuItemOut(getMenuItem(id)));
}));

r.get('/menu-items/:id', ...owner, h((req, res) => res.json(menuItemOut(mustItem(v.parse(v.id, req.params.id))))));

r.patch('/menu-items/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const m = mustItem(id);
  const b = v.parse(z.object({ name: z.string().trim().min(1).max(100).optional(), category_id: v.id.optional(), status: z.enum(['active', 'archived']).optional() }), req.body);
  if (b.category_id) checkCategory(b.category_id);
  update('menu_items', id, b);
  audit(req.auth.userId, 'menu.item_update', 'menu_item', id, `Sửa món "${m.name}"`, { old: { name: m.name, category_id: m.category_id, status: m.status }, new: b });
  afterStockChange();
  res.json(menuItemOut(getMenuItem(id)));
}));

r.put('/menu-items/:id/sizes', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const m = mustItem(id);
  const b = v.parse(z.object({ sizes: Sizes }), req.body);
  const before = menuItemOut(m).sizes;
  tx(() => {
    replaceSizes(id, b.sizes);
    audit(req.auth.userId, 'menu.price_recipe_change', 'menu_item', id, `Đổi size/giá/recipe món "${m.name}"`, { old: before, new: b.sizes });
  });
  afterStockChange();
  res.json(menuItemOut(getMenuItem(id)));
}));

// ---------- Ảnh món ----------
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
function removeMenuImage(imageUrl) {
  if (!imageUrl) return;
  const filename = path.basename(imageUrl);
  const imagePath = path.join(config.uploadDir, 'menu', filename);
  try { fs.unlinkSync(imagePath); } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

r.post('/menu-items/:id/image', ...owner, (req, res, next) => upload.single('file')(req, res, (err) => {
  if (err) return next(E.validation(err.code === 'LIMIT_FILE_SIZE' ? 'Ảnh tối đa 2 MB' : 'Upload lỗi: ' + err.message));
  next();
}), h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const m = mustItem(id);
  if (!req.file) throw E.validation('Thiếu file ảnh (field "file")');
  const ext = EXT[req.file.mimetype];
  if (!ext) throw E.validation('Chỉ nhận jpg/png/webp');
  const dir = path.join(config.uploadDir, 'menu');
  fs.mkdirSync(dir, { recursive: true });
  const name = `${id}-${Date.now()}.${ext}`;
  fs.writeFileSync(path.join(dir, name), req.file.buffer);
  update('menu_items', id, { image_url: `/uploads/menu/${name}` });
  removeMenuImage(m.image_url);
  audit(req.auth.userId, 'menu.image_upload', 'menu_item', id, `Cập nhật ảnh món "${m.name}"`);
  res.json(menuItemOut(getMenuItem(id)));
}));

r.delete('/menu-items/:id/image', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const m = mustItem(id);
  removeMenuImage(m.image_url);
  update('menu_items', id, { image_url: null });
  audit(req.auth.userId, 'menu.image_delete', 'menu_item', id, `Xóa ảnh món "${m.name}"`);
  res.status(204).end();
}));

// ---------- Sold out thủ công ----------
const ManualSoldOut = z.object({ is_sold_out: z.boolean(), reason_id: v.id.optional().nullable() });

function manualToggle(req, table, row, label) {
  const b = v.parse(ManualSoldOut, req.body);
  if (b.is_sold_out) {
    if (!b.reason_id) throw E.validation('Cần chọn lý do Sold out', { fields: { reason_id: 'Bắt buộc khi is_sold_out=true' } });
    const reason = one(`SELECT * FROM reasons WHERE id = ? AND type = 'sold_out' AND is_active = 1`, b.reason_id);
    if (!reason) throw E.validation('Lý do Sold out không hợp lệ');
    update(table, row.id, { manual_sold_out: 1, manual_so_reason: reason.label, manual_so_by: req.auth.userId, manual_so_at: nowIso() });
    audit(req.auth.userId, 'menu.sold_out_manual', table === 'menu_items' ? 'menu_item' : 'topping', row.id, `Đặt Sold out thủ công ${label} "${row.name}" – ${reason.label}`);
  } else {
    update(table, row.id, { manual_sold_out: 0, manual_so_reason: null, manual_so_by: req.auth.userId, manual_so_at: nowIso() });
    audit(req.auth.userId, 'menu.available_manual', table === 'menu_items' ? 'menu_item' : 'topping', row.id, `Bật lại Available ${label} "${row.name}"`);
  }
  afterStockChange();
}

r.put('/menu-items/:id/manual-sold-out', ...anyPos, h((req, res) => {
  const m = mustItem(v.parse(v.id, req.params.id));
  manualToggle(req, 'menu_items', m, 'món');
  res.json(itemAvailability(getMenuItem(m.id)).sold_out);
}));

// ---------- Toppings ----------
const ToppingInput = z.object({ name: z.string().trim().min(1).max(60), price: v.money, status: z.enum(['active', 'archived']).optional(), recipe: Recipe });

r.get('/toppings', ...owner, h((_req, res) => res.json(all(`SELECT * FROM toppings ORDER BY id`).map(toppingOut))));

r.post('/toppings', ...owner, h((req, res) => {
  const b = v.parse(ToppingInput, req.body);
  const id = tx(() => {
    const id = insert('toppings', { name: b.name, price: b.price, status: b.status ?? 'active' });
    setRecipe(id, b.recipe);
    audit(req.auth.userId, 'menu.topping_create', 'topping', id, `Thêm topping "${b.name}" (${b.price}đ)`, b);
    return id;
  });
  afterStockChange();
  res.status(201).json(toppingOut(getTopping(id)));
}));

r.patch('/toppings/:id', ...owner, h((req, res) => {
  const id = v.parse(v.id, req.params.id);
  const t = mustTopping(id);
  const b = v.parse(ToppingInput.partial(), req.body);
  const before = toppingOut(t);
  tx(() => {
    const { recipe, ...rest } = b;
    update('toppings', id, rest);
    if (recipe) setRecipe(id, recipe);
    audit(req.auth.userId, 'menu.topping_update', 'topping', id, `Sửa topping "${t.name}"`, { old: { price: before.price, recipe: before.recipe, status: before.status }, new: b });
  });
  afterStockChange();
  res.json(toppingOut(getTopping(id)));
}));

r.put('/toppings/:id/manual-sold-out', ...anyPos, h((req, res) => {
  const t = mustTopping(v.parse(v.id, req.params.id));
  manualToggle(req, 'toppings', t, 'topping');
  res.json(toppingAvailability(getTopping(t.id)).sold_out);
}));

export default r;
