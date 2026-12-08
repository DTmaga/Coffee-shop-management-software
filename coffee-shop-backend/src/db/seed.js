// Dữ liệu mẫu (khớp với frontend demo coffee-shop-demo/app.js).
// npm run seed     – nạp nếu DB trống
// npm run reset    – xóa DB và nạp lại
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { closeDb, insert, one, openDb, run, tx } from './index.js';
import { sha256 } from '../lib/auth.js';
import { addDays, nowIso, today } from '../lib/time.js';

// [key, tên, đơn vị dùng, tồn đầu, ngưỡng, giá vốn/đơn vị dùng, hạn (số ngày, tùy chọn)]
const INGREDIENTS = [
  ['cf', 'Cà phê hạt', 'g', 3000, 1000, 320], ['milk', 'Sữa tươi', 'ml', 6000, 2000, 32, 5],
  ['cond', 'Sữa đặc', 'g', 2000, 500, 60, 90], ['cup', 'Ly', 'piece', 200, 50, 900],
  ['sugar', 'Đường', 'g', 4000, 1000, 22], ['cacao', 'Bột cacao', 'g', 1500, 300, 150, 180],
  ['mint', 'Syrup bạc hà', 'ml', 1000, 200, 80, 120], ['salt', 'Kem muối', 'g', 1000, 200, 120, 4],
  ['olong', 'Trà ô long', 'g', 800, 200, 250], ['lai', 'Trà lài', 'g', 800, 200, 220],
  ['dao', 'Đào ngâm', 'g', 1500, 300, 100, 60], ['cam', 'Nước cam', 'ml', 1000, 200, 40, 3],
  ['oi', 'Ổi hồng', 'g', 1000, 200, 90, 30], ['vai', 'Vải', 'g', 1000, 200, 100, 60],
  ['rose', 'Syrup hoa hồng', 'ml', 500, 100, 120, 120], ['dua', 'Đắc thơm', 'g', 1000, 200, 70, 30],
  ['sen', 'Hạt sen', 'g', 800, 200, 130, 60], ['dau', 'Syrup dâu', 'ml', 20, 200, 90, 120],
  ['matcha', 'Bột matcha', 'g', 600, 150, 600, 180], ['tv', 'Thạch vải', 'g', 1500, 300, 40, 20],
  ['td', 'Thạch đào', 'g', 1500, 300, 40, 20], ['to', 'Thạch ổi', 'g', 1500, 300, 40, 20],
  ['p1', 'Trân châu ô long', 'g', 1500, 300, 45, 10], ['p2', 'Trân châu 3Q', 'g', 1500, 300, 45, 10],
  ['p3', 'Trân châu khoai môn', 'g', 1500, 300, 45, 10], ['pm', 'Phô mai viên', 'g', 1000, 200, 80, 15],
];
const PURCHASE = { g: ['kg', 1000], ml: ['lít', 1000], piece: ['lốc 50 cái', 50] };

// [tên, danh mục, giá M, giá L|null, recipe M, ảnh]
const MENU = [
  ['Cà phê đen', 'Cà phê', 30000, null, { cf: 18, sugar: 5, cup: 1 }, 'den'],
  ['Cà phê sữa', 'Cà phê', 35000, null, { cf: 15, cond: 30, cup: 1 }, 'sua'],
  ['Cà phê muối', 'Cà phê', 40000, null, { cf: 15, cond: 20, salt: 30, cup: 1 }, 'muoi'],
  ['Bạc xỉu', 'Cà phê', 38000, null, { cf: 10, cond: 30, milk: 100, cup: 1 }, 'baxiu'],
  ['Cacao đá/nóng', 'Cacao', 42000, 52000, { cacao: 25, milk: 150, cond: 20, cup: 1 }, 'cacao'],
  ['ChocoMint', 'Cacao', 48000, 58000, { cacao: 25, milk: 150, mint: 20, cup: 1 }, 'chocomint'],
  ['Trà ô long nhài sữa', 'Trà sữa', 45000, 55000, { lai: 8, milk: 120, cond: 20, cup: 1 }, 'olongnhai'],
  ['Trà sữa ô long dâu', 'Trà sữa', 48000, 58000, { olong: 8, milk: 120, dau: 25, cup: 1 }, 'ts_dau'],
  ['Trà sữa ô long đào', 'Trà sữa', 45000, 55000, { olong: 8, milk: 120, dao: 40, cup: 1 }, 'ts_dao'],
  ['Trà lài đắc thơm', 'Trà trái cây', 45000, 55000, { lai: 8, dua: 60, sugar: 10, cup: 1 }, 'tra_dacthom'],
  ['Trà lài vải hoa hồng', 'Trà trái cây', 45000, 55000, { lai: 8, vai: 50, rose: 15, cup: 1 }, 'tra_vai'],
  ['Trà đào', 'Trà trái cây', 45000, 55000, { lai: 8, dao: 60, sugar: 10, cup: 1 }, 'tra_dao'],
  ['Trà đào cam', 'Trà trái cây', 45000, 55000, { lai: 8, dao: 50, cam: 40, cup: 1 }, 'tra_daocam'],
  ['Trà ổi hồng', 'Trà trái cây', 45000, 55000, { lai: 8, oi: 70, sugar: 10, cup: 1 }, 'oihong'],
  ['Trà sen vàng', 'Trà trái cây', 45000, 55000, { lai: 8, sen: 40, sugar: 10, cup: 1 }, 'senvang'],
  ['Matcha latte', 'Matcha', 50000, 60000, { matcha: 6, milk: 150, cond: 15, cup: 1 }, 'matcha_latte'],
  ['Matcha latte dâu', 'Matcha', 55000, 65000, { matcha: 6, milk: 150, dau: 25, cup: 1 }, 'matcha_dau'],
  ['Matcha kem muối', 'Matcha', 55000, 65000, { matcha: 6, milk: 150, salt: 30, cup: 1 }, 'matcha_muoi'],
];
const L_FACTOR = 1.3;
const TOPPINGS = [['Thạch vải', { tv: 50 }], ['Thạch đào', { td: 50 }], ['Thạch ổi', { to: 50 }],
  ['Trân châu ô long', { p1: 50 }], ['Trân châu 3Q', { p2: 50 }], ['Trân châu khoai môn', { p3: 50 }], ['Phô mai viên', { pm: 40 }]];

