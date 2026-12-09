import { config } from './config.js';
import { openDb, one } from './db/index.js';
import { seed } from './db/seed.js';
import { createApp } from './app.js';
import { autoCancelExpired } from './services/orders.js';
import { syncAbsences } from './services/payroll.js';
import { dailyBackup } from '../scripts/backup.js';

openDb();
if (!one(`SELECT 1 FROM users LIMIT 1`)) {
  console.log('[seed] Database is empty; loading sample data.');
  seed();
}

const app = createApp();
const server = app.listen(config.port, () => {
  console.log('Coffee Shop backend started:');
  console.log(`  API (for integrations): http://localhost:${config.port}/api/v1`);
  console.log(`  Coffee Shop app:        http://localhost:${config.port}/`);
  if (process.send) process.send({ type: 'started' });
});
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Could not start Coffee Shop backend: port ${config.port} is already in use.`);
    process.exit(1);
  }
  console.error('Could not start Coffee Shop backend:', error.message);
  process.exit(1);
});

if (config.schedulers) {
  const safe = (name, fn) => () => { try { fn(); } catch (e) { console.error(`[${name}]`, e); } };
  setInterval(safe('auto-cancel', autoCancelExpired), 30_000);       // order quá hạn thanh toán
  setInterval(safe('absences', syncAbsences), 5 * 60_000);          // đánh dấu vắng
  setInterval(safe('backup', dailyBackup), 60 * 60_000);            // sao lưu hằng ngày (kiểm mỗi giờ)
  safe('backup', dailyBackup)();
}
