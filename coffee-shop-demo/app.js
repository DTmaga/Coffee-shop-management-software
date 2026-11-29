/* =====================================================
   app.js – chỉ xử lý hoạt động. Chữ giao diện nằm trong index.html,
   màu sắc / padding nằm trong style.css.
   ===================================================== */

/* ---------- Dữ liệu mẫu ---------- */
const D0 = {
  seq: 128, orders: [], moves: [], reqs: [], log: [],
  inv: [
    {id:'cf', name:'Cà phê hạt', u:'g', q:3000, min:1000, cost:320},
    {id:'milk', name:'Sữa tươi', u:'ml', q:6000, min:2000, cost:32},
    {id:'cond', name:'Sữa đặc', u:'g', q:2000, min:500, cost:60},
    {id:'cup', name:'Ly', u:'cái', q:200, min:50, cost:900},
    {id:'sugar', name:'Đường', u:'g', q:4000, min:1000, cost:22},
    {id:'cacao', name:'Bột cacao', u:'g', q:1500, min:300, cost:150},
    {id:'mint', name:'Syrup bạc hà', u:'ml', q:1000, min:200, cost:80},
    {id:'salt', name:'Kem muối', u:'g', q:1000, min:200, cost:120},
    {id:'olong', name:'Trà ô long', u:'g', q:800, min:200, cost:250},
    {id:'lai', name:'Trà lài', u:'g', q:800, min:200, cost:220},
    {id:'dao', name:'Đào ngâm', u:'g', q:1500, min:300, cost:100},
    {id:'cam', name:'Nước cam', u:'ml', q:1000, min:200, cost:40},
    {id:'oi', name:'Ổi hồng', u:'g', q:1000, min:200, cost:90},
    {id:'vai', name:'Vải', u:'g', q:1000, min:200, cost:100},
    {id:'rose', name:'Syrup hoa hồng', u:'ml', q:500, min:100, cost:120},
    {id:'dua', name:'Đắc thơm', u:'g', q:1000, min:200, cost:70},
    {id:'sen', name:'Hạt sen', u:'g', q:800, min:200, cost:130},
    {id:'dau', name:'Syrup dâu', u:'ml', q:20, min:200, cost:90},
    {id:'matcha', name:'Bột matcha', u:'g', q:600, min:150, cost:600},
    {id:'tv', name:'Thạch vải', u:'g', q:1500, min:300, cost:40},
    {id:'td', name:'Thạch đào', u:'g', q:1500, min:300, cost:40},
    {id:'to', name:'Thạch ổi', u:'g', q:1500, min:300, cost:40},
    {id:'p1', name:'Trân châu ô long', u:'g', q:1500, min:300, cost:45},
    {id:'p2', name:'Trân châu 3Q', u:'g', q:1500, min:300, cost:45},
    {id:'p3', name:'Trân châu khoai môn', u:'g', q:1500, min:300, cost:45},
    {id:'pm', name:'Phô mai viên', u:'g', q:1000, min:200, cost:80}
  ],
  menu: [
    {id:1, n:'Cà phê đen', c:'Cà phê', p:30000, l:null, r:{cf:18,sugar:5,cup:1}},
    {id:2, n:'Cà phê sữa', c:'Cà phê', p:35000, l:null, r:{cf:15,cond:30,cup:1}},
    {id:3, n:'Cà phê muối', c:'Cà phê', p:40000, l:null, r:{cf:15,cond:20,salt:30,cup:1}},
    {id:4, n:'Bạc xỉu', c:'Cà phê', p:38000, l:null, r:{cf:10,cond:30,milk:100,cup:1}},
    {id:6, n:'Cacao đá/nóng', c:'Cacao', p:42000, l:52000, r:{cacao:25,milk:150,cond:20,cup:1}},
    {id:7, n:'ChocoMint', c:'Cacao', p:48000, l:58000, r:{cacao:25,milk:150,mint:20,cup:1}},
    {id:9, n:'Trà ô long nhài sữa', c:'Trà sữa', p:45000, l:55000, r:{lai:8,milk:120,cond:20,cup:1}},
    {id:11, n:'Trà sữa ô long dâu', c:'Trà sữa', p:48000, l:58000, r:{olong:8,milk:120,dau:25,cup:1}},
    {id:12, n:'Trà sữa ô long đào', c:'Trà sữa', p:45000, l:55000, r:{olong:8,milk:120,dao:40,cup:1}},
    {id:15, n:'Trà lài đắc thơm', c:'Trà trái cây', p:45000, l:55000, r:{lai:8,dua:60,sugar:10,cup:1}},
    {id:16, n:'Trà lài vải hoa hồng', c:'Trà trái cây', p:45000, l:55000, r:{lai:8,vai:50,rose:15,cup:1}},
    {id:17, n:'Trà đào', c:'Trà trái cây', p:45000, l:55000, r:{lai:8,dao:60,sugar:10,cup:1}},
    {id:18, n:'Trà đào cam', c:'Trà trái cây', p:45000, l:55000, r:{lai:8,dao:50,cam:40,cup:1}},
    {id:19, n:'Trà ổi hồng', c:'Trà trái cây', p:45000, l:55000, r:{lai:8,oi:70,sugar:10,cup:1}},
    {id:20, n:'Trà sen vàng', c:'Trà trái cây', p:45000, l:55000, r:{lai:8,sen:40,sugar:10,cup:1}},
    {id:21, n:'Matcha latte', c:'Matcha', p:50000, l:60000, r:{matcha:6,milk:150,cond:15,cup:1}},
    {id:22, n:'Matcha latte dâu', c:'Matcha', p:55000, l:65000, r:{matcha:6,milk:150,dau:25,cup:1}},
    {id:23, n:'Matcha kem muối', c:'Matcha', p:55000, l:65000, r:{matcha:6,milk:150,salt:30,cup:1}}
  ]
};

