import fs from 'node:fs';
import express from 'express';
import { config } from './config.js';
import { AppError } from './lib/errors.js';
import admin from './routes/admin.js';
import auth from './routes/auth.js';
import hr from './routes/hr.js';
import inventory from './routes/inventory.js';
import menu from './routes/menu.js';
import orders from './routes/orders.js';
import reports from './routes/reports.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);

  // CORS (API dùng Bearer token, không dùng cookie)
  app.use((req, res, next) => {
    res.set('Access-Control-Allow-Origin', config.corsOrigin);
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key, X-Device-Token, Last-Event-ID');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  for (const r of [auth, admin, menu, orders, inventory, hr, reports]) api.use(r);
  api.use((req, _res, next) => next(new AppError(404, 'NOT_FOUND', `Không có endpoint ${req.method} ${req.originalUrl}`)));
  app.use('/api/v1', api);

  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d' }));
  if (config.frontendDir && fs.existsSync(config.frontendDir)) app.use(express.static(config.frontendDir));

  // Lỗi chung: {"error": {"code","message","details"}}
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    let e = err;
    if (err?.type === 'entity.parse.failed') e = new AppError(422, 'VALIDATION_ERROR', 'Body JSON không hợp lệ');
    else if (err?.code?.startsWith?.('SQLITE_CONSTRAINT')) e = new AppError(409, 'CONFLICT', 'Dữ liệu xung đột ràng buộc', { db: err.message });
    else if (!(err instanceof AppError)) {
      console.error(err);
      e = new AppError(500, 'INTERNAL_ERROR', 'Lỗi máy chủ');
    }
    if (res.headersSent) return res.end();
    res.status(e.status).json({ error: { code: e.code, message: e.message, details: e.details ?? {} } });
  });
  return app;
}
