import { execute, getRow, getRows, type Database, type SqlValue } from '../db/queries.ts';
import type { TaskFilters, TaskInput, TaskRow } from './types.ts';

export function listTasks(database: Database, userId: string, filters: TaskFilters, today: string): Promise<TaskRow[]> {
  const where = ['user_id = ?'];
  const values: string[] = [userId];
  if (filters.status) { where.push('status = ?'); values.push(filters.status); }
  if (filters.due) {
    where.push(filters.due === 'overdue' ? "due_date < ? AND status = 'todo'" : filters.due === 'today' ? 'due_date = ?' : 'due_date > ?');
    values.push(today);
  }
  return getRows<TaskRow>(database, `SELECT * FROM tasks WHERE ${where.join(' AND ')} ORDER BY due_date IS NULL, due_date ASC, created_at DESC, id ASC`, ...values);
}
export async function createTask(database: Database, userId: string, input: TaskInput, now: string): Promise<TaskRow> {
  const row = await getRow<TaskRow>(database, "INSERT INTO tasks (id,user_id,title,description,due_date,status,created_at,updated_at) VALUES (?,?,?,?,?,'todo',?,?) RETURNING *",
    crypto.randomUUID(), userId, input.title!, input.description ?? null, input.dueDate ?? null, now, now);
  if (!row) throw new Error('Database did not return the created task.');
  return row;
}
export function updateTask(database: Database, userId: string, id: string, input: TaskInput, now: string): Promise<TaskRow | undefined> {
  const columns = { title: 'title', description: 'description', dueDate: 'due_date', status: 'status' };
  const keys = Object.keys(input) as (keyof TaskInput)[];
  const values = keys.map((key) => input[key]) as SqlValue[];
  return getRow<TaskRow>(database, `UPDATE tasks SET ${keys.map((key) => `${columns[key]} = ?`).join(', ')}, updated_at = ? WHERE id = ? AND user_id = ? RETURNING *`,
    ...values, now, id, userId);
}
export async function deleteTask(database: Database, userId: string, id: string): Promise<boolean> {
  return await execute(database, 'DELETE FROM tasks WHERE id = ? AND user_id = ?', id, userId) > 0;
}