/* Tài khoản demo (owner / nhân viên thu ngân / barista) – đổi fullName để hiện tên khác ở góc phải */
const USERS = [
  {phone:'0900000001', pass:'owner123', role:'owner', fullName:'Nguyễn Văn Minh', roleLabel:'Chủ quán'},
  {phone:'0900000002', pass:'staff123', role:'staff', fullName:'Nguyễn Thị Lan',  roleLabel:'Nhân viên'},
  {phone:'0900000003', pass:'barista123', role:'barista', fullName:'Trần Quốc Bảo', roleLabel:'Barista'}
];

/* Nhãn trạng thái kho (dữ liệu động) */
const STOCK_LABEL = {ok:'Đủ', warn:'Sắp hết', bad:'Rất thấp'};
const MOVE_LABEL  = {in:'Nhập', out:'Xuất', adj:'Điều chỉnh', waste:'Hao hụt'};
const MOVE_CLASS  = {in:'ok', out:'warn', adj:'bad', waste:'bad'};

/* ---------- Lưu trữ ---------- */
let S;
try { S = JSON.parse(localStorage.getItem('cs5')); } catch (e) {}
S = S || JSON.parse(JSON.stringify(D0));
/* Dọn dữ liệu cũ đã lưu trong trình duyệt: bỏ Matcha cold whisk (24), Matcha yến mạch (25) và Sữa yến mạch (oat) */
(() => {
  const gone = [24, 25];
  if (!S.menu.some(i => gone.includes(i.id)) && !S.inv.some(i => i.id === 'oat')) return;
  S.menu = S.menu.filter(i => !gone.includes(i.id));
  S.inv = S.inv.filter(i => i.id !== 'oat');
  S.orders = (S.orders || []).filter(o => !o.i.some(l => gone.includes(+l.id)));
  try { localStorage.setItem('cs5', JSON.stringify(S)); } catch (e) {}
})();
const save = () => { try { localStorage.setItem('cs5', JSON.stringify(S)); } catch (e) {} };

/* ---------- Trạng thái giao diện ---------- */
let payMo = '', payExp = 0, user = null, view = '', cart = [], payId = null, optId = null, pay = 'VietQR', cancelId = null, cat = 'Cà phê', adjId = null, soldId = null;

/* ---------- Tiện ích ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => n.toLocaleString('vi-VN') + 'đ';
const today = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'});
const now = () => new Date().toTimeString().slice(0, 5);
const inv  = id => S.inv.find(i => i.id === id);
const item = id => S.menu.find(i => i.id == id);
const cost = it => Object.entries(it.r).reduce((s, [k, v]) => s + v * inv(k).cost, 0);
const reserved = k => S.orders.filter(o => ['unpaid','paid','making'].includes(o.s)).reduce((s, o) => s + o.i.reduce((a, c) => a + (recipe(c)[k] || 0) * c.q, 0), 0);
const soldOut = it => !!it.so || Object.entries(it.r).some(([k, v]) => inv(k).q - reserved(k) < v);
const lg = x => { (S.log = S.log || []).unshift({x, by: user ? user.fullName : '', h: now()}); };
const level = i => i.q < i.min / 2 ? 'bad' : i.q < i.min ? 'warn' : 'ok';
/* Tùy chọn món (dữ liệu demo): size đổi giá + hệ số recipe, topping có giá + nguyên liệu riêng */
const SIZES = {M: {p: 0, m: 1}, L: {p: 0, m: 1.3}};
const DEF_IMG = {'Cà phê đen':'den', 'Cà phê sữa':'sua', 'Cà phê muối':'muoi', 'Bạc xỉu':'baxiu', 'Cacao đá/nóng':'cacao', 'ChocoMint':'chocomint',
  'Trà ô long nhài sữa':'olongnhai', 'Trà sữa ô long dâu':'ts_dau', 'Trà sữa ô long đào':'ts_dao',
  'Trà lài đắc thơm':'tra_dacthom', 'Trà lài vải hoa hồng':'tra_vai', 'Trà đào':'tra_dao', 'Trà đào cam':'tra_daocam', 'Trà ổi hồng':'oihong', 'Trà sen vàng':'senvang',
  'Matcha latte':'matcha_latte', 'Matcha latte dâu':'matcha_dau', 'Matcha kem muối':'matcha_muoi'};
const imgOf = i => i.img || 'images/' + (DEF_IMG[i.n] || 'sua') + '.jpg';
const missing = it => Object.entries(it.r).filter(([k, v]) => inv(k).q - reserved(k) < v).map(([k]) => inv(k).name);
const sizesOf = it => Object.keys(SIZES).filter(k => k === 'M' || it.l);
const TOPS = [{id:'tv', n:'Thạch vải', p:10000, r:{tv:50}}, {id:'td', n:'Thạch đào', p:10000, r:{td:50}}, {id:'to', n:'Thạch ổi', p:10000, r:{to:50}}, {id:'p1', n:'Trân châu ô long', p:10000, r:{p1:50}}, {id:'p2', n:'Trân châu 3Q', p:10000, r:{p2:50}}, {id:'p3', n:'Trân châu khoai môn', p:10000, r:{p3:50}}, {id:'pm', n:'Phô mai viên', p:10000, r:{pm:40}}];
const METHODS = {MoMo: '#A50064', VietQR: '#1A3C8C', ZaloPay: '#0068FF', ShopeePay: '#EE4D2D', ViettelMoney: '#E4002B'};
const PAY_SEC = 90;  /* QR tự đóng sau 90 giây */
const WASTE_REASONS = [['Lỗi pha chế', true], ['Nguyên liệu hỏng / hết hạn', false], ['Máy hư', false]];
const SOLD_REASONS = ['Máy hư', 'Nguyên liệu hỏng', 'Thiếu nguyên liệu', 'Sự cố khác'];
const REQ_REASONS = ['Sắp hết', 'Đã hết', 'Cần gấp cho ca sau', 'Nguyên liệu hỏng / hết hạn'];
const SUGAR = ['100%', '70%', '50%', '30%', '0%'], ICE = ['100%', '50%', 'Không đá'];
const topOf = id => TOPS.find(t => t.id === id);
const recipe = l => {
  const r = {};
  Object.entries(item(l.id).r).forEach(([k, v]) => r[k] = Math.round(v * SIZES[l.size].m));
  l.tops.forEach(t => Object.entries(topOf(t).r).forEach(([k, v]) => r[k] = (r[k] || 0) + v));
  return r;
};
const unitP = l => (l.size === 'L' && item(l.id).l || item(l.id).p) + l.tops.reduce((s, t) => s + topOf(t).p, 0);
const unitC = l => Object.entries(recipe(l)).reduce((s, [k, v]) => s + v * inv(k).cost, 0);
const desc = l => [l.size, ...l.tops.map(t => '+' + topOf(t).n), 'Đường ' + l.sugar, 'Đá ' + l.ice, l.note].filter(Boolean).join(' · ');
const total = () => cart.reduce((s, c) => s + unitP(c) * c.q, 0);
const qrSvg = seed => {
  let x = seed * 9301 + 49297, cells = '';
  const f = (a, b) => a < 7 && b < 7 || a > 13 && b < 7 || a < 7 && b > 13;
  for (let a = 0; a < 21; a++) for (let b = 0; b < 21; b++) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    const edge = f(a, b) && (a % 6 === 0 || b % 6 === 0 || a % 14 === 0 || b % 14 === 0 || (a % 14 > 1 && a % 14 < 5 && b % 14 > 1 && b % 14 < 5) || (a > 13 && b % 6 && b > 1 && b < 5 && a > 15 && a < 19));
    if (f(a, b) ? edge : x % 100 < 48) cells += `<rect x="${a}" y="${b}" width="1" height="1"/>`;
  }
  return `<svg viewBox="0 0 21 21" shape-rendering="crispEdges">${cells}</svg>`;
};
const initial = name => name.trim().split(/\s+/).pop().charAt(0).toUpperCase();

