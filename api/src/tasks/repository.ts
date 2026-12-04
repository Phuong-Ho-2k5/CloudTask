import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { TaskFilters, TaskInput, TaskRow } from './types.ts';

export function listTasks(database: DatabaseSync, userId: string, filters: TaskFilters, today: string): TaskRow[] {
  const where = ['user_id = ?'];
  const values: string[] = [userId];
  if (filters.status) { where.push('status = ?'); values.push(filters.status); }
  if (filters.due) {
    where.push(filters.due === 'overdue' ? "due_date < ? AND status = 'todo'" : filters.due === 'today' ? 'due_date = ?' : 'due_date > ?');
    values.push(today);
  }
  return database.prepare(`SELECT * FROM tasks WHERE ${where.join(' AND ')} ORDER BY due_date IS NULL, due_date ASC, created_at DESC, id ASC`).all(...values) as unknown as TaskRow[];
}
export function createTask(database: DatabaseSync, userId: string, input: TaskInput, now: string): TaskRow {
  return database.prepare("INSERT INTO tasks (id,user_id,title,description,due_date,status,created_at,updated_at) VALUES (?,?,?,?,?,'todo',?,?) RETURNING *")
    .get(crypto.randomUUID(), userId, input.title!, input.description ?? null, input.dueDate ?? null, now, now) as unknown as TaskRow;
}
export function updateTask(database: DatabaseSync, userId: string, id: string, input: TaskInput, now: string): TaskRow | undefined {
  const columns = { title: 'title', description: 'description', dueDate: 'due_date', status: 'status' };
  const keys = Object.keys(input) as (keyof TaskInput)[];
  const values = keys.map((key) => input[key]) as SQLInputValue[];
  return database.prepare(`UPDATE tasks SET ${keys.map((key) => `${columns[key]} = ?`).join(', ')}, updated_at = ? WHERE id = ? AND user_id = ? RETURNING *`)
    .get(...values, now, id, userId) as unknown as TaskRow | undefined;
}
export function deleteTask(database: DatabaseSync, userId: string, id: string): boolean {
  return database.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, userId).changes > 0;
}
