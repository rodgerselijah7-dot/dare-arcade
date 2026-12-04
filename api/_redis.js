// Shared Upstash Redis REST helper (pipeline). Works with UPSTASH_* or Vercel KV_* variable names.
export const hasRedis = () => !!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL);
export async function redis(...cmds) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  const r = await fetch(`${url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmds) });
  const j = await r.json();
  if (!Array.isArray(j)) throw new Error(j.error || 'redis error');
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
export const body = (req) => typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
export async function sha256(s) {
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(String(s)).digest('hex');
}
export async function randomCode(n, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') {
  const { randomBytes } = await import('node:crypto');
  return Array.from(randomBytes(n), b => alphabet[b % alphabet.length]).join('');
}
