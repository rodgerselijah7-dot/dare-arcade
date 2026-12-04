// Cross-device sync. The client holds a private sync code; the server only ever stores data under SHA-256(code),
// so the storage key can't be guessed from anything else. Blobs are gzip+base64 from the browser (opaque here).
import { redis, hasRedis, body, sha256 } from './_redis.js';
const P = 'daretrade:sync:';
const valid = c => typeof c === 'string' && /^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/.test(c);
export default async function handler(req, res) {
  if (!hasRedis()) return res.status(503).json({ error: 'Sync not configured' });
  const b = body(req), q = req.query || {};
  const op = b.op || q.op, code = String(b.code || q.code || '').toUpperCase();
  if (!valid(code)) return res.status(400).json({ error: 'Bad sync code' });
  const key = P + await sha256('dare-trade-sync:' + code);
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (op === 'meta') { const [m] = await redis(['HMGET', key, 'updatedAt', 'device']); return res.json({ updatedAt: +m[0] || 0, device: m[1] || null }); }
    if (op === 'pull') { const [m] = await redis(['HMGET', key, 'blob', 'updatedAt', 'device']); if (!m[0]) return res.status(404).json({ error: 'Nothing synced with this code yet' }); return res.json({ blob: m[0], updatedAt: +m[1], device: m[2] }); }
    if (op === 'push' && req.method === 'POST') {
      const blob = String(b.blob || ''), updatedAt = +b.updatedAt, device = String(b.device || '').slice(0, 40), force = !!b.force;
      if (!blob || blob.length > 900000 || !updatedAt) return res.status(400).json({ error: 'Bad or too-large payload' });
      const [cur] = await redis(['HGET', key, 'updatedAt']);
      if (!force && +cur > updatedAt) return res.status(409).json({ conflict: true, updatedAt: +cur });
      await redis(['HSET', key, 'blob', blob, 'updatedAt', String(updatedAt), 'device', device], ['EXPIRE', key, 400 * 86400]);
      return res.json({ ok: true, updatedAt });
    }
    res.status(400).json({ error: 'unknown op' });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
}
