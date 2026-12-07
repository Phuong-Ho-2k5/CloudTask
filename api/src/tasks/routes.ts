import { Hono } from 'hono';
import type { AppOptions } from '../types.ts';
import { ApiError } from '../errors.ts';
import { todayVN } from './date.ts';
import { parseFilters, parseTaskInput } from './validation.ts';
import { createTask, deleteTask, listTasks, updateTask } from './repository.ts';
import { serialize } from './types.ts';

export type TaskEnv = { Variables: { userId: string } };
export function taskRoutes(options: AppOptions) {
  const app = new Hono<TaskEnv>();
  const clock = options.now ?? (() => new Date());
  app.get('/', async (context) => {
    const today = todayVN(clock());
    const items = (await listTasks(options.database, context.get('userId'), parseFilters(new URL(context.req.url)), today)).map((row) => serialize(row, today));
    return context.json({ items });
  });
  app.post('/', async (context) => {
    const data = await parseTaskInput(context.req.raw, false);
    const now = clock();
    const row = await createTask(options.database, context.get('userId'), data, now.toISOString());
    return context.json({ item: serialize(row, todayVN(now)) }, 201);
  });
  app.patch('/:id', async (context) => {
    const data = await parseTaskInput(context.req.raw, true);
    const now = clock();
    const row = await updateTask(options.database, context.get('userId'), context.req.param('id'), data, now.toISOString());
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy công việc.');
    return context.json({ item: serialize(row, todayVN(now)) });
  });
  app.delete('/:id', async (context) => {
    if (!await deleteTask(options.database, context.get('userId'), context.req.param('id'))) throw new ApiError(404, 'NOT_FOUND', 'Không tìm thấy công việc.');
    return context.body(null, 204);
  });
  const unsupported = () => { throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Phương thức không được hỗ trợ.'); };
  app.all('/', unsupported);
  app.all('/:id', unsupported);
  return app;
}
