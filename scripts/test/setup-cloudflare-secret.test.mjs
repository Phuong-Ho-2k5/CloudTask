import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../setup-cloudflare-secret.mjs', import.meta.url));

function fixture(context) {
  const temporaryRoot = resolve(tmpdir());
  const directory = mkdtempSync(join(temporaryRoot, 'cloudtask-secret-'));
  context.after(() => {
    const target = resolve(directory);
    assert.equal(dirname(target), temporaryRoot);
    assert.ok(basename(target).startsWith('cloudtask-secret-'));
    rmSync(target, { recursive: true, force: true });
  });
  const project = join(directory, 'project');
  const scripts = join(project, 'scripts');
  const cwd = join(directory, 'elsewhere');
  mkdirSync(scripts, { recursive: true });
  mkdirSync(cwd);
  const script = join(scripts, 'setup-cloudflare-secret.mjs');
  copyFileSync(source, script);
  const filename = join(project, '.local', 'cloudflare-deploy', 'secrets.json');
  const run = () => spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
  return { filename, cwd, run };
}

test('creates a private cloud secret relative to the script, without printing it', (context) => {
  const { filename, cwd, run } = fixture(context);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const settings = JSON.parse(readFileSync(filename, 'utf8'));
  const secret = settings.BETTER_AUTH_SECRET;
  assert.ok(typeof secret === 'string' && /^[a-f0-9]{64}$/.test(secret), 'Expected 32 random bytes encoded as hex.');
  assert.ok(!result.stdout.includes(secret) && !result.stderr.includes(secret), 'Secret must not appear in output.');
  assert.ok(!existsSync(join(cwd, '.local')), 'Running from another directory must not change the output location.');
});

test('preserves an existing secret and the original file contents', (context) => {
  const { filename, run } = fixture(context);
  mkdirSync(dirname(filename), { recursive: true });
  const original = JSON.stringify({ BETTER_AUTH_SECRET: 'fixture-secret-'.repeat(4), OTHER_SECRET: 'fixture-only' }, null, 2);
  writeFileSync(filename, original);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.ok(readFileSync(filename, 'utf8') === original, 'Existing secrets must remain unchanged.');
  assert.ok(!result.stdout.includes('fixture-secret-') && !result.stderr.includes('fixture-secret-'));
});

test('rejects invalid existing files without replacing or exposing their contents', (context) => {
  for (const original of ['{"BETTER_AUTH_SECRET":"short"}', '{"BETTER_AUTH_SECRET":"fixture-sensitive-fragment']) {
    const { filename, run } = fixture(context);
    mkdirSync(dirname(filename), { recursive: true });
    writeFileSync(filename, original);
    const result = run();
    assert.equal(result.status, 1);
    assert.ok(readFileSync(filename, 'utf8') === original, 'Invalid files must not be overwritten.');
    assert.ok(!result.stdout.includes('fixture-sensitive-fragment') && !result.stderr.includes('fixture-sensitive-fragment'));
  }
});
