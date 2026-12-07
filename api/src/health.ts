import { getRow, type Database } from './db/queries.ts';

export async function health(database: Database): Promise<{ ok: boolean }> {
  try { await getRow(database, 'SELECT 1'); return { ok: true }; }
  catch { return { ok: false }; }
}