/* Nhân bản <template>, điền chữ vào [data-f], gắn data-value cho nút */
function make(tplId, fields = {}, value) {
  const el = $('#' + tplId).content.firstElementChild.cloneNode(true);
  [el, ...$$('[data-f]', el)].filter(n => n.dataset.f).forEach(n => { if (n.dataset.f in fields) n.textContent = fields[n.dataset.f]; });
  if (value !== undefined) $$('[data-f-btn]', el).forEach(b => b.dataset.value = value);
  return el;
}
function fill(box, nodes, emptyEl) {
  box.replaceChildren(...nodes);
  if (emptyEl) emptyEl.hidden = nodes.length > 0;
}
function moveRow(x) {
  const r = make('t-move', {tag: MOVE_LABEL[x.t], text: x.x, time: x.h});
  $('.tag', r).classList.add(MOVE_CLASS[x.t]);
  return r;
}

/* ---------- Hiển thị màn hình ---------- */
function showScreens() {
  $('#screen-login').hidden = !!user;
  $('#screen-owner').hidden = !(user && !user.personal && user.role === 'owner');
  $('#screen-me').hidden = !(user && user.personal);
  $('#screen-staff').hidden = !(user && !user.personal && user.role === 'staff');
  $('#screen-barista').hidden = !(user && !user.personal && user.role === 'barista');
  if (!user) return;
  $$('[data-user-name]').forEach(n => n.textContent = user.fullName);
  $$('[data-user-role]').forEach(n => n.textContent = user.roleLabel);
  $$('[data-user-initial]').forEach(n => n.textContent = initial(user.fullName));
}

/* ---------- Owner ---------- */
function renderOwner() {
  const scope = $('#screen-owner');
  const known = $$('[data-view]', scope).some(s => s.dataset.view === view);
  const shown = known ? view : 'stub';
  $$('[data-view]', scope).forEach(s => s.hidden = s.dataset.view !== shown);
  $$('.nav[data-value]', scope).forEach(n => n.classList.toggle('on', n.dataset.value === view));
  if (shown === 'stub') {
    const n = $(`.nav[data-value="${view}"]`, scope);
    $('#stub-title').textContent = n ? n.textContent : '';
  }

  /* Dashboard: chỉ tính order Sẵn sàng / Đã giao */
  const td = today(), mo = td.slice(0, 7);
  const dOf = o => o.d || td;
  const okO = S.orders.filter(o => o.s === 'ready' || o.s === 'done');
  const monthO = okO.filter(o => dOf(o).startsWith(mo));
  const days = new Set(monthO.map(dOf)).size || 1;
  const sum = (l, k) => l.reduce((s, o) => s + o[k], 0);
  const dayO = okO.filter(o => dOf(o) === td);
  const row = (name, qty, cls) => { const r = make('t-low', {name, qty}); if (cls) $('.tag', r).classList.add(cls); return r; };
  $('#d-date').textContent = 'Hôm nay ' + td;
  $('#d-avgrev').textContent = money(Math.round(sum(monthO, 't') / days));
  $('#d-avgprofit').textContent = money(Math.round((sum(monthO, 't') - sum(monthO, 'c')) / days));
  const wasteM = (S.waste || []).filter(w => w.d.startsWith(mo)), wasteD = (S.waste || []).filter(w => w.d === td);
  const expM = (S.exp || []).filter(e => e.m === mo);
  $('#d-reqn').textContent = money(sum(monthO, 't') - sum(monthO, 'c') - sum(expM, 'amt') - sum(wasteM, 'cost'));
  const att = S.att || [], miss = att.filter(a => !a.o && a.d < td);
  $('#d-miss').textContent = miss.length;
  fill($('#d-hr'), [...att.filter(a => a.d === td).map(a => row(a.u, `${a.i} – ${a.o || 'đang làm'}`, a.o ? 'ok' : 'warn')),
    ...miss.map(a => row(`${a.u} (${a.d})`, 'Thiếu check-out', 'bad'))], $('#d-hr-empty'));
  fill($('#d-eod'), [
    row('Tổng doanh thu', money(sum(dayO, 't'))),
    row('Số đơn', dayO.length),
    row('Đơn hủy / hoàn', S.orders.filter(o => o.s === 'cancel' && dOf(o) === td).length),
    row('Hao hụt', money(sum(wasteD, 'cost')))
  ]);
  const cnt = {};
  monthO.forEach(o => o.i.forEach(c => cnt[c.id] = (cnt[c.id] || 0) + c.q));
  fill($('#d-top'), Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, q]) => row(item(id).n, q + ' ly')), $('#d-top-empty'));
  fill($('#d-stockst'), S.inv.map(i => row(i.name, `${i.q} ${i.u} · ${STOCK_LABEL[level(i)]}`, level(i))));
  fill($('#d-reqs'), S.reqs.filter(r => !r.st || r.st === 'pending').map(r => row(r.n, `${r.by} · ${r.h}`, 'warn')), $('#d-reqs-empty'));

  fill($('#log-list'), (S.log || []).slice(0, 100).map(x => make('t-move', {tag: 'Log', text: `${x.x} · ${x.by}`, time: x.h})), $('#log-empty'));

  fill($('#att-list'), [...(S.att || [])].reverse().map(a => row(`${a.u} · ${a.d}`, a.o ? `${a.i} – ${a.o}` : 'Thiếu check-out', a.o ? 'ok' : 'bad')), $('#att-empty'));
  fill($('#cost-list'), (S.exp || []).filter(e => e.m === mo).map(e => row(`${e.n} (${e.type})`, money(e.amt))), $('#cost-empty'));

  renderX();

  /* Kho */
  fill($('#inv-body'), S.inv.map(i => {
    const r = make('t-inv', {
      name: i.name, q: `${i.q} ${i.u}`, min: `${i.min} ${i.u}`,
      cost: `${i.cost}đ/${i.u}`, status: STOCK_LABEL[level(i)]
    }, i.id);
    $('.tag', r).classList.add(level(i));
    return r;
  }));
  const sel = $('#ni'), keep = sel.value;
  sel.replaceChildren(...S.inv.map(i => new Option(`${i.name} (${i.u})`, i.id)));
  if (keep) sel.value = keep;
  fill($('#req-list'), S.reqs.filter(r => !r.st || r.st === 'pending').map(r =>
    make('t-req', {name: r.n, meta: `${r.why ? r.why + ' · ' : ''}${r.by} · ${r.h}`}, r.id)), $('#req-empty'));
  fill($('#inv-moves'), S.moves.slice(0, 12).map(moveRow), $('#inv-moves-empty'));
}

