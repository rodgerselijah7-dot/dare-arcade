// Vercel serverless proxy to Alpaca Market Data (keeps API keys off the client).
// Env: ALPACA_KEY_ID, ALPACA_SECRET_KEY, optional ALPACA_FEED (iex | sip; default iex = free plan)
const BASE = 'https://data.alpaca.markets/v2';
const LOOKBACK = { 60: 5, 300: 14, 900: 30, 1800: 45, 3600: 90, 14400: 300, 86400: 1500 }; // days

export default async function handler(req, res) {
  const key = process.env.ALPACA_KEY_ID, secret = process.env.ALPACA_SECRET_KEY;
  if (!key || !secret) return res.status(503).json({ error: 'Stock data not configured (set ALPACA_KEY_ID and ALPACA_SECRET_KEY)' });
  const feed = process.env.ALPACA_FEED || 'iex';
  const headers = { 'APCA-API-KEY-ID': key, 'APCA-API-SECRET-KEY': secret };
  const { fn, symbol, symbols, tf, sec } = req.query;
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9.,]/g, '');
  try {
    if (fn === 'bars') {
      const sym = clean(symbol);
      const days = LOOKBACK[+sec] || 30;
      // optional explicit window (unix seconds) for Replay Lab historical days
      const qs = +req.query.start, qe = +req.query.end;
      const start = new Date(qs ? qs * 1000 : Date.now() - days * 864e5).toISOString();
      const endP = qe ? `&end=${new Date(qe * 1000).toISOString()}` : '';
      const url = `${BASE}/stocks/${sym}/bars?timeframe=${encodeURIComponent(tf)}&start=${start}${endP}&limit=${qs ? 10000 : 1000}&sort=${qs ? 'asc' : 'desc'}&adjustment=split&feed=${feed}`;
      const r = await fetch(url, { headers });
      if (!r.ok) return res.status(r.status).json({ error: await r.text() });
      const j = await r.json();
      const bars = (qs ? (j.bars || []) : (j.bars || []).reverse()).map(b => ({ time: Math.floor(new Date(b.t).getTime() / 1000), open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v }));
      res.setHeader('Cache-Control', 's-maxage=15');
      return res.json({ bars });
    }
    if (fn === 'ticks') {
      // Every print in the last ~20s plus the current quote. One shared, 1-second CDN cache per symbol
      // means all viewers of a symbol cost Alpaca about one request per second.
      const sym = clean(symbol);
      const start = new Date(Date.now() - 20000).toISOString();
      const [tr, qt] = await Promise.all([
        fetch(`${BASE}/stocks/${sym}/trades?start=${start}&limit=1000&sort=asc&feed=${feed}`, { headers }),
        fetch(`${BASE}/stocks/${sym}/quotes/latest?feed=${feed}`, { headers }),
      ]);
      if (!tr.ok) return res.status(tr.status).json({ error: await tr.text() });
      const t = await tr.json(), q = qt.ok ? await qt.json() : {};
      res.setHeader('Cache-Control', 's-maxage=1, stale-while-revalidate=1');
      return res.json({ trades: (t.trades || []).map(x => ({ i: x.i, p: x.p, s: x.s, t: x.t })), quote: q.quote ? { bp: q.quote.bp, ap: q.quote.ap } : null });
    }
    if (fn === 'snapshots') {
      const list = clean(symbols).split(',').filter(Boolean).slice(0, 50).join(',');
      const r = await fetch(`${BASE}/stocks/snapshots?symbols=${list}&feed=${feed}`, { headers });
      if (!r.ok) return res.status(r.status).json({ error: await r.text() });
      res.setHeader('Cache-Control', 's-maxage=1');
      return res.json({ snapshots: await r.json() });
    }
    res.status(400).json({ error: 'unknown fn' });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
