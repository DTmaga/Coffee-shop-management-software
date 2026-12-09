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
  {phone:'0900000001', role:'owner', fullName:'Nguyễn Văn Minh', roleLabel:'Chủ quán'},
  {phone:'0900000002', role:'staff', fullName:'Nguyễn Thị Lan',  roleLabel:'Nhân viên'},
  {phone:'0900000003', role:'barista', fullName:'Trần Quốc Bảo', roleLabel:'Barista'}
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
let payMo = '', payExp = 0, user = null, view = '', cart = [], payId = null, optId = null, pay = 'VietQR', cancelId = null, cat = 'Tất cả', adjId = null, soldId = null;

/* ---------- Xác thực Backend ---------- */
const BACKEND_ORIGIN = (location.protocol === 'http:' || location.protocol === 'https:') && location.port === '8080'
  ? ''
  : `http://${location.hostname || 'localhost'}:8080`;
const API_BASE = `${BACKEND_ORIGIN}/api/v1`;
const AUTH_STORAGE_KEY = 'coffee_shop_auth_v1';
const DEVICE_TOKEN_KEY = 'coffee_shop_device_token_v1';
const DEVICE_TOKEN_DEFAULT = 'dev-counter-device-token';
// Mỗi tab có phiên đăng nhập riêng: Staff ở tab này không ghi đè phiên Barista ở tab khác.
localStorage.removeItem(AUTH_STORAGE_KEY); // Dọn token dùng chung từ phiên bản cũ.
let authToken = sessionStorage.getItem(AUTH_STORAGE_KEY) || '';
let authSession = null;
let backendMenuLoaded = false;
let hrData = {users: [], shifts: [], attendance: [], expenses: [], auditLogs: [], payroll: null, dashboard: null, meAttendance: [], mePayroll: null};
let shiftFormState = {day: '1', slot: '06:00-10:00', userId: '', position: ''};
let shiftDeleteMode = false;
const deviceToken = () => sessionStorage.getItem(DEVICE_TOKEN_KEY) || DEVICE_TOKEN_DEFAULT;
const localDateTime = value => value ? new Date(value).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit', second:'2-digit', timeZone:'Asia/Ho_Chi_Minh'}) : '';
async function refreshHrData() {
  if (!user) return;
  const month = today().slice(0, 7);
  if (user.personal) {
    const [shifts, attendance, payroll] = await Promise.all([
      apiRequest('/me/shifts'), apiRequest(`/me/attendance?month=${month}`), apiRequest(`/me/payroll?month=${month}`),
    ]);
    hrData.meShifts = shifts; hrData.meAttendance = attendance; hrData.mePayroll = payroll; return;
  }
  if (user.role !== 'owner') {
    const shifts = await apiRequest('/shifts');
    hrData.myShifts = shifts;
    // Attendance history is restricted to personal mode; keep work-mode login
    // independent from the /me/attendance endpoint.
    hrData.myAttendance = [];
    return;
  }
  const shiftDate = $('#sh-week-date')?.value || today();
  const [shiftYear, shiftMonth, shiftDay] = shiftDate.split('-').map(Number);
  const selected = new Date(Date.UTC(shiftYear, shiftMonth - 1, shiftDay));
  const weekStart = new Date(Date.UTC(shiftYear, shiftMonth - 1, shiftDay - ((selected.getUTCDay() + 6) % 7)));
  const weekEnd = new Date(weekStart); weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const isoDate = date => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  const [users, shifts, attendance, expenses, payroll, dashboard, report, daily, auditLogs] = await Promise.all([
    apiRequest('/users?page=1&page_size=200'), apiRequest(`/shifts?from=${isoDate(weekStart)}&to=${isoDate(weekEnd)}`),
    apiRequest('/attendance?page=1&page_size=200&from=' + month + '-01&to=' + month + '-31'),
    apiRequest(`/expenses?month=${month}`), apiRequest(`/payroll/periods/${payMo || month}`), apiRequest('/dashboard'),
    apiRequest(`/reports/months/${month}`), apiRequest(`/reports/daily/${today()}`),
    apiRequest('/audit-logs?page=1&page_size=200'),
  ]);
  hrData.users = pageRows(users); hrData.shifts = pageRows(shifts); hrData.attendance = pageRows(attendance);
  hrData.expenses = pageRows(expenses); hrData.auditLogs = pageRows(auditLogs); hrData.payroll = payroll; hrData.dashboard = dashboard; hrData.report = report; hrData.daily = daily;
}

async function refreshAuditLogs() {
  if (!authToken || user?.role !== 'owner' || user.personal) return;
  const data = await apiRequest('/audit-logs?page=1&page_size=200');
  hrData.auditLogs = pageRows(data);
  if (view === 'log' && user?.role === 'owner') render();
}

async function apiRequest(path, {method = 'GET', body, token = authToken, headers = {}} = {}) {
  const options = { method, headers: {...headers} };
  if (body !== undefined) {
    if (body instanceof FormData) {
      options.body = body;
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }
  if (token) options.headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new Error('Không thể kết nối Backend. Hãy kiểm tra server tại localhost:8080.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data?.error?.message || `Yêu cầu thất bại (${response.status})`);
    err.status = response.status;
    err.code = data?.error?.code;
    err.details = data?.error?.details || {};
    throw err;
  }
  return data;
}

function mapBackendUser(data) {
  const apiUser = data.user;
  const session = data.session;
  const roles = Array.isArray(apiUser.roles) ? apiUser.roles : [];
  const personal = session.mode === 'personal';
  const role = personal
    ? (roles.includes('staff') ? 'staff' : 'barista')
    : (roles.includes('owner') ? 'owner' : session.position);
  const roleLabels = {owner: 'Chủ quán', staff: 'Nhân viên', barista: 'Barista'};
  if (!role || !roleLabels[role]) throw new Error('Backend trả về vai trò hoặc vị trí làm việc không hợp lệ.');
  authSession = session;
  return {
    id: apiUser.id,
    phone: apiUser.phone,
    fullName: apiUser.full_name,
    roles,
    role,
    roleLabel: personal ? 'Xem cá nhân' : roleLabels[role],
    personal,
  };
}

async function restoreAuthSession() {
  if (!authToken) { render(); return; }
  try {
    const data = await apiRequest('/auth/me');
    user = mapBackendUser(data);
    await refreshBackendMenuSafely();
    await refreshBackendOrders();
    await loadInventoryReasons().catch(error => console.warn('Không tải được lý do kho:', error.message));
    await refreshBackendInventory();
    await refreshHrData().catch(error => console.warn('Không tải được dữ liệu nhân sự:', error.message));
    view = user.personal ? 'me' : user.role === 'owner' ? 'dash' : user.role === 'staff' ? 'pos' : 'queue';
  } catch (error) {
    authToken = '';
    authSession = null;
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    user = null;
    if (error.status !== 401) console.warn('Không thể khôi phục phiên đăng nhập:', error.message);
  }
  render();
}

async function changePasswordIfRequired(currentPassword) {
  const first = window.prompt('Tài khoản yêu cầu đổi mật khẩu. Nhập mật khẩu mới (ít nhất 6 ký tự):');
  if (first === null) throw new Error('Bạn cần đổi mật khẩu để tiếp tục sử dụng tài khoản. Hãy đăng nhập lại để thực hiện.');
  const second = window.prompt('Nhập lại mật khẩu mới:');
  if (second === null) throw new Error('Bạn đã hủy thao tác đổi mật khẩu.');
  if (first.length < 6) throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
  if (first !== second) throw new Error('Hai lần nhập mật khẩu mới không khớp.');
  await apiRequest('/auth/change-password', {
    method: 'POST', body: {current_password: currentPassword, new_password: first},
  });
}

/* ---------- Tiện ích ---------- */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => n.toLocaleString('vi-VN') + 'đ';
const sizeVolume = code => code === 'M' ? 450 : code === 'L' ? 700 : null;
const availableSizesOf = it => Array.isArray(it.backendSizes)
  ? it.backendSizes.map(size => size.size_code)
  : sizesOf(it);
const today = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'});
const now = () => new Date().toTimeString().slice(0, 5);
const inv  = id => S.inv.find(i => i.id === id);
const item = id => S.menu.find(i => i.id == id);
const cost = it => Object.entries(it.r).reduce((s, [k, v]) => s + v * inv(k).cost, 0);
const reserved = k => S.orders.filter(o => ['unpaid','paid','making'].includes(o.s)).reduce((s, o) => s + o.i.reduce((a, c) => a + (recipe(c)[k] || 0) * c.q, 0), 0);
const soldOut = it => it.backendAvailable !== undefined ? !it.backendAvailable : !!it.so || Object.entries(it.r || {}).some(([k, v]) => inv(k).q - reserved(k) < v);
const lg = x => { (S.log = S.log || []).unshift({x, by: user ? user.fullName : '', h: now()}); };
const level = i => i.q < i.min / 2 ? 'bad' : i.q < i.min ? 'warn' : 'ok';
/* Tùy chọn món (dữ liệu demo): size đổi giá + hệ số recipe, topping có giá + nguyên liệu riêng */
const SIZES = {M: {p: 0, m: 1}, L: {p: 0, m: 1.3}};
const DEF_IMG = {'Cà phê đen':'den', 'Cà phê sữa':'sua', 'Cà phê muối':'muoi', 'Bạc xỉu':'baxiu', 'Cacao đá/nóng':'cacao', 'ChocoMint':'chocomint',
  'Trà ô long nhài sữa':'olongnhai', 'Trà sữa ô long dâu':'ts_dau', 'Trà sữa ô long đào':'ts_dao',
  'Trà lài đắc thơm':'tra_dacthom', 'Trà lài vải hoa hồng':'tra_vai', 'Trà đào':'tra_dao', 'Trà đào cam':'tra_daocam', 'Trà ổi hồng':'oihong', 'Trà sen vàng':'senvang',
  'Matcha latte':'matcha_latte', 'Matcha latte dâu':'matcha_dau', 'Matcha kem muối':'matcha_muoi'};
const resolveAsset = url => {
  if (!url) return '';
  if (url.startsWith('/uploads/')) return `${BACKEND_ORIGIN}${url}`;
  if (url.startsWith('/images/')) return url.slice(1);
  return url;
};
const imgOf = i => resolveAsset(i.img) || ('images/' + (DEF_IMG[i.n] || 'sua') + '.jpg');
const missing = it => Object.entries(it.r).filter(([k, v]) => inv(k).q - reserved(k) < v).map(([k]) => inv(k).name);
const sizesOf = it => Array.isArray(it.backendSizes) ? it.backendSizes.filter(s => s.available !== false).map(s => s.size_code) : Object.keys(SIZES).filter(k => k === 'M' || it.l);
let TOPS = [{id:'tv', n:'Thạch vải', p:10000, r:{tv:50}}, {id:'td', n:'Thạch đào', p:10000, r:{td:50}}, {id:'to', n:'Thạch ổi', p:10000, r:{to:50}}, {id:'p1', n:'Trân châu ô long', p:10000, r:{p1:50}}, {id:'p2', n:'Trân châu 3Q', p:10000, r:{p2:50}}, {id:'p3', n:'Trân châu khoai môn', p:10000, r:{p3:50}}, {id:'pm', n:'Phô mai viên', p:10000, r:{pm:40}}];
const METHODS = {VietQR: '#1A3C8C'}; // Backend hiện chỉ hỗ trợ thanh toán QR, Staff xác nhận thủ công.
const PAY_SEC = 90;  /* QR tự đóng sau 90 giây */
const WASTE_REASONS = [['Lỗi pha chế', true], ['Nguyên liệu hỏng / hết hạn', false], ['Máy hư', false]];
const SOLD_REASONS = ['Máy hư', 'Nguyên liệu hỏng', 'Thiếu nguyên liệu', 'Sự cố khác'];
const REQ_REASONS = ['Sắp hết', 'Đã hết', 'Cần gấp cho ca sau', 'Nguyên liệu hỏng / hết hạn'];
let SUGAR = ['100%', '70%', '50%', '30%', '0%'], ICE = ['100%', '50%', 'Không đá'];
const topOf = id => TOPS.find(t => t.id === id);

async function loadBackendMenu() {
  const data = await apiRequest('/menu');
  if (!Array.isArray(data.categories) || !Array.isArray(data.toppings)) {
    throw new Error('Dữ liệu Menu từ Backend không đúng định dạng.');
  }

  const localItems = new Map(S.menu.map(i => [i.n, i]));
  S.menu = data.categories.flatMap(category => (category.items || []).map(apiItem => {
    const local = localItems.get(apiItem.name) || {};
    const sizes = Array.isArray(apiItem.sizes) ? apiItem.sizes : (apiItem.backendSizes || []);
    const sizeM = sizes.find(s => s.size_code === 'M');
    const sizeL = sizes.find(s => s.size_code === 'L');
    return {
      ...local,
      id: local.id ?? apiItem.id,
      apiId: apiItem.id,
      n: apiItem.name,
      c: category.name,
      p: sizeM?.price ?? local.p ?? 0,
      l: sizeL?.price ?? null,
      img: apiItem.image_url || local.img || '',
      r: local.r || {},
      backendRecipes: Object.fromEntries(sizes.map(size => [size.size_code, size.recipe || []])),
      backendAvailable: apiItem.available !== false,
      backendSizes: sizes,
      backendSoldOut: apiItem.sold_out || null,
      missingIngredients: apiItem.missing_ingredients || [],
    };
  }));

  const previousToppings = new Map(TOPS.map(t => [t.n, t]));
  TOPS = data.toppings.map(apiTopping => {
    const local = previousToppings.get(apiTopping.name) || {};
    return {
      ...local,
      id: local.id ?? `api-${apiTopping.id}`,
      apiId: apiTopping.id,
      n: apiTopping.name,
      p: apiTopping.price,
      r: local.r || {},
      backendRecipe: apiTopping.recipe || apiTopping.backendRecipe || [],
      available: apiTopping.available !== false,
      backendSoldOut: apiTopping.sold_out || null,
    };
  });

  const sugar = data.options?.find(option => option.code === 'sugar')?.values;
  const ice = data.options?.find(option => option.code === 'ice')?.values;
  if (Array.isArray(sugar) && sugar.length) SUGAR = sugar;
  if (Array.isArray(ice) && ice.length) ICE = ice;

  backendMenuLoaded = true;
  return data;
}

async function refreshBackendMenuSafely() {
  try {
    await loadBackendMenu();
  } catch (error) {
    backendMenuLoaded = false;
    console.warn('Không tải được Menu từ Backend:', error.message);
    toast('Không tải được Menu từ máy chủ. Vui lòng tải lại trang hoặc đăng nhập lại.');
  }
}

// ---------- Đồng bộ Order với Backend ----------
let backendOrdersLoaded = false;
let cancelReasons = [];
const backendStatusToLocal = {unpaid: 'unpaid', paid: 'paid', making: 'making', ready: 'ready', done: 'done', cancelled: 'cancel'};

function mapBackendOrder(order) {
  const localItems = (order.items || []).map(line => {
    const menuItem = S.menu.find(x => Number(x.apiId ?? x.id) === Number(line.menu_item_id)) || S.menu.find(x => x.n === line.item_name);
    const localToppings = (line.toppings || []).map(top => {
      const found = TOPS.find(t => Number(t.apiId) === Number(top.topping_id)) || TOPS.find(t => t.n === top.name);
      return found?.id ?? `api-${top.topping_id}`;
    });
    return {
      id: menuItem?.id ?? line.menu_item_id,
      size: line.size_code,
      tops: localToppings,
      sugar: line.sugar || '100%',
      ice: line.ice || '100%',
      note: line.note || '',
      q: line.quantity,
      p: Number(line.unit_price ?? line.price ?? 0),
      c: line.unit_cost ?? 0,
      apiLineId: line.id,
    };
  });
  const created = order.created_at ? new Date(order.created_at) : new Date();
  const delivered = order.delivered_at ? new Date(order.delivered_at) : null;
  const deliveredValid = delivered && !Number.isNaN(delivered.getTime()) ? delivered : null;
  return {
    id: order.id,
    orderNumber: order.order_number,
    i: localItems,
    t: order.total_amount,
    c: localItems.reduce((sum, line) => sum + Number(line.c || 0) * Number(line.q || 0), 0),
    name: order.customer_name || '',
    pay: order.payment_method || 'QR',
    s: backendStatusToLocal[order.status] || order.status,
    h: created.toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Ho_Chi_Minh'}),
    createdAt: created.getTime(),
    deliveredAt: deliveredValid?.getTime() ?? null,
    deliveredTime: deliveredValid ? deliveredValid.toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Ho_Chi_Minh'}) : '',
    d: order.business_date || today(),
    paidBy: order.paid_by?.full_name || '',
    paidAt: order.paid_at || null,
    reason: order.cancel_reason || '',
    backend: true,
  };
}

function showBaristaRecipe(line) {
  const menuItem = item(line.id);
  if (!menuItem) { toast('Không tìm thấy thông tin món trong menu.'); return; }
  const ingredients = new Map();
  const addRecipe = (recipeLines, multiplier = 1) => {
    (recipeLines || []).forEach(entry => {
      const ingredientId = Number(entry.ingredient_id);
      const ingredient = S.inv.find(row => Number(row.backendId) === ingredientId);
      const key = Number.isFinite(ingredientId) ? `api-${ingredientId}` : entry.ingredient_name;
      const current = ingredients.get(key) || {name: ingredient?.name || entry.ingredient_name || 'Nguyên liệu', unit: ingredient?.u || '', quantity: 0};
      current.quantity += Number(entry.quantity || 0) * multiplier;
      ingredients.set(key, current);
    });
  };

  const apiRecipe = menuItem.backendRecipes?.[line.size];
  if (Array.isArray(apiRecipe)) addRecipe(apiRecipe);
  else Object.entries(menuItem.r || {}).forEach(([key, quantity]) => {
    const ingredient = inv(key);
    const mapKey = ingredient?.backendId ? `api-${ingredient.backendId}` : key;
    ingredients.set(mapKey, {name: ingredient?.name || key, unit: ingredient?.u || '', quantity: Number(quantity) * (SIZES[line.size]?.m || 1)});
  });

  (line.tops || []).forEach(topId => {
    const topping = topOf(topId);
    if (Array.isArray(topping?.backendRecipe)) addRecipe(topping.backendRecipe);
    else Object.entries(topping?.r || {}).forEach(([key, quantity]) => {
      const ingredient = inv(key);
      const mapKey = ingredient?.backendId ? `api-${ingredient.backendId}` : key;
      const current = ingredients.get(mapKey) || {name: ingredient?.name || key, unit: ingredient?.u || '', quantity: 0};
      current.quantity += Number(quantity);
      ingredients.set(mapKey, current);
    });
  });

  const title = `${line.size || 'M'} · ${menuItem.n}`;
  $('#barista-recipe-title').textContent = title;
  const rows = [...ingredients.values()].map(ingredient => {
    const li = document.createElement('li');
    li.textContent = `${ingredient.quantity}${ingredient.unit ? ` ${ingredient.unit}` : ''} ${ingredient.name}`;
    return li;
  });
  $('#barista-recipe-list').replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement('li'), {textContent: 'Chưa có định lượng công thức cho món này.'})]));
  const options = [line.sugar ? `Đường ${line.sugar}` : '', line.ice ? `Đá ${line.ice}` : '', line.note ? `Ghi chú: ${line.note}` : ''].filter(Boolean);
  $('#barista-recipe-options').textContent = options.join(' · ') || 'Không có tùy chọn thêm.';
  $('#dlg-barista-recipe').showModal();
}

