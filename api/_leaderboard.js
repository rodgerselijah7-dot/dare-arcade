// Leaderboard on Upstash Redis. Env: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
const KEY = 'daretrade:leaderboard';
async function redis(cmd) {
  const r = await fetch((process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL), {
    method: 'POST', headers: { Authorization: `Bearer ${(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)}` }, body: JSON.stringify(cmd),
  });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
}
export default async function handler(req, res) {
  if (!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)) return res.status(503).json({ error: 'Leaderboard not configured' });
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const name = String(b.name || '').replace(/[^\w .-]/g, '').slice(0, 20).trim();
      const id = String(b.id || '').replace(/[^\w]/g, '').slice(0, 24);
      const ret = Number(b.returnPct), trades = Math.max(0, Math.floor(+b.trades || 0)), win = Number(b.winRate) || 0;
      if (!name || !id || !Number.isFinite(ret) || Math.abs(ret) > 100000) return res.status(400).json({ error: 'bad entry' });
      await redis(['HSET', `${KEY}:meta`, id, JSON.stringify({ name, trades, win: Math.round(win), t: Date.now() })]);
      await redis(['ZADD', KEY, ret.toFixed(4), id]);
    }
    const flat = await redis(['ZREVRANGE', KEY, 0, 49, 'WITHSCORES']);
    const ids = flat.filter((_, i) => i % 2 === 0);
    const metas = ids.length ? await redis(['HMGET', `${KEY}:meta`, ...ids]) : [];
    const rows = ids.map((id, i) => ({ id, returnPct: +flat[i * 2 + 1], ...(JSON.parse(metas[i] || '{}')) }));
    res.setHeader('Cache-Control', 's-maxage=10');
    res.json({ rows });
  } catch (e) { res.status(502).json({ error: String(e) }); }
}