const REASONS = {
  cancel: ['Khách đổi ý', 'Khách chờ lâu', 'Nhập sai order', 'Khách muốn đổi món'],
  waste: [['Lỗi pha chế', true], ['Nguyên liệu hỏng / hết hạn', false], ['Máy hư', false], ['Đổ/vỡ', false]],
  sold_out: ['Máy hư', 'Nguyên liệu hỏng', 'Thiếu nguyên liệu', 'Sự cố khác'],
  adjustment: ['Kiểm kê định kỳ', 'Sổ sách lệch thực tế', 'Nhập sai số lượng'],
  stock_request: ['Sắp hết', 'Đã hết', 'Cần gấp cho ca sau', 'Nguyên liệu hỏng / hết hạn'],
  request_reject: ['Còn đủ hàng', 'Sẽ nhập trong đợt sau', 'Nhà cung cấp hết hàng'],
  attendance_edit: ['Quên check-out', 'Thiết bị quầy lỗi', 'Chấm công sai giờ', 'Khác'],
};

export const DEV_DEVICE_TOKEN = 'dev-counter-device-token';

export function seed() {
  const at = nowIso();
  tx(() => {
    run(`INSERT OR REPLACE INTO settings (key, value) VALUES ('general', ?)`, JSON.stringify({
      shop_name: 'Coffee Shop', unpaid_order_timeout_minutes: 15, expiry_warning_days: 7,
      bank: { bank_bin: '970436', account_number: '0123456789', account_name: 'COFFEE SHOP' },
    }));
    run(`INSERT OR REPLACE INTO settings (key, value) VALUES ('payroll_rules', ?)`,
      JSON.stringify({ late_grace_minutes: 5, penalty_per_minute: 1000, checkin_window_minutes: 30 }));
    run(`INSERT OR REPLACE INTO option_groups (code, values_json) VALUES ('sugar', ?), ('ice', ?)`,
      JSON.stringify(['100%', '70%', '50%', '30%', '0%']), JSON.stringify(['100%', '50%', 'Không đá']));
    for (const [type, list] of Object.entries(REASONS)) {
      list.forEach((x, i) => {
        const [label, ded] = Array.isArray(x) ? x : [x, false];
        insert('reasons', { type, label, deducts_salary: ded, is_active: 1, sort_order: i });
      });
    }
    run(`UPDATE reasons SET label = 'Đổ/vỡ' WHERE type = 'waste' AND label = 'Đổ vỡ khi bưng'`);

    // Tài khoản demo (không bắt đổi mật khẩu để demo nhanh)
    const users = [
      ['0900000001', 'Nguyễn Văn Minh', 'owner123', ['owner'], null],
      ['0900000002', 'Nguyễn Thị Lan', 'staff123', ['staff'], ['hourly', 25000]],
      ['0900000003', 'Trần Quốc Bảo', 'barista123', ['barista'], ['monthly', 7000000]],
      ['0900000004', 'Lê Hoàng Nam', 'both1234', ['staff', 'barista'], ['hourly', 27000]],
    ];
    const uid = {};
    for (const [phone, name, pw, roles, rate] of users) {
      const id = insert('users', { phone, full_name: name, password_hash: bcrypt.hashSync(pw, 10), must_change_password: 0, created_at: at });
      for (const role of roles) insert('user_roles', { user_id: id, role });
      if (rate) insert('pay_rates', { user_id: id, pay_type: rate[0], amount: rate[1], effective_from: `${today().slice(0, 7)}-01`, created_at: at });
      uid[phone] = id;
    }
    const ownerId = uid['0900000001'];

    // Nguyên liệu + lô nhập đầu kỳ
    const ing = {};
    for (const [key, name, unit, q, min, cost, expDays] of INGREDIENTS) {
      const [pu, f] = PURCHASE[unit];
      const id = insert('ingredients', { name, usage_unit: unit, purchase_unit: pu, conversion_factor: f, low_stock_threshold: min, created_at: at });
      ing[key] = id;
      const exp = expDays ? addDays(today(), expDays) : null;
      const sid = insert('stock_ins', { ingredient_id: id, purchase_quantity: q / f, quantity_usage: q, purchase_unit_price: cost * f,
        total_cost: q * cost, expiry_date: exp, note: 'Tồn đầu kỳ (dữ liệu mẫu)', created_by: ownerId, created_at: at });
      const lot = insert('lots', { ingredient_id: id, received_at: at, quantity_received: q, quantity_remaining: q, unit_cost: cost,
        expiry_date: exp, source: 'stock_in', stock_in_id: sid });
      run(`UPDATE stock_ins SET lot_id = ? WHERE id = ?`, lot, sid);
      insert('inventory_transactions', { type: 'stock_in', ingredient_id: id, quantity_change: q, total_cost: q * cost, stock_in_id: sid,
        lot_ids: JSON.stringify([lot]), reason: 'Tồn đầu kỳ', performed_by: ownerId, created_at: at });
    }

    // Menu
    const cats = {};
    for (const c of [...new Set(MENU.map((m) => m[1]))]) cats[c] = insert('categories', { name: c, sort_order: Object.keys(cats).length });
    for (const [name, cat, pM, pL, rec, img] of MENU) {
      const id = insert('menu_items', { name, category_id: cats[cat], image_url: `/images/${img}.jpg`, created_at: at });
      const sizes = [['M', pM, 1], ...(pL ? [['L', pL, L_FACTOR]] : [])];
      sizes.forEach(([code, price, k], idx) => {
        const sid = insert('menu_item_sizes', { menu_item_id: id, size_code: code, price, sort_order: idx });
        for (const [key, q] of Object.entries(rec)) insert('size_recipes', { size_id: sid, ingredient_id: ing[key], quantity: key === 'cup' ? 1 : Math.round(q * k) });
      });
    }
    for (const [name, rec] of TOPPINGS) {
      const id = insert('toppings', { name, price: 10000 });
      for (const [key, q] of Object.entries(rec)) insert('topping_recipes', { topping_id: id, ingredient_id: ing[key], quantity: q });
    }

    // Ca làm 7 ngày tới
    for (let d = 0; d < 7; d++) {
      const date = addDays(today(), d);
      insert('shifts', { user_id: uid['0900000002'], position: 'staff', date, start_time: '07:00', end_time: '15:00', created_at: at });
      insert('shifts', { user_id: uid['0900000003'], position: 'barista', date, start_time: '07:00', end_time: '15:00', created_at: at });
      insert('shifts', { user_id: uid['0900000004'], position: d % 2 ? 'barista' : 'staff', date, start_time: '15:00', end_time: '22:00', created_at: at });
    }

    // Chi phí mẫu
    const m = today().slice(0, 7);
    insert('expenses', { name: 'Tiền điện', category: 'utilities', kind: 'monthly', amount: 3000000, month: m, created_by: ownerId, created_at: at });
    insert('expenses', { name: 'Internet', category: 'utilities', kind: 'monthly', amount: 300000, month: m, created_by: ownerId, created_at: at });
    insert('expenses', { name: 'Bảo trì máy pha', category: 'maintenance', kind: 'monthly', amount: 500000, month: m, created_by: ownerId, created_at: at });

    // Thiết bị quầy dùng cho môi trường dev
    insert('devices', { name: 'Quầy chính (dev)', status: 'active', token_hash: sha256(DEV_DEVICE_TOKEN), created_by: ownerId, created_at: at });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--reset')) {
    for (const ext of ['', '-wal', '-shm']) fs.rmSync(config.dbFile + ext, { force: true });
  }
  openDb();
  if (one(`SELECT 1 FROM users LIMIT 1`)) console.log('DB đã có dữ liệu – bỏ qua (dùng npm run reset để nạp lại).');
  else { seed(); console.log(`Đã nạp dữ liệu mẫu vào ${config.dbFile}`); }
  closeDb();
}
