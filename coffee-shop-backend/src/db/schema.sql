-- Coffee Shop Management System – schema SQLite
-- Quy ước: thời gian lưu UTC dạng ISO 8601 ('2026-11-26T16:55:00.000Z');
-- ngày nghiệp vụ (business date) lưu 'YYYY-MM-DD' theo Asia/Ho_Chi_Minh.
-- Tiền: INTEGER (VND). Số lượng nguyên liệu: INTEGER theo đơn vị dùng.
-- Không xóa cứng dữ liệu nghiệp vụ: dùng status = archived | locked.

PRAGMA foreign_keys = ON;

-- ============ Tài khoản & phiên ============
CREATE TABLE IF NOT EXISTS users (
  id                   INTEGER PRIMARY KEY,
  phone                TEXT NOT NULL UNIQUE,
  full_name            TEXT NOT NULL,
  password_hash        TEXT NOT NULL,
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked')),
  must_change_password INTEGER NOT NULL DEFAULT 1,
  failed_attempts      INTEGER NOT NULL DEFAULT 0,
  temp_locked_until    TEXT,
  created_at           TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id INTEGER NOT NULL REFERENCES users(id),
  role    TEXT NOT NULL CHECK (role IN ('owner','staff','barista')),
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS pay_rates (
  id             INTEGER PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id),
  pay_type       TEXT NOT NULL CHECK (pay_type IN ('hourly','monthly')),
  amount         INTEGER NOT NULL CHECK (amount >= 0),
  effective_from TEXT NOT NULL,
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_pay_rates_user ON pay_rates(user_id, effective_from);

CREATE TABLE IF NOT EXISTS sessions (
  id          INTEGER PRIMARY KEY,
  token_hash  TEXT NOT NULL UNIQUE,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  mode        TEXT NOT NULL CHECK (mode IN ('work','personal')),
  position    TEXT CHECK (position IN ('staff','barista')),
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  revoked_at  TEXT
);

CREATE TABLE IF NOT EXISTS devices (
  id                    INTEGER PRIMARY KEY,
  name                  TEXT NOT NULL,
  status                TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','revoked')),
  activation_code_hash  TEXT,
  activation_expires_at TEXT,
  token_hash            TEXT UNIQUE,
  last_seen_at          TEXT,
  created_by            INTEGER REFERENCES users(id),
  created_at            TEXT NOT NULL
);

-- ============ Cấu hình ============
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL          -- JSON
);