async function refreshBackendOrders({silent = true} = {}) {
  if (!authToken || !user || user.personal) return;
  try {
    const data = await apiRequest('/orders?page=1&page_size=200');
    const rows = Array.isArray(data) ? data : (data.items || data.data || []);
    S.orders = rows.map(mapBackendOrder);
    backendOrdersLoaded = true;
    if (payId && !S.orders.some(o => o.id === payId && o.s === 'unpaid')) payId = null;
    if (!silent) render();
  } catch (error) {
    backendOrdersLoaded = false;
    if (!silent) toast(`Không tải được đơn hàng: ${error.message}`);
    else console.warn('Không đồng bộ được Order:', error.message);
  }
}


// ---------- Đồng bộ kho và yêu cầu nhập với Backend ----------
let backendInventoryLoaded = false;
let inventoryReasons = {adjustment: [], stock_request: [], request_reject: [], waste: []};
let stockRequestMode = false;
let selectedStockRequests = new Set();
const inventoryLocalIds = new Map((D0.inv || []).map(i => [i.name, i.id]));

function pageRows(data) {
  return Array.isArray(data) ? data : (data?.items || data?.data || []);
}
function mapBackendIngredient(row) {
  const localId = inventoryLocalIds.get(row.name) || `api-${row.id}`;
  const old = S.inv.find(x => x.id === localId) || {};
  const unit = row.usage_unit === 'piece' ? 'cái' : row.usage_unit;
  return {
    ...old, id: localId, backendId: row.id, name: row.name, u: unit,
    q: Number(row.on_hand ?? 0), available: Number(row.available ?? row.on_hand ?? 0),
    reserved: Number(row.reserved ?? 0), min: Number(row.low_stock_threshold ?? 0),
    cost: Number(row.last_unit_cost ?? old.cost ?? 0), conversion_factor: Number(row.conversion_factor || 1), purchase_unit: row.purchase_unit, needsRecount: !!row.needs_recount,
    stockLevel: row.stock_level,
  };
}
function mapBackendStockRequest(row) {
  return {
    id: row.id, backendId: row.id, ingredientId: row.ingredient_id,
    n: row.ingredient_name || 'Nguyên liệu', why: row.reason || '',
    by: row.requested_by?.full_name || '', h: row.created_at ? new Date(row.created_at).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit', timeZone:'Asia/Ho_Chi_Minh'}) : '',
    st: row.status === 'fulfilled' ? 'done' : row.status,
    note: row.note || '', suggested: row.suggested_quantity,
  };
}
function mapBackendMove(row) {
  const type = ({stock_in:'in', sale:'out', adjustment:'adj', waste:'waste'})[row.type] || 'out';
  const qty = Number(row.quantity_change || 0);
  const sign = qty > 0 ? '+' : '';
  const unit = S.inv.find(i => i.backendId === row.ingredient_id)?.u || '';
  const amount = `${row.ingredient_name || 'Nguyên liệu'} ${sign}${qty} ${unit}`;
  const extra = row.reason ? ` · ${row.reason}` : '';
  const by = row.performed_by?.full_name ? ` · ${row.performed_by.full_name}` : '';
  return {t:type, x:amount + extra + by, h:row.created_at ? new Date(row.created_at).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit', timeZone:'Asia/Ho_Chi_Minh'}) : ''};
}
async function loadInventoryReasons() {
  const types = Object.keys(inventoryReasons);
  await Promise.all(types.map(async type => {
    const data = await apiRequest(`/reasons?type=${encodeURIComponent(type)}&active_only=true`);
    inventoryReasons[type] = pageRows(data);
  }));
}
async function refreshBackendInventory({silent = true} = {}) {
  if (!authToken || !user || user.personal || !['owner', 'barista'].includes(user.role)) return;
  try {
    const [ingredientsData, requestsData] = await Promise.all([
      apiRequest('/ingredients'),
      apiRequest('/stock-requests?page=1&page_size=100'),
    ]);
    const ingredients = pageRows(ingredientsData);
    const requests = pageRows(requestsData);
    const mapped = ingredients.map(mapBackendIngredient);
    // Backend là nguồn dữ liệu chuẩn: kể cả danh sách rỗng cũng phải xóa dữ liệu kho demo cũ.
    S.inv = [...mapped, ...S.inv.filter(i => !i.backendId && !mapped.some(m => m.id === i.id))];
    S.reqs = requests.map(mapBackendStockRequest);
    if (user.role === 'owner') {
      const txData = await apiRequest('/inventory/transactions?page=1&page_size=50');
      S.moves = pageRows(txData).map(mapBackendMove);
    }
    backendInventoryLoaded = true;
    if (!silent) render();
  } catch (error) {
    backendInventoryLoaded = false;
    console.warn('Không đồng bộ được Inventory:', error.message);
    if (!silent) toast(`Không tải được kho từ Backend: ${error.message}`);
  }
}
function backendIngredient(localId) {
  const ingredient = inv(localId);
  if (!ingredient?.backendId) throw new Error('Không tìm thấy mã nguyên liệu trên Backend. Hãy tải lại trang.');
  return ingredient;
}
function reasonId(type, label) {
  const rows = inventoryReasons[type] || [];
  const found = rows.find(r => r.label === label) || rows[0];
  if (!found) throw new Error(`Backend chưa có lý do hợp lệ cho ${type}.`);
  return found.id;
}
async function submitBackendStockIn(localIngredientId, purchaseQuantity, purchaseUnitPrice, requestId = null) {
  const ingredient = backendIngredient(localIngredientId);
  const quantity = Number(purchaseQuantity), unitPrice = Number(purchaseUnitPrice);
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('Số lượng nhập phải lớn hơn 0.');
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('Đơn giá nhập không hợp lệ.');
  await apiRequest('/stock-in', {
    method: 'POST',
    body: {
      ingredient_id: ingredient.backendId,
      purchase_quantity: quantity,
      purchase_unit_price: unitPrice,
      request_id: requestId,
      note: requestId ? `Nhập kho theo yêu cầu #${requestId}` : 'Nhập kho từ giao diện Owner',
    },
  });
  await refreshBackendInventory();
  await refreshBackendMenuSafely();
}

async function loadCancelReasons() {
  if (!cancelReasons.length) {
    const data = await apiRequest('/reasons?type=cancel&active_only=true');
    cancelReasons = pageRows(data);
  }
  const select = $('#cancel-reason-backend');
  select.replaceChildren(...cancelReasons.map(r => new Option(r.label, String(r.id))));
  if (!cancelReasons.length) throw new Error('Backend chưa cấu hình lý do hủy.');
}

const recipe = l => {
  const r = {};
  Object.entries(item(l.id).r).forEach(([k, v]) => r[k] = Math.round(v * SIZES[l.size].m));
  l.tops.forEach(t => Object.entries(topOf(t).r).forEach(([k, v]) => r[k] = (r[k] || 0) + v));
  return r;
};
const unitP = l => {
  const it = item(l.id);
  const apiSize = it.backendSizes?.find(s => s.size_code === l.size);
  const basePrice = apiSize?.price ?? (l.size === 'L' && it.l || it.p);
  return basePrice + l.tops.reduce((s, t) => s + (topOf(t)?.p || 0), 0);
};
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
  const td = today(), mo = td.slice(0, 7), dashboard = hrData.dashboard;
  const dOf = o => o.d || td;
  const okO = S.orders.filter(o => o.s === 'ready' || o.s === 'done');
  const monthO = okO.filter(o => dOf(o).startsWith(mo));
  const days = new Set(monthO.map(dOf)).size || 1;
  const row = (name, qty, cls) => { const r = make('t-low', {name, qty}); if (cls) $('.tag', r).classList.add(cls); return r; };
  $('#d-date').textContent = 'Hôm nay ' + td;
  const summary = hrData.report || {};
  $('#d-avgrev').textContent = money(summary.avg_daily_revenue || 0);
  $('#d-avgprofit').textContent = money(summary.trading_days ? Math.round(summary.gross_profit / summary.trading_days) : 0);
  $('#d-reqn').textContent = money(summary.net_profit || 0);
  const attendanceAlerts = new Map();
  const allAttendance = [...hrData.attendance, ...(dashboard?.attendance_today || []), ...(dashboard?.missing_checkouts || [])];
  for (const attendance of allAttendance) {
    const reasons = [];
    if (attendance.status === 'absent') reasons.push('Không check-in');
    else if (attendance.status === 'missing_checkout') reasons.push('Thiếu check-out');
    if (attendance.check_in_at && attendance.late_minutes > 0) reasons.push(`Check-in trễ ${attendance.late_minutes} phút`);
    if (attendance.check_out_at && attendance.early_leave_minutes > 0) reasons.push(`Check-out sớm ${attendance.early_leave_minutes} phút`);
    if (reasons.length) attendanceAlerts.set(attendance.id, {attendance, reasons});
  }
  const alertRows = [...attendanceAlerts.values()].map(({attendance, reasons}) =>
    row(`${attendance.user?.full_name || ''} · ${attendance.date}`, reasons.join(' · '), reasons.some(reason => reason.startsWith('Không check-in') || reason.startsWith('Thiếu check-out')) ? 'bad' : 'warn'));
  fill($('#d-miss-list'), alertRows, $('#d-miss-empty'));
  const dayReport = hrData.daily || {};
  fill($('#d-eod'), [row('Tổng doanh thu', money(dayReport.revenue || 0)), row('Số đơn', dayReport.order_count || 0), row('Đơn hủy / hoàn', dayReport.cancelled_count || 0), row('Hao hụt', money(dayReport.waste_cost || 0))]);
  fill($('#d-top'), (dashboard?.top_items || []).map(x => row(x.name, `${x.quantity} ly`)), $('#d-top-empty'));
  fill($('#d-stockst'), [...S.inv].sort((a, b) => ({bad: 0, warn: 1, ok: 2}[level(a)] - {bad: 0, warn: 1, ok: 2}[level(b)])).map(i => row(i.name, `${i.q} ${i.u} · ${STOCK_LABEL[level(i)]}`, level(i))));
  fill($('#d-reqs'), (dashboard?.pending_stock_requests || S.reqs.filter(r => !r.st || r.st === 'pending')).map(r => row(r.ingredient_name || r.n, `${r.requested_by?.full_name || r.by || ''} · ${r.created_at ? localDateTime(r.created_at) : r.h || ''}`, 'warn')), $('#d-reqs-empty'));

  fill($('#log-list'), (hrData.auditLogs || []).map(entry => make('t-move', {
    tag: entry.action,
    text: `${entry.summary}${entry.actor?.full_name ? ` · Thực hiện bởi ${entry.actor.full_name}` : ' · Hệ thống'}`,
    time: entry.created_at ? localDateTime(entry.created_at) : '',
  })), $('#log-empty'));

  fill($('#att-list'), [...hrData.attendance].reverse().map(a => row(`${a.user?.full_name || ''} · ${a.date}`, `${localDateTime(a.check_in_at) || '—'} – ${localDateTime(a.check_out_at) || '—'} · ${a.status}`, a.status === 'completed' ? 'ok' : 'warn')), $('#att-empty'));
  fill($('#cost-list'), hrData.expenses.map(e => row(`${e.name} (${e.category})`, money(e.amount))), $('#cost-empty'));

  // Render các mục Owner còn dùng container #x-* (Menu, đơn hàng, nhân viên,
  // ca làm, lương). Yêu cầu nhập riêng đã được gộp vào màn Kho.
  renderX();

  /* Kho */
  fill($('#inv-body'), [...S.inv].sort((a, b) => ({bad: 0, warn: 1, ok: 2}[level(a)] - {bad: 0, warn: 1, ok: 2}[level(b)])).map(i => {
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
     make('t-req', {name: r.n, meta: `${r.why ? r.why + ' · ' : ''}${r.by} · ${r.h}${r.suggested ? ` · Đề xuất ${r.suggested}` : ''}`}, r.id)), $('#req-empty'));
  fill($('#inv-moves'), S.moves.slice(0, 12).map(moveRow), $('#inv-moves-empty'));
}

/* ---------- Nhân viên: Tạo order ---------- */
function renderPos() {
  $$('[data-action="cat"]').forEach(b => b.classList.toggle('on', b.dataset.value === cat));

  fill($('#menu-grid'), S.menu.filter(i => cat === 'Tất cả' || i.c === cat).map(i => {
    const so = soldOut(i);
    const availableSizes = availableSizesOf(i);
    const sizeLabel = availableSizes.length ? ` (${availableSizes.join('/')})` : '';
    const r = make('t-item', {name: `${i.n}${sizeLabel}`, price: money(i.p)}, i.id);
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
  const queueVisible = view === 'orders';
  $('#pos-main').hidden = queueVisible || !!po;
  $('#pos-queue').hidden = !queueVisible || !!po;
  $('.ready-orders-pos').hidden = queueVisible || !!po;
  $('#pos-pay').hidden = !po;
  if (po) {
    $('#pay-title').textContent = `Order #${po.orderNumber || po.id}${po.name ? ' · ' + po.name : ''}`;
    fill($('#pay-lines'), po.i.map(c => make('t-low', {name: `${c.q} × ${item(c.id).n} (${desc(c)})`, qty: money(c.p * c.q)})));
    $('#pay-total').textContent = money(po.t);
    $('#pay-methods').replaceChildren(...Object.keys(METHODS).map(m => {
      const b = document.createElement('button');
      b.className = 'pill' + (m === pay ? ' on' : ''); b.textContent = m;
      b.dataset.action = 'pay'; b.dataset.value = m; return b;
    }));
    $('#pay-qr').style.color = METHODS[pay];
    $('#pay-qr').innerHTML = qrSvg(po.id);
    $('#pay-note').textContent = `Mã QR minh họa. Sau khi kiểm tra giao dịch chuyển khoản, Staff nhấn xác nhận để Backend chuyển đơn sang Đã thanh toán.`;
    $('#pay-cancel').dataset.value = po.id;
  }
}

/* ---------- Nhân viên: Xử lý order ---------- */
function renderQueue() {
  const staffUnpaidColumn = $('#pos-queue [data-staff-hide-unpaid]');
  if (staffUnpaidColumn) staffUnpaidColumn.hidden = user?.role === 'staff';
  $$('#pos-queue .col[data-status], #screen-barista .col[data-status]').forEach(col => {
    const staffPaidQueue = user?.role === 'staff' && col.closest('#pos-queue') && col.dataset.status === 'paid';
    const list = S.orders.filter(o => staffPaidQueue
      ? ['paid', 'making'].includes(o.s)
      : o.s === col.dataset.status);
    $('.count', col).textContent = list.length;
    fill($('.col-list', col), list.map(o => {
      const r = make('t-order', {id: '#' + (o.orderNumber || o.id) + (o.name ? ' · ' + o.name : ''), time: o.h}, o.id);
      $('.ord-items', r).replaceChildren(...o.i.map((c, index) => {
        const d = document.createElement('div');
        d.textContent = `${c.q} × ${item(c.id).n} (${desc(c)})`;
        if (user?.role === 'barista' && o.s === 'making') {
          d.className = 'barista-recipe-trigger';
          d.tabIndex = 0;
          d.setAttribute('role', 'button');
          d.dataset.action = 'barista-recipe';
          d.dataset.value = JSON.stringify({orderId: o.id, lineIndex: index});
        }
        return d;
      }));
      const nb = $('[data-action="next"]', r), cb = $('[data-action="cancel"]', r);
      nb.textContent = col.dataset.btn; nb.hidden = !col.dataset.btn;
      cb.hidden = !col.dataset.cancel || !['unpaid', 'paid'].includes(o.s);
      return r;
    }));
  });
  const ready = S.orders.filter(o => o.s === 'ready');
  ['pos', 'queue'].forEach(target => {
    const count = $(`#ready-count-${target}`);
    const list = $(`#ready-list-${target}`);
    if (!count || !list) return;
    count.textContent = ready.length;
    fill(list, ready.map(o => {
    const row = document.createElement('div');
    row.className = 'ready-order';
    const details = document.createElement('div');
    details.className = 'ready-details';
    const name = document.createElement('button');
    name.className = 'ready-name';
    name.dataset.action = 'order-detail'; name.dataset.value = o.id;
    name.textContent = o.name || `Đơn #${o.orderNumber || o.id}`;
    const summary = document.createElement('div');
    summary.className = 'ready-summary';
    const itemNames = [...new Set(o.i.map(c => item(c.id)?.n || 'Món'))];
    const shownNames = itemNames.slice(0, 2).map(n => {
      const quantity = o.i.filter(c => (item(c.id)?.n || 'Món') === n).reduce((sum, c) => sum + Number(c.q || 0), 0);
      return `${n} ×${quantity}`;
    });
    if (itemNames.length > 2) shownNames.push(`+${itemNames.length - 2}`);
    summary.textContent = shownNames.join(' · ');
    summary.title = shownNames.join(' · ');
    details.append(name, summary);
    const delivered = document.createElement('button');
    delivered.className = 'btn'; delivered.dataset.action = 'deliver'; delivered.dataset.value = o.id;
    delivered.textContent = 'Đã giao';
    row.append(details, delivered);
    return row;
    }));
  });
  const doneCount = $('#done-count-pos');
  const doneList = $('#done-list-pos');
  if (doneCount && doneList) {
    const deliveredOrders = S.orders.filter(order => order.s === 'done').sort((a, b) =>
      (b.deliveredAt ?? b.createdAt ?? 0) - (a.deliveredAt ?? a.createdAt ?? 0));
    doneCount.textContent = deliveredOrders.length;
    const header = document.createElement('div');
    header.className = 'done-order-row done-order-header';
    ['#', 'Khách', 'Món', 'Tổng', 'Trạng thái', 'Thanh toán', 'Thời gian', 'Lý do', 'Chi tiết'].forEach(label => {
      const cell = document.createElement('span');
      cell.textContent = label;
      header.append(cell);
    });
    const rows = deliveredOrders.map(order => {
      const row = document.createElement('div');
      row.className = 'done-order-row';
      const name = document.createElement('button');
      name.className = 'ready-name';
      name.dataset.action = 'order-detail'; name.dataset.value = order.id;
      name.textContent = `#${order.orderNumber || order.id}`;
      const customer = document.createElement('span');
      customer.textContent = order.name || '—';
      const summary = document.createElement('span');
      summary.className = 'done-order-items';
      summary.textContent = order.i.map(line => `${line.q}× ${item(line.id)?.n || 'Món'}`).join(', ');
      const total = document.createElement('span');
      total.textContent = money(order.t);
      const status = document.createElement('span');
      status.className = 'tag ok'; status.textContent = 'Đã giao';
      const payment = document.createElement('span');
      payment.textContent = `${order.pay || 'QR'}${order.paidBy ? ` · ${order.paidBy}` : ''}`;
      const time = document.createElement('span');
      time.textContent = order.deliveredTime || order.h || '—';
      const reason = document.createElement('span');
      reason.textContent = order.reason || '—';
      const detailsButton = document.createElement('button');
      detailsButton.className = 'btn l';
      detailsButton.dataset.action = 'order-detail'; detailsButton.dataset.value = order.id;
      detailsButton.textContent = 'Xem chi tiết';
      row.append(name, customer, summary, total, status, payment, time, reason, detailsButton);
      return row;
    });
    doneList.replaceChildren(header, ...rows);
  }
}

/* ---------- Barista: hàng đợi + nguyên liệu ---------- */
function renderBarista() {
  const t = view === 'stock' ? 'stock' : 'queue';
  $('#screen-barista .sbar-title').textContent = t === 'stock' ? 'Quản lý kho' : 'Xử lý đơn';
  $('#screen-barista .drawer [data-value="queue"]').classList.toggle('on', t === 'queue');
  $('#screen-barista .drawer [data-value="stock"]').classList.toggle('on', t === 'stock');
  $$('#screen-barista [data-view]').forEach(s => s.hidden = s.dataset.view !== t);
  $$('#screen-barista .tabs .pill').forEach(b => b.classList.toggle('on', b.dataset.value === t));
  renderQueue();
  const rank = {bad: 0, warn: 1, ok: 2};
  const sortedInv = [...S.inv].sort((a, b) => rank[level(a)] - rank[level(b)]);
  const makeStockRow = (i, selectable = false) => {
    const lv = level(i);
    const r = make('t-stock-row', {name: i.name, qty: `${i.q} ${i.u}`, status: STOCK_LABEL[lv]});
    $('.tag', r).classList.add(lv);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'stock-request-checkbox';
    checkbox.value = i.backendId || '';
    checkbox.checked = !!i.backendId && selectedStockRequests.has(String(i.backendId));
    checkbox.addEventListener('change', () => checkbox.checked ? selectedStockRequests.add(String(i.backendId)) : selectedStockRequests.delete(String(i.backendId)));
    checkbox.hidden = !selectable || !stockRequestMode || !i.backendId;
    $('.stock-request-option > [data-f="name"]', r).before(checkbox);
    if (selectable && i.backendId) r.addEventListener('click', event => {
      if (!stockRequestMode || event.target === checkbox || checkbox.disabled) return;
      checkbox.checked = !checkbox.checked;
      checkbox.dispatchEvent(new Event('change', {bubbles: true}));
    });
    return r;
  };
  fill($('#stock-low'), sortedInv.filter(i => level(i) !== 'ok').map(i => makeStockRow(i)), $('#stock-low-empty'));
  fill($('#stock-tags'), sortedInv.map(i => makeStockRow(i, true)));
  const stockRequestCard = $('#stock-request-actions')?.closest('.card');
  const requestList = $('#stock-request-selection');
  const stockRows = $('#stock-tags');
  if (stockRows) stockRows.hidden = false;
  if (requestList) {
    requestList.hidden = true;
    const pendingIds = new Set(S.reqs.filter(request => request.st === 'pending').map(request => Number(request.ingredientId)));
    ['#stock-tags'].forEach(selector => $$('.stock-request-checkbox', $(selector)).forEach(checkbox => {
      checkbox.hidden = !stockRequestMode || !checkbox.value;
      const isPending = pendingIds.has(Number(checkbox.value));
      checkbox.disabled = isPending;
      if (isPending) {
        checkbox.checked = false;
        selectedStockRequests.delete(String(checkbox.value));
        checkbox.title = 'Đã có yêu cầu nhập đang chờ xử lý';
      }
    }));
  }
  const requestButton = $('#stock-request-actions [data-action="req"]');
  if (requestButton) {
    requestButton.textContent = stockRequestMode ? 'Quay lại' : 'Báo Owner cần nhập';
    requestButton.dataset.mode = stockRequestMode ? 'cancel' : 'start';
  }
  const stockTitle = stockRequestCard?.querySelector('h2');
  if (stockTitle) stockTitle.textContent = stockRequestMode ? 'Chọn nguyên liệu cần nhập' : 'Nguyên liệu còn lại';
  let confirmButton = $('#stock-request-actions [data-action="req-confirm"]');
  if (stockRequestMode && !confirmButton) {
    confirmButton = document.createElement('button');
    confirmButton.className = 'btn';
    confirmButton.dataset.action = 'req-confirm';
    confirmButton.textContent = 'Xác nhận';
    $('#stock-request-actions').append(confirmButton);
  } else if (!stockRequestMode) confirmButton?.remove();
  fill($('#my-reqs'), S.reqs.filter(q => q.by === user.fullName).slice(-6).map(q => {
    const m = {pending: 'Chờ xử lý', done: 'Đã nhập', rejected: 'Bị từ chối'}[q.st || 'pending'];
    const r = make('t-stock', {text: `${q.n}${q.why ? ' (' + q.why + ')' : ''}: ${m}`}); r.classList.add(q.st === 'done' ? 'ok' : q.st === 'rejected' ? 'bad' : 'warn'); return r;
  }), $('#my-reqs-empty'));
}

const myAtt = () => (S.att || []).find(a => a.u === user.fullName && a.d === today());

function renderSold() {
  $$('.sold-list').forEach(box => fill(box, S.menu.map(i => {
    const isManualSoldOut = i.backendSoldOut?.type === 'manual' || !!i.so;
    const isSoldOut = isManualSoldOut || soldOut(i);
    const st = isManualSoldOut ? `Sự cố${i.so?.reason ? `: ${i.so.reason}` : ''}` : soldOut(i) ? 'Đã Sold out' : 'Đang bán';
    const r = make('t-sold', {name: i.n, status: st, btn: isManualSoldOut ? 'Bật lại' : isSoldOut ? 'Đã Sold out' : 'Đặt Sold out'}, i.id);
    $('.tag', r).classList.add(isManualSoldOut ? 'issue' : soldOut(i) ? 'warn' : 'ok');
    const name = $('[data-f="name"]', r);
    name.className = 'sold-recipe-trigger';
    name.dataset.action = 'sold-recipe';
    name.dataset.value = i.id;
    $('[data-action="soldtoggle"]', r).dataset.value = i.id;
    const actionButton = $('[data-action="soldtoggle"]', r);
    actionButton.disabled = isSoldOut && !isManualSoldOut;
    actionButton.classList.toggle('sold-out-confirmed', isSoldOut && !isManualSoldOut);
    return r;
  })));
}

function showSoldRecipe(id) {
  const it = item(id);
  if (!it) return;
  const lines = Object.entries(it.r || {}).map(([key, quantity]) => {
    const ingredient = inv(key);
    return ingredient ? `${quantity}${ingredient.u} ${ingredient.name}` : `${quantity} ${key}`;
  });
  $('#sold-recipe-name').textContent = it.n;
  $('#sold-recipe-list').replaceChildren(...(lines.length
    ? lines.map(line => { const li = document.createElement('li'); li.textContent = line; return li; })
    : [Object.assign(document.createElement('li'), {textContent: 'Chưa có công thức cho món này.'})]));
  $('#dlg-sold-recipe').showModal();
}

function render() {
  showScreens();
  if (!user) return;
  if (user.personal) return renderMe();
  if (user.role === 'owner') renderOwner();
  else if (user.role === 'staff') renderPos();
  else renderBarista();
  if (user.role === 'barista') renderSold();
  if (user.role !== 'owner') { const a = (hrData.myAttendance || []).find(x => x.date === today()); $$('.checkin').forEach(b => { b.textContent = !a || a.status === 'absent' ? 'Check-in' : ['in_progress','missing_checkout'].includes(a.status) ? 'Check-out' : 'Đã check-out'; b.classList.toggle('on', !!a && ['in_progress','missing_checkout'].includes(a.status)); }); }
  if (user.role === 'staff') {
    renderQueue();
    $('.sbar-title').textContent = view === 'orders' ? 'Quản lý đơn' : 'Chọn món';
    $('#screen-staff .drawer [data-value="pos"]').classList.toggle('on', view !== 'orders');
    $('#screen-staff .drawer [data-action="orders-menu"]').classList.toggle('on', view === 'orders');
  }
}

/* ---------- Hành động ---------- */
async function doLogin() {
  const phone = $('#ph').value.trim();
  const password = $('#pw').value;
  const personal = $('#ph-me').checked;
  const errorBox = $('#login-err');
  const loginButton = $('[data-action="login"]');
  errorBox.classList.add('hide');
  if (!phone || !password) {
    errorBox.textContent = 'Vui lòng nhập số điện thoại và mật khẩu.';
    errorBox.classList.remove('hide');
    return;
  }

  loginButton.disabled = true;
  const originalText = loginButton.textContent;
  loginButton.textContent = 'Đang đăng nhập...';
  try {
    // Để Backend tự chọn vị trí duy nhất; nếu tài khoản có nhiều vị trí,
    // Backend trả allowed_positions và giao diện sẽ yêu cầu người dùng chọn.
    const body = {phone, password, mode: personal ? 'personal' : 'work'};
    let data;
    try {
      data = await apiRequest('/auth/login', {method: 'POST', body, token: ''});
    } catch (error) {
      const allowed = error.details?.allowed_positions;
      if (error.code === 'VALIDATION_ERROR' && Array.isArray(allowed) && allowed.length) {
        const choice = window.prompt(`Tài khoản có nhiều vị trí. Nhập vị trí muốn đăng nhập: ${allowed.join(' / ')}`, allowed[0]);
        if (choice === null) {
          errorBox.textContent = 'Đã hủy đăng nhập. Vui lòng chọn lại chế độ đăng nhập hoặc vị trí làm việc.';
          errorBox.classList.remove('hide');
          return;
        }
        const selected = choice.trim().toLowerCase();
        if (!allowed.includes(selected)) throw new Error(`Vị trí không hợp lệ. Hãy chọn: ${allowed.join(' / ')}`);
        data = await apiRequest('/auth/login', {method: 'POST', body: {...body, position: selected}, token: ''});
      } else {
        throw error;
      }
    }

    authToken = data.token;
    sessionStorage.setItem(AUTH_STORAGE_KEY, authToken);
    if (data.must_change_password === true || data.user?.must_change_password === true) {
      try {
        await changePasswordIfRequired(password);
      } catch (changeError) {
        await apiRequest('/auth/logout', {method: 'POST'}).catch(() => {});
        authToken = '';
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
        throw changeError;
      }
    }

    user = mapBackendUser(data);
    await refreshBackendMenuSafely();
    await refreshBackendOrders();
    await loadInventoryReasons();
    await refreshBackendInventory({silent:false});
    await refreshHrData().catch(error => console.warn('Không tải được dữ liệu nhân sự:', error.message));
    view = user.personal ? 'me' : user.role === 'owner' ? 'dash' : user.role === 'staff' ? 'pos' : 'queue';
    $('#pw').value = '';
    render();
  } catch (error) {
    errorBox.textContent = error.message || 'Đăng nhập không thành công.';
    errorBox.classList.remove('hide');
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = originalText;
  }
}

const closeDrawers = () => $$('.drawer').forEach(d => d.hidden = true);

async function doLogout() {
  const token = authToken;
  // Xóa phiên ở Backend; vẫn xóa phiên cục bộ nếu token đã hết hạn/mất kết nối.
  if (token) await apiRequest('/auth/logout', {method: 'POST', token}).catch(error => {
    if (error.status !== 401) console.warn('Không thể thông báo đăng xuất tới Backend:', error.message);
  });
  authToken = '';
  authSession = null;
  sessionStorage.removeItem(AUTH_STORAGE_KEY);
  user = null; view = ''; cart = []; payId = null;
  closeDrawers();
  $('#toast').classList.add('hide');
  $('#login-err').classList.add('hide');
  render();
}

async function advanceOrder(id) {
  const o = S.orders.find(x => x.id == id);
  if (!o) return;
  try {
    if (o.s === 'unpaid') { payId = o.id; payExp = Date.now() + PAY_SEC * 1000; render(); return; }
    if (o.s === 'paid') await apiRequest(`/orders/${o.id}/start`, {method: 'POST'});
    else if (o.s === 'making') {
      const result = await apiRequest(`/orders/${o.id}/ready`, {method: 'POST'});
      if (result.stock_warnings?.length) toast('Đã hoàn thành món nhưng có cảnh báo tồn kho: ' + result.stock_warnings.join('; '));
      await refreshBackendInventory();
      await refreshBackendMenuSafely();
    } else if (o.s === 'ready') await apiRequest(`/orders/${o.id}/deliver`, {method: 'POST'});
    await refreshBackendOrders();
    render();
  } catch (error) {
    toast(`Không thể cập nhật đơn #${o.orderNumber || o.id}: ${error.message}`);
    await refreshBackendOrders(); render();
  }
}

async function cancelOrder(reasonId) {
  const o = S.orders.find(x => x.id == cancelId);
  if (!o || !['unpaid', 'paid'].includes(o.s)) return;
  if (!Number.isInteger(Number(reasonId)) || Number(reasonId) <= 0) {
    toast('Vui lòng chọn lý do hủy hợp lệ.');
    return;
  }
  try {
    await apiRequest(`/orders/${o.id}/cancel`, {method: 'POST', body: {reason_id: Number(reasonId)}});
    if (payId == o.id) payId = null;
    await refreshBackendOrders();
    render();
    toast(`Đã hủy order #${o.orderNumber || o.id}.`);
  } catch (error) {
    toast(`Không thể hủy đơn: ${error.message}`);
    await refreshBackendOrders(); render();
  }
}

async function submitOrder() {
  if (!cart.length) return;
  if (!backendMenuLoaded) { toast('Menu chưa đồng bộ từ Backend. Vui lòng tải lại trang.'); return; }
  try {
    const items = cart.map(c => {
      const it = item(c.id);
      if (!it?.apiId) throw new Error(`Không xác định được mã Backend của món ${it?.n || c.id}.`);
      const topIds = c.tops.map(id => topOf(id)?.apiId).filter(Number.isInteger);
      if (topIds.length !== c.tops.length) throw new Error('Có topping chưa được ánh xạ sang Backend.');
      return {
        menu_item_id: Number(it.apiId), size_code: c.size, topping_ids: topIds,
        sugar: c.sugar, ice: c.ice, note: c.note || null, quantity: c.q,
      };
    });
    const result = await apiRequest('/orders', {
      method: 'POST',
      headers: {'Idempotency-Key': (globalThis.crypto?.randomUUID?.() || `order-${Date.now()}-${Math.random().toString(16).slice(2)}`).slice(0, 64)},
      body: {customer_name: $('#cust').value.trim() || null, items},
    });
    cart = []; $('#cust').value = '';
    await refreshBackendOrders();
    payId = result.id;
    payExp = Date.now() + PAY_SEC * 1000;
    render();
    toast(`Đã tạo đơn #${result.order_number || result.id} trên Backend.`);
  } catch (error) {
    toast(`Không thể tạo đơn: ${error.message}`);
  }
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
    case 'drawer': {
      const d = $('.drawer', el.closest('.app'));
      d.hidden = !d.hidden;
      return;
    }
    case 'orders-menu': {
      view = 'orders';
      closeDrawers();
      render();
      return;
    }
    case 'go':
      view = v; closeDrawers(); render();
      if (v === 'log') refreshAuditLogs().catch(error => console.warn('Không tải được Audit log:', error.message));
      return;
    case 'change-password': {
      const form = $('#change-password-form');
      form.reset();
      delete form.dataset.targetUserId;
      $('#password-current').closest('.field').hidden = false;
      $('#dlg-change-password').showModal();
      closeDrawers();
      return;
    }
    case 'close-change-password':
      $('#dlg-change-password').close();
      return;
    case 'staff-edit-reset-password': {
      const id = $('#dlg-staff-edit').dataset.userId;
      const target = hrData.users.find(u => String(u.id) === String(id));
      if (!target) { toast('Không tìm thấy nhân viên.'); return; }
      if (!window.confirm(`Reset mật khẩu cho ${target.full_name}? Mật khẩu hiện tại sẽ mất hiệu lực và các phiên đăng nhập sẽ bị thu hồi.`)) return;
      (async () => {
        try {
          const result = await apiRequest(`/users/${target.id}/reset-password`, {method:'POST'});
          window.alert(`Mật khẩu mặc định mới cho ${target.full_name}:\n${result.temporary_password}\n\nNhân viên có thể đăng nhập ngay bằng mật khẩu này.`);
          toast('Đã đặt lại mật khẩu mặc định.');
        } catch (error) { toast(`Không thể reset mật khẩu: ${error.message}`); }
      })();
      return;
    }
    case 'staff-edit-change-password': {
      const form = $('#change-password-form');
      form.reset();
      form.dataset.targetUserId = $('#dlg-staff-edit').dataset.userId;
      $('#dlg-change-password').showModal();
      return;
    }
    case 'menu-add': manageMenuItem(); return;
    case 'menu-item-cancel': $('#dlg-menu-item').close(); return;
    case 'staff-add': manageStaff(); return;
    case 'staff-edit': manageStaff(v); return;
    case 'menu-edit': {
      const selected = item(v);
      if (!selected?.apiId) { toast('Không tìm thấy món trên Backend.'); return; }
      manageMenuItem(selected.apiId);
      return;
    }
    case 'menu-recipe-add': addMenuRecipeLine(el?.dataset.size); return;
    case 'menu-archive': {
      const selected = item(v);
      if (!selected?.apiId) { toast('Không tìm thấy món trên Backend.'); return; }
      if (!window.confirm(`Lưu trữ món “${selected.n}”? Món sẽ ngừng bán nhưng lịch sử đơn hàng được giữ nguyên.`)) return;
      (async () => {
        try {
          await apiRequest(`/menu-items/${selected.apiId}`, {method:'PATCH', body:{status:'archived'}});
          await refreshBackendMenuSafely();
          render();
          toast(`Đã lưu trữ món ${selected.n}.`);
        } catch (error) { toast(`Không thể lưu trữ món: ${error.message}`); }
      })();
      return;
    }
    case 'order-detail': {
      const o = S.orders.find(x => x.id == v);
      if (!o) { toast('Không tìm thấy đơn hàng.'); return; }
      $('#order-detail-title').textContent = `Đơn #${o.orderNumber || o.id}${o.name ? ` · ${o.name}` : ''}`;
      $('#order-detail-lines').replaceChildren(...o.i.map(line => {
        const detail = document.createElement('div');
        const unitPrice = Number(line.p ?? unitP(line));
        detail.textContent = `${line.q} × ${item(line.id)?.n || line.id} (${desc(line)}) · ${money(unitPrice * Number(line.q || 0))}`;
        return detail;
      }));
      $('#order-detail-total').textContent = `Tổng: ${money(o.t)}`;
      $('#dlg-order-detail').showModal();
      return;
    }
    case 'deliver': advanceOrder(v); return;
    case 'cat':    cat = v; break;
    case 'pay':    pay = v; break;
    case 'pick': {
      const it = item(v);
      optId = +v;
      $('#opt-name').textContent = it.n;
      $('#opt-size').replaceChildren(...availableSizesOf(it).map(k => {
        const apiSize = it.backendSizes?.find(s => s.size_code === k);
        const price = apiSize?.price ?? (k === 'L' ? it.l : it.p);
        return new Option(`${k} (${sizeVolume(k)} ml) · ${money(price)}`, k);
      }));
      $('#opt-sugar').replaceChildren(...SUGAR.map(s => new Option(s)));
      $('#opt-ice').replaceChildren(...ICE.map(s => new Option(s)));
      $('#opt-note').value = '';
      $('#opt-tops').replaceChildren(...TOPS.map(t => {
        const l = document.createElement('label'); l.className = 'chk';
        l.innerHTML = '<input type="checkbox">'; $('input', l).value = t.id;
        $('input', l).disabled = t.available === false;
        l.append(`${t.n} (+${money(t.p)})${t.available === false ? ' – Sold out' : ''}`); return l;
      }));
      $('#dlg-opt').showModal();
      return;
    }
    case 'add': { const c = cart.find(x => x.k === v); if (c) c.q++; break; }
    case 'confirmpay': {
      const o = S.orders.find(x => x.id == payId);
      if (o && o.s === 'unpaid') {
        (async () => {
          try {
            await apiRequest(`/orders/${o.id}/confirm-payment`, {method: 'POST'});
            payId = null;
            await refreshBackendOrders(); render();
            toast(`Đã xác nhận thanh toán QR cho đơn #${o.orderNumber || o.id}.`);
          } catch (error) {
            toast(`Không thể xác nhận thanh toán: ${error.message}`);
            await refreshBackendOrders(); render();
          }
        })();
      } else payId = null;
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
    case 'done': {
      const r = S.reqs.find(x => x.id == v);
      if (r) {
        const i = S.inv.find(x => x.backendId === r.ingredientId);
        if (!i) { toast('Không tìm thấy nguyên liệu tương ứng trong kho Backend.'); break; }
        const suggested = Number(r.suggested || 0);
        const purchaseUnit = i.purchase_unit || i.u;
        const factor = Number(i.conversion_factor || 1);
        const suggestedPurchase = suggested > 0 ? suggested / factor : 0;
        const raw = window.prompt(`Nhập số lượng thực nhận (${purchaseUnit}) cho ${r.n}:`, suggestedPurchase > 0 ? String(suggestedPurchase) : '');
        if (raw === null) break;
        const rawPrice = window.prompt(`Nhập đơn giá mua (VND / ${purchaseUnit}) cho ${r.n}:`, String(Number(i.cost || 0) * Number(i.conversion_factor || 1)));
        if (rawPrice === null) break;
        (async () => {
          try {
            await submitBackendStockIn(i.id, Number(raw), Number(rawPrice), r.id);
            await refreshBackendInventory();
            render();
            toast(`Đã nhập kho và hoàn tất yêu cầu ${r.n}.`);
          } catch (error) { toast(`Không thể nhập kho: ${error.message}`); }
        })();
        return;
      }
      break;
    }
    case 'reject': {
      const r = S.reqs.find(x => x.id == v);
      if (r) {
        (async () => {
          try {
            const rid = reasonId('request_reject');
            await apiRequest(`/stock-requests/${r.id}/reject`, {method:'POST', body:{reason_id:rid}});
            await refreshBackendInventory();
            render();
            toast(`Đã từ chối yêu cầu ${r.n}.`);
          } catch (error) { toast(`Không thể từ chối yêu cầu: ${error.message}`); }
        })();
        return;
      }
      break;
    }
    case 'lock': {
      (async () => { try { const target = hrData.users.find(u => String(u.id) === String(v)); if (!target) throw new Error('Không tìm thấy tài khoản Backend.');
        await apiRequest(`/users/${target.id}/${target.status === 'locked' ? 'unlock' : 'lock'}`, {method:'POST'});
        await refreshHrData(); render(); toast('Đã cập nhật trạng thái tài khoản.');
      } catch (error) { toast(`Không thể cập nhật tài khoản: ${error.message}`); } })(); return;
    }
    case 'toggle-shift-delete':
      shiftDeleteMode = !shiftDeleteMode;
      render();
      return;
    case 'shift-delete': {
      if (!shiftDeleteMode) return;
      const shiftId = v;
      (async () => {
        try {
          await apiRequest(`/shifts/${encodeURIComponent(shiftId)}`, {method:'DELETE'});
          await refreshHrData();
          render();
          toast('Đã xóa nhân viên khỏi ca.');
        } catch (error) { toast(`Không thể xóa nhân viên khỏi ca: ${error.message}`); }
      })();
      return;
    }
    case 'addshift': {
      const d = $('#sh-week-date').value, day = Number($('#sh-day').value), slot = $('#sh-slot').value, [s, e] = slot.split('-');
      const selectedUser = hrData.users.find(u => String(u.id) === $('#sh-u').value);
      if (!selectedUser?.roles.includes($('#sh-p').value)) { toast('Vị trí không thuộc vai trò của nhân viên đã chọn.'); return; }
      shiftFormState.day = $('#sh-day').value; shiftFormState.slot = slot; shiftFormState.userId = $('#sh-u').value; shiftFormState.position = $('#sh-p').value;
      const [year, month, date] = d.split('-').map(Number);
      const selectedDate = new Date(Date.UTC(year, month - 1, date));
      const mondayOffset = (selectedDate.getUTCDay() + 6) % 7;
      const shiftDay = new Date(Date.UTC(year, month - 1, date - mondayOffset + day - 1));
      const shiftDateValue = `${shiftDay.getUTCFullYear()}-${String(shiftDay.getUTCMonth() + 1).padStart(2, '0')}-${String(shiftDay.getUTCDate()).padStart(2, '0')}`;
      if (d && slot && $('#sh-u').value) { (async () => { try { await apiRequest('/shifts',{method:'POST',body:{user_id:Number($('#sh-u').value),position:$('#sh-p').value,date:shiftDateValue,start_time:s,end_time:e}}); $('#sh-week-date').value = shiftDateValue; await refreshHrData(); render(); toast(`Đã tạo ca ngày ${shiftDateValue} trên Backend.`); } catch(error) { toast(`Không thể tạo ca: ${error.message}`); } })(); return; }
      break;
    }
    case 'closepay2': {
      const mo = payMo || today().slice(0, 7);
      (async () => { try { await apiRequest(`/payroll/periods/${mo}/close`,{method:'POST'}); await refreshHrData(); render(); toast(`Đã chốt kỳ lương ${mo}.`); } catch(error) { toast(`Không thể chốt kỳ lương: ${error.message}`); } })(); return;
    }
    case 'delimg': {
      const it = item(v);
      if (!it?.apiId) { toast('Không tìm thấy món trên Backend.'); return; }
      (async () => {
        try {
          await apiRequest(`/menu-items/${it.apiId}/image`, {method:'DELETE'});
          await refreshBackendMenuSafely();
          render();
          toast(`Đã xóa ảnh món ${it.n} trên Backend.`);
        } catch (error) { toast(`Không thể xóa ảnh món: ${error.message}`); }
      })();
      return;
    }
    case 'cancel':
      cancelId = v;
      if (el?.id === 'pay-cancel') {
        $('#pos-pay').hidden = true;
        $('#pos-queue').hidden = false;
      }
      if (!S.orders.some(order => order.id == cancelId && ['unpaid', 'paid'].includes(order.s))) {
        toast('Chỉ có thể hủy đơn chưa thanh toán hoặc đã thanh toán.');
        return;
      }
      loadCancelReasons().then(() => $('#dlg-cancel-backend').showModal()).catch(error => toast(`Không tải được lý do hủy: ${error.message}`));
      return;
    case 'stockin': {
      const q = Number($('#nq').value), price = Number($('#nprice').value), i = inv($('#ni').value);
      if (q > 0 && price >= 0 && i) {
        (async () => {
          try {
            await submitBackendStockIn(i.id, q, price);
            $('#nq').value = ''; $('#nprice').value = '';
            await refreshBackendInventory();
            render();
            toast(`Đã nhập ${q} ${i.purchase_unit || i.u} ${i.name} vào kho Backend.`);
          } catch (error) { toast(`Không thể nhập kho: ${error.message}`); }
        })();
        return;
      }
      toast('Vui lòng chọn nguyên liệu, nhập số lượng và đơn giá hợp lệ.');
      break;
    }
    case 'checkin': {
      (async () => { try { const a = (user.personal ? hrData.meAttendance : hrData.myAttendance || []).find(x => x.date === today());
        const endpoint = a && ['in_progress','missing_checkout'].includes(a.status) ? '/attendance/check-out' : '/attendance/check-in';
        await apiRequest(endpoint,{method:'POST',headers:{'X-Device-Token':deviceToken()}});
        await refreshHrData(); render(); toast(endpoint.endsWith('in') ? 'Đã check-in.' : 'Đã check-out.');
      } catch(error) { toast(`Không thể chấm công: ${error.message}`); } })(); return;
    }
    case 'addexp': {
      const n = $('#cx-name').value.trim(), amt = +$('#cx-amt').value;
      if (n && amt > 0) {
        (async () => { try { const kind = $('#cx-type').value === 'Cố định hằng tháng' ? 'monthly' : 'one_time';
          await apiRequest('/expenses',{method:'POST',body:{name:n,category:$('#cx-category').value,kind,amount:amt,...(kind === 'monthly' ? {month:today().slice(0,7)} : {date:today()})}});
          $('#cx-name').value=''; $('#cx-amt').value=''; await refreshHrData(); render(); toast('Đã lưu chi phí trên Backend.');
        } catch(error) { toast(`Không thể lưu chi phí: ${error.message}`); } })(); return;
      }
      break;
    }
    case 'waste':
      (async () => {
        try {
          if (!inventoryReasons.waste.length) await loadInventoryReasons();
          const makingOrders = S.orders.filter(order => order.s === 'making' && order.backend);
          if (!makingOrders.length) { toast('Hiện không có đơn Backend nào đang pha để báo hỏng.'); return; }
          $('#w-order').replaceChildren(...makingOrders.map(order => new Option(`#${order.orderNumber || order.id}${order.name ? ` · ${order.name}` : ''}`, order.id)));
          $('#w-reason').replaceChildren(...inventoryReasons.waste.map(r => new Option(r.label, String(r.id))));
          const fillWasteLines = () => {
            const order = S.orders.find(row => row.id == $('#w-order').value && row.s === 'making');
            $('#w-item').replaceChildren(...(order?.i || []).map((line, index) => {
              const menuItem = item(line.id);
              const toppings = (line.tops || []).map(id => topOf(id)?.n).filter(Boolean);
              const label = `${line.q} × ${menuItem?.n || 'Món'} (${line.size || 'M'}${toppings.length ? `, +${toppings.join(', +')}` : ''})`;
              return new Option(label, String(index));
            }));
          };
          $('#w-order').onchange = fillWasteLines;
          fillWasteLines();
          $('#dlg-waste').showModal();
        } catch (error) { toast(`Không tải được lý do báo hỏng: ${error.message}`); }
      })();
      return;
    case 'soldtoggle': {
      const it = item(v);
      if (it.backendSoldOut?.type === 'manual' || it.so) { (async()=>{ try { await apiRequest(`/menu-items/${it.apiId}/manual-sold-out`,{method:'PUT',body:{is_sold_out:false}}); await loadBackendMenu(); render(); toast(`Đã bật bán lại ${it.n}.`); } catch(error) { toast(`Không thể bật lại món: ${error.message}`); } })(); return; }
      soldId = +v;
      $('#sold-name').textContent = it.n;
      (async()=>{ try { const rows = pageRows(await apiRequest('/reasons?type=sold_out&active_only=true')); if (!rows.length) throw new Error('Backend chưa cấu hình lý do sold-out.');
        $('#sold-reason').replaceChildren(...rows.map(r => new Option(r.label,String(r.id)))); $('#dlg-sold').showModal();
      } catch(error) { toast(`Không tải được lý do sold-out: ${error.message}`); } })(); return;
    }
    case 'req':
      (async () => {
        try {
          if (!inventoryReasons.stock_request.length) await loadInventoryReasons();
          if (el?.dataset.mode === 'cancel') {
            stockRequestMode = false;
            selectedStockRequests.clear();
          } else {
            stockRequestMode = true;
            selectedStockRequests.clear();
          }
          render();
        } catch (error) { toast(`Không tải được danh sách yêu cầu nhập: ${error.message}`); }
      })();
      return;
    case 'req-confirm': {
      const selected = [...selectedStockRequests];
      if (!selected.length) { toast('Chọn ít nhất một nguyên liệu cần nhập.'); return; }
      (async () => {
        try {
          if (!inventoryReasons.stock_request.length) await loadInventoryReasons();
          $('#req-selected-items').textContent = selected.map(id => inv(id)?.name).filter(Boolean).join(', ');
          $('#req-reason').replaceChildren(...inventoryReasons.stock_request.map(r => new Option(r.label, String(r.id))));
          $('#dlg-req').showModal();
        } catch (error) { toast(`Không tải được lý do yêu cầu nhập: ${error.message}`); }
      })();
      return;
    }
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
  if (b && !b.disabled) {
    if (b.dataset.action === 'sold-recipe') showSoldRecipe(b.dataset.value);
    else if (b.dataset.action === 'barista-recipe') {
      const {orderId, lineIndex} = JSON.parse(b.dataset.value);
      const order = S.orders.find(row => row.id == orderId);
      if (order?.s === 'making' && order.i[lineIndex]) showBaristaRecipe(order.i[lineIndex]);
    }
    else act(b.dataset.action, b.dataset.value, b);
  }
});

$('#change-password-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'save') return;
  e.preventDefault();
  const currentPassword = $('#password-current').value;
  const newPassword = $('#password-new').value;
  const confirmation = $('#password-confirm').value;
  const targetUserId = e.currentTarget.dataset.targetUserId;
  if (newPassword.length < 6) { toast('Mật khẩu mới phải có ít nhất 6 ký tự.'); return; }
  if (newPassword !== confirmation) { toast('Hai lần nhập mật khẩu mới không khớp.'); return; }
  if (targetUserId && currentPassword) { toast('Không cần nhập mật khẩu hiện tại khi Owner đặt mật khẩu mới.'); return; }
  if (!targetUserId && !currentPassword) { toast('Vui lòng nhập mật khẩu hiện tại.'); return; }
  if (!targetUserId && newPassword === currentPassword) { toast('Mật khẩu mới phải khác mật khẩu hiện tại.'); return; }
  const submit = e.submitter;
  submit.disabled = true;
  try {
    if (targetUserId) {
      await apiRequest(`/users/${targetUserId}/set-password`, {method:'POST', body:{new_password:newPassword}});
      $('#dlg-staff-edit').close();
      toast('Đã đổi mật khẩu thành công.');
    } else {
      await apiRequest('/auth/change-password', {method:'POST', body:{current_password:currentPassword, new_password:newPassword}});
      toast('Đã đổi mật khẩu thành công.');
    }
    $('#dlg-change-password').close();
    e.currentTarget.reset();
  } catch (error) {
    toast(`Không thể đổi mật khẩu: ${error.message}`);
  } finally { submit.disabled = false; $('#password-current').closest('.field').hidden = false; }
});

$('#staff-edit-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'save') return;
  e.preventDefault();
  const dialog = $('#dlg-staff-edit');
  const id = dialog.dataset.userId;
  const full_name = $('#staff-edit-name').value.trim();
  const phone = $('#staff-edit-phone').value.trim();
  const roles = $$('input[name="staff-edit-role"]:checked').map(input => input.value);
  const target = hrData.users.find(u => String(u.id) === String(id));
  const isOwner = target?.roles.includes('owner');
  if (!full_name || !/^0\d{9,10}$/.test(phone) || (!isOwner && !roles.length)) { toast('Nhập họ tên, số điện thoại hợp lệ và chọn ít nhất một vai trò.'); return; }
  try {
    const body = {full_name, phone};
    if (!isOwner) {
      const amount = Number($('#staff-edit-pay-amount').value);
      if (!Number.isSafeInteger(amount) || amount < 0) { toast('Nhập mức lương hợp lệ.'); return; }
      body.roles = roles;
      body.initial_pay_rate = {pay_type: $('#staff-edit-pay-type').value, amount, effective_from: `${today().slice(0, 7)}-01`};
    }
    await apiRequest(`/users/${id}`, {method:'PATCH', body});
    dialog.close();
    await refreshHrData(); render();
    toast('Đã cập nhật nhân viên.');
  } catch (error) { toast(`Không thể cập nhật nhân viên: ${error.message}`); }
});

$('#staff-add-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'save') return;
  e.preventDefault();
  const full_name = $('#staff-add-name').value.trim();
  const phone = $('#staff-add-phone').value.trim();
  const roles = $$('input[name="staff-add-role"]:checked').map(input => input.value);
  const amount = Number($('#staff-add-pay-amount').value);
  if (!full_name || !/^0\d{9,10}$/.test(phone) || !roles.length || !Number.isSafeInteger(amount) || amount < 0) {
    toast('Vui lòng nhập đủ thông tin hợp lệ, gồm ít nhất một vai trò và mức lương.'); return;
  }
  try {
    const result = await apiRequest('/users', {method:'POST', body:{
      full_name, phone, roles,
      initial_pay_rate: {pay_type: $('#staff-add-pay-type').value, amount, effective_from: `${today().slice(0, 7)}-01`},
    }});
    $('#dlg-staff-add').close();
    $('#staff-add-form').reset();
    await refreshHrData(); render();
    if (result.temporary_password) window.alert(`Tài khoản đã tạo. Mật khẩu mặc định: ${result.temporary_password}`);
    toast('Đã thêm nhân viên.');
  } catch (error) { toast(`Không thể thêm nhân viên: ${error.message}`); }
});

$('#menu-item-form').addEventListener('submit', async e => {
  if (e.submitter?.value !== 'save') return;
  e.preventDefault();
  const form = e.currentTarget;
  const itemId = form.dataset.itemId;
  const name = $('#menu-item-name').value.trim();
  const categoryId = Number($('#menu-item-category').value);
  if (!name || name.length > 100 || !Number.isSafeInteger(categoryId) || categoryId <= 0) {
    toast('Vui lòng nhập tên món và chọn danh mục hợp lệ.');
    return;
  }
  const activeSizes = [
    ['M', $('#menu-size-m-active').checked],
    ['L', $('#menu-size-l-active').checked],
  ].filter(([, active]) => active);
  if (!activeSizes.length) {
    toast('Vui lòng chọn ít nhất một size (M hoặc L).');
    return;
  }
  const readSize = (sizeCode, label) => {
    const priceRaw = $(`#menu-size-${sizeCode.toLowerCase()}-price`).value;
    if (priceRaw === '') throw new Error(`Vui lòng nhập giá ${label}.`);
    const price = Number(priceRaw);
    if (!Number.isSafeInteger(price) || price < 0) throw new Error(`Giá ${label} không hợp lệ.`);
    const seen = new Set();
    const recipe = $$(`#menu-size-${sizeCode.toLowerCase()}-recipe .menu-recipe-line`).map(line => {
      const ingredientId = Number(line.querySelector('select').value);
      const quantity = Number(line.querySelector('input').value);
      if (!Number.isSafeInteger(ingredientId) || ingredientId <= 0 || !Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error(`Công thức ${label} cần chọn nguyên liệu và định lượng nguyên dương.`);
      }
      if (seen.has(ingredientId)) throw new Error(`Nguyên liệu trong công thức ${label} bị trùng.`);
      seen.add(ingredientId);
      return {ingredient_id:ingredientId, quantity};
    });
    return {size_code:sizeCode, price, recipe};
  };
  let sizes;
  try {
    sizes = activeSizes.map(([code]) => readSize(code, `size ${code}`));
  } catch (error) {
    toast(error.message);
    return;
  }
  const submit = e.submitter || form.querySelector('[value="save"]');
  if (submit) submit.disabled = true;
  try {
    if (itemId) {
      await apiRequest(`/menu-items/${itemId}`, {method:'PATCH', body:{name, category_id:categoryId}});
      await apiRequest(`/menu-items/${itemId}/sizes`, {method:'PUT', body:{sizes}});
    } else {
      await apiRequest('/menu-items', {method:'POST', body:{name, category_id:categoryId, sizes}});
    }
    $('#dlg-menu-item').close();
    await refreshBackendMenuSafely();
    render();
    toast(itemId ? 'Đã cập nhật món và công thức.' : 'Đã thêm món và công thức.');
  } catch (error) {
    toast(`Không thể lưu món: ${error.message}`);
  } finally { if (submit) submit.disabled = false; }
});

document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-action="barista-recipe"]')) {
    e.preventDefault();
    e.target.click();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !user && (e.target.id === 'ph' || e.target.id === 'pw')) act('login');
});

