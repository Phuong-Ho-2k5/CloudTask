import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function applyMigrations(database: DatabaseSync, directory = fileURLToPath(new URL('../../migrations/', import.meta.url))): void {
  database.exec('CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL)');
  for (const name of readdirSync(directory).filter((value) => value.endsWith('.sql')).sort()) {
    const sql = readFileSync(resolve(directory, name), 'utf8');
    const checksum = createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex');
    const previous = database.prepare('SELECT checksum FROM app_migrations WHERE name = ?').get(name);
    if (previous) {
      if (previous.checksum !== checksum) throw new Error(`Migration đã áp dụng bị thay đổi: ${name}`);
      continue;
    }
    database.exec('BEGIN IMMEDIATE');
    try {
      database.exec(sql);
      database.prepare('INSERT INTO app_migrations (name, checksum) VALUES (?, ?)').run(name, checksum);
      database.exec('COMMIT');
    } catch (error) { database.exec('ROLLBACK'); throw error; }
  }
}

export function openDatabase(filename = ':memory:'): DatabaseSync {
  if (filename !== ':memory:') mkdirSync(dirname(resolve(filename)), { recursive: true });
  const database = new DatabaseSync(filename);
  try {
    database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
    applyMigrations(database);
    return database;
  } catch (error) { database.close(); throw error; }
}
