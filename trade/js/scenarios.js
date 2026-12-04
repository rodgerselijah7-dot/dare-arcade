// DARE Trade — scenario generator (synthetic market regimes) + famous real-market days for Replay Lab.

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// Each regime: list of [share of bars, drift per bar, volatility multiplier, mean-revert strength]
const REGIMES = {
  'trend-up': { name: 'Trend day up', segs: [[1, 0.0012, 1]] },
  'trend-down': { name: 'Trend day down', segs: [[1, -0.0012, 1]] },
  'range': { name: 'Range / chop', segs: [[1, 0, 1.1, 0.08]] },
  'breakout': { name: 'Range breakout', segs: [[0.6, 0, 0.7, 0.12], [0.08, 0.006, 1.8], [0.32, 0.0012, 1]] },
  'breakdown': { name: 'Range breakdown', segs: [[0.6, 0, 0.7, 0.12], [0.08, -0.006, 1.8], [0.32, -0.0012, 1]] },
  'v-reversal': { name: 'V-reversal', segs: [[0.45, -0.0025, 1.1], [0.1, 0, 1.5], [0.45, 0.0025, 1.1]] },
  'crash': { name: 'Flush / crash', segs: [[0.4, 0.0002, 0.8], [0.12, -0.009, 2.6], [0.18, 0.004, 1.8], [0.3, -0.0004, 1.2]] },
  'gap-go': { name: 'Gap and go', gap: [0.35, 0.04], segs: [[0.35, 0, 0.6, 0.1], [0.15, 0.0028, 1.4], [0.15, -0.0012, 1], [0.35, 0.0018, 1]] },
  'gap-fade': { name: 'Gap fade', gap: [0.35, 0.045], segs: [[0.35, 0, 0.6, 0.1], [0.65, -0.0016, 1.2]] },
  'bull-flag': { name: 'Bull flag', segs: [[0.3, 0.0035, 1], [0.28, -0.0009, 0.55], [0.42, 0.0028, 1.1]] },
  'bear-flag': { name: 'Bear flag', segs: [[0.3, -0.0035, 1], [0.28, 0.0009, 0.55], [0.42, -0.0028, 1.1]] },
  'double-top': { name: 'Double top', segs: [[0.28, 0.003, 0.8], [0.14, -0.0035, 0.8], [0.14, 0.0035, 0.8], [0.44, -0.0028, 1]] },
  'double-bottom': { name: 'Double bottom', segs: [[0.28, -0.003, 0.8], [0.14, 0.0035, 0.8], [0.14, -0.0035, 0.8], [0.44, 0.0028, 1]] },
  'squeeze': { name: 'Volatility squeeze → expansion', segs: [[0.6, 0, 0.35, 0.2], [0.4, 0.0028, 1.8]] },
  'vwap-reclaim': { name: 'VWAP loss & reclaim', segs: [[0.25, 0.001, 0.9], [0.25, -0.0022, 1], [0.15, 0.0001, 0.7, 0.1], [0.35, 0.0025, 1]] },
  'support-bounce': { name: 'Support test & bounce', segs: [[0.3, -0.002, 0.9], [0.12, 0.0025, 0.9], [0.13, -0.0025, 0.9], [0.45, 0.0022, 1]] },
};
export const REGIME_LIST = Object.entries(REGIMES).map(([id, r]) => ({ id, name: r.name }));
export const regimeName = id => REGIMES[id]?.name || id;