CREATE TABLE IF NOT EXISTS reasons (
  id             INTEGER PRIMARY KEY,
  type           TEXT NOT NULL CHECK (type IN ('cancel','waste','sold_out','adjustment','stock_request','request_reject','attendance_edit')),
  label          TEXT NOT NULL,
  deducts_salary INTEGER NOT NULL DEFAULT 0,
  is_active      INTEGER NOT NULL DEFAULT 1,
  sort_order     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS option_groups (
  code        TEXT PRIMARY KEY CHECK (code IN ('sugar','ice')),
  values_json TEXT NOT NULL
);

-- ============ Menu ============
CREATE TABLE IF NOT EXISTS categories (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived'))
);

CREATE TABLE IF NOT EXISTS ingredients (
  id                  INTEGER PRIMARY KEY,
  name                TEXT NOT NULL,
  usage_unit          TEXT NOT NULL CHECK (usage_unit IN ('g','ml','piece')),
  purchase_unit       TEXT NOT NULL,
  conversion_factor   REAL NOT NULL CHECK (conversion_factor > 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 0,
  needs_recount       INTEGER NOT NULL DEFAULT 0,
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS menu_items (
  id                 INTEGER PRIMARY KEY,
  name               TEXT NOT NULL,
  category_id        INTEGER NOT NULL REFERENCES categories(id),
  image_url          TEXT,
  status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  manual_sold_out    INTEGER NOT NULL DEFAULT 0,
  manual_so_reason   TEXT,
  manual_so_by       INTEGER REFERENCES users(id),
  manual_so_at       TEXT,
  created_at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS menu_item_sizes (
  id           INTEGER PRIMARY KEY,
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  size_code    TEXT NOT NULL,
  price        INTEGER NOT NULL CHECK (price >= 0),
  is_active    INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (menu_item_id, size_code)
);

CREATE TABLE IF NOT EXISTS size_recipes (
  size_id       INTEGER NOT NULL REFERENCES menu_item_sizes(id),
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
  quantity      INTEGER NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (size_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS toppings (
  id               INTEGER PRIMARY KEY,
  name             TEXT NOT NULL,
  price            INTEGER NOT NULL CHECK (price >= 0),
  status           TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  manual_sold_out  INTEGER NOT NULL DEFAULT 0,
  manual_so_reason TEXT,
  manual_so_by     INTEGER REFERENCES users(id),
  manual_so_at     TEXT
);

CREATE TABLE IF NOT EXISTS topping_recipes (
  topping_id    INTEGER NOT NULL REFERENCES toppings(id),
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
  quantity      INTEGER NOT NULL CHECK (quantity >= 0),
  PRIMARY KEY (topping_id, ingredient_id)
);

-- ============ Kho ============
CREATE TABLE IF NOT EXISTS stock_requests (
  id                 INTEGER PRIMARY KEY,
  ingredient_id      INTEGER NOT NULL REFERENCES ingredients(id),
  reason             TEXT NOT NULL,
  suggested_quantity INTEGER,
  note               TEXT,
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','fulfilled','rejected')),
  reject_reason      TEXT,
  requested_by       INTEGER NOT NULL REFERENCES users(id),
  created_at         TEXT NOT NULL,
  resolved_by        INTEGER REFERENCES users(id),
  resolved_at        TEXT,
  stock_in_id        INTEGER
);

CREATE TABLE IF NOT EXISTS stock_ins (
  id                  INTEGER PRIMARY KEY,
  ingredient_id       INTEGER NOT NULL REFERENCES ingredients(id),
  purchase_quantity   REAL NOT NULL,
  quantity_usage      INTEGER NOT NULL,
  purchase_unit_price INTEGER NOT NULL,
  total_cost          INTEGER NOT NULL,
  lot_id              INTEGER,
  expiry_date         TEXT,
  request_id          INTEGER REFERENCES stock_requests(id),
  note                TEXT,
  created_by          INTEGER REFERENCES users(id),
  created_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lots (
  id                 INTEGER PRIMARY KEY,
  ingredient_id      INTEGER NOT NULL REFERENCES ingredients(id),
  received_at        TEXT NOT NULL,
  quantity_received  INTEGER NOT NULL,
  quantity_remaining INTEGER NOT NULL CHECK (quantity_remaining >= 0),
  unit_cost          REAL NOT NULL,          -- VND / đơn vị dùng (có thể lẻ)
  expiry_date        TEXT,
  source             TEXT NOT NULL CHECK (source IN ('stock_in','adjustment')),
  stock_in_id        INTEGER REFERENCES stock_ins(id)
);
CREATE INDEX IF NOT EXISTS ix_lots_fefo ON lots(ingredient_id, quantity_remaining, expiry_date, received_at);

CREATE TABLE IF NOT EXISTS inventory_transactions (
  id              INTEGER PRIMARY KEY,
  type            TEXT NOT NULL CHECK (type IN ('stock_in','sale','waste','adjustment')),
  ingredient_id   INTEGER NOT NULL REFERENCES ingredients(id),
  quantity_change INTEGER NOT NULL,
  total_cost      INTEGER,
  order_id        INTEGER,
  waste_id        INTEGER,
  stock_in_id     INTEGER,
  lot_ids         TEXT,                       -- JSON array
  reason          TEXT,
  performed_by    INTEGER REFERENCES users(id),
  created_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_invtx_created ON inventory_transactions(created_at);

CREATE TABLE IF NOT EXISTS waste (
  id               INTEGER PRIMARY KEY,
  target_type      TEXT NOT NULL CHECK (target_type IN ('item','ingredient')),
  description      TEXT NOT NULL,
  menu_item_id     INTEGER REFERENCES menu_items(id),
  size_code        TEXT,
  topping_ids      TEXT,
  ingredient_id    INTEGER REFERENCES ingredients(id),
  lot_id           INTEGER REFERENCES lots(id),
  quantity         INTEGER NOT NULL,
  reason_id        INTEGER REFERENCES reasons(id),
  reason           TEXT NOT NULL,
  deducts_salary   INTEGER NOT NULL DEFAULT 0,
  cost             INTEGER NOT NULL DEFAULT 0,
  salary_deduction INTEGER,
  note             TEXT,
  reported_by      INTEGER NOT NULL REFERENCES users(id),
  business_date    TEXT NOT NULL,
  created_at       TEXT NOT NULL
);

-- ============ Order ============
CREATE TABLE IF NOT EXISTS orders (
  id              INTEGER PRIMARY KEY,
  order_date      TEXT NOT NULL,             -- ngày tạo (local), dùng cho order_number
  order_seq       INTEGER NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('unpaid','paid','making','ready','done','cancelled')),
  customer_name   TEXT,
  payment_method  TEXT NOT NULL DEFAULT 'QR',
  total_amount    INTEGER NOT NULL,
  total_cost      INTEGER,
  business_date   TEXT,                      -- ngày của ready_at
  created_at      TEXT NOT NULL,
  created_by      INTEGER NOT NULL REFERENCES users(id),
  paid_at         TEXT, paid_by      INTEGER REFERENCES users(id),
  started_at      TEXT, started_by   INTEGER REFERENCES users(id),
  ready_at        TEXT, ready_by     INTEGER REFERENCES users(id),
  delivered_at    TEXT, delivered_by INTEGER REFERENCES users(id),
  cancelled_at    TEXT, cancelled_by INTEGER REFERENCES users(id),
  cancel_reason   TEXT,
  auto_cancelled  INTEGER NOT NULL DEFAULT 0,
  refund_required INTEGER NOT NULL DEFAULT 0,
  refund_amount   INTEGER,
  UNIQUE (order_date, order_seq)
);
CREATE INDEX IF NOT EXISTS ix_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS ix_orders_bdate ON orders(business_date);

CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY,
  order_id     INTEGER NOT NULL REFERENCES orders(id),
  menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
  size_id      INTEGER NOT NULL REFERENCES menu_item_sizes(id),
  item_name    TEXT NOT NULL,
  size_code    TEXT NOT NULL,
  sugar        TEXT,
  ice          TEXT,
  note         TEXT,
  quantity     INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price   INTEGER NOT NULL,
  line_total   INTEGER NOT NULL,
  unit_cost    INTEGER,                      -- snapshot lúc Sẵn sàng
  line_cost    INTEGER                       -- giá vốn cả dòng (để báo cáo không lệch do làm tròn)
);
CREATE INDEX IF NOT EXISTS ix_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS order_item_toppings (
  order_item_id INTEGER NOT NULL REFERENCES order_items(id),
  topping_id    INTEGER NOT NULL REFERENCES toppings(id),
  name          TEXT NOT NULL,
  price         INTEGER NOT NULL
);

-- Snapshot recipe (size + topping) của 1 ly lúc tạo order: vừa là phần giữ chỗ,
-- vừa là định mức trừ kho khi Sẵn sàng.
CREATE TABLE IF NOT EXISTS order_item_ingredients (
  order_item_id INTEGER NOT NULL REFERENCES order_items(id),
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
  quantity      INTEGER NOT NULL,            -- cho 1 ly
  PRIMARY KEY (order_item_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  user_id    INTEGER NOT NULL,
  key        TEXT NOT NULL,
  order_id   INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);

-- ============ Nhân sự ============
CREATE TABLE IF NOT EXISTS shifts (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  position   TEXT NOT NULL CHECK (position IN ('staff','barista')),
  date       TEXT NOT NULL,
  start_time TEXT NOT NULL,                  -- HH:MM
  end_time   TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_shifts_user_date ON shifts(user_id, date);

CREATE TABLE IF NOT EXISTS attendance (
  id            INTEGER PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  shift_id      INTEGER NOT NULL UNIQUE REFERENCES shifts(id),
  date          TEXT NOT NULL,
  check_in_at   TEXT,
  check_out_at  TEXT,
  device_id     INTEGER REFERENCES devices(id),
  is_adjusted   INTEGER NOT NULL DEFAULT 0,
  adjusted_by   INTEGER REFERENCES users(id),
  adjust_reason TEXT,
  note          TEXT
);
CREATE INDEX IF NOT EXISTS ix_attendance_date ON attendance(date);

CREATE TABLE IF NOT EXISTS payroll_periods (
  month         TEXT PRIMARY KEY,            -- YYYY-MM
  status        TEXT NOT NULL CHECK (status IN ('open','closed')),
  closed_at     TEXT,
  closed_by     INTEGER REFERENCES users(id),
  snapshot_json TEXT                         -- PayrollLine[] chốt
);

CREATE TABLE IF NOT EXISTS payroll_adjustments (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  month      TEXT NOT NULL,
  amount     INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL
);

-- ============ Tài chính ============
CREATE TABLE IF NOT EXISTS expenses (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  category   TEXT NOT NULL CHECK (category IN ('rent','maintenance','utilities','other')),
  kind       TEXT NOT NULL CHECK (kind IN ('monthly','one_time')),
  amount     INTEGER NOT NULL CHECK (amount >= 0),
  month      TEXT,
  date       TEXT,
  note       TEXT,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL
);

-- ============ Audit log (chỉ thêm, không sửa/xóa) ============
CREATE TABLE IF NOT EXISTS audit_logs (
  id          INTEGER PRIMARY KEY,
  created_at  TEXT NOT NULL,
  actor_id    INTEGER REFERENCES users(id),
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   INTEGER,
  summary     TEXT NOT NULL,
  details     TEXT
);
CREATE INDEX IF NOT EXISTS ix_audit_created ON audit_logs(created_at);

CREATE TRIGGER IF NOT EXISTS audit_logs_no_update BEFORE UPDATE ON audit_logs
BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_logs_no_delete BEFORE DELETE ON audit_logs
BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;
