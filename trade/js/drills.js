// DARE Trade — timed skill drills. Each generator returns { prompt, kind: 'num'|'choice', options?, answer, tol?, explain, chart? }.
import { genScenario, regimeName } from './scenarios.js';
import { GLOSSARY } from './learn.js';
import { icon } from './icons.js';

const R = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const money = (n) => '$' + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const choice = (prompt, correct, wrong, explain, extra = {}) => { const options = shuffle([correct, ...wrong]); return { prompt, kind: 'choice', options, answer: options.indexOf(correct), explain, ...extra }; };

const ORDER_BANK = [
  ['You’re long 100 at $50. Exit automatically if price drops to $48.', 'Sell stop @ 48'],
  ['Buy only if price breaks above resistance at $50.20.', 'Buy stop @ 50.20'],
  ['Buy on a pullback to $49.50, but no higher.', 'Buy limit @ 49.50'],
  ['Take profit on your long at $55.', 'Sell limit @ 55'],
  ['Short only if support at $30 breaks.', 'Sell stop @ 30'],
  ['Cover your short automatically if it rallies to $33.', 'Buy stop @ 33'],
  ['Lock in gains on a runner: exit if it falls 2% from its high.', 'Trailing stop 2%'],
  ['Enter long with a stop and target attached in one ticket.', 'Bracket order'],
  ['Get out of everything right now, price doesn’t matter.', 'Market order'],
  ['Breakout entry above $20, but never pay more than $20.15.', 'Buy stop-limit 20 / 20.15'],
  ['Place a target and a stop; when one fills, cancel the other.', 'OCO pair'],
  ['Sell at $41 or better, and cancel whatever doesn’t fill right away.', 'Sell limit IOC @ 41'],
  ['Pre-market: buy 50 shares at $12.40.', 'Buy limit @ 12.40'],
];
const ORDER_TYPES = [...new Set(ORDER_BANK.map(x => x[1].replace(/ @.*|\s[\d.].*/, '')))];

const CANDLES = {
  'Doji': () => { const o = 100; return [[o, o + R(1, 2), o - R(1, 2), o + R(-0.08, 0.08)]]; },
  'Hammer': () => { const o = 100, c = o + R(0.3, 0.6); return [[o, c + R(0, 0.1), o - R(1.6, 2.4), c]]; },
  'Shooting star': () => { const o = 100, c = o - R(0.3, 0.6); return [[o, o + R(1.6, 2.4), c - R(0, 0.1), c]]; },
  'Bullish marubozu': () => [[100, 102.02, 99.98, 102]],
  'Bearish marubozu': () => [[102, 102.02, 99.98, 100]],
  'Spinning top': () => { const o = 100, c = o + R(0.2, 0.35) * (Math.random() < 0.5 ? 1 : -1); return [[o, Math.max(o, c) + R(0.9, 1.3), Math.min(o, c) - R(0.9, 1.3), c]]; },
  'Bullish engulfing': () => [[101, 101.2, 99.6, 99.8], [99.6, 101.6, 99.4, 101.4]],
  'Bearish engulfing': () => [[99.8, 101.1, 99.6, 101], [101.2, 101.4, 99.3, 99.5]],
};
const PATTERNS = ['trend-up', 'trend-down', 'range', 'breakout', 'v-reversal', 'bull-flag', 'double-top', 'double-bottom', 'crash', 'gap-go'];

