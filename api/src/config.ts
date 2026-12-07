import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { validateSettings } from './settings.ts';

export function loadConfig() {
  const envFile = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(envFile)) loadEnvFile(envFile);
  const settings = validateSettings(process.env.APP_ORIGIN ?? 'http://localhost:8788', process.env.BETTER_AUTH_SECRET);
  const port = Number(process.env.CLOUDTASK_API_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('CLOUDTASK_API_PORT không hợp lệ.');
  const filename = resolve(fileURLToPath(new URL('../', import.meta.url)), process.env.CLOUDTASK_DATABASE_PATH ?? './data/cloudtask.sqlite');
  return { ...settings, port, filename };
}