/* ---------- Nhân viên: Tạo order ---------- */
function renderPos() {
  $$('[data-action="cat"]').forEach(b => b.classList.toggle('on', b.dataset.value === cat));

  fill($('#menu-grid'), S.menu.filter(i => i.c === cat).map(i => {
    const so = soldOut(i), r = make('t-item', {name: i.n, price: money(i.p)}, i.id);
    r.dataset.value = i.id;
    $('img', r).src = imgOf(i);
    if (so) {
      r.classList.add('so'); r.disabled = true;
      $('[data-f="price"]', r).hidden = true;
      $('.soldout-tag', r).hidden = false;
    }
    return r;
  }));

  fill($('#cart-list'), cart.map(c => make('t-cart',
    {name: item(c.id).n, price: `${desc(c)} · ${money(unitP(c))}`, q: c.q}, c.k)), $('#cart-empty'));
  $('#cart-total').textContent = money(total());

  /* Trang thanh toán QR */
  const po = S.orders.find(o => o.id == payId && o.s === 'unpaid');
  if (!po) payId = null;
  ['#pos-main', '#pos-queue'].forEach(s => $(s).hidden = !!po);
  $('#pos-pay').hidden = !po;
  if (po) {
    $('#pay-title').textContent = `Order #${po.id}${po.name ? ' · ' + po.name : ''}`;
    fill($('#pay-lines'), po.i.map(c => make('t-low', {name: `${c.q} × ${item(c.id).n} (${desc(c)})`, qty: money(c.p * c.q)})));
    $('#pay-total').textContent = money(po.t);
    $('#pay-methods').replaceChildren(...Object.keys(METHODS).map(m => {
      const b = document.createElement('button');
      b.className = 'pill' + (m === pay ? ' on' : ''); b.textContent = m;
      b.dataset.action = 'pay'; b.dataset.value = m; return b;
    }));
    $('#pay-qr').style.color = METHODS[pay];
    $('#pay-qr').innerHTML = qrSvg(po.id);
    $('#pay-note').textContent = `Mã QR ${pay} demo (giả). Khách quét bằng app ${pay}; thanh toán thành công thì order tự chuyển sang Đã thanh toán.`;
    $('#pay-cancel').dataset.value = po.id;
  }
}

/* ---------- Nhân viên: Xử lý order ---------- */
function renderQueue() {
  $$('.col').forEach(col => {
    const list = S.orders.filter(o => o.s === col.dataset.status);
    $('.count', col).textContent = list.length;
    fill($('.col-list', col), list.map(o => {
      const r = make('t-order', {id: '#' + o.id + (o.name ? ' · ' + o.name : ''), time: o.h}, o.id);
      $('.ord-items', r).replaceChildren(...o.i.map(c => {
        const d = document.createElement('div');
        d.textContent = `${c.q} × ${item(c.id).n} (${desc(c)})`;
        return d;
      }));
      const nb = $('[data-action="next"]', r), cb = $('[data-action="cancel"]', r);
      nb.textContent = col.dataset.btn; nb.hidden = !col.dataset.btn;
      cb.hidden = !col.dataset.cancel;
      return r;
    }));
  });
}

