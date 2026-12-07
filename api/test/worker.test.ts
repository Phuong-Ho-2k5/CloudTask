import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { D1Database } from '@cloudflare/workers-types';
import { createTestHarness, type TestHarnessOptions } from 'wrangler';

const origin = 'https://cloudtask.example';
const secret = 'worker-test-only-secret-at-least-thirty-two-characters';
// Keep Wrangler's env-file discovery away from the developer's real secrets.
const root = mkdtempSync(join(tmpdir(), 'cloudtask-worker-'));
const config = {
  name: 'cloudtask-worker-test',
  main: fileURLToPath(new URL('../src/worker.ts', import.meta.url)),
  compatibility_date: '2026-12-06',
  compatibility_flags: ['nodejs_compat'],
  send_metrics: false,
  d1_databases: [{ binding: 'DB', database_name: 'cloudtask-test', migrations_dir: fileURLToPath(new URL('../migrations/', import.meta.url)) }],
  vars: { APP_ORIGIN: origin, BETTER_AUTH_SECRET: secret },
};
const options: TestHarnessOptions = { root, workers: [{ config }] };
const server = createTestHarness(options);
let database: D1Database;

async function call(path: string, method = 'GET', body?: unknown, cookie = '', requestOrigin: string | null = origin) {
  const headers = new Headers();
  if (requestOrigin !== null) headers.set('Origin', requestOrigin);
  if (cookie) headers.set('Cookie', cookie);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  return server.getWorker().fetch(origin + path, { method, headers: Object.fromEntries(headers), body: body === undefined ? undefined : JSON.stringify(body) });
}

async function signup(email: string) {
  const response = await call('/api/auth/sign-up/email', 'POST', { name: 'Worker User', email, password: 'Worker-password-123!' });
  assert.equal(response.status, 200, await response.clone().text());
  assert.match(response.headers.get('set-cookie') ?? '', /HttpOnly/i);
  assert.match(response.headers.get('set-cookie') ?? '', /Secure/i);
  assert.match(response.headers.get('set-cookie') ?? '', /SameSite=Lax/i);
  return response.headers.getSetCookie().map((value) => value.split(';')[0]).join('; ');
}

