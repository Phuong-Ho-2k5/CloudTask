import { spawn, spawnSync } from 'node:child_process';

function invocation(args) {
  if (!process.env.npm_execpath) throw new Error('Hãy chạy lệnh qua npm run.');
  return [process.execPath, [process.env.npm_execpath, ...args]];
}
export function runNpm(args) {
  const [command, parameters] = invocation(args);
  const result = spawnSync(command, parameters, { stdio: 'inherit', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
export function startNpm(args) {
  const [command, parameters] = invocation(args);
  return spawn(command, parameters, { stdio: 'inherit', windowsHide: true, detached: process.platform !== 'win32' });
}
