import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { runNpm, startNpm } from './npm.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const testing = process.argv.includes('--test');
const preview = process.argv.includes('--preview');
if (testing) {
  process.env.CLOUDTASK_API_PORT = '3001';
  process.env.CLOUDTASK_WEB_PORT = '8789';
  process.env.APP_ORIGIN = 'http://localhost:8789';
  process.env.CLOUDTASK_DATABASE_PATH = fileURLToPath(new URL('../.local/tests/cloudtask.sqlite', import.meta.url));
  process.env.BETTER_AUTH_SECRET = 'e2e-test-only-secret-at-least-thirty-two-characters';
} else {
  if (!existsSync('api/.env')) throw new Error('Chưa thiết lập backend. Chạy npm run setup trước.');
  loadEnvFile('api/.env');
  process.env.CLOUDTASK_WEB_PORT ??= new URL(process.env.APP_ORIGIN ?? 'http://localhost:8788').port || '8788';
}
const apiPort = Number(process.env.CLOUDTASK_API_PORT ?? 3000);
const webPort = Number(process.env.CLOUDTASK_WEB_PORT ?? 8788);
async function ensurePortAvailable(port) {
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new Error(`Cổng ${port} đang được sử dụng. Dừng server cũ hoặc mở website đang chạy.`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}
await ensurePortAvailable(apiPort);
await ensurePortAvailable(webPort);
if (preview) runNpm(['--prefix', 'web', 'run', 'build']);
const children = [startNpm(['--prefix', 'api', 'run', preview ? 'start' : 'dev'])];
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    else { try { process.kill(-child.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; } }
  }
  process.exitCode = code;
}
function observe(child) {
  child.on('error', (error) => { console.error(error.message); stop(1); });
  child.on('exit', (code) => stop(code ?? 1));
}
observe(children[0]);
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
let ready = false;
for (const deadline = Date.now() + 30_000; Date.now() < deadline && !stopping;) {
  try {
    const response = await fetch(`http://127.0.0.1:${apiPort}/api/health`, { signal: AbortSignal.timeout(1000) });
    ready = response.ok && (await response.json()).ok === true;
    if (ready) break;
  } catch { /* Chờ API khởi động. */ }
  await delay(250);
}
if (!ready && !stopping) { console.error('API chưa sẵn sàng. Kiểm tra cổng và cấu hình api/.env.'); stop(1); }
else if (!stopping) {
  const frontend = startNpm(['--prefix', 'web', 'run', preview ? 'preview' : 'dev']);
  children.push(frontend);
  observe(frontend);
  console.log(`CloudTask web: ${process.env.APP_ORIGIN ?? 'http://localhost:8788'}${testing ? ' (môi trường kiểm thử riêng)' : ''}`);
}
