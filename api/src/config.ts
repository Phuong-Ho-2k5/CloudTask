import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export function loadConfig() {
  const envFile = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(envFile)) loadEnvFile(envFile);
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error('BETTER_AUTH_SECRET cần ít nhất 32 ký tự. Chạy npm run setup ở thư mục gốc.');
  const url = new URL(process.env.APP_ORIGIN ?? 'http://localhost:8788');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('APP_ORIGIN phải là origin HTTP/HTTPS, ví dụ http://localhost:8788.');
  const port = Number(process.env.CLOUDTASK_API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('CLOUDTASK_API_PORT không hợp lệ.');
  const filename = resolve(fileURLToPath(new URL('../', import.meta.url)), process.env.CLOUDTASK_DATABASE_PATH ?? './data/cloudtask.sqlite');
  return { origin: url.origin, port, secret, filename };
}
