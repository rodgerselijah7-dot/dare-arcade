// DARE Trade — market data layer.
// Crypto: Coinbase Exchange public API (live, no key).
// Stocks: Alpaca via this app's /api/stocks proxy (keys live on the server).
// Demo: built-in simulated market, used when a source is unavailable or demo mode is on.

export const TIMEFRAMES = [
  { id: '1m', sec: 60, alpaca: '1Min' },
  { id: '5m', sec: 300, alpaca: '5Min' },
  { id: '15m', sec: 900, alpaca: '15Min' },
  { id: '30m', sec: 1800, alpaca: '30Min' },
  { id: '1h', sec: 3600, alpaca: '1Hour' },
  { id: '4h', sec: 14400, alpaca: '4Hour' },
  { id: '1D', sec: 86400, alpaca: '1Day' },
];
export const tfSec = id => TIMEFRAMES.find(t => t.id === id)?.sec || 60;

export const isCrypto = s => /-USD[CT]?$/.test(s);

export const DEFAULT_WATCHLIST = ['BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'DOGE-USD', 'AAPL', 'TSLA', 'NVDA', 'SPY', 'QQQ', 'AMD', 'META'];
export const POPULAR_STOCKS = ['AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN', 'META', 'GOOGL', 'AMD', 'NFLX', 'SPY', 'QQQ', 'IWM', 'DIA', 'PLTR', 'COIN', 'MSTR', 'SOFI', 'NIO', 'BAC', 'JPM', 'DIS', 'UBER', 'SHOP', 'INTC', 'F', 'GME', 'AMC', 'RIVN', 'SMCI', 'ARM', 'AVGO', 'COST', 'WMT', 'KO', 'NKE', 'BA', 'HOOD', 'RBLX', 'SNAP', 'PYPL'];

// ---------- helpers ----------
export function aggregate(bars, factor) {
  if (factor <= 1) return bars;
  const out = [];
  for (const b of bars) {
    const t = Math.floor(b.time / factor) * factor;
    const last = out[out.length - 1];
    if (last && last.time === t) {
      last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low);
      last.close = b.close; last.volume += b.volume;
    } else out.push({ ...b, time: t });
  }
  return out;
}

function regroup(bars, sec) { // bars of smaller size into sec buckets
  const out = [];
  for (const b of bars) {
    const t = Math.floor(b.time / sec) * sec;
    const last = out[out.length - 1];
    if (last && last.time === t) {
      last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low); last.close = b.close; last.volume += b.volume;
    } else out.push({ ...b, time: t });
  }
  return out;
}

// Merge a trade into a bar array (mutates). Returns the updated/created bar.
export function applyTrade(bars, sec, price, size, timeSec) {
  const t = Math.floor(timeSec / sec) * sec;
  const last = bars[bars.length - 1];
  if (last && last.time === t) {
    last.high = Math.max(last.high, price); last.low = Math.min(last.low, price);
    last.close = price; last.volume += size || 0; return last;
  }
  if (last && t < last.time) { last.close = price; return last; }
  const b = { time: t, open: last ? last.close : price, high: Math.max(price, last ? last.close : price), low: Math.min(price, last ? last.close : price), close: price, volume: size || 0 };
  bars.push(b); return b;
}

const json = async (url, opts) => {
  const r = await fetch(url, opts);
  if (!r.ok) { const e = new Error(`${r.status} ${url}`); e.status = r.status; throw e; }
  return r.json();
};

// ---------- seeded RNG for simulation ----------
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

const SIM_BASE = { 'BTC-USD': 95000, 'ETH-USD': 3400, 'SOL-USD': 210, 'XRP-USD': 2.2, 'DOGE-USD': 0.38, AAPL: 235, TSLA: 350, NVDA: 140, SPY: 600, QQQ: 515, AMD: 135, META: 600, MSFT: 430 };

