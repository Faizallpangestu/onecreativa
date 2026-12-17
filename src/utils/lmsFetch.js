export async function lmsFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return fetch(url, options);
  const session = await fetch('/api/session.php', { signal: options.signal });
  const data = await session.json();
  if (!session.ok || !data.csrf_token) throw new Error(data.message || 'Sesi login tidak valid.');
  const headers = new Headers(options.headers);
  headers.set('X-CSRF-Token', data.csrf_token);
  return fetch(url, { ...options, headers });
}