/* ---------- Barista: hàng đợi + nguyên liệu ---------- */
function renderBarista() {
  const t = view === 'stock' ? 'stock' : 'queue';
  $$('#screen-barista [data-view]').forEach(s => s.hidden = s.dataset.view !== t);
  $$('#screen-barista .tabs .pill').forEach(b => b.classList.toggle('on', b.dataset.value === t));
  renderQueue();
  fill($('#stock-tags'), S.inv.map(i => {
    const r = make('t-stock', {text: `${i.name} ${i.q}${i.u}`});
    r.classList.add(level(i));
    return r;
  }));
  fill($('#my-reqs'), S.reqs.filter(q => q.by === user.fullName).slice(-6).map(q => {
    const m = {pending: 'Chờ xử lý', done: 'Đã nhập', rejected: 'Bị từ chối'}[q.st || 'pending'];
    const r = make('t-stock', {text: `${q.n}${q.why ? ' (' + q.why + ')' : ''}: ${m}`}); r.classList.add(q.st === 'done' ? 'ok' : q.st === 'rejected' ? 'bad' : 'warn'); return r;
  }));
}

const myAtt = () => (S.att || []).find(a => a.u === user.fullName && a.d === today());

function renderSold() {
  $$('.sold-list').forEach(box => fill(box, S.menu.map(i => {
    const st = i.so ? `Thủ công: ${i.so.reason}` : soldOut(i) ? 'Thiếu: ' + missing(i).join(', ') : 'Đang bán';
    const r = make('t-sold', {name: i.n, status: st, btn: i.so ? 'Bật lại' : 'Đặt Sold out'}, i.id);
    $('.tag', r).classList.add(i.so ? 'bad' : soldOut(i) ? 'warn' : 'ok');
    return r;
  })));
}

function render() {
  showScreens();
  if (!user) return;
  if (user.personal) return renderMe();
  if (user.role === 'owner') renderOwner();
  else if (user.role === 'staff') renderPos();
  else renderBarista();
  if (user.role === 'barista') renderSold();
  if (user.role !== 'owner') { const a = myAtt(); $$('.checkin').forEach(b => { b.textContent = !a ? 'Check-in' : !a.o ? 'Check-out' : 'Đã check-out'; b.classList.toggle('on', !!a && !a.o); }); }
  if (user.role === 'staff') renderQueue();
}

/* ---------- Hành động ---------- */
function doLogin() {
  const u = USERS.find(x => x.phone === $('#ph').value.trim() && x.pass === $('#pw').value);
  $('#login-err').classList.toggle('hide', !!u);
  if (u && (S.lock || {})[u.phone]) { $('#login-err').textContent = 'Tài khoản đã bị khóa.'; $('#login-err').classList.remove('hide'); return; }
  if (!u) { $('#login-err').textContent = 'Sai số điện thoại hoặc mật khẩu.'; return; }
  user = {...u, personal: u.role !== 'owner' && $('#ph-me').checked};
  view = user.personal ? 'me' : u.role === 'owner' ? 'dash' : u.role === 'staff' ? 'pos' : 'queue';
  $('#pw').value = '';
}

const closeDrawers = () => $$('.drawer').forEach(d => d.hidden = true);

function doLogout() {
  user = null; view = ''; cart = []; payId = null;
  closeDrawers();
  $('#toast').classList.add('hide');
  $('#login-err').classList.add('hide');
}

function advanceOrder(id) {
  const o = S.orders.find(x => x.id == id);
  if (!o) return;
  if (o.s === 'unpaid') { payId = o.id; payExp = Date.now() + PAY_SEC * 1000; return; }
  else if (o.s === 'paid') o.s = 'making';
  else if (o.s === 'making') {
    o.s = 'ready';  /* Sẵn sàng: ghi nhận doanh thu + trừ kho */
    o.i.forEach(c => {
      const it = item(c.id);
      Object.entries(recipe(c)).forEach(([k, q]) => { const iv = inv(k); iv.q = Math.max(0, iv.q - q * c.q); });
      S.moves.unshift({t:'out', x:`${c.q} × ${it.n} (Order #${o.id})`, h: now()});
    });
  } else if (o.s === 'ready') { o.s = 'done'; lg(`Giao món #${o.id}`); }
  save();
}

function cancelOrder(reason) {
  const o = S.orders.find(x => x.id == cancelId);
  if (!o || !['unpaid', 'paid'].includes(o.s)) return;
  lg(`Hủy order #${o.id} – ${reason}${o.s === 'paid' ? ' – hoàn ' + money(o.t) + ' (QR thủ công)' : ''}`);
  o.s = 'cancel'; o.reason = reason;
  if (payId == o.id) payId = null;
  save(); render();
}

function submitOrder() {
  if (!cart.length) return;
  const lines = cart.map(c => ({...c, p: unitP(c), cu: unitC(c)}));  /* snapshot giá bán + giá vốn */
  const o = {
    id: ++S.seq, i: lines, t: lines.reduce((s, c) => s + c.p * c.q, 0),
    c: lines.reduce((s, c) => s + c.cu * c.q, 0),
    name: $('#cust').value.trim(), pay: 'QR', s: 'unpaid', h: now(), d: today()
  };
  S.orders.push(o);
  payId = o.id; payExp = Date.now() + PAY_SEC * 1000; cart = []; $('#cust').value = '';
  save();
}

function toast(m) {
  const t = $('#toast'); if (m) t.textContent = m;
  t.classList.remove('hide');
  clearTimeout(toast.id);
  toast.id = setTimeout(() => t.classList.add('hide'), 2500);
}

