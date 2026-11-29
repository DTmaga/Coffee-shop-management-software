// Múi giờ nghiệp vụ cố định UTC+7 (Asia/Ho_Chi_Minh không có DST).
const OFFSET_MIN = 7 * 60;
let fixedNow = null;

/** Thời điểm hiện tại (có thể giả lập trong test bằng setNow). */
export const now = () => (fixedNow ? new Date(fixedNow) : new Date());
export const setNow = (d) => { fixedNow = d ? new Date(d).getTime() : null; };
export const advance = (ms) => { fixedNow = now().getTime() + ms; };

export const nowIso = () => now().toISOString();

const shift = (d) => new Date(new Date(d).getTime() + OFFSET_MIN * 60000);

/** ISO có offset +07:00 cho response. */
export function toLocalIso(d) {
  if (d == null) return null;
  const s = shift(d).toISOString(); // 2026-11-26T23:55:00.000Z (giờ local)
  return s.slice(0, 19) + '+07:00';
}
/** Ngày local YYYY-MM-DD. */
export const localDate = (d = now()) => shift(d).toISOString().slice(0, 10);
export const localMonth = (d = now()) => localDate(d).slice(0, 7);
export const today = () => localDate(now());

/** 'YYYY-MM-DD' + 'HH:MM' (local) -> Date */
export const localToDate = (date, hhmm = '00:00') => new Date(`${date}T${hhmm}:00+07:00`);
/** Khoảng UTC ISO [from, to) bao trọn các ngày local from..to */
export function dayRangeUtc(fromDate, toDate = fromDate) {
  const start = localToDate(fromDate).toISOString();
  const end = new Date(localToDate(toDate).getTime() + 86400000).toISOString();
  return [start, end];
}
export const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysInMonth = (month) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const monthDays = (month) => {
  const n = daysInMonth(month);
  return Array.from({ length: n }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
};
export const minutesBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);
