import { all, one } from '../db/index.js';

/** Bọc handler async để lỗi đi về error middleware */
export const h = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next);
    if (r && typeof r.then === 'function') r.catch(next);
  } catch (e) { next(e); }
};

/** Phân trang: trả {items,page,page_size,total} */
export function paginate(baseSql, params, { page, page_size }, orderBy, mapRow) {
  const total = one(`SELECT COUNT(*) AS n FROM (${baseSql})`, ...params).n;
  const rows = all(`${baseSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, ...params, page_size, (page - 1) * page_size);
  return { items: rows.map(mapRow), page, page_size, total };
}

/** Bộ lọc WHERE động */
export class Where {
  constructor() { this.parts = []; this.params = []; }
  add(cond, ...p) { this.parts.push(cond); this.params.push(...p); return this; }
  if(v, cond, ...p) { if (v !== undefined && v !== null && v !== '') this.add(cond, ...p); return this; }
  get sql() { return this.parts.length ? ' WHERE ' + this.parts.join(' AND ') : ''; }
}
