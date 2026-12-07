import { Hono } from 'hono';
import { health } from './health.ts';
import type { AppOptions } from './types.ts';
import { createAuth, trustedOrigins } from './auth.ts';
import { ApiError } from './errors.ts';
import { taskRoutes, type TaskEnv } from './tasks/routes.ts';

export function createApp(options: AppOptions) {
  const app = new Hono<TaskEnv>();
  const auth = createAuth(options);
  app.use('/api/*', async (context, next) => {
    await next();
    context.header('Cache-Control', 'no-store');
  });
  app.get('/api/health', async (context) => {
    const result = await health(options.database);
    return context.json(result, result.ok ? 200 : 503);
  });
  app.all('/api/auth/*', (context) => auth.handler(context.req.raw));
  app.use('/api/*', async (context, next) => {
    if (context.req.path === '/api/tasks' || context.req.path.startsWith('/api/tasks/')) {
      if (['POST', 'PATCH', 'DELETE'].includes(context.req.method) && !trustedOrigins(options.origin).includes(context.req.header('Origin') ?? '')) throw new ApiError(403, 'FORBIDDEN', 'Nguồn yêu cầu không được phép.');
      const session = await auth.api.getSession({ headers: context.req.raw.headers });
      if (!session) throw new ApiError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
      context.set('userId', session.user.id);
    }
    await next();
  });
  app.route('/api/tasks', taskRoutes(options));
  app.notFound((context) => context.json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy đường dẫn.' } }, 404));
  app.onError((error, context) => {
    const known = error instanceof ApiError;
    if (!known) console.error(JSON.stringify({ event: 'request_failed', path: context.req.path, method: context.req.method }));
    return context.json({ error: {
      code: known ? error.code : 'INTERNAL_ERROR',
      message: known ? error.message : 'Máy chủ gặp lỗi. Vui lòng thử lại.',
    } }, known ? error.status : 500);
  });
  return app;
}
