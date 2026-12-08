import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const logDir = path.join(root, 'logs');
mkdirSync(logDir, { recursive: true });

const logFd = openSync(path.join(logDir, 'server.log'), 'a');
const child = spawn(process.execPath, ['src/server.js'], {
  cwd: root,
  detached: true,
  stdio: ['ignore', logFd, logFd, 'ipc'],
  env: process.env,
  windowsHide: true,
});
closeSync(logFd);

child.once('error', (error) => {
  console.error(`Could not start Coffee Shop backend: ${error.message}`);
  process.exitCode = 1;
});

child.once('spawn', () => {
  console.log(`Coffee Shop backend starting in the background (PID ${child.pid}).`);
  child.on('message', (message) => {
    if (message?.type !== 'started') return;
    const port = process.env.PORT || '8080';
    console.log('Coffee Shop backend started:');
    console.log(`  API (for integrations): http://localhost:${port}/api/v1`);
    console.log(`  Coffee Shop app:        http://localhost:${port}/`);
    console.log('Stop it with: npm stop');
    child.disconnect();
    child.unref();
  });
});

child.once('exit', (code) => {
  if (code !== 0) console.error(`Coffee Shop backend exited during startup (code ${code}). Check coffee-shop-backend/logs/server.log.`);
});
