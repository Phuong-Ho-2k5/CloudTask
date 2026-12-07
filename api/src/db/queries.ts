import type { D1Database } from '@cloudflare/workers-types';
import type { DatabaseSync } from 'node:sqlite';

export type Database = DatabaseSync | D1Database;
export type SqlValue = string | number | null;

export async function getRow<T>(database: Database, sql: string, ...values: SqlValue[]): Promise<T | undefined> {
  if ('batch' in database) return (await database.prepare(sql).bind(...values).first<T>()) ?? undefined;
  return database.prepare(sql).get(...values) as T | undefined;
}

export async function getRows<T>(database: Database, sql: string, ...values: SqlValue[]): Promise<T[]> {
  if ('batch' in database) return (await database.prepare(sql).bind(...values).all<T>()).results;
  return database.prepare(sql).all(...values) as T[];
}

export async function execute(database: Database, sql: string, ...values: SqlValue[]): Promise<number> {
  if ('batch' in database) return (await database.prepare(sql).bind(...values).run()).meta.changes;
  return Number(database.prepare(sql).run(...values).changes);
}