$('#dlg-cancel-backend form').addEventListener('submit', e => {
  if ($('#cancel-reason-backend').value) return;
  e.preventDefault();
  toast('Vui lòng chọn lý do hủy.');
});
$('#dlg-cancel-backend').addEventListener('close', e => {
  if (e.target.returnValue === 'ok') cancelOrder($('#cancel-reason-backend').value);
  else if (payId != null) render();
});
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
  if (e.target.returnValue !== 'ok') { stockRequestMode = true; render(); return; }
  const selected = [...selectedStockRequests].map(id => inv(id)).filter(i => i?.backendId);
  if (!selected.length) { toast('Chọn ít nhất một nguyên liệu hợp lệ.'); return; }
  (async () => {
    try {
      const rid = Number($('#req-reason').value);
      if (selected.some(i => S.reqs.some(request => Number(request.ingredientId) === Number(i.backendId) && request.st === 'pending'))) {
        throw new Error('Đã có yêu cầu đang chờ xử lý cho một hoặc nhiều nguyên liệu đã chọn.');
      }
      for (const i of selected) await apiRequest('/stock-requests', {method:'POST', body:{ingredient_id:i.backendId, reason_id:rid}});
      await refreshBackendInventory();
      stockRequestMode = false;
      selectedStockRequests.clear();
      render();
      toast(`Đã gửi ${selected.length} yêu cầu nhập hàng lên Backend.`);
    } catch (error) { toast(`Không thể gửi yêu cầu: ${error.message}`); }
  })();
});

