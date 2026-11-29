// Sao lưu SQLite hằng ngày: backups/coffee-YYYY-MM-DD.db, giữ BACKUP_KEEP bản mới nhất.
// Chạy tay: npm run backup
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../src/config.js';
import { getDb, openDb } from '../src/db/index.js';
import { today } from '../src/lib/time.js';

export async function dailyBackup({ force = false } = {}) {
  fs.mkdirSync(config.backupDir, { recursive: true });
  const file = path.join(config.backupDir, `coffee-${today()}.db`);
  if (fs.existsSync(file) && !force) return null;
  await getDb().backup(file);
  const old = fs.readdirSync(config.backupDir).filter((f) => /^coffee-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().reverse().slice(config.backupKeep);
  for (const f of old) fs.unlinkSync(path.join(config.backupDir, f));
  console.log(`[backup] ${file}`);
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  openDb();
  await dailyBackup({ force: true });
}
