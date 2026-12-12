// Classrooms: a coach creates a class (public join code + private coach key); students join and share
// progress summaries; only the coach key can read the roster and summaries or leave notes.
import { redis, hasRedis, body, sha256, randomCode } from './_redis.js';
import { coachSeats } from './_shop.js';
const lic = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const P = 'daretrade:class:';
const clean = (s, n) => String(s ?? '').replace(/[<>]/g, '').slice(0, n).trim();
const codeOk = c => /^[A-Z2-9]{6}$/.test(c), sidOk = s => /^[a-z0-9]{16,40}$/.test(s);
export default async function handler(req, res) {
  if (!hasRedis()) return res.status(503).json({ error: 'Classrooms not configured' });
  const b = body(req), q = req.query || {}, op = b.op || q.op;
  const code = String(b.code || q.code || '').toUpperCase(), sid = String(b.sid || q.sid || '');
  res.setHeader('Cache-Control', 'no-store');
  const auth = async () => {
    const [c] = await redis(['GET', P + code]); if (!c) return null;
    const cls = JSON.parse(c); return cls.coachHash === await sha256('coach:' + String(b.coachKey || q.coachKey || '')) ? cls : false;
  };
  try {
    if (op === 'create' && req.method === 'POST') {
      const name = clean(b.name, 40), coachName = clean(b.coachName, 24);
      if (!name || !coachName) return res.status(400).json({ error: 'Class name and coach name required' });
      const c = await randomCode(6), coachKey = (await randomCode(24, 'abcdefghjkmnpqrstuvwxyz23456789'));
      await redis(['SET', P + c, JSON.stringify({ name, coachName, coachHash: await sha256('coach:' + coachKey), created: Date.now(), owner: lic(b.license) }), 'EX', 400 * 86400]);
      return res.json({ code: c, coachKey, name });
    }
    if (!codeOk(code)) return res.status(400).json({ error: 'Class codes are 6 letters/numbers' });
    if (op === 'info') { const [c] = await redis(['GET', P + code]); if (!c) return res.status(404).json({ error: 'Class not found' }); const x = JSON.parse(c); return res.json({ name: x.name, coachName: x.coachName }); }
    if (op === 'join' && req.method === 'POST') {
      if (!sidOk(sid)) return res.status(400).json({ error: 'bad student id' });
      const [c] = await redis(['GET', P + code]); if (!c) return res.status(404).json({ error: 'Class not found — check the code' });
      const [n, already] = await redis(['HLEN', P + code + ':roster'], ['HEXISTS', P + code + ':roster', sid]);
      if (!already) { const seats = await coachSeats(JSON.parse(c).owner).catch(() => 5); if (n >= seats) return res.status(403).json({ error: `This class is full (${seats} students). Ask your coach to add seats.` }); }
      await redis(['HSET', P + code + ':roster', sid, JSON.stringify({ name: clean(b.name, 24) || 'Student', joined: Date.now() })], ['EXPIRE', P + code + ':roster', 400 * 86400]);
      const x = JSON.parse(c); return res.json({ name: x.name, coachName: x.coachName });
    }
    if (op === 'leave' && req.method === 'POST') { if (sidOk(sid)) await redis(['HDEL', P + code + ':roster', sid]); return res.json({ ok: true }); }
    if (op === 'report' && req.method === 'POST') {
      if (!sidOk(sid)) return res.status(400).json({ error: 'bad student id' });
      const [member] = await redis(['HEXISTS', P + code + ':roster', sid]); if (!member) return res.status(403).json({ error: 'Not in this class' });
      const s = JSON.stringify(b.summary || {}); if (s.length > 60000) return res.status(413).json({ error: 'summary too large' });
      await redis(['SET', `${P}${code}:sum:${sid}`, s, 'EX', 400 * 86400]);
      return res.json({ ok: true });
    }
    if (op === 'mynotes') {
      if (!sidOk(sid)) return res.status(400).json({ error: 'bad student id' });
      const [member, notes] = await redis(['HEXISTS', P + code + ':roster', sid], ['LRANGE', `${P}${code}:notes:${sid}`, 0, 99]);
      if (!member) return res.status(403).json({ error: 'Not in this class' });
      return res.json({ notes: notes.map(x => JSON.parse(x)) });
    }
    // ---- coach-only ----
    const cls = await auth();
    if (cls === null) return res.status(404).json({ error: 'Class not found' });
    if (!cls) return res.status(403).json({ error: 'Coach key does not match' });
    if (op === 'link' && req.method === 'POST') {
      cls.owner = lic(b.license); await redis(['SET', P + code, JSON.stringify(cls), 'EX', 400 * 86400]);
      return res.json({ ok: true, seats: await coachSeats(cls.owner) });
    }
    if (op === 'view') {
      const [roster] = await redis(['HGETALL', P + code + ':roster']);
      const pairs = []; for (let i = 0; i < roster.length; i += 2) pairs.push([roster[i], JSON.parse(roster[i + 1])]);
      const sums = pairs.length ? await redis(...pairs.map(([id]) => ['GET', `${P}${code}:sum:${id}`])) : [];
      const counts = pairs.length ? await redis(...pairs.map(([id]) => ['LLEN', `${P}${code}:notes:${id}`])) : [];
      return res.json({ name: cls.name, coachName: cls.coachName, seats: await coachSeats(cls.owner).catch(() => 5), students: pairs.map(([id, m], i) => ({ sid: id, ...m, summary: sums[i] ? JSON.parse(sums[i]) : null, notes: counts[i] || 0 })) });
    }
    if (op === 'note' && req.method === 'POST') {
      if (!sidOk(sid)) return res.status(400).json({ error: 'bad student id' });
      const text = clean(b.text, 1000); if (!text) return res.status(400).json({ error: 'empty note' });
      await redis(['RPUSH', `${P}${code}:notes:${sid}`, JSON.stringify({ name: cls.coachName, text, t: Date.now() })], ['EXPIRE', `${P}${code}:notes:${sid}`, 400 * 86400]);
    }
    if (op === 'note' || op === 'notes') {
      const [notes] = await redis(['LRANGE', `${P}${code}:notes:${sid}`, 0, 99]);
      return res.json({ notes: notes.map(x => JSON.parse(x)) });
    }
    if (op === 'remove' && req.method === 'POST') { await redis(['HDEL', P + code + ':roster', sid]); return res.json({ ok: true }); }
    res.status(400).json({ error: 'unknown op' });
  } catch (e) { res.status(502).json({ error: String(e.message || e) }); }
}
