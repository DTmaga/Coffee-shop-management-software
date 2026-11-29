import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.resolve(root, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const env = process.env;

export const config = {
  root,
  port: Number(env.PORT || 8080),
  dbFile: env.DB_FILE || path.join(root, 'data', 'coffee.db'),
  uploadDir: env.UPLOAD_DIR || path.join(root, 'uploads'),
  backupDir: env.BACKUP_DIR || path.join(root, 'backups'),
  backupKeep: Number(env.BACKUP_KEEP || 14),
  // Thư mục frontend được phục vụ tĩnh tại "/" (để trống thì không phục vụ)
  frontendDir: env.FRONTEND_DIR ?? path.resolve(root, '..', 'coffee-shop-demo'),
  corsOrigin: env.CORS_ORIGIN || '*',
  tokenTtlHours: 12,
  maxFailedLogins: 5,
  tempLockMinutes: 15,
  sseTicketSeconds: 30,
  deviceActivationMinutes: 10,
  // Sau giờ kết thúc ca bao lâu mà chưa check-out thì coi là "thiếu check-out"
  missingCheckoutAfterMinutes: 60,
  schedulers: env.DISABLE_SCHEDULERS !== '1',
};
