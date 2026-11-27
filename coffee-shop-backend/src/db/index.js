import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { config } from '../config.js';

let db;

export function openDb(file = config.dbFile) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  const schema = fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
  db.exec(schema);
  return db;
}

export const getDb = () => {
  if (!db) throw new Error('DB chưa được mở – gọi openDb() trước');
  return db;
};
export const closeDb = () => { db?.close(); db = undefined; };

/** Chạy fn trong 1 transaction (better-sqlite3 đồng bộ ⇒ tuần tự, nguyên tử). */
export const tx = (fn) => getDb().transaction(fn)();

export const one = (sql, ...p) => getDb().prepare(sql).get(...p);
export const all = (sql, ...p) => getDb().prepare(sql).all(...p);
export const run = (sql, ...p) => getDb().prepare(sql).run(...p);
export const insert = (table, obj) => {
  const keys = Object.keys(obj);
  const r = run(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
    ...keys.map((k) => normalize(obj[k])));
  return Number(r.lastInsertRowid);
};
export const update = (table, id, obj, idCol = 'id') => {
  const keys = Object.keys(obj);
  if (!keys.length) return 0;
  return run(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE ${idCol} = ?`,
    ...keys.map((k) => normalize(obj[k])), id).changes;
};
const normalize = (v) => (typeof v === 'boolean' ? (v ? 1 : 0) : v === undefined ? null : v);
