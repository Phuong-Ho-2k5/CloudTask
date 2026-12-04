import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../src/app.ts';
import { openDatabase, applyMigrations } from '../src/db/connection.ts';
import { mkdtempSync, existsSync, unlinkSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = 'http://localhost:8788';
const secret = 'test-secret-at-least-thirty-two-characters';
function fixture(context: TestContext) {
  const database = openDatabase();
  context.after(() => database.close());
  return { database, app: createApp({ database, origin, secret, now: () => new Date('2026-12-03T17:00:00Z') }) };
}
type App = ReturnType<typeof createApp>;
async function call(app: App, path: string, method = 'GET', body?: unknown, cookie = '', requestOrigin: string | null = origin) {
  const headers = new Headers();
  if (requestOrigin !== null) headers.set('Origin', requestOrigin);
  if (cookie) headers.set('Cookie', cookie);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  return app.request(origin + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
async function signup(app: App, email = 'alice@example.com') {
  const response = await call(app, '/api/auth/sign-up/email', 'POST', { name: '  Alice  ', email, password: 'Local-account-123!' });
  assert.equal(response.status, 200);
  const cookie = response.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  assert.ok(cookie.includes('session_token'));
  return { cookie, user: (await response.json()).user };
}

test('health executes a SQLite query and returns no-store JSON', async () => {
  const database = new DatabaseSync(':memory:');
  try {
    const app = createApp({ database, origin: 'http://localhost:8788', secret: 'test-secret-at-least-thirty-two-characters' });
    const response = await app.request('http://localhost:3000/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(response.headers.get('cache-control'), 'no-store');
  } finally { database.close(); }
});

test('health returns 503 when SQLite is unavailable', async () => {
  const database = new DatabaseSync(':memory:');
  const app = createApp({ database, origin: 'http://localhost:8788', secret: 'test-secret-at-least-thirty-two-characters' });
  database.close();
  const response = await app.request('http://localhost:3000/api/health');
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false });
});

test('database setup creates authentication tables and enables foreign keys', (context) => {
  const { database } = fixture(context);
  const names = database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name);
  for (const name of ['user', 'account', 'session', 'verification']) assert.ok(names.includes(name), `Missing table ${name}`);
  assert.equal(database.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1);
});

test('signup persists a trimmed user, hashed password and HttpOnly session', async (context) => {
  const { app, database } = fixture(context);
  const response = await call(app, '/api/auth/sign-up/email', 'POST', { name: '  Alice  ', email: 'alice@example.com', password: 'Local-account-123!' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie') ?? '', /HttpOnly/i);
  assert.match(response.headers.get('set-cookie') ?? '', /SameSite=Lax/i);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const result = await response.json();
  assert.equal(result.user.name, 'Alice');
  const account = database.prepare('SELECT password FROM account WHERE userId = ?').get(result.user.id);
  assert.ok(typeof account?.password === 'string' && account.password.length > 32);
  assert.notEqual(account.password, 'Local-account-123!');
});

test('signin rejects wrong credentials, keeps a session and signout revokes it', async (context) => {
  const { app } = fixture(context);
  await signup(app);
  assert.equal((await call(app, '/api/auth/sign-in/email', 'POST', { email: 'alice@example.com', password: 'incorrect-password' })).status, 401);
  const response = await call(app, '/api/auth/sign-in/email', 'POST', { email: 'alice@example.com', password: 'Local-account-123!', rememberMe: false });
  assert.equal(response.status, 200);
  const cookie = response.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  assert.equal((await (await call(app, '/api/auth/get-session', 'GET', undefined, cookie)).json()).user.email, 'alice@example.com');
  assert.equal((await call(app, '/api/auth/sign-out', 'POST', {}, cookie)).status, 200);
  assert.equal(await (await call(app, '/api/auth/get-session', 'GET', undefined, cookie)).json(), null);
});

test('auth rejects invalid inputs and foreign origins', async (context) => {
  const { app } = fixture(context);
  for (const body of [
    { name: 'Alice', email: 'not-an-email', password: 'Local-account-123!' },
    { name: 'Alice', email: 'alice@example.com', password: 'short' },
    { name: '   ', email: 'alice@example.com', password: 'Local-account-123!' },
  ]) assert.equal((await call(app, '/api/auth/sign-up/email', 'POST', body)).status, 400);
  assert.equal((await call(app, '/api/auth/sign-up/email', 'POST', { name: 'Alice', email: 'alice@example.com', password: 'Local-account-123!' }, '', 'https://untrusted.example')).status, 403);
});

test('duplicate signup is rejected and expired sessions cannot access tasks', async (context) => {
  const { app, database } = fixture(context);
  const { cookie } = await signup(app);
  assert.equal((await call(app, '/api/auth/sign-up/email', 'POST', { name: 'Alice', email: 'alice@example.com', password: 'Local-account-123!' })).status, 422);
  database.prepare('UPDATE session SET expiresAt = 0').run();
  assert.equal((await call(app, '/api/tasks', 'GET', undefined, cookie)).status, 401);
});

test('tasks require a session and writes require a trusted Origin', async (context) => {
  const { app } = fixture(context);
  assert.equal((await call(app, '/api/tasks')).status, 401);
  const { cookie } = await signup(app);
  for (const invalidOrigin of [null, 'https://untrusted.example', 'http://localhost:8789']) {
    assert.equal((await call(app, '/api/tasks', 'POST', { title: 'Blocked' }, cookie, invalidOrigin)).status, 403);
  }
  assert.equal((await call(app, '/api/tasks', 'POST', { title: 'Local alias' }, cookie, 'http://127.0.0.1:8788')).status, 201);
});

test('create, partial update, completion and delete persist the expected task shape', async (context) => {
  const { app } = fixture(context);
  const { cookie } = await signup(app);
  const response = await call(app, '/api/tasks', 'POST', { title: '  Công việc  ', description: 'Nội dung', dueDate: '2020-01-01' }, cookie);
  assert.equal(response.status, 201);
  const { item } = await response.json();
  assert.equal(item.title, 'Công việc');
  assert.equal(item.status, 'todo');
  assert.equal(item.overdue, true);
  assert.equal(item.userId, undefined);
  assert.equal(item.user_id, undefined);
  assert.match(item.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  const completed = await call(app, '/api/tasks/' + item.id, 'PATCH', { status: 'done' }, cookie);
  assert.equal(completed.status, 200);
  assert.equal((await completed.json()).item.overdue, false);
  const cleared = await call(app, '/api/tasks/' + item.id, 'PATCH', { description: null, dueDate: null }, cookie);
  assert.deepEqual(await cleared.json(), { item: { ...item, status: 'done', overdue: false, description: null, dueDate: null, updatedAt: item.updatedAt } });
  const removed = await call(app, '/api/tasks/' + item.id, 'DELETE', undefined, cookie);
  assert.equal(removed.status, 204);
  assert.equal(await removed.text(), '');
  assert.deepEqual(await (await call(app, '/api/tasks', 'GET', undefined, cookie)).json(), { items: [] });
  assert.equal((await call(app, '/api/tasks/' + item.id, 'DELETE', undefined, cookie)).status, 404);
});

test('accounts cannot read update or delete each other\'s tasks', async (context) => {
  const { app } = fixture(context);
  const a = await signup(app);
  const b = await signup(app, 'bob@example.com');
  const { item } = await (await call(app, '/api/tasks', 'POST', { title: 'Owned by A' }, a.cookie)).json();
  assert.deepEqual(await (await call(app, '/api/tasks', 'GET', undefined, b.cookie)).json(), { items: [] });
  assert.equal((await call(app, '/api/tasks/' + item.id, 'PATCH', { title: 'Hijacked' }, b.cookie)).status, 404);
  assert.equal((await call(app, '/api/tasks/' + item.id, 'DELETE', undefined, b.cookie)).status, 404);
  const own = await (await call(app, '/api/tasks', 'GET', undefined, a.cookie)).json();
  assert.equal(own.items[0].title, 'Owned by A');
});

test('invalid task data is rejected without writing and length/date boundaries are accepted', async (context) => {
  const { app, database } = fixture(context);
  const { cookie } = await signup(app);
  assert.equal((await call(app, '/api/tasks', 'POST', { title: '\u0000' }, cookie)).status, 400);
  for (const body of [null, [], 2, {}, { title: '   ' }, { title: 'x'.repeat(121) }, { title: 'Valid', description: 'x'.repeat(1001) }, { title: 'Valid', dueDate: '2026-02-30' }, { title: 'Valid', dueDate: '0000-01-01' }, { title: 'Valid', userId: 'other' }, { title: 'Valid', status: 'done' }]) {
    assert.equal((await call(app, '/api/tasks', 'POST', body, cookie)).status, 400, JSON.stringify(body));
  }
  for (const raw of ['{', '[]']) {
    assert.equal((await app.request(origin + '/api/tasks', { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: raw })).status, 400);
  }
  assert.equal((await app.request(origin + '/api/tasks', { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'text/plain' }, body: '{}' })).status, 400);
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM tasks').get()?.count, 0);
  const { item } = await (await call(app, '/api/tasks', 'POST', { title: 'x'.repeat(120), description: 'x'.repeat(1000), dueDate: '2024-02-29' }, cookie)).json();
  assert.equal(item.title.length, 120);
  for (const body of [{}, { status: null }, { title: null }, { status: 'invalid' }, { dueDate: 'invalid' }, { userId: 'other' }]) {
    assert.equal((await call(app, '/api/tasks/' + item.id, 'PATCH', body, cookie)).status, 400);
  }
});

test('filters combine with AND, use Vietnam midnight and sort null dates last', async (context) => {
  const { app } = fixture(context);
  const { cookie } = await signup(app);
  for (const [title, dueDate, done] of [
    ['Yesterday', '2026-12-03', false], ['Done yesterday', '2026-12-03', true],
    ['Today', '2026-12-04', false], ['Tomorrow', '2026-12-05', false], ['No date', null, false],
  ] as const) {
    const { item } = await (await call(app, '/api/tasks', 'POST', { title, dueDate }, cookie)).json();
    if (done) await call(app, '/api/tasks/' + item.id, 'PATCH', { status: 'done' }, cookie);
  }
  for (const [query, titles] of [
    ['due=today', ['Today']], ['due=overdue', ['Yesterday']], ['due=upcoming', ['Tomorrow']],
    ['status=done&due=overdue', []], ['status=todo&due=today', ['Today']],
  ] as [string, string[]][]) {
    const response = await call(app, '/api/tasks?' + query, 'GET', undefined, cookie);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).items.map((task: { title: string }) => task.title), titles);
  }
  const all = (await (await call(app, '/api/tasks', 'GET', undefined, cookie)).json()).items;
  assert.equal(all.at(-1).title, 'No date');
  assert.equal(all.at(-2).title, 'Tomorrow');
  for (const query of ['status=invalid', 'due=invalid']) assert.equal((await call(app, '/api/tasks?' + query, 'GET', undefined, cookie)).status, 400);
});

test('task errors have a consistent JSON envelope, no-store and correct method status', async (context) => {
  const { app } = fixture(context);
  const { cookie } = await signup(app);
  for (const [path, method, status] of [['/api/unknown', 'GET', 404], ['/api/tasks/missing', 'PATCH', 404], ['/api/tasks', 'PUT', 405], ['/api/tasks/missing', 'GET', 405]] as const) {
    const response = await call(app, path, method, method === 'PATCH' ? { title: 'Valid' } : undefined, cookie);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.json();
    assert.equal(typeof body.error.code, 'string');
    assert.equal(typeof body.error.message, 'string');
  }
});

test('SQLite data, migrations and sessions survive closing and reopening the database', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cloudtask-api-'));
  const filename = join(directory, 'test.sqlite');
  let database = openDatabase(filename);
  try {
    let app = createApp({ database, origin, secret });
    const { cookie } = await signup(app);
    const { item } = await (await call(app, '/api/tasks', 'POST', { title: 'Persisted across restart' }, cookie)).json();
    database.close();
    database = openDatabase(filename);
    app = createApp({ database, origin, secret });
    const response = await call(app, '/api/tasks', 'GET', undefined, cookie);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).items[0].id, item.id);
    assert.equal(database.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1);
  } finally {
    database.close();
    for (const suffix of ['', '-wal', '-shm']) if (existsSync(filename + suffix)) unlinkSync(filename + suffix);
    rmdirSync(directory);
  }
});

test('migration checksums tolerate Windows line endings and reject real schema edits', () => {
  const directory = mkdtempSync(join(tmpdir(), 'cloudtask-migration-'));
  const filename = join(directory, '0001_marker.sql');
  const database = new DatabaseSync(':memory:');
  const sql = 'CREATE TABLE marker (value TEXT);\n';
  try {
    writeFileSync(filename, sql);
    applyMigrations(database, directory);
    database.prepare('INSERT INTO marker VALUES (?)').run('preserved');
    writeFileSync(filename, sql.replaceAll('\n', '\r\n'));
    assert.doesNotThrow(() => applyMigrations(database, directory));
    assert.equal(database.prepare('SELECT value FROM marker').get()?.value, 'preserved');
    writeFileSync(filename, sql + 'CREATE TABLE changed (value TEXT);\n');
    assert.throws(() => applyMigrations(database, directory), /Migration/);
  } finally { database.close(); unlinkSync(filename); rmdirSync(directory); }
});