describe('bundled Worker running inside workerd', { concurrency: false }, () => {
  before(async () => {
    await server.listen();
    await server.getWorker().applyD1Migrations('DB');
    database = (await server.getWorker<{ DB: D1Database }>().getEnv()).DB;
  });
  after(async () => {
    await server.close();
    assert.equal(dirname(root), tmpdir());
    rmSync(root, { recursive: true, force: true });
  });
  beforeEach(async () => { await database.exec('DELETE FROM "user"; DELETE FROM verification;'); });

  test('Worker uses its D1 binding and preserves API health and JSON 404 responses', async () => {
    const health = await call('/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true });
    assert.equal(health.headers.get('cache-control'), 'no-store');
    const unknown = await call('/api/unknown');
    assert.equal(unknown.status, 404);
    assert.deepEqual(await unknown.json(), { error: { code: 'NOT_FOUND', message: 'Không tìm thấy đường dẫn.' } });
  });

  test('Worker authenticates with secure cookies and keeps D1 task ownership and CRUD', async () => {
    assert.equal((await call('/api/tasks')).status, 401);
    const a = await signup('worker-a@example.com');
    const b = await signup('worker-b@example.com');
    const created = await call('/api/tasks', 'POST', { title: ' Worker D1 ', dueDate: '2020-01-01' }, a);
    assert.equal(created.status, 201);
    const { item } = await created.json() as { item: { id: string; title: string; status: string; overdue: boolean } };
    assert.equal(item.title, 'Worker D1');
    assert.equal(item.overdue, true);
    assert.deepEqual(await (await call('/api/tasks', 'GET', undefined, b)).json(), { items: [] });
    assert.equal((await call('/api/tasks/' + item.id, 'PATCH', { title: 'Stolen' }, b)).status, 404);
    assert.equal((await call('/api/tasks/' + item.id, 'DELETE', undefined, b)).status, 404);
    assert.equal((await call('/api/tasks', 'POST', { title: 'Blocked' }, a, 'https://cloudtask.example.evil.test')).status, 403);
    assert.equal((await call('/api/tasks/' + item.id, 'DELETE', undefined, a, null)).status, 403);
    assert.equal((await call('/api/tasks', 'POST', { title: 'Invalid', dueDate: '2026-02-30' }, a)).status, 400);
    const updated = await call('/api/tasks/' + item.id, 'PATCH', { status: 'done', dueDate: null }, a);
    assert.equal(updated.status, 200);
    const changed = await updated.json() as { item: { status: string; overdue: boolean; dueDate: null } };
    assert.equal(changed.item.status, 'done');
    assert.equal(changed.item.overdue, false);
    assert.equal(changed.item.dueDate, null);
    assert.equal((await call('/api/tasks/' + item.id, 'DELETE', undefined, a)).status, 204);
    assert.equal((await call('/api/auth/sign-out', 'POST', {}, a)).status, 200);
    assert.equal((await call('/api/tasks', 'GET', undefined, a)).status, 401);
  });

  test('Worker reload retains D1 tasks and sessions and expired sessions are denied', async () => {
    const cookie = await signup('worker-reload@example.com');
    assert.equal((await call('/api/tasks', 'POST', { title: 'Survives Worker reload' }, cookie)).status, 201);
    await server.update(options);
    database = (await server.getWorker<{ DB: D1Database }>().getEnv()).DB;
    const response = await call('/api/tasks', 'GET', undefined, cookie);
    assert.equal(response.status, 200);
    assert.equal((await response.json() as { items: { title: string }[] }).items[0].title, 'Survives Worker reload');
    await database.exec('UPDATE session SET expiresAt = 0;');
    assert.equal((await call('/api/tasks', 'GET', undefined, cookie)).status, 401);
  });

  test('Worker rejects invalid settings with a sanitized no-store JSON response', async () => {
    try {
      const invalidSettings: Record<string, string>[] = [
        { APP_ORIGIN: origin },
        { APP_ORIGIN: origin, BETTER_AUTH_SECRET: 'short' },
        { BETTER_AUTH_SECRET: secret },
        { APP_ORIGIN: 'https://cloudtask.example/path', BETTER_AUTH_SECRET: secret },
        { APP_ORIGIN: 'https://user:password@cloudtask.example', BETTER_AUTH_SECRET: secret },
        { APP_ORIGIN: 'ftp://cloudtask.example', BETTER_AUTH_SECRET: secret },
      ];
      for (const vars of invalidSettings) {
        await server.update({ root, workers: [{ config: { ...config, vars } }] });
        const response = await call('/api/health');
        assert.equal(response.status, 500);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await response.json(), { error: { code: 'INTERNAL_ERROR', message: 'Máy chủ gặp lỗi. Vui lòng thử lại.' } });
      }
      await server.update({ root, workers: [{ config: { ...config, d1_databases: [] } }] });
      assert.equal((await call('/api/health')).status, 500);
      assert.ok(server.getLogs().every((entry) => !entry.message.includes(secret)));
    } finally {
      await server.update(options);
      database = (await server.getWorker<{ DB: D1Database }>().getEnv()).DB;
    }
  });

  test('Worker returns a sanitized JSON 500 when a D1 query fails', async () => {
    const cookie = await signup('worker-failure@example.com');
    await database.exec('DROP TABLE tasks;');
    const response = await call('/api/tasks', 'GET', undefined, cookie);
    assert.equal(response.status, 500);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const body = await response.text();
    assert.equal(JSON.parse(body).error.code, 'INTERNAL_ERROR');
    assert.ok(!body.includes('SQLITE') && !body.includes('no such table') && !body.includes(secret));
  });
});