export const DRILLS = {
  sizing: { name: 'Position sizing', icon: icon('scale', 22), desc: 'Shares to buy so a stop-out costs exactly your risk %.', gen: () => {
    const eq = pick([5000, 10000, 25000, 50000, 100000]), r = pick([0.5, 1, 1, 2]);
    const entry = +R(8, 300).toFixed(2), dist = +(entry * R(0.004, 0.03)).toFixed(2), stop = +(entry - dist).toFixed(2);
    const q = Math.floor(eq * r / 100 / (entry - stop));
    return { prompt: `Equity <b>${money(eq)}</b>, risk <b>${r}%</b>. Long entry <b>${entry}</b>, stop <b>${stop}</b>. How many shares?`, kind: 'num', answer: q, tol: Math.max(1, q * 0.02), explain: `Risk = ${money(eq * r / 100)}. Per share = ${(entry - stop).toFixed(2)}. ${money(eq * r / 100)} ÷ ${(entry - stop).toFixed(2)} ≈ ${q}.`, term: 'position-sizing' }; } },
  rr: { name: 'R-multiples', icon: '<b class="dtxt">R</b>', desc: 'Express a result in R — multiples of initial risk.', gen: () => {
    const long = Math.random() < 0.6, entry = +R(20, 200).toFixed(2), risk = +(entry * R(0.005, 0.02)).toFixed(2);
    const stop = +(long ? entry - risk : entry + risk).toFixed(2), mult = pick([-1, -1, -0.5, 0.5, 1, 1.5, 2, 2.5, 3, -1.3]);
    const exit = +(long ? entry + risk * mult : entry - risk * mult).toFixed(2);
    const R_ = +((long ? exit - entry : entry - exit) / Math.abs(entry - stop)).toFixed(2);
    return { prompt: `${long ? 'Long' : 'Short'} from <b>${entry}</b>, stop <b>${stop}</b>, exited at <b>${exit}</b>. Result in R?`, kind: 'num', answer: R_, tol: 0.11, explain: `Risk per share ${Math.abs(entry - stop).toFixed(2)}. Move ${(long ? exit - entry : entry - exit).toFixed(2)} ÷ risk = ${R_}R.`, term: 'r-multiple' }; } },
  breakeven: { name: 'Break-even math', icon: '<b class="dtxt">%</b>', desc: 'Win rate needed at a given R:R, and recovery after drawdowns.', gen: () => {
    if (Math.random() < 0.5) { const rr = pick([1, 1.5, 2, 2.5, 3, 4]); const a = +(100 / (1 + rr)).toFixed(1); return { prompt: `Average reward-to-risk is <b>${rr}:1</b>. Break-even win rate (%)?`, kind: 'num', answer: a, tol: 1, explain: `1 ÷ (1 + ${rr}) = ${a}%.`, term: 'break-even-win-rate' }; }
    const d = pick([10, 15, 20, 25, 30, 40, 50]); const a = +(d / (100 - d) * 100).toFixed(1);
    return { prompt: `Account is down <b>${d}%</b>. What % gain gets it back to even?`, kind: 'num', answer: a, tol: 1, explain: `${d} ÷ (100 − ${d}) = ${a}%.`, term: 'drawdown-recovery' }; } },
  orders: { name: 'Order types', icon: icon('sliders', 22), desc: 'Pick the right order for the situation.', gen: () => {
    const [q, a] = pick(ORDER_BANK); const correct = a.replace(/ @.*|\s[\d.].*/, '');
    return choice(q, correct, shuffle(ORDER_TYPES.filter(x => x !== correct)).slice(0, 3), `Answer: ${a}.`, { term: 'market-order' }); } },
  candles: { name: 'Candlesticks', icon: icon('candle', 22), desc: 'Name the candle or two-candle pattern.', gen: () => {
    const name = pick(Object.keys(CANDLES)); const c = CANDLES[name]();
    const wrong = shuffle(Object.keys(CANDLES).filter(x => x !== name)).slice(0, 3);
    return choice('Name this candle pattern:', name, wrong, '', { candles: c, term: name.toLowerCase().includes('engulf') ? 'engulfing' : name === 'Doji' ? 'doji' : name === 'Hammer' ? 'hammer' : name === 'Shooting star' ? 'shooting-star' : name.includes('marubozu') ? 'marubozu' : 'spinning-top' }); } },
  patterns: { name: 'Chart patterns', icon: icon('chart', 22), desc: 'Read the market structure.', gen: () => {
    const p = pick(PATTERNS); const bars = genScenario(p, { n: 90, vol: 0.0013, seed: Math.floor(Math.random() * 1e9) });
    const wrong = shuffle(PATTERNS.filter(x => x !== p)).slice(0, 3).map(regimeName);
    return choice('What is this chart showing?', regimeName(p), wrong, '', { bars, term: p.includes('double') ? p : p === 'bull-flag' ? 'bull-flag' : p === 'breakout' ? 'breakout' : p === 'range' ? 'range' : 'trend' }); } },
  terms: { name: 'Vocabulary', icon: icon('book', 22), desc: 'Match the definition to the term.', gen: () => {
    const t = pick(GLOSSARY); const same = GLOSSARY.filter(x => x.cat === t.cat && x.id !== t.id);
    const wrong = shuffle(same.length >= 3 ? same : GLOSSARY.filter(x => x.id !== t.id)).slice(0, 3).map(x => x.term);
    return choice(`<i>“${t.def}”</i>`, t.term, wrong, t.how, { term: t.id }); } },
};

export function grade(q, val) {
  if (q.kind === 'choice') return +val === q.answer;
  const v = parseFloat(String(val).replace(/[$,%\s]/g, ''));
  return Number.isFinite(v) && Math.abs(v - q.answer) <= (q.tol ?? 0.01);
}

// Tiny canvas candle renderer for drills
export function drawCandles(canvas, rows, { pad = 14 } = {}) {
  const dpr = window.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  const bars = rows.map(r => Array.isArray(r) ? { open: r[0], high: r[1], low: r[2], close: r[3] } : r);
  const hi = Math.max(...bars.map(b => b.high)), lo = Math.min(...bars.map(b => b.low));
  const y = p => pad + (hi - p) / (hi - lo || 1) * (h - pad * 2);
  const slot = (w - pad * 2) / bars.length, bw = Math.max(1, Math.min(slot * 0.7, bars.length < 5 ? 36 : 12));
  bars.forEach((b, i) => {
    const x = pad + slot * (i + 0.5), up = b.close >= b.open;
    ctx.strokeStyle = ctx.fillStyle = up ? '#26a69a' : '#ef5350'; ctx.lineWidth = bars.length < 5 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, y(b.high)); ctx.lineTo(x, y(b.low)); ctx.stroke();
    const t = y(Math.max(b.open, b.close)), bt = y(Math.min(b.open, b.close));
    ctx.fillRect(x - bw / 2, t, bw, Math.max(1, bt - t));
  });
}