class SimFeed {
  constructor() { this.state = {}; this.subs = {}; this.timer = null; }
  s(sym) {
    if (!this.state[sym]) {
      const base = SIM_BASE[sym] || (10 + (hash(sym) % 490));
      this.state[sym] = { price: base, open: base, vol: isCrypto(sym) ? 0.0009 : 0.0006, r: rng(hash(sym) ^ Date.now()) };
    }
    return this.state[sym];
  }
  async history(sym, tf) {
    const st = this.s(sym), sec = tfSec(tf), n = 600;
    const r = rng(hash(sym + tf));
    const now = Math.floor(Date.now() / 1000 / sec) * sec;
    // walk backwards from current price so history joins live seamlessly
    const v = st.vol * Math.sqrt(sec / 60) * 1.2;
    let p = st.price; const rev = [];
    for (let i = 0; i < n; i++) {
      const close = p;
      const open = close / Math.exp(gauss(r) * v + Math.sin(i / 37) * v * 0.15);
      const hi = Math.max(open, close) * (1 + Math.abs(gauss(r)) * v * 0.5);
      const lo = Math.min(open, close) * (1 - Math.abs(gauss(r)) * v * 0.5);
      rev.push({ time: now - i * sec, open, high: hi, low: lo, close, volume: Math.round((50 + r() * 500) * (isCrypto(sym) ? 0.05 : 100)) });
      p = open;
    }
    const bars = rev.reverse();
    st.open = bars[Math.max(0, bars.length - Math.round(86400 / sec))].open;
    return bars;
  }
  subscribe(sym, cb) {
    (this.subs[sym] ||= new Set()).add(cb);
    if (!this.timer) this.timer = setInterval(() => this.tick(), 600);
    return () => { this.subs[sym]?.delete(cb); };
  }
  tick() {
    const now = Date.now() / 1000;
    for (const [sym, set] of Object.entries(this.subs)) {
      if (!set.size) continue;
      const st = this.s(sym);
      const n = 1 + Math.floor(st.r() * 3);
      for (let i = 0; i < n; i++) {
        st.price *= Math.exp(gauss(st.r) * st.vol * 0.35);
        const spread = st.price * 0.0002;
        const side = st.r() > 0.5 ? 'buy' : 'sell';
        const size = +(st.r() * (isCrypto(sym) ? 0.5 : 300)).toFixed(isCrypto(sym) ? 4 : 0) || 1;
        const msg = { type: 'trade', symbol: sym, price: st.price, size, side, time: now, bid: st.price - spread / 2, ask: st.price + spread / 2 };
        set.forEach(cb => cb(msg));
      }
    }
  }
  async book(sym) {
    const st = this.s(sym), p = st.price, step = p * 0.0002;
    const lvl = (dir) => Array.from({ length: 15 }, (_, i) => [p + dir * step * (i + 0.5), +(st.r() * (isCrypto(sym) ? 3 : 2000) + 0.1).toFixed(3)]);
    return { bids: lvl(-1), asks: lvl(1) };
  }
  async stats(sym) { const st = this.s(sym); return { open: st.open, last: st.price, volume: 0 }; }
}

// ---------- Coinbase ----------
class CoinbaseFeed {
  constructor() {
    this.base = 'https://api.exchange.coinbase.com';
    this.subs = {}; this.ws = null; this.open = false; this.retry = 0;
  }
  async history(sym, tf) {
    const map = { '1m': [60, 1], '5m': [300, 1], '15m': [900, 1], '30m': [900, 2], '1h': [3600, 1], '4h': [3600, 4], '1D': [86400, 1] };
    const [g, f] = map[tf];
    const pages = f > 1 ? 4 : 2;
    let end = Math.floor(Date.now() / 1000);
    const all = [];
    for (let i = 0; i < pages; i++) {
      const start = end - 300 * g;
      const rows = await json(`${this.base}/products/${sym}/candles?granularity=${g}&start=${new Date(start * 1000).toISOString()}&end=${new Date(end * 1000).toISOString()}`);
      for (const [time, low, high, open, close, volume] of rows) all.push({ time, open, high, low, close, volume });
      end = start;
      if (rows.length < 280) break;
    }
    const uniq = [...new Map(all.map(b => [b.time, b])).values()].sort((a, b) => a.time - b.time);
    return f > 1 ? regroup(uniq, g * f) : uniq;
  }
  async range(sym, tf, start, end) {
    const g = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '1D': 86400 }[tf] || 300;
    const all = [];
    for (let s = start; s < end; s += 300 * g) {
      const e = Math.min(end, s + 300 * g);
      const rows = await json(`${this.base}/products/${sym}/candles?granularity=${g}&start=${new Date(s * 1000).toISOString()}&end=${new Date(e * 1000).toISOString()}`);
      for (const [time, low, high, open, close, volume] of rows) all.push({ time, open, high, low, close, volume });
    }
    return [...new Map(all.map(b => [b.time, b])).values()].sort((a, b) => a.time - b.time);
  }
  connect() {
    if (this.ws && this.ws.readyState <= 1) return;
    this.ws = new WebSocket('wss://ws-feed.exchange.coinbase.com');
    this.ws.onopen = () => {
      this.open = true; this.retry = 0;
      const ids = Object.keys(this.subs).filter(k => this.subs[k].size);
      if (ids.length) this.send({ type: 'subscribe', product_ids: ids, channels: ['ticker'] });
    };
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type !== 'ticker') return;
      const msg = { type: 'trade', symbol: m.product_id, price: +m.price, size: +m.last_size || 0, side: m.side, time: new Date(m.time).getTime() / 1000, bid: +m.best_bid, ask: +m.best_ask, open24: +m.open_24h, volume24: +m.volume_24h };
      this.subs[m.product_id]?.forEach(cb => cb(msg));
    };
    this.ws.onclose = () => {
      this.open = false;
      if (!Object.values(this.subs).some(x => x.size)) return; // nothing to stream (e.g. moved to demo) — don't reconnect
      setTimeout(() => { if (Object.values(this.subs).some(x => x.size)) this.connect(); }, Math.min(15000, 1000 * 2 ** this.retry++));
    };
    this.ws.onerror = () => { try { this.ws.close(); } catch {} };
  }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  subscribe(sym, cb) {
    const first = !(this.subs[sym]?.size);
    (this.subs[sym] ||= new Set()).add(cb);
    this.connect();
    if (first) this.send({ type: 'subscribe', product_ids: [sym], channels: ['ticker'] });
    return () => {
      this.subs[sym]?.delete(cb);
      if (!this.subs[sym]?.size) this.send({ type: 'unsubscribe', product_ids: [sym], channels: ['ticker'] });
    };
  }
  async book(sym) {
    const b = await json(`${this.base}/products/${sym}/book?level=2`);
    return { bids: b.bids.slice(0, 15).map(r => [+r[0], +r[1]]), asks: b.asks.slice(0, 15).map(r => [+r[0], +r[1]]) };
  }
  async stats(sym) { const s = await json(`${this.base}/products/${sym}/stats`); return { open: +s.open, last: +s.last, volume: +s.volume, high: +s.high, low: +s.low }; }
  async products() {
    if (this._p) return this._p;
    const rows = await json(`${this.base}/products`);
    return (this._p = rows.filter(p => p.quote_currency === 'USD' && !p.trading_disabled && p.status === 'online').map(p => p.id).sort());
  }
}