$('#dlg-waste').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const order = S.orders.find(row => row.id == $('#w-order').value && row.s === 'making');
  const line = order?.i[Number($('#w-item').value)];
  const it = line && item(line.id);
  if (!order?.backend || !line || !it?.apiId) { toast('Không tìm thấy món thuộc đơn đang pha trên Backend.'); return; }
  (async () => {
    try {
      const reasonId = Number($('#w-reason').value);
      await apiRequest('/waste', {method:'POST', body:{
        target_type:'item', menu_item_id:Number(it.apiId), size_code:line.size || 'M',
        topping_ids:(line.tops || []).map(id => Number(topOf(id)?.apiId)).filter(Number.isFinite), quantity:Number(line.q) || 1,
        reason_id:reasonId, note:`Báo hỏng từ đơn #${order.orderNumber || order.id}`,
      }});
      await refreshBackendInventory();
      await refreshBackendMenuSafely();
      render();
      toast(`Đã ghi nhận hao hụt ${line.q} × ${it.n} theo đơn #${order.orderNumber || order.id}.`);
    } catch (error) { toast(`Không thể ghi hao hụt: ${error.message}`); }
  })();
});

$('#dlg-sold').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const it = item(soldId), reason = $('#sold-reason').value;
  (async()=>{ try { if (!it?.apiId) throw new Error('Không tìm thấy mã món Backend.');
    await apiRequest(`/menu-items/${it.apiId}/manual-sold-out`,{method:'PUT',body:{is_sold_out:true,reason_id:Number(reason)}});
    await loadBackendMenu(); render(); toast(`Đã cập nhật trạng thái ${it.n} trên Backend.`);
  } catch(error) { toast(`Không thể đặt sold-out: ${error.message}`); } })();
});

