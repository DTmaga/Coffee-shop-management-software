import { all, one } from '../db/index.js';
import { rolesOf } from '../lib/auth.js';
import { toLocalIso, today } from '../lib/time.js';

export const userRef = (id) => {
  if (id == null) return null;
  const u = one(`SELECT id, full_name FROM users WHERE id = ?`, id);
  return u ? { id: u.id, full_name: u.full_name } : null;
};

export const payRateOut = (r) => r && ({
  id: r.id, user_id: r.user_id, pay_type: r.pay_type, amount: r.amount,
  effective_from: r.effective_from, created_at: toLocalIso(r.created_at),
});

/** Mức lương hiệu lực tại ngày (mới nhất có effective_from <= date). */
export const rateOn = (userId, date) => one(
  `SELECT * FROM pay_rates WHERE user_id = ? AND effective_from <= ?
    ORDER BY effective_from DESC, id DESC LIMIT 1`, userId, date);

export const rateHistory = (userId) => all(
  `SELECT * FROM pay_rates WHERE user_id = ? ORDER BY effective_from, id`, userId);

export function userOut(u, { withPay = true } = {}) {
  const out = {
    id: u.id, phone: u.phone, full_name: u.full_name, roles: rolesOf(u.id), status: u.status,
    must_change_password: !!u.must_change_password, created_at: toLocalIso(u.created_at),
  };
  if (withPay) out.current_pay_rate = payRateOut(rateOn(u.id, today())) ?? null;
  return out;
}
