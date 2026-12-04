import { invalid } from '../errors.ts';
import { validDate } from './date.ts';
import type { TaskFilters, TaskInput } from './types.ts';

export async function parseTaskInput(request: Request, patch: boolean): Promise<TaskInput> {
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') invalid('Dữ liệu phải có định dạng JSON.');
  const body: unknown = await request.json().catch(() => invalid('JSON không hợp lệ.'));
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid('Dữ liệu không hợp lệ.');
  const fields = body as Record<string, unknown>;
  const allowed = patch ? ['title', 'description', 'dueDate', 'status'] : ['title', 'description', 'dueDate'];
  if (Object.keys(fields).some((key) => !allowed.includes(key)) || (patch && Object.keys(fields).length === 0)) invalid('Trường dữ liệu không hợp lệ.');
  const result: TaskInput = {};
  if (!patch || 'title' in fields) {
    if (typeof fields.title !== 'string' || fields.title.includes('\u0000') || fields.title.trim().length < 1 || fields.title.trim().length > 120) invalid('Tiêu đề phải dài từ 1 đến 120 ký tự và không chứa ký tự rỗng.');
    result.title = fields.title.trim();
  }
  if ('description' in fields) {
    if (fields.description !== null && (typeof fields.description !== 'string' || fields.description.length > 1000)) invalid('Mô tả tối đa 1.000 ký tự.');
    result.description = typeof fields.description === 'string' && fields.description.trim() ? fields.description : null;
  }
  if ('dueDate' in fields) {
    if (fields.dueDate !== null && !validDate(fields.dueDate)) invalid('Ngày đến hạn không hợp lệ.');
    result.dueDate = fields.dueDate as string | null;
  }
  if ('status' in fields) {
    if (fields.status !== 'todo' && fields.status !== 'done') invalid('Trạng thái không hợp lệ.');
    result.status = fields.status;
  }
  return result;
}
export function parseFilters(url: URL): TaskFilters {
  const status = url.searchParams.get('status');
  const due = url.searchParams.get('due');
  if (status !== null && !['todo', 'done'].includes(status)) invalid('Bộ lọc trạng thái không hợp lệ.');
  if (due !== null && !['today', 'overdue', 'upcoming'].includes(due)) invalid('Bộ lọc hạn không hợp lệ.');
  return { status, due };
}
