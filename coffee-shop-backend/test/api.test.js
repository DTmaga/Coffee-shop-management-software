// Test tích hợp end-to-end: chạy `npm test`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, describe, test } from 'node:test';

process.env.DISABLE_SCHEDULERS = '1';
process.env.FRONTEND_DIR = '';

const { openDb, getDb, run, one } = await import('../src/db/index.js');
const { seed, DEV_DEVICE_TOKEN } = await import('../src/db/seed.js');
const { createApp } = await import('../src/app.js');
const time = await import('../src/lib/time.js');
const { date: dateSchema } = await import('../src/lib/validate.js');
const { autoCancelExpired } = await import('../src/services/orders.js');

// 09:00 sáng 26/11/2026 giờ VN (ca 07:00–15:00 đang diễn ra)
time.setNow('2026-11-26T09:00:00+07:00');
openDb(':memory:');
seed();

const server = createApp().listen(0);
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/api/v1`;
after(() => server.close());

async function call(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const login = async (phone, password, mode = 'work', position) => {
  const r = await call('POST', '/auth/login', { body: { phone, password, mode, ...(position ? { position } : {}) } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.token;
};
const reason = async (token, type, label) => {
  const r = await call('GET', `/reasons?type=${type}`, { token });
  return (label ? r.body.find((x) => x.label === label) : r.body[0]).id;
};
const ingredient = async (token, name) => (await call('GET', '/ingredients', { token })).body.find((i) => i.name === name);
const posItem = (menu, name) => menu.categories.flatMap((c) => c.items).find((i) => i.name === name);

let OWNER = await login('0900000001', 'owner123');
const STAFF = await login('0900000002', 'staff123');
const BARISTA = await login('0900000003', 'barista123');

describe('Phân ca', () => {
  test('Nhiều nhân viên có thể làm chung khung giờ; một nhân viên không thể đăng ký trùng ca', async () => {
    const date = '2026-12-15';
    const lan = await call('POST', '/shifts', { token: OWNER, body: { user_id: 2, position: 'staff', date, start_time: '06:00', end_time: '10:00' } });
    assert.equal(lan.status, 201, JSON.stringify(lan.body));
    const bao = await call('POST', '/shifts', { token: OWNER, body: { user_id: 3, position: 'barista', date, start_time: '06:00', end_time: '10:00' } });
    assert.equal(bao.status, 201, JSON.stringify(bao.body));
    const sameStaff = await call('POST', '/shifts', { token: OWNER, body: { user_id: 2, position: 'staff', date, start_time: '06:00', end_time: '10:00' } });
    assert.equal(sameStaff.status, 409);
    const nextShift = await call('POST', '/shifts', { token: OWNER, body: { user_id: 2, position: 'staff', date, start_time: '10:00', end_time: '14:00' } });
    assert.equal(nextShift.status, 201, JSON.stringify(nextShift.body));
  });
});

describe('Auth & phân quyền', () => {
  test('Ngày lịch không tồn tại bị từ chối', () => {
    assert.equal(dateSchema.safeParse('2026-02-28').success, true);
    assert.equal(dateSchema.safeParse('2026-02-31').success, false);
    assert.equal(dateSchema.safeParse('2024-02-29').success, true);
  });
  test('Owner chỉ dùng chế độ work', async () => {
    const r = await call('POST', '/auth/login', { body: { phone: '0900000001', password: 'owner123', mode: 'personal' } });
    assert.equal(r.status, 422);
  });
  test('Owner đổi mật khẩu mới qua quản lý tài khoản', async () => {
    const changed = await call('POST', '/users/1/set-password', { token: OWNER, body: { new_password: 'ownerNew123' } });
    assert.equal(changed.status, 204);
    const loginNew = await call('POST', '/auth/login', { body: { phone: '0900000001', password: 'ownerNew123', mode: 'work' } });
    assert.equal(loginNew.status, 200);
    OWNER = await login('0900000001', 'ownerNew123');
    const loginOld = await call('POST', '/auth/login', { body: { phone: '0900000001', password: 'owner123', mode: 'work' } });
    assert.equal(loginOld.status, 401);
    await call('POST', '/users/1/set-password', { token: loginNew.body.token, body: { new_password: 'owner123' } });
    OWNER = await login('0900000001', 'owner123');
  });
  test('Tài khoản 2 vai trò phải chọn position hoặc lấy theo ca hôm nay', async () => {
    const r = await call('POST', '/auth/login', { body: { phone: '0900000004', password: 'both1234', mode: 'work' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.session.position, 'staff'); // ca hôm nay của Nam là staff
    const bad = await call('POST', '/auth/login', { body: { phone: '0900000002', password: 'staff123', mode: 'work', position: 'barista' } });
    assert.equal(bad.status, 403);
  });
  test('Sai mật khẩu 5 lần ⇒ khóa tạm (429)', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await call('POST', '/auth/login', { body: { phone: '0900000004', password: 'sai', mode: 'work' } });
      assert.equal(r.status, 401);
    }
    const r = await call('POST', '/auth/login', { body: { phone: '0900000004', password: 'both1234', mode: 'work' } });
    assert.equal(r.status, 429);
    assert.equal(r.body.error.code, 'ACCOUNT_TEMP_LOCKED');
    run(`UPDATE users SET temp_locked_until = NULL WHERE phone = '0900000004'`);
  });
  test('Tài khoản mới bắt buộc đổi mật khẩu', async () => {
    const c = await call('POST', '/users', { token: OWNER, body: { phone: '0911111111', full_name: 'Test NV', roles: ['staff'], initial_pay_rate: { pay_type: 'hourly', amount: 20000, effective_from: '2026-11-01' } } });
    assert.equal(c.status, 201);
    const dup = await call('POST', '/users', { token: OWNER, body: { phone: '0911111111', full_name: 'X', roles: ['staff'] } });
    assert.equal(dup.body.error.code, 'DUPLICATE_PHONE');
    const t = (await call('POST', '/auth/login', { body: { phone: '0911111111', password: c.body.temporary_password, mode: 'work' } })).body;
    assert.equal(c.body.temporary_password, 'staff123');
    assert.equal(c.body.user.current_pay_rate.amount, 20000);
    assert.equal(c.body.user.current_pay_rate.pay_type, 'hourly');
    assert.equal(t.must_change_password, true);
    assert.equal((await call('GET', '/menu', { token: t.token })).body.error.code, 'PASSWORD_CHANGE_REQUIRED');
    assert.equal((await call('POST', '/auth/change-password', { token: t.token, body: { current_password: 'sai-mat-khau', new_password: 'abc123' } })).status, 400);
    assert.equal((await call('POST', '/auth/change-password', { token: t.token, body: { current_password: c.body.temporary_password, new_password: 'abc123' } })).status, 204);
    assert.equal((await call('GET', '/menu', { token: t.token })).status, 200);
    const both = await call('POST', '/users', { token: OWNER, body: { phone: '0911111112', full_name: 'Hai vai trò', roles: ['barista', 'staff'], initial_pay_rate: { pay_type: 'monthly', amount: 8000000, effective_from: '2026-11-01' } } });
    assert.equal(both.status, 201);
    assert.equal(both.body.temporary_password, 'staff123');
    assert.deepEqual(both.body.user.roles.sort(), ['barista', 'staff']);
    const barista = await call('POST', '/users', { token: OWNER, body: { phone: '0911111113', full_name: 'Barista mới', roles: ['barista'], initial_pay_rate: { pay_type: 'monthly', amount: 7500000, effective_from: '2026-11-01' } } });
    assert.equal(barista.body.temporary_password, 'barista123');
    const resetBoth = await call('POST', `/users/${both.body.user.id}/reset-password`, { token: OWNER });
    assert.equal(resetBoth.body.temporary_password, 'staff123');
    const loginResetStaff = await call('POST', '/auth/login', { body: { phone: '0911111112', password: resetBoth.body.temporary_password, mode: 'work', position: 'staff' } });
    assert.equal(loginResetStaff.status, 200);
    assert.equal(loginResetStaff.body.must_change_password, false);
    assert.equal((await call('GET', '/menu', { token: loginResetStaff.body.token })).status, 200);
    const resetBarista = await call('POST', `/users/${barista.body.user.id}/reset-password`, { token: OWNER });
    assert.equal(resetBarista.body.temporary_password, 'barista123');
    const loginResetBarista = await call('POST', '/auth/login', { body: { phone: '0911111113', password: resetBarista.body.temporary_password, mode: 'work', position: 'barista' } });
    assert.equal(loginResetBarista.status, 200);
    assert.equal(loginResetBarista.body.must_change_password, false);
    assert.equal((await call('PATCH', `/users/${c.body.user.id}`, { token: OWNER, body: { phone: '0911111114', full_name: 'Đã sửa', initial_pay_rate: { pay_type: 'hourly', amount: 22000, effective_from: '2026-11-01' } } })).status, 200);
    assert.equal(one(`SELECT phone FROM users WHERE id = ?`, c.body.user.id).phone, '0911111114');
    assert.equal(one(`SELECT amount FROM pay_rates WHERE user_id = ? ORDER BY id DESC LIMIT 1`, c.body.user.id).amount, 22000);
    // khóa ⇒ token mất hiệu lực, đăng nhập bị chặn
    await call('POST', `/users/${c.body.user.id}/lock`, { token: OWNER });
    assert.equal((await call('GET', '/menu', { token: t.token })).status, 401);
    const l = await call('POST', '/auth/login', { body: { phone: '0911111114', password: 'abc123', mode: 'work' } });
    assert.equal(l.body.error.code, 'ACCOUNT_LOCKED');
  });
  test('Quyền theo position: Owner không tạo order, Barista không thấy giá vốn', async () => {
    const r = await call('POST', '/orders', { token: OWNER, body: { items: [{ menu_item_id: 1, size_code: 'M', quantity: 1 }] } });
    assert.equal(r.status, 403);
    const ing = await ingredient(BARISTA, 'Sữa tươi');
    assert.equal(ing.last_unit_cost, undefined);
    assert.equal((await ingredient(OWNER, 'Sữa tươi')).last_unit_cost, 32);
    assert.equal((await call('GET', '/users', { token: STAFF })).status, 403);
  });
  test('POS menu exposes active recipe data to Barista without granting menu management access', async () => {
    const { body, status } = await call('GET', '/menu', { token: BARISTA });
    assert.equal(status, 200);
    const item = posItem(body, 'Cà phê đen');
    assert.ok(item.sizes.some((size) => size.size_code === 'M' && size.recipe.length > 0));
    assert.ok(body.toppings.every((topping) => Array.isArray(topping.recipe)));
    assert.equal((await call('GET', '/menu-items', { token: BARISTA })).status, 403);
    assert.equal((await call('GET', '/toppings', { token: BARISTA })).status, 403);
  });
});

describe('Order, giữ chỗ, Sold out, trừ kho FEFO', () => {
  test('Sold out tự động khi thiếu nguyên liệu và tự Available lại sau nhập hàng', async () => {
    let menu = (await call('GET', '/menu', { token: STAFF })).body;
    const it = posItem(menu, 'Trà sữa ô long dâu'); // syrup dâu chỉ còn 20ml, cần 25ml
    assert.equal(it.available, false);
    assert.equal(it.sold_out.type, 'auto');
    assert.deepEqual(it.missing_ingredients, ['Syrup dâu']);
    const r = await call('POST', '/orders', { token: STAFF, body: { items: [{ menu_item_id: it.id, size_code: 'M', quantity: 1 }] } });
    assert.equal(r.body.error.code, 'ITEM_SOLD_OUT');
    const dau = await ingredient(OWNER, 'Syrup dâu');
    const si = await call('POST', '/stock-in', { token: OWNER, body: { ingredient_id: dau.id, purchase_quantity: 1, purchase_unit_price: 90000, expiry_date: '2027-03-01' } });
    assert.equal(si.status, 201);
    assert.equal(si.body.quantity_usage, 1000);
    menu = (await call('GET', '/menu', { token: STAFF })).body;
    assert.equal(posItem(menu, 'Trà sữa ô long dâu').available, true);
  });

  test('Luồng đầy đủ unpaid → paid → making → ready → done', async () => {
    const before_ = await ingredient(OWNER, 'Sữa tươi');
    const body = { customer_name: 'Anh Tuấn', items: [{ menu_item_id: 4, size_code: 'M', topping_ids: [2], sugar: '50%', ice: '100%', note: 'ít ngọt', quantity: 2 }] };
    const c = await call('POST', '/orders', { token: STAFF, body, headers: { 'Idempotency-Key': 'abc-1' } });
    assert.equal(c.status, 201);
    const o = c.body;
    assert.equal(o.status, 'unpaid');
    assert.equal(o.order_number, '001');
    assert.equal(o.total_amount, (38000 + 10000) * 2);
    assert.equal(o.items[0].unit_cost, undefined); // staff không thấy giá vốn
    // Idempotency: gửi lại cùng key không tạo order mới
    const again = await call('POST', '/orders', { token: STAFF, body, headers: { 'Idempotency-Key': 'abc-1' } });
    assert.equal(again.body.id, o.id);
    // Giữ chỗ nguyên liệu ngay khi tạo
    const mid = await ingredient(OWNER, 'Sữa tươi');
    assert.equal(mid.reserved - before_.reserved, 200);
    assert.equal(mid.on_hand, before_.on_hand);
    // Sửa khi unpaid
    const upd = await call('PUT', `/orders/${o.id}`, { token: STAFF, body: { ...body, items: [{ ...body.items[0], quantity: 1 }] } });
    assert.equal(upd.body.total_amount, 48000);
    assert.equal((await ingredient(OWNER, 'Sữa tươi')).reserved - before_.reserved, 100);
    // Barista chưa nhận được khi chưa thanh toán
    assert.equal((await call('POST', `/orders/${o.id}/start`, { token: BARISTA })).body.error.code, 'INVALID_STATE_TRANSITION');
    const p = await call('POST', `/orders/${o.id}/confirm-payment`, { token: STAFF });
    assert.equal(p.body.status, 'paid');
    assert.equal(p.body.paid_by.full_name, 'Nguyễn Thị Lan');
    assert.equal((await call('PUT', `/orders/${o.id}`, { token: STAFF, body })).body.error.code, 'INVALID_STATE_TRANSITION');
    const queue = await call('GET', '/orders?status=paid,making', { token: BARISTA });
    assert.ok(queue.body.items.some((x) => x.id === o.id));
    const s1 = call('POST', `/orders/${o.id}/start`, { token: BARISTA });
    const s2 = call('POST', `/orders/${o.id}/start`, { token: BARISTA });
    const results = (await Promise.all([s1, s2])).map((x) => x.status).sort();
    assert.deepEqual(results, [200, 409]); // nhận đồng thời: 1 thành công, 1 bị 409
    assert.equal((await call('POST', `/orders/${o.id}/cancel`, { token: STAFF, body: { reason_id: await reason(STAFF, 'cancel') } })).status, 409);
    const rd = await call('POST', `/orders/${o.id}/ready`, { token: BARISTA });
    assert.equal(rd.body.status, 'ready');
    assert.equal(rd.body.business_date, '2026-11-26');
    assert.deepEqual(rd.body.stock_warnings, []);
    const after_ = await ingredient(OWNER, 'Sữa tươi');
    assert.equal(after_.on_hand, before_.on_hand - 100);
    assert.equal(after_.reserved, before_.reserved);
    // Giá vốn snapshot (owner thấy): cf 10×320 + cond 30×60 + milk 100×32 + cup 900 + thạch đào 50×40
    const ow = await call('GET', `/orders/${o.id}`, { token: OWNER });
    assert.equal(ow.body.items[0].unit_cost, 3200 + 1800 + 3200 + 900 + 2000);
    assert.equal(ow.body.total_cost, 11100);
    const d = await call('POST', `/orders/${o.id}/deliver`, { token: STAFF });
    assert.equal(d.body.status, 'done');
    const day = await call('GET', '/reports/daily/2026-11-26', { token: OWNER });
    assert.equal(day.body.revenue, 48000);
    assert.equal(day.body.gross_profit, 48000 - 11100);
  });

  test('Hủy order đã thanh toán ⇒ refund_required; giữ chỗ được nhả', async () => {
    const o = (await call('POST', '/orders', { token: STAFF, body: { items: [{ menu_item_id: 1, size_code: 'M', quantity: 3 }] } })).body;
    await call('POST', `/orders/${o.id}/confirm-payment`, { token: STAFF });
    const cf0 = (await ingredient(OWNER, 'Cà phê hạt')).reserved;
    const c = await call('POST', `/orders/${o.id}/cancel`, { token: STAFF, body: { reason_id: await reason(STAFF, 'cancel') } });
    assert.equal(c.body.status, 'cancelled');
    assert.equal(c.body.refund_required, true);
    assert.equal(c.body.refund_amount, 90000);
    assert.equal(cf0 - (await ingredient(OWNER, 'Cà phê hạt')).reserved, 54);
    const day = await call('GET', '/reports/daily/2026-11-26', { token: OWNER });
    assert.equal(day.body.cancelled_count, 1);
    assert.equal(day.body.refunded_amount, 90000);
    assert.equal(day.body.revenue, 48000); // không tính doanh thu
  });

  test('Giữ chỗ làm món khác tự Sold out; INSUFFICIENT_STOCK khi số lượng vượt tồn khả dụng', async () => {
    const cam = await ingredient(OWNER, 'Nước cam'); // 1000ml, mỗi ly Trà đào cam 40ml
    const r = await call('POST', '/orders', { token: STAFF, body: { items: [{ menu_item_id: 13, size_code: 'M', quantity: 26 }] } });
    assert.equal(r.body.error.code, 'INSUFFICIENT_STOCK');
    const ok = await call('POST', '/orders', { token: STAFF, body: { items: [{ menu_item_id: 13, size_code: 'M', quantity: 25 }] } });
    assert.equal(ok.status, 201);
    assert.equal((await ingredient(OWNER, 'Nước cam')).available, cam.available - 1000);
    const menu = (await call('GET', '/menu', { token: STAFF })).body;
    assert.equal(posItem(menu, 'Trà đào cam').available, false);
    // quá 15 phút chưa thanh toán ⇒ hệ thống tự hủy, nhả giữ chỗ
    time.advance(16 * 60000);
    assert.ok(autoCancelExpired() >= 1);
    const o = (await call('GET', `/orders/${ok.body.id}`, { token: STAFF })).body;
    assert.equal(o.status, 'cancelled');
    assert.equal(o.auto_cancelled, true);
    assert.equal(o.cancelled_by, null);
    assert.equal(posItem((await call('GET', '/menu', { token: STAFF })).body, 'Trà đào cam').available, true);
  });

  test('FEFO + giá vốn theo đơn giá cao nhất + thiếu sổ sách ⇒ needs_recount', async () => {
    const ingr = (await call('POST', '/ingredients', { token: OWNER, body: { name: 'Bột test', usage_unit: 'g', purchase_unit: 'kg', conversion_factor: 1000, low_stock_threshold: 100 } })).body;
    await call('POST', '/stock-in', { token: OWNER, body: { ingredient_id: ingr.id, purchase_quantity: 0.1, purchase_unit_price: 100000, expiry_date: '2027-01-30' } }); // 100g @100
    await call('POST', '/stock-in', { token: OWNER, body: { ingredient_id: ingr.id, purchase_quantity: 0.1, purchase_unit_price: 200000, expiry_date: '2026-12-10' } }); // 100g @200 (hạn gần hơn)
    const mi = (await call('POST', '/menu-items', { token: OWNER, body: { name: 'Món test', category_id: 1, sizes: [{ size_code: 'M', price: 50000, recipe: [{ ingredient_id: ingr.id, quantity: 60 }] }] } })).body;
    const make = async (qty) => {
      const o = (await call('POST', '/orders', { token: STAFF, body: { items: [{ menu_item_id: mi.id, size_code: 'M', quantity: qty }] } })).body;
      await call('POST', `/orders/${o.id}/confirm-payment`, { token: STAFF });
      await call('POST', `/orders/${o.id}/start`, { token: BARISTA });
      return o.id;
    };
    const id1 = await make(1);
    await call('POST', `/orders/${id1}/ready`, { token: BARISTA });
    let lots = (await call('GET', `/ingredients/${ingr.id}/lots`, { token: OWNER })).body;
    assert.equal(lots[0].expiry_date, '2026-12-10');
    assert.equal(lots[0].quantity_remaining, 40); // lô hạn gần bị trừ trước
    assert.equal((await call('GET', `/orders/${id1}`, { token: OWNER })).body.items[0].unit_cost, 60 * 200);
    const id2 = await make(1); // 40g lô @200 + 20g lô @100 ⇒ 60 × 200
    await call('POST', `/orders/${id2}/ready`, { token: BARISTA });
    assert.equal((await call('GET', `/orders/${id2}`, { token: OWNER })).body.items[0].unit_cost, 60 * 200);
    // sổ sách lệch: còn 80g nhưng làm 1 order đang pha rồi giảm sổ trực tiếp
    const id3 = await make(1);
    run(`UPDATE lots SET quantity_remaining = 30 WHERE ingredient_id = ? AND quantity_remaining > 0`, ingr.id);
    const rd = await call('POST', `/orders/${id3}/ready`, { token: BARISTA });
    assert.equal(rd.body.stock_warnings.length, 1);
    const ing = await ingredient(OWNER, 'Bột test');
    assert.equal(ing.on_hand, 0);
    assert.equal(ing.needs_recount, true);
    assert.ok((await call('GET', '/inventory/alerts', { token: OWNER })).body.needs_recount.some((x) => x.id === ingr.id));
    // kiểm kê tăng ⇒ lô điều chỉnh, xóa cờ
    const adj = await call('POST', '/inventory/adjustments', { token: OWNER, body: { ingredient_id: ingr.id, counted_quantity: 50, reason_id: await reason(OWNER, 'adjustment') } });
    assert.equal(adj.body.quantity_change, 50);
    assert.equal((await ingredient(OWNER, 'Bột test')).needs_recount, false);
  });

  test('Sold out thủ công cần lý do, không tự về Available khi nhập hàng', async () => {
    const r0 = await call('PUT', '/menu-items/1/manual-sold-out', { token: BARISTA, body: { is_sold_out: true } });
    assert.equal(r0.status, 422);
    const r = await call('PUT', '/menu-items/1/manual-sold-out', { token: BARISTA, body: { is_sold_out: true, reason_id: await reason(BARISTA, 'sold_out', 'Máy hư') } });
    assert.equal(r.body.type, 'manual');
    assert.equal(r.body.set_by.full_name, 'Trần Quốc Bảo');
    const cf = await ingredient(OWNER, 'Cà phê hạt');
    await call('POST', '/stock-in', { token: OWNER, body: { ingredient_id: cf.id, purchase_quantity: 1, purchase_unit_price: 320000 } });
    assert.equal(posItem((await call('GET', '/menu', { token: STAFF })).body, 'Cà phê đen').sold_out.type, 'manual');
    assert.equal((await call('POST', '/orders', { token: STAFF, body: { items: [{ menu_item_id: 1, size_code: 'M', quantity: 1 }] } })).body.error.code, 'ITEM_SOLD_OUT');
    const off = await call('PUT', '/menu-items/1/manual-sold-out', { token: STAFF, body: { is_sold_out: false } });
    assert.equal(off.body.type, 'none');
  });
});

describe('Báo hỏng, yêu cầu nhập hàng', () => {
  test('Báo hỏng lỗi pha chế trừ lương Barista bằng giá vốn', async () => {
    const w = await call('POST', '/waste', { token: BARISTA, body: { target_type: 'item', menu_item_id: 2, size_code: 'M', quantity: 1, reason_id: await reason(BARISTA, 'waste', 'Lỗi pha chế') } });
    assert.equal(w.status, 201);
    assert.equal(w.body.deducts_salary, true);
    assert.equal(w.body.salary_deduction, 15 * 320 + 30 * 60 + 900);
    assert.equal(w.body.cost, undefined); // barista không thấy cost
    const w2 = await call('POST', '/waste', { token: BARISTA, body: { target_type: 'ingredient', ingredient_id: (await ingredient(OWNER, 'Sữa tươi')).id, quantity: 500, reason_id: await reason(BARISTA, 'waste', 'Nguyên liệu hỏng / hết hạn') } });
    assert.equal(w2.body.salary_deduction, null);
    const tx = await call('GET', '/inventory/transactions?type=waste', { token: OWNER });
    assert.ok(tx.body.total >= 4);
  });
  test('Barista gửi yêu cầu nhập, Owner nhập kho kèm request_id ⇒ fulfilled', async () => {
    const sugar = await ingredient(BARISTA, 'Đường');
    const q = await call('POST', '/stock-requests', { token: BARISTA, body: { ingredient_id: sugar.id, reason_id: await reason(BARISTA, 'stock_request'), suggested_quantity: 2000 } });
    assert.equal(q.body.status, 'pending');
    assert.equal((await call('POST', '/stock-requests', { token: STAFF, body: { ingredient_id: sugar.id, reason_id: 1 } })).status, 403);
    await call('POST', '/stock-in', { token: OWNER, body: { ingredient_id: sugar.id, purchase_quantity: 2, purchase_unit_price: 22000, request_id: q.body.id } });
    const mine = await call('GET', '/stock-requests', { token: BARISTA });
    assert.equal(mine.body.items.find((x) => x.id === q.body.id).status, 'fulfilled');
    const q2 = await call('POST', '/stock-requests', { token: BARISTA, body: { ingredient_id: sugar.id, reason_id: await reason(BARISTA, 'stock_request') } });
    const rj = await call('POST', `/stock-requests/${q2.body.id}/reject`, { token: OWNER, body: { reason_id: await reason(OWNER, 'request_reject') } });
    assert.equal(rj.body.status, 'rejected');
    assert.equal((await call('POST', `/stock-requests/${q2.body.id}/fulfill`, { token: OWNER, body: {} })).status, 409);
  });
});

describe('Chấm công & lương', () => {
  test('Check-in chỉ trên thiết bị quầy; giờ công cắt theo ca; phạt trễ lương tháng', async () => {
    // Barista (lương tháng) check-in 09:16 ⇒ trễ 136 phút
    const no = await call('POST', '/attendance/check-in', { token: BARISTA });
    assert.equal(no.body.error.code, 'DEVICE_NOT_TRUSTED');
    const dev = { 'X-Device-Token': DEV_DEVICE_TOKEN };
    const ci = await call('POST', '/attendance/check-in', { token: BARISTA, headers: dev });
    assert.equal(ci.status, 201);
    assert.equal(ci.body.status, 'in_progress');
    assert.equal((await call('POST', '/attendance/check-in', { token: BARISTA, headers: dev })).body.error.code, 'ALREADY_CHECKED_IN');
    // Staff (lương giờ) check-in, check-out sau 15:00 ⇒ giờ công tối đa tới 15:00
    await call('POST', '/attendance/check-in', { token: STAFF, headers: dev });
    time.setNow('2026-11-26T16:30:00+07:00');
    const co = await call('POST', '/attendance/check-out', { token: STAFF, headers: dev });
    assert.equal(co.body.status, 'completed');
    assert.equal(co.body.counted_minutes, 6 * 60 - 16); // 09:16 → 15:00
    assert.equal((await call('POST', '/attendance/check-out', { token: STAFF, headers: dev })).body.error.code, 'NOT_CHECKED_IN');
    // Barista quên check-out ⇒ missing_checkout
    const att = await call('GET', '/attendance?status=missing_checkout', { token: OWNER });
    const miss = att.body.items.find((a) => a.user.full_name === 'Trần Quốc Bảo');
    assert.ok(miss);
    assert.equal(miss.counted_minutes, 0);
    const fix = await call('PATCH', `/attendance/${miss.id}`, { token: OWNER, body: { check_out_at: '2026-11-26T15:00:00+07:00', reason_id: await reason(OWNER, 'attendance_edit', 'Quên check-out') } });
    assert.equal(fix.body.status, 'completed');
    assert.equal(fix.body.is_adjusted, true);
  });
  test('Lương tạm tính chỉ xem ở chế độ cá nhân, gồm trừ trễ và báo hỏng', async () => {
    assert.equal((await call('GET', '/me/payroll', { token: BARISTA })).body.error.code, 'PERSONAL_MODE_REQUIRED');
    const me = await login('0900000003', 'barista123', 'personal');
    assert.equal((await call('GET', '/orders', { token: me })).status, 403);
    const p = (await call('GET', '/me/payroll?month=2026-11', { token: me })).body;
    assert.equal(p.is_provisional, true);
    const l = p.line;
    assert.equal(l.pay_type, 'monthly');
    assert.equal(l.base_pay, Math.round((7000000 / 30) * 26)); // 1/11 → 26/11
    assert.equal(l.late_early_deduction, (136 - 5) * 1000);
    assert.equal(l.waste_deduction, 7500);
    assert.equal(l.net_pay, l.base_pay - l.late_early_deduction - l.waste_deduction);
    assert.ok(l.deductions.some((d) => d.type === 'waste'));
    const shifts = await call('GET', '/me/shifts', { token: me });
    assert.ok(shifts.body.length >= 1);
  });
  test('Chốt kỳ lương: không chốt kỳ đang chạy; kỳ đã chốt chặn sửa', async () => {
    assert.equal((await call('POST', '/payroll/periods/2026-11/close', { token: OWNER })).status, 409);
    time.setNow('2026-12-02T10:00:00+07:00');
    OWNER = await login('0900000001', 'owner123'); // token cũ đã quá 12 giờ
    const c = await call('POST', '/payroll/periods/2026-11/close', { token: OWNER });
    assert.equal(c.status, 200, JSON.stringify(c.body));
    assert.equal(c.body.status, 'closed');
    assert.equal(c.body.is_provisional, false);
    assert.equal((await call('POST', '/payroll/periods/2026-11/close', { token: OWNER })).body.error.code, 'PAYROLL_PERIOD_CLOSED');
    const att = (await call('GET', '/attendance?from=2026-11-26&to=2026-11-26', { token: OWNER })).body.items[0];
    const e = await call('PATCH', `/attendance/${att.id}`, { token: OWNER, body: { check_in_at: '2026-11-26T07:00:00+07:00', reason_id: await reason(OWNER, 'attendance_edit') } });
    assert.equal(e.body.error.code, 'PAYROLL_PERIOD_CLOSED');
    assert.equal((await call('POST', '/payroll/adjustments', { token: OWNER, body: { user_id: 3, month: '2026-11', amount: 5000, reason: 'Bù công' } })).status, 409);
    const a = await call('POST', '/payroll/adjustments', { token: OWNER, body: { user_id: 3, month: '2026-12', amount: 50000, reason: 'Bù tháng trước' } });
    assert.equal(a.status, 201);
    const rep = await call('GET', '/reports/months/2026-11', { token: OWNER });
    assert.equal(rep.body.salary_is_final, true);
    assert.equal(rep.body.expenses.salary, c.body.total_net_pay);
    assert.equal(rep.body.net_profit, rep.body.gross_profit - rep.body.expenses.total);
  });
});

describe('Báo cáo, audit log, realtime, phủ OpenAPI', () => {
  test('Dashboard & top món', async () => {
    const d = await call('GET', '/dashboard', { token: OWNER });
    assert.equal(d.status, 200);
    for (const k of ['month', 'today', 'top_items', 'alerts', 'pending_stock_requests', 'attendance_today', 'missing_checkouts']) assert.ok(k in d.body, k);
    const top = await call('GET', '/reports/top-items?month=2026-11', { token: OWNER });
    assert.ok(top.body.length >= 1);
    const months = await call('GET', '/reports/months', { token: OWNER });
    assert.ok(months.body.some((m) => m.month === '2026-11'));
  });
  test('Audit log không sửa/xóa được', async () => {
    const logs = await call('GET', '/audit-logs?page=1&page_size=10', { token: OWNER });
    assert.equal(logs.status, 200);
    assert.ok(logs.body.total > 0);
    assert.ok(logs.body.items[0].summary);
    assert.ok('created_at' in logs.body.items[0]);
    const orderLogs = await call('GET', '/audit-logs?action=order', { token: OWNER });
    assert.ok(orderLogs.body.items.every((entry) => entry.action.startsWith('order')));
    assert.throws(() => run(`UPDATE audit_logs SET summary = 'x'`), /append-only/);
    assert.throws(() => run(`DELETE FROM audit_logs`), /append-only/);
  });
  test('SSE: Barista nhận order.updated khi order được thanh toán', { timeout: 5000 }, async () => {
    const STAFF2 = await login('0900000002', 'staff123');
    const B2 = await login('0900000003', 'barista123');
    const { ticket } = (await call('POST', '/auth/sse-ticket', { token: B2 })).body;
    const ctrl = new AbortController();
    const res = await fetch(`${base}/events?ticket=${ticket}`, { signal: ctrl.signal });
    assert.equal(res.status, 200);
    const reader = res.body.getReader();
    const o = (await call('POST', '/orders', { token: STAFF2, body: { items: [{ menu_item_id: 2, size_code: 'M', quantity: 1 }] } })).body;
    await call('POST', `/orders/${o.id}/confirm-payment`, { token: STAFF2 });
    let buf = '';
    const dec = new TextDecoder();
    while (!buf.includes('"status":"paid"')) buf += dec.decode((await reader.read()).value);
    assert.ok(buf.includes('event: order.updated'));
    assert.ok(!buf.includes('event: order.created')); // barista không nhận order.created
    ctrl.abort();
    // ticket dùng một lần
    assert.equal((await fetch(`${base}/events?ticket=${ticket}`)).status, 401);
  });
  test('Mọi endpoint trong OpenAPI đều có route', async () => {
    const spec = fs.readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');
    const lines = spec.split(/\r?\n/);
    const operations = [];
    let currentPath = null;
    for (const line of lines) {
      const pathMatch = line.match(/^  (\/[^:]+):\s*$/);
      if (pathMatch) {
        currentPath = pathMatch[1];
        continue;
      }
      const methodMatch = line.match(/^    (get|post|put|patch|delete):\s*$/);
      if (currentPath && methodMatch) operations.push([currentPath, methodMatch[1]]);
    }
    const missing = [];
    for (const [p, m] of operations) {
      const url = p.replace('{id}', '999999').replace('{month}', '2026-11').replace('{date}', '2026-11-26').replace('{code}', 'sugar');
      const r = await fetch(base + url, { method: m.toUpperCase(), headers: { authorization: `Bearer ${OWNER}` } });
      const b = await r.text();
      if (r.status === 404 && b.includes('Không có endpoint')) missing.push(`${m.toUpperCase()} ${p}`);
    }
    assert.ok(operations.length >= 95, `chỉ đọc được ${operations.length} operation`);
    assert.deepEqual(missing, []);
  });
});
