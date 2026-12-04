import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runNpm } from './npm.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
if (Number(process.versions.node.split('.')[0]) !== 24) throw new Error('Dự án yêu cầu Node.js 24.');
const envFile = new URL('../api/.env', import.meta.url);
if (!existsSync(envFile)) {
  writeFileSync(envFile, `APP_ORIGIN=http://localhost:8788\nCLOUDTASK_API_PORT=3000\nBETTER_AUTH_SECRET=${randomBytes(48).toString('base64url')}\n`, { mode: 0o600 });
  console.log('Đã tạo cấu hình và secret riêng tại api/.env.');
} else console.log('Giữ nguyên cấu hình api/.env hiện có.');
const cache = fileURLToPath(new URL('../.local/npm-cache', import.meta.url));
for (const directory of ['api', 'web']) runNpm(['--prefix', directory, 'ci', '--cache', cache, '--no-audit', '--no-fund']);
runNpm(['--prefix', 'api', 'run', 'db:migrate']);
console.log('Sẵn sàng. Chạy npm run dev rồi mở http://localhost:8788.');
