// DARE Trade community: weekly group leaderboards, shared trade reviews + comments, mentor snapshots.
// Env: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
const P = 'daretrade';
async function redis(...cmds) {
  const r = await fetch(`${(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)}/pipeline`, {
    method: 'POST', headers: { Authorization: `Bearer ${(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)}` }, body: JSON.stringify(cmds),
  });
  const j = await r.json();
  if (!Array.isArray(j)) throw new Error(j.error || 'redis error');
  return j.map(x => { if (x.error) throw new Error(x.error); return x.result; });
}
const clean = (s, n) => String(s ?? '').replace(/[<>]/g, '').slice(0, n).trim();
const group = g => (clean(g, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'DARE');
const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

export default async function handler(req, res) {
  if (!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)) return res.status(503).json({ error: 'Community not configured' });
  const q = req.query || {}, b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const a = q.a || b.a;
  try {
    if (a === 'board') {
      const g = group(q.group || b.group), wk = clean(q.week || b.week, 10).replace(/[^0-9W-]/g, '');
      const key = `${P}:wk:${wk}:${g}`;
      if (req.method === 'POST') {
        const id = clean(b.id, 24).replace(/\W/g, ''), name = clean(b.name, 20), ret = Number(b.returnPct);
        if (!id || !name || !Number.isFinite(ret) || Math.abs(ret) > 100000) return res.status(400).json({ error: 'bad entry' });
        await redis(['HSET', `${key}:meta`, id, JSON.stringify({ name, trades: Math.max(0, b.trades | 0), win: Math.round(+b.winRate || 0), mastery: Math.round(+b.mastery || 0) })], ['ZADD', key, ret.toFixed(4), id], ['EXPIRE', key, 60 * 864e2], ['EXPIRE', `${key}:meta`, 60 * 864e2]);
      }
      const [flat] = await redis(['ZREVRANGE', key, 0, 49, 'WITHSCORES']);
      const ids = flat.filter((_, i) => i % 2 === 0);
      const [metas] = ids.length ? await redis(['HMGET', `${key}:meta`, ...ids]) : [[]];
      return res.json({ rows: ids.map((id, i) => ({ id, returnPct: +flat[i * 2 + 1], ...JSON.parse(metas[i] || '{}') })) });
    }
    if (a === 'feed') {
      const g = group(q.group || b.group), key = `${P}:feed:${g}`;
      if (req.method === 'POST') {
        const r = b.review || {};
        const item = { id: code() + Date.now().toString(36), name: clean(b.name, 20), t: Date.now(), symbol: clean(r.symbol, 12), side: clean(r.side, 6), R: Number.isFinite(+r.R) ? +(+r.R).toFixed(2) : null, pnl: +(+r.pnl || 0).toFixed(2), setup: clean(r.setup, 30), mood: clean(r.mood, 20), notes: clean(r.notes, 600), flags: (r.flags || []).slice(0, 8).map(f => clean(f, 30)), entry: +r.entry || null, exit: +r.exit || null, hold: clean(r.hold, 12), question: clean(r.question, 300) };
        if (!item.name || !item.symbol) return res.status(400).json({ error: 'bad review' });
        await redis(['LPUSH', key, JSON.stringify(item)], ['LTRIM', key, 0, 99]);
      }
      const [items] = await redis(['LRANGE', key, 0, 49]);
      const list = items.map(x => JSON.parse(x));
      const counts = list.length ? await redis(...list.map(i => ['LLEN', `${P}:cm:${i.id}`])) : [];
      return res.json({ items: list.map((i, k) => ({ ...i, comments: counts[k] || 0 })) });
    }
    if (a === 'comments') {
      const id = clean(q.id || b.id, 40).replace(/\W/g, ''), key = `${P}:cm:${id}`;
      if (req.method === 'POST') {
        const name = clean(b.name, 20), text = clean(b.text, 600);
        if (!name || !text) return res.status(400).json({ error: 'bad comment' });
        await redis(['RPUSH', key, JSON.stringify({ name, text, t: Date.now() })], ['LTRIM', key, -100, -1], ['EXPIRE', key, 120 * 864e2]);
      }
      const [items] = await redis(['LRANGE', key, 0, 99]);
      return res.json({ items: items.map(x => JSON.parse(x)) });
    }
    if (a === 'mentor') {
      if (req.method === 'POST' && b.snapshot) {
        const c = code(), snap = JSON.stringify(b.snapshot).slice(0, 200000);
        await redis(['SET', `${P}:mentor:${c}`, snap, 'EX', 30 * 86400]);
        return res.json({ code: c });
      }
      const c = clean(q.code || b.code, 6).toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (req.method === 'POST' && b.text) await redis(['RPUSH', `${P}:mentornotes:${c}`, JSON.stringify({ name: clean(b.name, 20) || 'Mentor', text: clean(b.text, 1000), t: Date.now() })], ['EXPIRE', `${P}:mentornotes:${c}`, 30 * 86400]);
      const [snap, notes] = await redis(['GET', `${P}:mentor:${c}`], ['LRANGE', `${P}:mentornotes:${c}`, 0, 199]);
      if (!snap) return res.status(404).json({ error: 'Code not found or expired' });
      return res.json({ snapshot: JSON.parse(snap), notes: notes.map(x => JSON.parse(x)) });
    }
    res.status(400).json({ error: 'unknown action' });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
}
