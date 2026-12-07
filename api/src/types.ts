import type { Database } from './db/queries.ts';

export interface AppOptions {
  database: Database;
  origin: string;
  secret: string;
  now?: () => Date;
}