/* Owner điều chỉnh tồn kho */
$('#dlg-adj').addEventListener('close', e => {
  if (e.target.returnValue !== 'ok') return;
  const i = inv(adjId), raw = $('#adj-qty').value;
  if (!i?.backendId || raw === '' || !Number.isFinite(Number(raw)) || Number(raw) < 0) return;
  (async () => {
    try {
      if (!inventoryReasons.adjustment.length) await loadInventoryReasons();
      await apiRequest('/inventory/adjustments', {method:'POST', body:{
        ingredient_id:i.backendId, counted_quantity:Number(raw),
        reason_id:reasonId('adjustment'), note:'Kiểm kê từ giao diện Owner',
      }});
      await refreshBackendInventory();
      await refreshBackendMenuSafely();
      render();
      toast(`Đã điều chỉnh tồn kho ${i.name} trên Backend.`);
    } catch (error) { toast(`Không thể điều chỉnh kho: ${error.message}`); }
  })();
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

// Khôi phục phiên Backend khi tải lại trang; không còn đăng nhập bằng USERS giả lập.
restoreAuthSession();
// Đồng bộ danh sách đơn giữa Staff, Barista và Owner khi các phiên cùng mở.
let pollingBackendData = false;
setInterval(async () => {
  if (!user || user.personal || document.hidden || pollingBackendData) return;
  const tasks = [];
  const ownerView = user.role === 'owner';
  const menuNeeded = view === 'menu' || view === 'pos' || view === 'queue';
  const inventoryNeeded = view === 'inv' || view === 'queue';
  const ordersNeeded = ['orders', 'pos', 'queue', 'dash'].includes(view);
  const hrViews = ['dash', 'staff', 'shift', 'cost', 'att', 'pay', 'log'];
  if (ordersNeeded) tasks.push(refreshBackendOrders());
  if (inventoryNeeded) tasks.push(refreshBackendInventory());
  if (menuNeeded) tasks.push(loadBackendMenu());
  if (ownerView && hrViews.includes(view)) tasks.push(view === 'log' ? refreshAuditLogs() : refreshHrData());
  if (!tasks.length) return;
  pollingBackendData = true;
  try {
    await Promise.all(tasks);
    render();
  } catch (error) {
    console.warn('Không đồng bộ được dữ liệu màn hình:', error.message);
  } finally {
    pollingBackendData = false;
  }
}, 5000);

/* ---------- Owner: các màn bổ sung ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tag = (t, c) => `<span class="tag ${c || ''}">${esc(t)}</span>`;
const tbl = (heads, rows) => `<div class="card"><table><thead><tr>${heads.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>${rows.length ? '' : '<div class="lbl">Chưa có dữ liệu.</div>'}</div>`;
const STATUS = {unpaid:['Chưa thanh toán','warn'], paid:['Đã thanh toán','warn'], making:['Đang pha','warn'], ready:['Sẵn sàng','ok'], done:['Đã giao','ok'], cancel:['Đã hủy','bad']};
function renderX() {
  const X = k => $('#x-' + k), mo = today().slice(0, 7);
  X('menu').innerHTML = `<div class="card menu-toolbar"><div><h2>Quản lý menu và công thức</h2><p class="lbl">Thêm món mới hoặc chỉnh sửa món, giá bán và định lượng nguyên liệu.</p></div><button class="btn" data-action="menu-add">+ Thêm món</button></div>` + tbl(['Ảnh', 'Món', 'Nhóm', 'Giá M (450 ml) / L (700 ml)', 'Recipe', 'Trạng thái', 'Quản lý'], S.menu.map(i => [
    `<img class="th" src="${imgOf(i)}" alt=""><br><label class="lbl imgbtn">Đổi ảnh<input type="file" accept="image/*" hidden data-img="${i.id}"></label>${i.img ? ` · <a href="#" class="lbl" data-action="delimg" data-value="${i.id}">Xóa</a>` : ''}`, `<b>${esc(i.n)}</b>`, esc(i.c), `${money(i.p)} / ${i.l ? money(i.l) : '—'}`,
    `<div class="menu-recipe-display">${['M', 'L'].map(code => {
      const size = i.backendSizes?.find(candidate => candidate.size_code === code);
      // POS menu trả về các size active nhưng không có is_active; sự tồn tại
      // của size trong backendSizes là đủ để hiển thị recipe ở bảng Owner.
      if (!size) return '';
      const recipe = (size.recipe || []).map(line => `${line.quantity}${inv(line.ingredient_id)?.u || ''} ${esc(inv(line.ingredient_id)?.name || line.ingredient_name || line.ingredient_id)}`).join(', ');
      return `<div><b>Size ${code}:</b> ${recipe || 'Chưa có nguyên liệu'}</div>`;
    }).join('')}</div>`,
    i.backendSoldOut?.type === 'manual' || i.so ? tag('Sự cố', 'issue') : soldOut(i) ? tag('Đã Sold out', 'warn') : tag('Đang bán', 'ok'),
    `<div class="menu-actions"><div class="menu-actions-row"><button class="btn l" data-action="menu-edit" data-value="${i.id}">Sửa</button><button class="btn l" data-action="menu-archive" data-value="${i.id}">Lưu trữ</button></div><button class="btn l${i.backendSoldOut?.type === 'manual' || i.so ? ' sold-out-manual' : soldOut(i) ? ' sold-out-confirmed' : ''}" data-action="soldtoggle" data-value="${i.id}" ${soldOut(i) && i.backendSoldOut?.type !== 'manual' && !i.so ? 'disabled' : ''}>${i.backendSoldOut?.type === 'manual' || i.so ? 'Bật lại' : soldOut(i) ? 'Đã Sold out' : 'Đặt Sold out'}</button></div>`])) +
    `<div class="card"><h2>Tùy chọn</h2><div class="lbl">Size L: recipe ×${SIZES.L.m} (món không có giá L chỉ bán size M)<br>Topping: ${TOPS.map(t => `${t.n} (+${money(t.p)})`).join(' · ')}<br>Mức đường: ${SUGAR.join(', ')} · Mức đá: ${ICE.join(', ')}</div></div>`;
  X('orders').innerHTML = tbl(['#', 'Khách', 'Món', 'Tổng', 'Trạng thái', 'Thanh toán', 'Thời gian', 'Lý do', 'Chi tiết'], [...S.orders].reverse().map(o => [
    o.orderNumber || o.id, esc(o.name || '—'), esc(o.i.map(c => `${c.q}× ${item(c.id)?.n || c.id}`).join(', ')), money(o.t),
    tag(...STATUS[o.s]), o.paidBy ? `${esc(o.pay)} · ${esc(o.paidBy)} ${o.paidAt ? esc(localDateTime(o.paidAt)) : ''}` : '—', esc(o.h || '—'), esc(o.reason || '—'),
    `<button class="btn l" data-action="order-detail" data-value="${o.id}">Xem chi tiết</button>`]));
  X('staff').innerHTML = `<div class="card menu-toolbar"><div><h2>Quản lý nhân viên</h2><p class="lbl">Thêm, chỉnh sửa thông tin và khóa tài khoản nhân viên.</p></div><button class="btn" data-action="staff-add">+ Thêm nhân viên</button></div>` + tbl(['Họ tên', 'Số điện thoại', 'Vai trò', 'Mức lương', 'Trạng thái', 'Quản lý'], hrData.users.map(u => [
    esc(u.full_name), esc(u.phone), esc(u.roles.join(', ')), u.current_pay_rate ? `${money(u.current_pay_rate.amount)} / ${u.current_pay_rate.pay_type === 'hourly' ? 'giờ' : 'tháng'}` : '—',
    u.status === 'locked' ? tag('Đã khóa', 'bad') : tag('Hoạt động', 'ok'),
    `<button class="btn l" data-action="staff-edit" data-value="${u.id}">Sửa</button>${u.roles.includes('owner') ? '' : `<button class="btn l" data-action="lock" data-value="${u.id}">${u.status === 'locked' ? 'Mở khóa' : 'Khóa'}</button>`}`]));
  const eligible = hrData.users.filter(u => u.status === 'active' && u.roles.some(role => ['staff','barista'].includes(role)));
  const opts = eligible.map(u => `<option value="${u.id}">${esc(u.full_name)}</option>`).join('');
  const shiftDate = $('#sh-week-date')?.value || $('#sh-d')?.value || today();
  const [calendarYear, calendarMonth, calendarDate] = shiftDate.split('-').map(Number);
  const calendarSelected = new Date(Date.UTC(calendarYear, calendarMonth - 1, calendarDate));
  const weekStart = new Date(Date.UTC(calendarYear, calendarMonth - 1, calendarDate - ((calendarSelected.getUTCDay() + 6) % 7)));
  const weekDays = Array.from({length:7}, (_, i) => { const d = new Date(weekStart); d.setUTCDate(d.getUTCDate() + i); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`; });
  const slots = [['06:00','10:00'],['10:00','14:00'],['14:00','18:00'],['18:00','22:00']];
  const schedule = `<div class="shift-calendar-wrap"><div class="shift-calendar" style="--shift-days:7"><div class="shift-cell shift-time-head">Giờ</div>${weekDays.map(d=>`<div class="shift-cell shift-day-head"><b>${new Date(`${d}T12:00:00`).toLocaleDateString('vi-VN',{weekday:'short'})}</b><span>${d.slice(8)}/${d.slice(5,7)}</span></div>`).join('')}${slots.map(([start,end])=>`<div class="shift-cell shift-time">${start}<br>– ${end}</div>${weekDays.map(d=>{const assigned=hrData.shifts.filter(s=>s.date===d&&s.start_time===start&&s.end_time===end);return `<div class="shift-cell shift-slot">${assigned.map(s=>`<button type="button" class="shift-assignment ${s.position==='barista'?'barista':''}${shiftDeleteMode?' shift-delete-mode':''}" data-action="shift-delete" data-value="${s.id}" aria-label="${shiftDeleteMode?'Xóa ca của '+esc(s.user?.full_name||''):'Ca của '+esc(s.user?.full_name||'')}"><b>${esc(s.user?.full_name||'')}</b><span>${s.position==='barista'?'Barista':'Staff'}</span></button>`).join('')||'<span class="shift-empty">—</span>'}</div>`}).join('')}`).join('')}</div></div>`;
  const previousUserId = $('#sh-u')?.value || shiftFormState.userId;
  const selectedStaff = eligible.some(u => String(u.id) === previousUserId) ? String(previousUserId) : String(eligible[0]?.id || '');
  const selectedRoles = eligible.find(u => String(u.id) === selectedStaff)?.roles.filter(role => ['staff','barista'].includes(role)) || [];
  if (!selectedRoles.includes(shiftFormState.position)) shiftFormState.position = selectedRoles[0] || '';
  shiftFormState.userId = selectedStaff;
  X('shift').innerHTML = `<div class="card"><h2>Tạo ca làm</h2><p class="lbl">Mỗi ca 4 tiếng, từ 06:00 đến 22:00. Nhân viên không thể nhận hai ca trùng giờ.</p><div class="shift-form"><label class="field">Thứ<select id="sh-day"><option value="1">Thứ Hai</option><option value="2">Thứ Ba</option><option value="3">Thứ Tư</option><option value="4">Thứ Năm</option><option value="5">Thứ Sáu</option><option value="6">Thứ Bảy</option><option value="7">Chủ nhật</option></select></label><label class="field">Khung giờ<select id="sh-slot"><option value="06:00-10:00">06:00 – 10:00</option><option value="10:00-14:00">10:00 – 14:00</option><option value="14:00-18:00">14:00 – 18:00</option><option value="18:00-22:00">18:00 – 22:00</option></select></label><label class="field">Nhân viên<select id="sh-u">${opts || '<option value="">Chưa có nhân viên hoạt động</option>'}</select></label><label class="field">Vị trí<select id="sh-p">${selectedRoles.map(role=>`<option value="${role}">${role==='barista'?'Barista':'Staff'}</option>`).join('')}</select></label><button class="btn" data-action="addshift" ${eligible.length?'':'disabled'}>+ Tạo ca</button></div></div><div class="card"><div class="row"><div><h2>Lịch phân ca tuần</h2><p class="lbl">Lịch theo tuần của ngày đã chọn</p></div><div class="shift-calendar-controls"><input id="sh-week-date" type="date" value="${shiftDate}" aria-label="Chọn tuần"><button type="button" class="shift-delete-toggle${shiftDeleteMode?' active':''}" data-action="toggle-shift-delete" aria-label="${shiftDeleteMode?'Thoát chế độ xóa ca':'Bật chế độ xóa người khỏi ca'}" title="${shiftDeleteMode?'Thoát chế độ xóa ca':'Bật chế độ xóa người khỏi ca'}">${shiftDeleteMode?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m5 4v6m4-6v6"/></svg>'}</button></div></div>${schedule}</div>`;
  $('#sh-day').value = shiftFormState.day;
  $('#sh-slot').value = shiftFormState.slot;
  $('#sh-u').value = shiftFormState.userId;
  $('#sh-p').value = shiftFormState.position;
  $('#sh-p').disabled = selectedRoles.length <= 1;
  if (X('att')) X('att').innerHTML = tbl(['Ngày', 'Nhân viên', 'Check-in', 'Check-out', 'Trạng thái'], hrData.attendance.map(a => [esc(a.date), esc(a.user?.full_name || ''), esc(localDateTime(a.check_in_at) || '—'), esc(localDateTime(a.check_out_at) || '—'), esc(a.status)]));
  const cur = mo, pm = payMo || cur, payroll = hrData.payroll || {lines:[],status:'open'}, closed = payroll.status === 'closed';
  const months = [cur, ...new Set(hrData.attendance.map(a => a.date.slice(0,7)))].sort().reverse();
  const nx = new Date(+cur.slice(0, 4), +cur.slice(5), 1), nextStart = `01/${String(nx.getMonth() + 1).padStart(2, '0')}/${nx.getFullYear()}`;
  X('pay').innerHTML = `<div class="card"><div class="row"><b>Kỳ lương</b><input id="pay-mo" type="month" value="${pm}"></div><div class="lbl">Kỳ lương = 1 tháng dương lịch. Kỳ đang mở được tính tạm; kỳ đã chốt dùng snapshot Backend.</div></div>` + tbl(['Nhân viên', 'Loại lương', 'Lương cơ bản', 'Trễ/vắng', 'Hao hụt', 'Điều chỉnh', 'Thực nhận'], payroll.lines.map(r => [esc(r.user.full_name), esc(r.pay_type), money(r.base_pay), money(r.late_early_deduction + r.absent_deduction), money(r.waste_deduction), money(r.adjustments), `<b>${money(r.net_pay)}</b>`])) +
    `<div class="card"><div class="lbl">Kỳ ${pm}: ${closed ? 'Đã chốt' : 'Tạm tính, chưa chốt'} · Tổng thực nhận ${money(payroll.total_net_pay)}</div>${closed || pm >= cur ? '' : '<button class="btn" data-action="closepay2">Chốt kỳ lương</button>'}</div>`;
  if (X('cost')) X('cost').innerHTML = tbl(['Khoản chi', 'Loại', 'Ngày/kỳ', 'Số tiền'], hrData.expenses.map(e => [esc(e.name), esc(e.category), esc(e.date || e.month || ''), money(e.amount)]));
}
function renderMe() {
  const mo = today().slice(0, 7), p = hrData.mePayroll || {}, line = p.line;
  $('#x-me').innerHTML = `<div class="card"><h2>Lương ${mo}</h2><div class="lbl">${p.is_provisional ? 'Tạm tính, chưa chốt' : 'Số chính thức (đã chốt)'}</div><div class="num">${money(line?.net_pay || 0)}</div><div class="lbl">Lương cơ bản ${money(line?.base_pay || 0)} · Trừ trễ/vắng ${money((line?.late_early_deduction || 0)+(line?.absent_deduction || 0))} · Hao hụt ${money(line?.waste_deduction || 0)}</div></div>` +
    tbl(['Ngày', 'Vào', 'Ra', 'Trạng thái', 'Giờ công'], hrData.meAttendance.map(a => [esc(a.date), esc(localDateTime(a.check_in_at) || '—'), esc(localDateTime(a.check_out_at) || '—'), esc(a.status), (a.counted_minutes / 60).toFixed(2)])) +
    tbl(['Ngày', 'Ca', 'Vị trí'], (hrData.meShifts || []).map(s => [esc(s.date), `${esc(s.start_time)} – ${esc(s.end_time)}`, esc(s.position)]));
}


async function manageStaff(id = null) {
  try {
    const current = id ? hrData.users.find(u => String(u.id) === String(id)) : null;
    if (id && !current) throw new Error('Không tìm thấy nhân viên.');
    let body;
    if (id) {
      const dialog = $('#dlg-staff-edit');
      dialog.dataset.userId = id;
      $('#staff-edit-title').textContent = `Sửa nhân viên: ${current.full_name}`;
      $('#staff-edit-name').value = current.full_name;
      $('#staff-edit-phone').value = current.phone;
      $('#staff-edit-pay-type').value = current.current_pay_rate?.pay_type || 'hourly';
      $('#staff-edit-pay-amount').value = current.current_pay_rate?.amount ?? '';
      $$('input[name="staff-edit-role"]').forEach(input => { input.checked = current.roles.includes(input.value); input.disabled = current.roles.includes('owner'); });
      const ownerAccount = current.roles.includes('owner');
      $('#staff-edit-password-hint').textContent = ownerAccount ? 'Đặt mật khẩu mới cho tài khoản Owner.' : 'Đặt lại mật khẩu về mật khẩu mặc định theo vai trò.';
      $('[data-action="staff-edit-reset-password"]').hidden = ownerAccount;
      $('[data-action="staff-edit-change-password"]').hidden = !ownerAccount;
      $('#staff-edit-pay-type').closest('.field').hidden = ownerAccount;
      $('#staff-edit-pay-type').required = !ownerAccount;
      $('#staff-edit-pay-amount').closest('.field').hidden = ownerAccount;
      $('#staff-edit-pay-amount').required = !ownerAccount;
      $('.role-checkboxes', dialog).hidden = ownerAccount;
      dialog.showModal();
      return;
    }
    $('#staff-add-form').reset();
    $('#dlg-staff-add').showModal();
  } catch (error) { toast(`Không thể lưu nhân viên: ${error.message}`); }
}

async function manageMenuItem(id = null) {
  try {
    const [categoriesData, ingredientsData] = await Promise.all([
      apiRequest('/categories'), apiRequest('/ingredients'),
    ]);
    const categories = pageRows(categoriesData).filter(category => category.status === 'active');
    const ingredients = pageRows(ingredientsData);
    if (!categories.length) throw new Error('Cần có ít nhất một danh mục đang hoạt động trước khi quản lý món.');
    const current = id ? await apiRequest(`/menu-items/${id}`) : null;
    const form = $('#menu-item-form');
    form.reset();
    form.dataset.itemId = current?.id || '';
    form.dataset.ingredients = JSON.stringify(ingredients.map(({id: ingredientId, name, usage_unit}) => ({id:ingredientId, name, usage_unit})));
    $('#menu-item-title').textContent = current ? `Sửa món: ${current.name}` : 'Thêm món';
    $('#menu-item-name').value = current?.name || '';
    $('#menu-item-category').replaceChildren(...categories.map(category => new Option(category.name, String(category.id))));
    $('#menu-item-category').value = String(current?.category_id ?? categories[0].id);
    const sizeM = current?.sizes.find(size => size.size_code === 'M');
    const sizeL = current?.sizes.find(size => size.size_code === 'L');
    const hasSizeM = !!sizeM?.is_active;
    const hasSizeL = !!sizeL?.is_active;
    $('#menu-size-m-active').checked = hasSizeM;
    $('#menu-size-m-price').disabled = !hasSizeM;
    $('#menu-size-m-price').required = hasSizeM;
    $('#menu-size-m-price').value = sizeM?.price ?? '';
    $('#menu-size-l-active').checked = hasSizeL;
    $('#menu-size-l-price').value = sizeL?.price ?? '';
    $('#menu-size-l-price').disabled = !hasSizeL;
    $('#menu-size-l-price').required = hasSizeL;
    $('[data-action="menu-recipe-add"][data-size="M"]').disabled = !hasSizeM;
    $('[data-action="menu-recipe-add"][data-size="L"]').disabled = !hasSizeL;
    for (const [code, size] of [['M', sizeM], ['L', sizeL]]) {
      const box = $(`#menu-size-${code.toLowerCase()}-recipe`);
      box.replaceChildren();
      const enabled = code === 'M' ? hasSizeM : hasSizeL;
      if (enabled) (size?.recipe || []).forEach(line => addMenuRecipeLine(code, ingredients, line));
    }
    for (const code of ['M', 'L']) $(`#menu-size-${code.toLowerCase()}-active`).onchange = () => {
      const enabled = $(`#menu-size-${code.toLowerCase()}-active`).checked;
      $(`#menu-size-${code.toLowerCase()}-price`).disabled = !enabled;
      $(`#menu-size-${code.toLowerCase()}-price`).required = enabled;
      $(`[data-action="menu-recipe-add"][data-size="${code}"]`).disabled = !enabled;
      $(`#menu-size-${code.toLowerCase()}-recipe`).querySelectorAll('select, input, button').forEach(control => {
        control.disabled = !enabled;
        control.required = enabled && control.matches('select, input');
      });
    };
    $('#dlg-menu-item').showModal();
  } catch (error) { toast(`Không thể lưu món: ${error.message}`); }
}

function addMenuRecipeLine(sizeCode, ingredients = JSON.parse($('#menu-item-form').dataset.ingredients || '[]'), initial = null) {
  const box = $(`#menu-size-${String(sizeCode).toLowerCase()}-recipe`);
  if (!box || !ingredients.length) return;
  const line = document.createElement('div');
  line.className = 'menu-recipe-line';
  const select = document.createElement('select');
  select.required = true;
  select.add(new Option('Chọn nguyên liệu', ''));
  ingredients.forEach(ingredient => select.add(new Option(`${ingredient.name} (${ingredient.usage_unit})`, String(ingredient.id))));
  const quantity = document.createElement('input');
  quantity.type = 'number'; quantity.min = '1'; quantity.step = '1'; quantity.required = true; quantity.placeholder = 'Định lượng';
  const remove = document.createElement('button');
  remove.type = 'button'; remove.className = 'btn l'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Xóa nguyên liệu'); remove.title = 'Xóa nguyên liệu'; remove.addEventListener('click', () => line.remove());
  if (initial) { select.value = String(initial.ingredient_id); quantity.value = initial.quantity; }
  line.append(select, quantity, remove);
  box.append(line);
}
render();

document.addEventListener('change', e => {
  if (e.target.id === 'pay-mo') { payMo = e.target.value; refreshHrData().then(render).catch(error => toast(`Không tải được kỳ lương: ${error.message}`)); }
  if (e.target.id === 'sh-week-date') refreshHrData().then(render).catch(error => toast(`Không tải được lịch phân ca: ${error.message}`));
  if (e.target.id === 'sh-day') shiftFormState.day = e.target.value;
  if (e.target.id === 'sh-slot') shiftFormState.slot = e.target.value;
  if (e.target.id === 'sh-p') shiftFormState.position = e.target.value;
  if (e.target.id === 'sh-u') {
    shiftFormState.userId = e.target.value;
    const staff = hrData.users.find(u => String(u.id) === e.target.value);
    const position = $('#sh-p');
    const roles = (staff?.roles || []).filter(role => ['staff', 'barista'].includes(role));
    const previousPosition = '';
    position.replaceChildren(...roles.map(role => {
      const option = document.createElement('option');
      option.value = role;
      option.textContent = role === 'barista' ? 'Barista' : 'Staff';
      return option;
    }));
    position.value = roles.includes(previousPosition) ? previousPosition : (roles[0] || '');
    shiftFormState.position = position.value;
    position.disabled = roles.length <= 1;
  }
});

/* Owner chọn ảnh cho từng món: thu nhỏ về 320px rồi lưu trên Backend */
document.addEventListener('change', e => {
  const f = e.target.dataset && e.target.dataset.img && e.target.files[0];
  if (!f) return;
  const it = item(e.target.dataset.img);
  if (!it?.apiId) { toast('Không tìm thấy món trên Backend.'); e.target.value = ''; return; }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
    toast('Ảnh chỉ hỗ trợ JPG, PNG hoặc WebP.'); e.target.value = ''; return;
  }
  const rd = new FileReader();
  rd.onload = () => { const im = new Image(); im.onload = async () => {
    const s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 320;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320);
    g.drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 320, 320);
    c.toBlob(async blob => {
      if (!blob) { toast('Không thể xử lý ảnh đã chọn.'); return; }
      try {
        const form = new FormData();
        form.append('file', blob, 'menu-item.jpg');
        await apiRequest(`/menu-items/${it.apiId}/image`, {method:'POST', body:form});
        await refreshBackendMenuSafely();
        render();
        toast(`Đã cập nhật ảnh món ${it.n} trên Backend.`);
      } catch (error) { toast(`Không thể cập nhật ảnh món: ${error.message}`); }
      finally { e.target.value = ''; }
    }, 'image/jpeg', .8);
  }; im.src = rd.result; };
  rd.readAsDataURL(f);
});