// ---------- Alpaca (through /api/stocks) ----------
class AlpacaFeed {
  // Watchlist: snapshot every 5s. Focus symbols (on a chart, or with positions/orders): every print, ~1s.
  constructor() { this.subs = {}; this.timer = null; this.fastTimer = null; this.last = {}; this.focus = new Set(); this.seen = {}; this.lastTickT = {}; }
  setFocus(list) { this.focus = new Set(list.filter(s => !isCrypto(s)).slice(0, 4)); }
  async history(sym, tf) {
    const t = TIMEFRAMES.find(x => x.id === tf);
    const r = await json(`/api/trade?s=stocks&fn=bars&symbol=${encodeURIComponent(sym)}&tf=${t.alpaca}&sec=${t.sec}`);
    return r.bars;
  }
  async range(sym, tf, start, end) {
    const t = TIMEFRAMES.find(x => x.id === tf);
    const r = await json(`/api/trade?s=stocks&fn=bars&symbol=${encodeURIComponent(sym)}&tf=${t.alpaca}&sec=${t.sec}&start=${start}&end=${end}`);
    return r.bars;
  }
  subscribe(sym, cb) {
    (this.subs[sym] ||= new Set()).add(cb);
    if (!this.timer) { this.poll(); this.timer = setInterval(() => this.poll(), 5000); this.fastTimer = setInterval(() => this.pollTicks(), 1000); }
    return () => this.subs[sym]?.delete(cb);
  }
  async pollTicks() {
    if (document.hidden || this._busy) return;
    const syms = [...this.focus].filter(s => this.subs[s]?.size);
    if (!syms.length) return;
    this._busy = true;
    try {
      await Promise.all(syms.map(async sym => {
        let r; try { r = await json(`/api/trade?s=stocks&fn=ticks&symbol=${encodeURIComponent(sym)}`); } catch { return; }
        const seen = (this.seen[sym] ||= new Set());
        const q = r.quote || {};
        let prev = this.last[sym + ':px'];
        for (const x of r.trades || []) {
          if (seen.has(x.i)) continue;
          seen.add(x.i);
          const time = new Date(x.t).getTime() / 1000;
          const side = prev == null ? null : x.p > prev ? 'buy' : x.p < prev ? 'sell' : null; // tick rule
          prev = x.p;
          this.lastTickT[sym] = Date.now();
          const msg = { type: 'trade', symbol: sym, price: x.p, size: x.s, side, taker: true, time, bid: q.bp || undefined, ask: q.ap || undefined };
          this.subs[sym]?.forEach(cb => cb(msg));
        }
        this.last[sym + ':px'] = prev;
        if (seen.size > 3000) this.seen[sym] = new Set([...seen].slice(-1500));
      }));
    } finally { this._busy = false; }
  }
  async poll() {
    const syms = Object.keys(this.subs).filter(k => this.subs[k].size);
    if (!syms.length || document.hidden) return;
    try {
      const r = await json(`/api/trade?s=stocks&fn=snapshots&symbols=${syms.join(',')}`);
      for (const [sym, s] of Object.entries(r.snapshots || {})) {
        if (!s) continue;
        // focus symbols get their prints from pollTicks; the snapshot only refreshes reference data for them
        if (this.focus.has(sym) && Date.now() - (this.lastTickT[sym] || 0) < 15000) { this.subs[sym]?.forEach(cb => cb({ type: 'ref', symbol: sym, open24: s.prevDailyBar?.c })); continue; }
        const price = s.latestTrade?.p ?? s.minuteBar?.c;
        const tm = s.latestTrade?.t ? new Date(s.latestTrade.t).getTime() / 1000 : Date.now() / 1000;
        const key = `${price}|${tm}`;
        const msg = { type: 'trade', symbol: sym, price, size: this.last[sym] === key ? 0 : (s.latestTrade?.s || 0), side: null, time: Math.max(tm, Date.now() / 1000 - 1), bid: s.latestQuote?.bp, ask: s.latestQuote?.ap, open24: s.prevDailyBar?.c, volume24: s.dailyBar?.v };
        this.last[sym] = key;
        this.subs[sym]?.forEach(cb => cb(msg));
      }
    } catch (e) { /* transient */ }
  }
  async book(sym) { return null; } // Level 2 is not available on Alpaca's free feed
  async stats(sym) { return null; }
}