function act(a, v, el) {
  switch (a) {
    case 'login':  doLogin(); break;
    case 'logout': doLogout(); break;
    case 'go':     view = v; closeDrawers(); break;
    case 'drawer': {
      const d = $('.drawer', el.closest('.app'));
      d.hidden = !d.hidden;
      return;
    }
    case 'cat':    cat = v; break;
    case 'pay':    pay = v; break;
    case 'pick': {
      const it = item(v);
      optId = +v;
      $('#opt-name').textContent = it.n;
      $('#opt-size').replaceChildren(...sizesOf(it).map(k => new Option(k === 'L' ? `L (${money(it.l)})` : it.l ? `M (${money(it.p)})` : `M (${money(it.p)}) – chỉ 1 size`, k)));
      $('#opt-sugar').replaceChildren(...SUGAR.map(s => new Option(s)));
      $('#opt-ice').replaceChildren(...ICE.map(s => new Option(s)));
      $('#opt-note').value = '';
      $('#opt-tops').replaceChildren(...TOPS.map(t => {
        const l = document.createElement('label'); l.className = 'chk';
        l.innerHTML = '<input type="checkbox">'; $('input', l).value = t.id;
        l.append(`${t.n} (+${money(t.p)})`); return l;
      }));
      $('#dlg-opt').showModal();
      return;
    }
    case 'add': { const c = cart.find(x => x.k === v); if (c) c.q++; break; }
    case 'confirmpay': {
      const o = S.orders.find(x => x.id == payId);
      if (o && o.s === 'unpaid') {
        o.s = 'paid'; o.pay = pay; o.paidBy = user.fullName; o.paidAt = now();
        lg(`Thanh toán ${pay} thành công (tự động) #${o.id} (${money(o.t)})`); save();
        toast(`Thanh toán ${pay} thành công – order chuyển sang Đã thanh toán.`);
      }
      payId = null;
      break;
    }
    case 'closepay': payId = null; break;
    case 'dec': {
      const c = cart.find(x => x.k === v);
      if (c && --c.q < 1) cart = cart.filter(x => x !== c);
      break;
    }
    case 'del':    cart = cart.filter(x => x.k !== v); break;
    case 'clear':  cart = []; break;
    case 'submit': submitOrder(); break;
    case 'next':   advanceOrder(v); break;
    case 'done': case 'reject': {
      const r = S.reqs.find(x => x.id == v);
      if (r) { r.st = a === 'done' ? 'done' : 'rejected'; lg(`${a === 'done' ? 'Đã nhập' : 'Từ chối'} yêu cầu: ${r.n}`); save(); }
      break;
    }
    case 'lock': { S.lock = S.lock || {}; S.lock[v] = !S.lock[v]; lg((S.lock[v] ? 'Khóa' : 'Mở') + ' tài khoản ' + v); save(); break; }
    case 'addshift': {
      const d = $('#sh-d').value, s = $('#sh-s').value, e = $('#sh-e').value;
      if (d && s && e) { (S.shifts = S.shifts || []).push({u: $('#sh-u').value, pos: $('#sh-p').value, d, s, e}); lg(`Tạo ca ${d} ${s}-${e}`); save(); }
      break;
    }
    case 'closepay2': {
      const mo = today().slice(0, 7); S.closed = S.closed || {};
      S.closed[mo] = payRows().map(r => ({...r})); lg('Chốt kỳ lương ' + mo); save(); break;
    }
    case 'delimg': { const it = item(v); delete it.img; lg('Xóa ảnh món ' + it.n); save(); break; }
    case 'cancel': cancelId = v; $('#dlg-cancel').showModal(); return;
    case 'stockin': {
      const q = +$('#nq').value, i = inv($('#ni').value);
      if (q > 0) {
        i.q += q;
        const v = q * i.cost;
        S.moves.unshift({t:'in', x:`${i.name} +${q} ${i.u} · ${money(v)}`, v, h: now()});
        lg(`Nhập kho ${i.name} +${q}${i.u}`);
        $('#nq').value = '';
        save();
      }
      break;
    }
    case 'checkin': {
      S.att = S.att || [];
      const a = myAtt();
      if (!a) S.att.push({u: user.fullName, d: today(), i: now()}); else if (!a.o) a.o = now();
      lg(`${a && !a.o ? 'Check-out' : a ? '' : 'Check-in'} ${user.fullName}`); save();
      break;
    }
    case 'addexp': {
      const n = $('#cx-name').value.trim(), amt = +$('#cx-amt').value;
      if (n && amt > 0) {
        (S.exp = S.exp || []).push({n, amt, type: $('#cx-type').value, m: today().slice(0, 7), d: today()});
        lg(`Nhập chi phí: ${n} ${money(amt)}`); $('#cx-name').value = ''; $('#cx-amt').value = ''; save();
      }
      break;
    }
    case 'waste':
      $('#w-item').replaceChildren(...S.menu.map(i => new Option(i.n, i.id)));
      $('#w-reason').replaceChildren(...WASTE_REASONS.map((r, k) => new Option(r[0], k)));
      $('#w-qty').value = 1;
      $('#dlg-waste').showModal();
      return;
    case 'soldtoggle': {
      const it = item(v);
      if (it.so) { delete it.so; lg(`Bật lại Available: ${it.n}`); save(); break; }
      soldId = +v;
      $('#sold-name').textContent = it.n;
      $('#sold-reason').replaceChildren(...SOLD_REASONS.map(s => new Option(s)));
      $('#dlg-sold').showModal();
      return;
    }
    case 'req':
      $('#req-item').replaceChildren(...S.inv.map(i => new Option(i.name, i.id)));
      $('#req-reason').replaceChildren(...REQ_REASONS.map(s => new Option(s)));
      $('#dlg-req').showModal();
      return;
    case 'adj': {
      const i = inv(v);
      adjId = v;
      $('#adj-name').textContent = i.name;
      $('#adj-unit').textContent = i.u;
      $('#adj-qty').value = i.q;
      $('#dlg-adj').showModal();
      return;
    }
  }
  render();
}

/* ---------- Gắn sự kiện ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (b && !b.disabled) act(b.dataset.action, b.dataset.value, b);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !user && (e.target.id === 'ph' || e.target.id === 'pw')) act('login');
});

$('#dlg-cancel').addEventListener('close', e => { if (e.target.returnValue === 'ok') cancelOrder($('#cancel-reason').value); });
$('#dlg-opt').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const l = {id: optId, size: $('#opt-size').value, tops: $$('#opt-tops input:checked').map(i => i.value),
    sugar: $('#opt-sugar').value, ice: $('#opt-ice').value, note: $('#opt-note').value.trim(), q: 1};
  l.k = JSON.stringify([l.id, l.size, l.tops, l.sugar, l.ice, l.note]);
  const same = cart.find(x => x.k === l.k);
  same ? same.q++ : cart.push(l);
  render();
});
/* Barista gửi yêu cầu nhập cho Owner */
$('#dlg-req').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const i = inv($('#req-item').value);
  S.reqs.push({id: Date.now(), n: i.name, why: $('#req-reason').value, by: user.fullName, h: now(), st: 'pending'});
  lg(`Yêu cầu nhập ${i.name} – ${$('#req-reason').value}`);
  save(); render(); toast('Đã gửi yêu cầu cho Owner.');
});

