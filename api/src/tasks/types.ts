export interface TaskInput {
  title?: string;
  description?: string | null;
  dueDate?: string | null;
  status?: 'todo' | 'done';
}
export interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  status: 'todo' | 'done';
  created_at: string;
  updated_at: string;
}
export interface TaskFilters { status: string | null; due: string | null; }
export function serialize(row: TaskRow, today: string) {
  return { id: row.id, title: row.title, description: row.description, dueDate: row.due_date, status: row.status,
    overdue: row.status === 'todo' && row.due_date !== null && row.due_date < today,
    createdAt: row.created_at, updatedAt: row.updated_at };
}
