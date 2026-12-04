import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db/connection.ts';

const config = loadConfig();
const database = openDatabase(config.filename);
const app = createApp({ database, origin: config.origin, secret: config.secret });
const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: config.port }, () => {
  console.log(`CloudTask API: http://127.0.0.1:${config.port}`);
});
server.on('error', () => {
  console.error(`Không khởi động được API trên cổng ${config.port}. Kiểm tra cổng đang được sử dụng.`);
  database.close();
  process.exitCode = 1;
});
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  server.close(() => database.close());
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
