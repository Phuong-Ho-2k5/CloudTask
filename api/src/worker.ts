import type { D1Database } from '@cloudflare/workers-types';
import { createApp } from './app.ts';
import { validateSettings } from './settings.ts';

export interface WorkerEnv {
  DB: D1Database;
  APP_ORIGIN: string;
  BETTER_AUTH_SECRET: string;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      const settings = validateSettings(env.APP_ORIGIN, env.BETTER_AUTH_SECRET);
      if (!env.DB) throw new Error('Missing D1 binding.');
      const app = createApp({ database: env.DB, ...settings });
      return await app.fetch(request);
    } catch {
      console.error(JSON.stringify({ event: 'worker_initialization_failed' }));
      return Response.json({ error: { code: 'INTERNAL_ERROR', message: 'Máy chủ gặp lỗi. Vui lòng thử lại.' } }, {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
  },
};
