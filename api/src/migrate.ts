import { loadConfig } from './config.ts';
import { openDatabase } from './db/connection.ts';

const database = openDatabase(loadConfig().filename);
database.close();
console.log('Đã áp dụng đầy đủ migration SQLite local.');