$('#dlg-waste').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const it = item($('#w-item').value), q = Math.max(1, +$('#w-qty').value || 1), [why, ded] = WASTE_REASONS[$('#w-reason').value];
  let c = 0;
  Object.entries(recipe({id: it.id, size: 'M', tops: []})).forEach(([k, v]) => { const iv = inv(k); c += v * q * iv.cost; iv.q = Math.max(0, iv.q - v * q); });
  (S.waste = S.waste || []).push({x: `${q} × ${it.n}`, cost: c, why, ded, by: user.fullName, d: today()});
  S.moves.unshift({t: 'waste', x: `${q} × ${it.n} – ${why}`, h: now()});
  lg(`Báo hỏng ${q} × ${it.n} – ${why} (${money(c)})${ded ? ' – trừ lương' : ''}`);
  save(); render(); toast('Đã ghi hao hụt.');
});

$('#dlg-sold').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const it = item(soldId), reason = $('#sold-reason').value;
  it.so = {by: user.fullName, reason, h: now()};
  lg(`Đặt Sold out thủ công: ${it.n} – ${reason}`);
  save(); render();
});

/* Owner điều chỉnh tồn kho */
$('#dlg-adj').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const i = inv(adjId), raw = $('#adj-qty').value;
  if (raw === '' || isNaN(raw)) return;
  S.moves.unshift({t:'adj', x:`${i.name}: ${i.q} → ${raw} ${i.u}`, h: now()});
  lg(`Điều chỉnh kho ${i.name}: ${i.q} → ${raw}`);
  i.q = +raw;
  save();
  render();
});

/* Đồng bộ giữa các tab: Owner thấy order/yêu cầu mới của nhân viên ngay */
window.addEventListener('storage', e => {
  if (e.key !== 'cs5' || !e.newValue) return;
  S = JSON.parse(e.newValue);
  render();
});

setInterval(() => {
  if (payId == null) return;
  const s = Math.ceil((payExp - Date.now()) / 1000);
  if (s <= 0) { payId = null; render(); toast('Hết thời gian QR – order vẫn ở trạng thái Chưa thanh toán.'); }
  else $('#pay-timer').textContent = `Mã QR tự đóng sau ${s} giây`;
}, 1000);

render();

