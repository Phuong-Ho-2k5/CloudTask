export function validateSettings(origin: unknown, secret: unknown): { origin: string; secret: string } {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('BETTER_AUTH_SECRET cần ít nhất 32 ký tự.');
  const message = 'APP_ORIGIN phải là origin HTTP/HTTPS, ví dụ http://localhost:8788.';
  if (typeof origin !== 'string') throw new Error(message);
  let url: URL;
  try { url = new URL(origin); }
  catch { throw new Error(message); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error(message);
  return { origin: url.origin, secret };
}
