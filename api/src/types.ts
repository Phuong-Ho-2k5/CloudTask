import type { DatabaseSync } from 'node:sqlite';

export interface AppOptions {
  database: DatabaseSync;
  origin: string;
  secret: string;
  now?: () => Date;
}