/* ---------- Owner: các màn bổ sung ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tag = (t, c) => `<span class="tag ${c || ''}">${esc(t)}</span>`;
const tbl = (heads, rows) => `<div class="card"><table><thead><tr>${heads.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>${rows.length ? '' : '<div class="lbl">Chưa có dữ liệu.</div>'}</div>`;
const STATUS = {unpaid:['Chưa thanh toán','warn'], paid:['Đã thanh toán','warn'], making:['Đang pha','warn'], ready:['Sẵn sàng','ok'], done:['Đã giao','ok'], cancel:['Đã hủy','bad']};
const RATE = {staff: 25000, barista: 28000};
const hrs = a => { if (!a.o) return 0; const m = t => +t.slice(0, 2) * 60 + +t.slice(3, 5); return Math.max(0, m(a.o) - m(a.i)) / 60; };
function payRows(who, m) {
  const mo = m || today().slice(0, 7);
  return USERS.filter(u => u.role !== 'owner' && (!who || u.fullName === who)).map(u => {
    const h = (S.att || []).filter(a => a.u === u.fullName && a.d.startsWith(mo)).reduce((s, a) => s + hrs(a), 0);
    const base = Math.round(h * RATE[u.role]);
    const ded = (S.waste || []).filter(w => w.ded && w.by === u.fullName && w.d.startsWith(mo)).reduce((s, w) => s + Math.round(w.cost), 0);
    return {name: u.fullName, role: u.roleLabel, h: +h.toFixed(2), base, ded, net: base - ded};
  });
}
function renderX() {
  const X = k => $('#x-' + k), mo = today().slice(0, 7);
  X('menu').innerHTML = tbl(['Ảnh', 'Món', 'Nhóm', 'Giá M / L', 'Recipe (size M)', 'Trạng thái', ''], S.menu.map(i => [
    `<img class="th" src="${imgOf(i)}" alt=""><br><label class="lbl imgbtn">Đổi ảnh<input type="file" accept="image/*" hidden data-img="${i.id}"></label>${i.img ? ` · <a href="#" class="lbl" data-action="delimg" data-value="${i.id}">Xóa</a>` : ''}`, `<b>${esc(i.n)}</b>`, esc(i.c), `${money(i.p)} / ${i.l ? money(i.l) : '—'}`,
    esc(Object.entries(i.r).map(([k, v]) => `${v}${inv(k).u} ${inv(k).name}`).join(', ')),
    i.so ? tag('Sold out thủ công', 'bad') : soldOut(i) ? tag('Thiếu: ' + missing(i).join(', '), 'warn') : tag('Đang bán', 'ok'),
    `<button class="btn l" data-action="soldtoggle" data-value="${i.id}">${i.so ? 'Bật lại' : 'Đặt Sold out'}</button>`])) +
    `<div class="card"><h2>Tùy chọn</h2><div class="lbl">Size L: recipe ×${SIZES.L.m} (món không có giá L chỉ bán size M)<br>Topping: ${TOPS.map(t => `${t.n} (+${money(t.p)})`).join(' · ')}<br>Mức đường: ${SUGAR.join(', ')} · Mức đá: ${ICE.join(', ')}</div></div>`;
  X('orders').innerHTML = tbl(['#', 'Khách', 'Món', 'Tổng', 'Trạng thái', 'Thanh toán', 'Giờ'], [...S.orders].reverse().map(o => [
    o.id, esc(o.name || '—'), esc(o.i.map(c => `${c.q}× ${item(c.id).n}`).join(', ')), money(o.t),
    tag(...STATUS[o.s]), o.paidBy ? `${esc(o.pay)} · ${esc(o.paidBy)} ${o.paidAt}` : '—', esc(o.h) + (o.reason ? ` · ${esc(o.reason)}` : '')]));
  X('reqs').innerHTML = tbl(['Nguyên liệu', 'Lý do', 'Người gửi', 'Giờ', 'Trạng thái', ''], [...S.reqs].reverse().map(r => {
    const st = r.st || 'pending';
    return [esc(r.n), esc(r.why || ''), esc(r.by), r.h, tag({pending:'Chờ xử lý', done:'Đã nhập', rejected:'Từ chối'}[st], st === 'done' ? 'ok' : st === 'rejected' ? 'bad' : 'warn'),
      st === 'pending' ? `<button class="btn l" data-action="done" data-value="${r.id}">Đã nhập</button> <button class="btn l" data-action="reject" data-value="${r.id}">Từ chối</button>` : ''];
  }));
  X('staff').innerHTML = tbl(['Họ tên', 'Số điện thoại', 'Vai trò', 'Lương/giờ', 'Trạng thái', ''], USERS.map(u => [
    esc(u.fullName), u.phone, esc(u.roleLabel), u.role === 'owner' ? '—' : money(RATE[u.role]),
    (S.lock || {})[u.phone] ? tag('Đã khóa', 'bad') : tag('Hoạt động', 'ok'),
    u.role === 'owner' ? '' : `<button class="btn l" data-action="lock" data-value="${u.phone}">${(S.lock || {})[u.phone] ? 'Mở khóa' : 'Khóa'}</button>`]));
  const opts = USERS.filter(u => u.role !== 'owner').map(u => `<option>${esc(u.fullName)}</option>`).join('');
  X('shift').innerHTML = `<div class="card"><h2>Tạo ca làm</h2><div class="stack"><select id="sh-u">${opts}</select><select id="sh-p"><option>Staff</option><option>Barista</option></select><input id="sh-d" type="date" value="${today()}"><input id="sh-s" type="time" value="07:00"><input id="sh-e" type="time" value="14:00"><button class="btn" data-action="addshift">Lưu ca</button></div></div>` +
    tbl(['Ngày', 'Giờ', 'Nhân viên', 'Vị trí'], [...(S.shifts || [])].reverse().map(s => [s.d, `${s.s} – ${s.e}`, esc(s.u), esc(s.pos)]));
  const cur = mo, pm = payMo || cur, rows = payRows(null, pm), closed = (S.closed || {})[pm];
  const months = [...new Set([cur, ...Object.keys(S.closed || {}), ...(S.att || []).map(a => a.d.slice(0, 7))])].sort().reverse();
  const nx = new Date(+cur.slice(0, 4), +cur.slice(5), 1), nextStart = `01/${String(nx.getMonth() + 1).padStart(2, '0')}/${nx.getFullYear()}`;
  X('pay').innerHTML = `<div class="card"><div class="row"><b>Kỳ lương</b><select id="pay-mo">${months.map(m => `<option value="${m}"${m === pm ? ' selected' : ''}>${m}${(S.closed || {})[m] ? ' (đã chốt)' : m === cur ? ' (kỳ hiện tại)' : ''}</option>`).join('')}</select></div><div class="lbl">Kỳ lương = 1 tháng dương lịch. Sau khi chốt, kỳ đó bị khóa; kỳ mới tự bắt đầu từ ${nextStart}. Cần chỉnh kỳ đã chốt thì tạo khoản điều chỉnh ở kỳ sau.</div></div>` + tbl(['Nhân viên', 'Giờ công', 'Lương cơ bản', 'Trừ pha hỏng', 'Thực nhận'], (closed || rows).map(r => [esc(r.name), r.h, money(r.base), money(r.ded), `<b>${money(r.net)}</b>`])) +
    `<div class="card"><div class="lbl">Kỳ ${pm}: ${closed ? 'Đã chốt, không sửa được' : 'Tạm tính, chưa chốt'}. Lương theo giờ; chỉ lỗi pha chế mới bị trừ.</div>${closed || pm !== cur ? '' : '<button class="btn" data-action="closepay2">Chốt kỳ lương</button>'}</div>`;
}
function renderMe() {
  const mo = today().slice(0, 7), r = payRows(user.fullName)[0], c = (S.closed || {})[mo], p = c ? c.find(x => x.name === user.fullName) || r : r;
  $('#x-me').innerHTML = `<div class="card"><h2>Lương ${mo}</h2><div class="lbl">${c ? 'Số chính thức (đã chốt)' : 'Tạm tính, chưa chốt'}</div><div class="num">${money(p.net)}</div><div class="lbl">Giờ công ${p.h} · Lương cơ bản ${money(p.base)} · Trừ pha hỏng ${money(p.ded)}</div></div>` +
    tbl(['Ngày', 'Vào', 'Ra', 'Giờ'], (S.att || []).filter(a => a.u === user.fullName).reverse().map(a => [a.d, a.i, a.o || tag('Thiếu check-out', 'bad'), hrs(a).toFixed(2)]));
}
render();

document.addEventListener('change', e => { if (e.target.id === 'pay-mo') { payMo = e.target.value; render(); } });

/* Owner chọn ảnh cho từng món: thu nhỏ về 320px rồi lưu trong trình duyệt */
document.addEventListener('change', e => {
  const f = e.target.dataset && e.target.dataset.img && e.target.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { const im = new Image(); im.onload = () => {
    const s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 320;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320);
    g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 320, 320);
    const it = item(e.target.dataset.img); it.img = c.toDataURL('image/jpeg', .8);
    lg('Đổi ảnh món ' + it.n); save(); render();
  }; im.src = rd.result; };
  rd.readAsDataURL(f);
});
