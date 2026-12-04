import type { DatabaseSync } from 'node:sqlite';

export function health(database: DatabaseSync): { ok: boolean } {
  try { database.prepare('SELECT 1').get(); return { ok: true }; }
  catch { return { ok: false }; }
}
