import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const directory = new URL('../.local/cloudflare-deploy/', import.meta.url);
const filename = new URL('secrets.json', directory);
const displayPath = '.local/cloudflare-deploy/secrets.json';

function validateExistingSecret() {
  let settings;
  try {
    settings = JSON.parse(readFileSync(filename, 'utf8'));
  } catch {
    throw new Error(`File ${displayPath} không đọc được hoặc không phải JSON hợp lệ. File được giữ nguyên.`);
  }
  if (typeof settings?.BETTER_AUTH_SECRET !== 'string' || settings.BETTER_AUTH_SECRET.length < 32) {
    throw new Error(`File ${displayPath} cần BETTER_AUTH_SECRET dài ít nhất 32 ký tự. File được giữ nguyên.`);
  }
}

try {
  mkdirSync(directory, { recursive: true });
  let created = false;
  try {
    writeFileSync(filename, `${JSON.stringify({ BETTER_AUTH_SECRET: randomBytes(32).toString('hex') }, null, 2)}\n`, {
      flag: 'wx',
      mode: 0o600,
    });
    created = true;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    validateExistingSecret();
  }
  console.log(created ? `Đã tạo secret riêng tại ${displayPath}.` : `Giữ nguyên secret hiện có tại ${displayPath}.`);
} catch (error) {
  console.error(`Không thể chuẩn bị secret Cloudflare: ${error.message}`);
  process.exitCode = 1;
}
