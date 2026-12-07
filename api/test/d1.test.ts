import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { createApp } from '../src/app.ts';

const origin = 'http://localhost:8787';
const secret = 'd1-test-only-secret-at-least-thirty-two-characters';
let runtime: Miniflare;
let database: Awaited<ReturnType<Miniflare['getD1Database']>>;
let app: ReturnType<typeof createApp>;

async function call(path: string, method = 'GET', body?: unknown, cookie = '', requestOrigin: string | null = origin) {
  const headers = new Headers();
  if (requestOrigin !== null) headers.set('Origin', requestOrigin);
  if (cookie) headers.set('Cookie', cookie);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  return app.request(origin + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

async function signup(email = 'alice@example.com') {
  const response = await call('/api/auth/sign-up/email', 'POST', { name: ' Alice ', email, password: 'D1-account-123!' });
  assert.equal(response.status, 200, await response.clone().text());
  const cookie = response.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
  assert.match(cookie, /session_token/);
  return { cookie, user: (await response.json()).user };
}

describe('shared API with a real local D1 binding', { concurrency: false }, () => {
  before(async () => {
    runtime = new Miniflare(convertV4MiniflareOptions({
      modules: true,
      script: 'export default { fetch() { return new Response("D1 test runtime"); } };',
      compatibilityDate: '2026-12-06',
      d1Databases: ['DB'],
    }));
    database = await runtime.getD1Database('DB');
    const directory = new URL('../migrations/', import.meta.url);
    for (const name of readdirSync(directory).filter((name) => name.endsWith('.sql')).sort()) {
      const sql = readFileSync(new URL(name, directory), 'utf8').replace(/^--.*$/gm, '').replace(/\r?\n/g, ' ');
      await database.exec(sql);
    }
  });
  after(async () => { await runtime?.dispose(); });
  beforeEach(async () => {
    await database.exec('DELETE FROM "user"; DELETE FROM verification;');
    app = createApp({ database, origin, secret, now: () => new Date('2026-12-03T17:00:00Z') });
  });

  test('health runs a D1 query and returns no-store JSON', async () => {
    const response = await call('/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });

  test('signup hashes passwords, trims names and persists HttpOnly sessions in D1', async () => {
    const { cookie, user } = await signup();
    assert.equal(user.name, 'Alice');
    const account = await database.prepare('SELECT password FROM account WHERE userId = ?').bind(user.id).first<{ password: string }>();
    assert.ok(account && account.password.length > 32);
    assert.notEqual(account.password, 'D1-account-123!');
    const response = await call('/api/auth/sign-in/email', 'POST', { email: 'alice@example.com', password: 'D1-account-123!' });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('set-cookie') ?? '', /HttpOnly/i);
    assert.match(response.headers.get('set-cookie') ?? '', /SameSite=Lax/i);
    assert.equal((await (await call('/api/auth/get-session', 'GET', undefined, cookie)).json()).user.id, user.id);
    assert.equal((await call('/api/auth/sign-in/email', 'POST', { email: 'alice@example.com', password: 'incorrect-password' })).status, 401);
  });

  test('D1 creates, partially updates, completes, clears and deletes tasks', async () => {
    const { cookie } = await signup();
    const created = await call('/api/tasks', 'POST', { title: ' Công việc D1 ', description: 'Nội dung', dueDate: '2020-01-01' }, cookie);
    assert.equal(created.status, 201);
    const { item } = await created.json();
    assert.equal(item.title, 'Công việc D1');
    assert.equal(item.overdue, true);
    assert.equal(item.status, 'todo');
    assert.equal(item.user_id, undefined);
    const updated = await call('/api/tasks/' + item.id, 'PATCH', { title: 'Updated', status: 'done', dueDate: null, description: null }, cookie);
    assert.equal(updated.status, 200);
    assert.deepEqual(await updated.json(), { item: { ...item, title: 'Updated', status: 'done', overdue: false, dueDate: null, description: null } });
    assert.equal((await call('/api/tasks/' + item.id, 'DELETE', undefined, cookie)).status, 204);
    assert.deepEqual(await (await call('/api/tasks', 'GET', undefined, cookie)).json(), { items: [] });
    assert.equal((await call('/api/tasks/' + item.id, 'DELETE', undefined, cookie)).status, 404);
  });

  test('D1 keeps accounts isolated and requires a trusted Origin for writes', async () => {
    assert.equal((await call('/api/tasks')).status, 401);
    const a = await signup();
    const b = await signup('bob@example.com');
    const created = await call('/api/tasks', 'POST', { title: 'Private' }, a.cookie);
    assert.equal(created.status, 201);
    const { item } = await created.json();
    assert.deepEqual(await (await call('/api/tasks', 'GET', undefined, b.cookie)).json(), { items: [] });
    assert.equal((await call('/api/tasks/' + item.id, 'PATCH', { title: 'Hijacked' }, b.cookie)).status, 404);
    assert.equal((await call('/api/tasks/' + item.id, 'DELETE', undefined, b.cookie)).status, 404);
    for (const method of ['POST', 'PATCH', 'DELETE']) {
      for (const untrusted of [null, 'https://untrusted.example', origin + '.evil.example']) {
        const path = method === 'POST' ? '/api/tasks' : '/api/tasks/' + item.id;
        assert.equal((await call(path, method, method === 'DELETE' ? undefined : { title: 'Blocked' }, a.cookie, untrusted)).status, 403);
      }
    }
    assert.equal((await (await call('/api/tasks', 'GET', undefined, a.cookie)).json()).items[0].title, 'Private');
  });

  test('D1 rejects invalid writes and preserves validation and error envelopes', async () => {
    const { cookie } = await signup();
    for (const input of [{ title: ' ' }, { title: 'x'.repeat(121) }, { title: 'Valid', dueDate: '2026-02-30' }, { title: 'Valid', userId: 'other' }]) {
      assert.equal((await call('/api/tasks', 'POST', input, cookie)).status, 400);
    }
    assert.equal((await database.prepare('SELECT count(*) AS count FROM tasks').first<{ count: number }>())?.count, 0);
    for (const [path, method, status] of [['/api/unknown', 'GET', 404], ['/api/tasks', 'PUT', 405], ['/api/tasks/missing', 'PATCH', 404]] as const) {
      const response = await call(path, method, method === 'PATCH' ? { title: 'Valid' } : undefined, cookie);
      assert.equal(response.status, status);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(typeof (await response.json()).error.code, 'string');
    }
  });

  test('D1 filters use Vietnam midnight, combine conditions and put null dates last', async () => {
    const { cookie } = await signup();
    for (const [title, dueDate, done] of [
      ['Yesterday', '2026-12-03', false], ['Done yesterday', '2026-12-03', true],
      ['Today', '2026-12-04', false], ['Tomorrow', '2026-12-05', false], ['No date', null, false],
    ] as const) {
      const response = await call('/api/tasks', 'POST', { title, dueDate }, cookie);
      assert.equal(response.status, 201);
      const { item } = await response.json();
      if (done) assert.equal((await call('/api/tasks/' + item.id, 'PATCH', { status: 'done' }, cookie)).status, 200);
    }
    for (const [query, titles] of [
      ['due=today', ['Today']], ['due=overdue', ['Yesterday']], ['due=upcoming', ['Tomorrow']],
      ['status=done&due=overdue', []], ['status=todo&due=today', ['Today']],
    ] as [string, string[]][]) {
      const response = await call('/api/tasks?' + query, 'GET', undefined, cookie);
      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).items.map((task: { title: string }) => task.title), titles);
    }
    const items = (await (await call('/api/tasks', 'GET', undefined, cookie)).json()).items;
    assert.equal(items.at(-1).title, 'No date');
    assert.equal((await call('/api/tasks?status=invalid', 'GET', undefined, cookie)).status, 400);
  });

  test('D1 sessions and tasks persist across app instances; expiration and signout deny access', async () => {
    const { cookie } = await signup();
    assert.equal((await call('/api/tasks', 'POST', { title: 'Persisted' }, cookie)).status, 201);
    app = createApp({ database, origin, secret });
    assert.equal((await (await call('/api/tasks', 'GET', undefined, cookie)).json()).items[0].title, 'Persisted');
    assert.equal((await call('/api/auth/sign-out', 'POST', {}, cookie)).status, 200);
    assert.equal((await call('/api/tasks', 'GET', undefined, cookie)).status, 401);
    const b = await signup('bob@example.com');
    await database.prepare('UPDATE session SET expiresAt = 0 WHERE userId = ?').bind(b.user.id).run();
    assert.equal((await call('/api/tasks', 'GET', undefined, b.cookie)).status, 401);
  });

  test('health returns no-store 503 when its D1 runtime is unavailable', async () => {
    // Finish authentication startup before shutting down its underlying runtime.
    assert.equal((await call('/api/auth/get-session')).status, 200);
    await runtime.dispose();
    const response = await call('/api/health');
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { ok: false });
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});
