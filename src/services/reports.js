import { all, one } from '../db/index.js';
import { dayRangeUtc, daysInMonth, localMonth, monthDays, now, today } from '../lib/time.js';
import { payrollPeriod, salaryByDay } from './payroll.js';

const DONE = `status IN ('ready','done')`;

/** Chi phí cố định/phát sinh phân bổ theo ngày: Map date → {rent, maintenance, utilities_other} */
function expensesByDay(month) {
  const dim = daysInMonth(month);
  const m = new Map(monthDays(month).map((d) => [d, { rent: 0, maintenance: 0, utilities_other: 0 }]));
  const bucket = (c) => (c === 'rent' ? 'rent' : c === 'maintenance' ? 'maintenance' : 'utilities_other');
  for (const e of all(`SELECT * FROM expenses WHERE status = 'active' AND kind = 'monthly' AND month = ?`, month)) {
    for (const d of m.keys()) m.get(d)[bucket(e.category)] += e.amount / dim;
  }
  for (const e of all(`SELECT * FROM expenses WHERE status = 'active' AND kind = 'one_time' AND date BETWEEN ? AND ?`,
    `${month}-01`, `${month}-31`)) {
    m.get(e.date)[bucket(e.category)] += e.amount;
  }
  return m;
}

const lastCountedDay = (month) => {
  const cur = localMonth(now());
  return month < cur ? monthDays(month).at(-1) : month === cur ? today() : `${month}-00`;
};

function dayCore(date) {
  const s = one(`SELECT COALESCE(SUM(total_amount),0) AS revenue, COALESCE(SUM(total_cost),0) AS cogs, COUNT(*) AS n
                   FROM orders WHERE ${DONE} AND business_date = ?`, date);
  const [from, to] = dayRangeUtc(date);
  const c = one(`SELECT COUNT(*) AS n, COALESCE(SUM(refund_amount),0) AS refunded FROM orders
                  WHERE status = 'cancelled' AND cancelled_at >= ? AND cancelled_at < ?`, from, to);
  const w = one(`SELECT COALESCE(SUM(cost),0) AS cost FROM waste WHERE business_date = ?`, date);
  return { revenue: s.revenue, cogs: s.cogs, order_count: s.n, cancelled_count: c.n, refunded_amount: c.refunded, waste_cost: w.cost };
}

/** Báo cáo các ngày trong tháng (tới hôm nay nếu là tháng hiện tại) */
export function monthDays_(month) {
  const last = lastCountedDay(month);
  const sal = salaryByDay(month);
  const exp = expensesByDay(month);
  return monthDays(month).filter((d) => d <= last).map((d) => {
    const c = dayCore(d);
    const e = exp.get(d);
    const fixed = (sal.get(d) ?? 0) + e.rent + e.maintenance + e.utilities_other;
    const gross = c.revenue - c.cogs;
    return {
      date: d, revenue: c.revenue, cogs: c.cogs, gross_profit: gross,
      net_profit: Math.round(gross - fixed - c.waste_cost),
      order_count: c.order_count, cancelled_count: c.cancelled_count,
      refunded_amount: c.refunded_amount, waste_cost: c.waste_cost,
    };
  });
}

export function daily(date) {
  const month = date.slice(0, 7);
  const found = monthDays_(month).find((d) => d.date === date);
  if (found) return found;
  const c = dayCore(date); // ngày tương lai
  return { date, ...c, gross_profit: c.revenue - c.cogs, net_profit: c.revenue - c.cogs };
}

export function monthly(month) {
  const last = lastCountedDay(month);
  const s = one(`SELECT COALESCE(SUM(total_amount),0) AS revenue, COALESCE(SUM(total_cost),0) AS cogs, COUNT(*) AS n,
                        COUNT(DISTINCT business_date) AS days
                   FROM orders WHERE ${DONE} AND business_date BETWEEN ? AND ?`, `${month}-01`, `${month}-31`);
  const exp = expensesByDay(month);
  let rent = 0; let maintenance = 0; let other = 0;
  for (const [d, e] of exp) if (d <= last) { rent += e.rent; maintenance += e.maintenance; other += e.utilities_other; }
  const pay = payrollPeriod(month);
  const waste = one(`SELECT COALESCE(SUM(cost),0) AS c FROM waste WHERE business_date BETWEEN ? AND ?`, `${month}-01`, `${month}-31`).c;
  const expenses = {
    salary: pay.total_net_pay, rent: Math.round(rent), maintenance: Math.round(maintenance),
    utilities_other: Math.round(other), waste,
  };
  expenses.total = expenses.salary + expenses.rent + expenses.maintenance + expenses.utilities_other + expenses.waste;
  const gross = s.revenue - s.cogs;
  const net = gross - expenses.total;
  return {
    month, revenue: s.revenue, cogs: s.cogs, gross_profit: gross, expenses, net_profit: net,
    order_count: s.n, trading_days: s.days,
    avg_daily_revenue: s.days ? Math.round(s.revenue / s.days) : 0,
    avg_daily_net_profit: s.days ? Math.round(net / s.days) : 0,
    salary_is_final: !pay.is_provisional,
  };
}

/** Danh sách tháng có dữ liệu (mới nhất trước), tối đa 24 tháng */
export function months() {
  const cur = localMonth(now());
  const first = one(`SELECT MIN(m) AS m FROM (
      SELECT substr(business_date,1,7) AS m FROM orders WHERE business_date IS NOT NULL
      UNION SELECT month FROM expenses WHERE month IS NOT NULL
      UNION SELECT substr(date,1,7) FROM expenses WHERE date IS NOT NULL
      UNION SELECT substr(date,1,7) FROM attendance)`).m ?? cur;
  const out = [];
  let [y, m] = cur.split('-').map(Number);
  while (out.length < 24) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    if (key < first) break;
    out.push(monthly(key));
    if (--m === 0) { m = 12; y--; }
  }
  return out;
}

export function topItems(month, limit = 10) {
  return all(`SELECT oi.menu_item_id, MAX(oi.item_name) AS name, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
                FROM order_items oi JOIN orders o ON o.id = oi.order_id
               WHERE o.${DONE} AND o.business_date BETWEEN ? AND ?
               GROUP BY oi.menu_item_id ORDER BY quantity DESC, revenue DESC LIMIT ?`, `${month}-01`, `${month}-31`, limit);
}
