import type { Task } from '../features/tasks/types';
import { request } from './api';

type TaskInput = { title?: string; description?: string | null; dueDate?: string | null; status?: 'todo' | 'done' };
export const taskApi = {
  list(filters: { status?: string; due?: string } = {}, signal?: AbortSignal) {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.due) params.set('due', filters.due);
    return request<{ items: Task[] }>('/tasks' + (params.size ? '?' + params : ''), 'GET', undefined, signal);
  },
  create: (input: TaskInput) => request<{ item: Task }>('/tasks', 'POST', input),
  update: (id: string, input: TaskInput) => request<{ item: Task }>('/tasks/' + encodeURIComponent(id), 'PATCH', input),
  remove: (id: string) => request<void>('/tasks/' + encodeURIComponent(id), 'DELETE'),
};