export function genScenario(type, { n = 300, sec = 300, start = 100, seed = Date.now() & 0xffffff, vol = 0.0022, startTime } = {}) {
  const R = REGIMES[type] || REGIMES.range, r = rng(seed);
  const t0 = startTime || Math.floor(Date.now() / 1000 / sec) * sec - n * sec;
  const bars = []; let p = start, anchor = start, idx = 0;
  // flip direction randomly for symmetric patterns only where sensible
  const sign = type === 'squeeze' && r() < 0.5 ? -1 : 1;
  for (const [share, drift, vm = 1, mr = 0] of R.segs) {
    const len = Math.max(2, Math.round(share * n));
    anchor = p;
    for (let k = 0; k < len && idx < n; k++, idx++) {
      if (R.gap && idx === Math.round(R.gap[0] * n)) p *= 1 + R.gap[1];
      const open = p;
      const rev = mr ? -mr * (p / anchor - 1) : 0;
      const ret = sign * drift + rev + gauss(r) * vol * vm;
      const close = open * Math.exp(ret);
      const wick = vol * vm * 0.6;
      const high = Math.max(open, close) * (1 + Math.abs(gauss(r)) * wick);
      const low = Math.min(open, close) * (1 - Math.abs(gauss(r)) * wick);
      const volume = Math.round((800 + r() * 1200) * (0.6 + vm * 0.8) * (1 + Math.abs(ret) / vol * 0.4));
      bars.push({ time: t0 + idx * sec, open, high, low, close, volume });
      p = close;
    }
  }
  while (bars.length < n) { const l = bars[bars.length - 1]; bars.push({ ...l, time: l.time + sec, open: l.close, high: l.close * 1.001, low: l.close * 0.999 }); }
  return bars;
}

// Real days worth studying. Each also names the closest synthetic regime for demo/offline mode.
export const FAMOUS = [
  { id: 'btc-blackthursday', sym: 'BTC-USD', date: '2020-03-12', tf: '5m', regime: 'crash', title: 'Black Thursday', story: 'COVID panic: Bitcoin fell roughly 40% in about a day as every asset sold off at once.' },
  { id: 'btc-china-may21', sym: 'BTC-USD', date: '2021-05-19', tf: '5m', regime: 'crash', title: 'May 2021 crypto crash', story: 'China crackdown headlines and leverage liquidations drove a violent intraday flush and partial recovery.' },
  { id: 'eth-celsius', sym: 'ETH-USD', date: '2022-06-13', tf: '5m', regime: 'trend-down', title: 'Celsius freeze', story: 'A major crypto lender froze withdrawals; ETH trended lower all day with weak bounces.' },
  { id: 'btc-ftx', sym: 'BTC-USD', date: '2022-11-08', tf: '5m', regime: 'breakdown', title: 'FTX collapse', story: 'Liquidity crisis at FTX: a calm morning gave way to a breakdown as the news spread.' },
  { id: 'btc-etf', sym: 'BTC-USD', date: '2024-01-11', tf: '5m', regime: 'gap-fade', title: 'Spot ETF launch day', story: 'Spot Bitcoin ETFs began trading. A pop on the open faded as "sell the news" took over.' },
  { id: 'btc-ath-mar24', sym: 'BTC-USD', date: '2024-03-05', tf: '5m', regime: 'double-top', title: 'New all-time high, then a flush', story: 'BTC tagged a record near $69,200, then fell roughly 14% within hours as leveraged longs were liquidated — a lesson in chasing highs.' },
  { id: 'spy-cpi-sep22', sym: 'SPY', date: '2022-09-13', tf: '5m', regime: 'trend-down', title: 'Hot CPI selloff', story: 'An inflation report came in hotter than expected and SPY fell about 4.4% — a gap down that kept grinding lower all day.' },
  { id: 'gme-jan28', sym: 'GME', date: '2021-01-28', tf: '5m', regime: 'crash', title: 'GameStop buy restrictions', story: 'Brokers restricted buying during the short squeeze; GME swung hundreds of dollars intraday.' },
  { id: 'meta-feb22', sym: 'META', date: '2022-02-03', tf: '5m', regime: 'gap-fade', title: 'Meta earnings gap down', story: 'A ~26% gap down after earnings — the largest one-day value loss for a US company at the time.' },
  { id: 'spy-cpi-nov22', sym: 'SPY', date: '2022-11-10', tf: '5m', regime: 'gap-go', title: 'CPI relief rally', story: 'A cooler inflation print sparked a gap up and one of the strongest index days in years.' },
  { id: 'nvda-may23', sym: 'NVDA', date: '2023-05-25', tf: '5m', regime: 'gap-go', title: 'NVIDIA AI earnings gap', story: 'Blowout AI guidance: NVDA gapped up about 24% and held — a classic gap and go.' },
  { id: 'spy-aug24', sym: 'SPY', date: '2024-08-05', tf: '5m', regime: 'v-reversal', title: 'Yen carry-trade unwind', story: 'Global sell-off overnight; US stocks gapped down hard, then recovered a chunk intraday.' },
];