// ---------- Market hub ----------
export class Market {
  constructor() {
    this.sim = new SimFeed(); this.cb = new CoinbaseFeed(); this.al = new AlpacaFeed();
    this.demo = false;        // force demo for everything
    this.fallback = new Set(); // symbols currently on simulated data
    this.status = { coinbase: 'unknown', alpaca: 'unknown' };
    this.listeners = new Set();
  }
  feedFor(sym) {
    if (this.demo || this.fallback.has(sym)) return this.sim;
    return isCrypto(sym) ? this.cb : this.al;
  }
  isSimulated(sym) { return this.feedFor(sym) === this.sim; }
  setFocus(list) { this.al.setFocus(list); }
  onStatus(fn) { this.listeners.add(fn); }
  setStatus(k, v) { if (this.status[k] !== v) { this.status[k] = v; this.listeners.forEach(f => f(this.status)); } }

  async history(sym, tf) {
    const f = this.feedFor(sym);
    if (f === this.sim) return this.sim.history(sym, tf);
    const key = isCrypto(sym) ? 'coinbase' : 'alpaca';
    try {
      const bars = await f.history(sym, tf);
      if (!bars?.length) throw new Error('empty');
      this.setStatus(key, 'live');
      return bars;
    } catch (e) {
      this.setStatus(key, e.status === 503 ? 'not-configured' : 'offline');
      this.fallback.add(sym);
      this.listeners.forEach(fn => fn(this.status, sym));
      return this.sim.history(sym, tf);
    }
  }
  subscribe(sym, cb) {
    let unsub = this.feedFor(sym).subscribe(sym, cb);
    return () => unsub();
  }
  // historical window for Replay Lab; null when unavailable (caller falls back to a simulated version)
  async historyRange(sym, tf, start, end) {
    if (this.demo) return null;
    try { const b = await (isCrypto(sym) ? this.cb : this.al).range(sym, tf, start, end); return b?.length > 20 ? b : null; } catch { return null; }
  }
  async book(sym) { try { return await this.feedFor(sym).book(sym); } catch { return null; } }
  async stats(sym) { try { return await this.feedFor(sym).stats(sym); } catch { return null; } }
  async search(q) {
    q = q.trim().toUpperCase();
    let crypto = [];
    try { crypto = this.demo ? Object.keys(SIM_BASE).filter(isCrypto) : await this.cb.products(); } catch { crypto = Object.keys(SIM_BASE).filter(isCrypto); }
    const pool = [...new Set([...crypto, ...POPULAR_STOCKS])];
    const hits = pool.filter(s => s.includes(q)).sort((a, b) => (a.startsWith(q) ? 0 : 1) - (b.startsWith(q) ? 0 : 1) || a.length - b.length);
    if (q && /^[A-Z.]{1,6}$/.test(q) && !hits.includes(q)) hits.push(q);
    return hits.slice(0, 30);
  }
}
