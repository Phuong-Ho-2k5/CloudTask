import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import type { AppOptions } from './types.ts';

export function trustedOrigins(origin: string): string[] {
  const configured = new URL(origin);
  const origins = [configured.origin];
  if (configured.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(configured.hostname)) {
    configured.hostname = configured.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    origins.push(configured.origin);
  }
  return origins;
}

export function createAuth(options: AppOptions) {
  return betterAuth({
    database: options.database,
    baseURL: options.origin,
    secret: options.secret,
    trustedOrigins: trustedOrigins(options.origin),
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
    databaseHooks: { user: { create: { before: async (user) => {
      const name = user.name.trim();
      if (!name || name.length > 100) throw new APIError('BAD_REQUEST', { code: 'INVALID_NAME', message: 'Tên hiển thị phải dài từ 1 đến 100 ký tự.' });
      return { data: { ...user, name } };
    } } } },
    advanced: { defaultCookieAttributes: { httpOnly: true, secure: new URL(options.origin).protocol === 'https:', sameSite: 'lax' } },
    logger: { disabled: true },
  });
}
