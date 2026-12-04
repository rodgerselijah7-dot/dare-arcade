// DARE Trade — technical indicators. Each returns arrays aligned to bars ({time, value} with null gaps skipped).

const pick = (bars, src = 'close') => bars.map(b => src === 'hl2' ? (b.high + b.low) / 2 : src === 'hlc3' ? (b.high + b.low + b.close) / 3 : b[src]);
const out = (bars, vals) => bars.map((b, i) => vals[i] == null || Number.isNaN(vals[i]) ? { time: b.time } : { time: b.time, value: vals[i] });

export function smaArr(v, n) {
  const r = Array(v.length).fill(null); let s = 0;
  for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; if (i >= n - 1) r[i] = s / n; }
  return r;
}
export function emaArr(v, n) {
  const r = Array(v.length).fill(null), k = 2 / (n + 1); let e = null, s = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i] == null) continue;
    if (e == null) { s += v[i]; if (i === n - 1 || (i >= n - 1 && e == null)) { e = s / n; r[i] = e; } continue; }
    e = v[i] * k + e * (1 - k); r[i] = e;
  }
  return r;
}
function rmaArr(v, n) {
  const r = Array(v.length).fill(null); let a = null, s = 0;
  for (let i = 0; i < v.length; i++) {
    if (i < n) { s += v[i]; if (i === n - 1) { a = s / n; r[i] = a; } continue; }
    a = (a * (n - 1) + v[i]) / n; r[i] = a;
  }
  return r;
}
function stdev(v, n, means) {
  return v.map((_, i) => { if (means[i] == null) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += (v[j] - means[i]) ** 2; return Math.sqrt(s / n); });
}
function wmaArr(v, n) {
  const d = n * (n + 1) / 2;
  return v.map((_, i) => { if (i < n - 1) return null; let s = 0; for (let j = 0; j < n; j++) s += v[i - j] * (n - j); return s / d; });
}

export const INDICATORS = {
  sma: { name: 'SMA', overlay: true, params: { length: 20 }, colors: ['#b0bec5'],
    calc: (b, p) => [out(b, smaArr(pick(b), p.length))] },
  ema: { name: 'EMA', overlay: true, params: { length: 9 }, colors: ['#4fc3f7'],
    calc: (b, p) => [out(b, emaArr(pick(b), p.length))] },
  wma: { name: 'WMA', overlay: true, params: { length: 20 }, colors: ['#ce93d8'],
    calc: (b, p) => [out(b, wmaArr(pick(b), p.length))] },
  vwap: { name: 'VWAP', overlay: true, params: {}, colors: ['#ff8a65'],
    calc: (b) => {
      let pv = 0, vv = 0, day = null;
      return [b.map(x => {
        const d = new Date(x.time * 1000).toDateString();
        if (d !== day) { day = d; pv = 0; vv = 0; }
        const tp = (x.high + x.low + x.close) / 3; pv += tp * (x.volume || 1); vv += (x.volume || 1);
        return { time: x.time, value: pv / vv };
      })];
    } },
  bb: { name: 'Bollinger Bands', overlay: true, params: { length: 20, mult: 2 }, colors: ['#90a4ae', '#26a69a', '#ef5350'],
    calc: (b, p) => {
      const c = pick(b), m = smaArr(c, p.length), sd = stdev(c, p.length, m);
      return [out(b, m), out(b, m.map((x, i) => x == null ? null : x + p.mult * sd[i])), out(b, m.map((x, i) => x == null ? null : x - p.mult * sd[i]))];
    } },
  keltner: { name: 'Keltner Channels', overlay: true, params: { length: 20, mult: 1.5 }, colors: ['#9575cd', '#7e57c2', '#7e57c2'],
    calc: (b, p) => {
      const m = emaArr(pick(b), p.length), a = atrArr(b, p.length);
      return [out(b, m), out(b, m.map((x, i) => x == null || a[i] == null ? null : x + p.mult * a[i])), out(b, m.map((x, i) => x == null || a[i] == null ? null : x - p.mult * a[i]))];
    } },
  supertrend: { name: 'Supertrend', overlay: true, params: { length: 10, mult: 3 }, colors: ['#26a69a', '#ef5350'],
    calc: (b, p) => {
      const a = atrArr(b, p.length); let up = null, dn = null, trend = 1;
      const L = [], S = [];
      b.forEach((x, i) => {
        if (a[i] == null) { L.push({ time: x.time }); S.push({ time: x.time }); return; }
        const hl = (x.high + x.low) / 2, bu = hl - p.mult * a[i], bd = hl + p.mult * a[i];
        const pc = i ? b[i - 1].close : x.close;
        up = up == null ? bu : (pc > up ? Math.max(bu, up) : bu);
        dn = dn == null ? bd : (pc < dn ? Math.min(bd, dn) : bd);
        if (trend === -1 && x.close > dn) trend = 1; else if (trend === 1 && x.close < up) trend = -1;
        L.push(trend === 1 ? { time: x.time, value: up } : { time: x.time });
        S.push(trend === -1 ? { time: x.time, value: dn } : { time: x.time });
      });
      return [L, S];
    } },
  psar: { name: 'Parabolic SAR', overlay: true, params: { step: 0.02, max: 0.2 }, colors: ['#ffd54f'], style: 'dots',
    calc: (b, p) => {
      if (b.length < 2) return [[]];
      let up = true, af = p.step, ep = b[0].high, sar = b[0].low; const r = [{ time: b[0].time }];
      for (let i = 1; i < b.length; i++) {
        sar = sar + af * (ep - sar);
        if (up) { sar = Math.min(sar, b[i - 1].low, b[Math.max(0, i - 2)].low); if (b[i].low < sar) { up = false; sar = ep; ep = b[i].low; af = p.step; } else if (b[i].high > ep) { ep = b[i].high; af = Math.min(p.max, af + p.step); } }
        else { sar = Math.max(sar, b[i - 1].high, b[Math.max(0, i - 2)].high); if (b[i].high > sar) { up = true; sar = ep; ep = b[i].high; af = p.step; } else if (b[i].low < ep) { ep = b[i].low; af = Math.min(p.max, af + p.step); } }
        r.push({ time: b[i].time, value: sar });
      }
      return [r];
    } },
  ichimoku: { name: 'Ichimoku (Tenkan/Kijun)', overlay: true, params: { tenkan: 9, kijun: 26 }, colors: ['#29b6f6', '#ab47bc'],
    calc: (b, p) => {
      const mid = n => b.map((_, i) => { if (i < n - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - n + 1; j <= i; j++) { h = Math.max(h, b[j].high); l = Math.min(l, b[j].low); } return (h + l) / 2; });
      return [out(b, mid(p.tenkan)), out(b, mid(p.kijun))];
    } },
  // ---- separate panes ----
  volume: { name: 'Volume', overlay: false, params: { maLength: 20 }, colors: ['#5c6bc0', '#90a4ae'], kind: 'volume',
    calc: (b, p) => [b.map(x => ({ time: x.time, value: x.volume, color: x.close >= x.open ? 'rgba(38,166,154,.55)' : 'rgba(239,83,80,.55)' })), out(b, smaArr(b.map(x => x.volume), p.maLength))] },
  rsi: { name: 'RSI', overlay: false, params: { length: 14 }, colors: ['#b388ff'], levels: [70, 30],
    calc: (b, p) => [out(b, rsiArr(pick(b), p.length))] },
  macd: { name: 'MACD', overlay: false, params: { fast: 12, slow: 26, signal: 9 }, colors: ['#4fc3f7', '#ff8a65', '#888'], kind: 'macd',
    calc: (b, p) => {
      const c = pick(b), f = emaArr(c, p.fast), s = emaArr(c, p.slow);
      const m = c.map((_, i) => f[i] == null || s[i] == null ? null : f[i] - s[i]);
      const first = m.findIndex(x => x != null);
      const sigPart = emaArr(m.slice(first), p.signal); const sig = [...Array(first).fill(null), ...sigPart];
      const hist = m.map((x, i) => x == null || sig[i] == null ? null : x - sig[i]);
      return [out(b, m), out(b, sig), b.map((x, i) => hist[i] == null ? { time: x.time } : { time: x.time, value: hist[i], color: hist[i] >= 0 ? 'rgba(38,166,154,.7)' : 'rgba(239,83,80,.7)' })];
    } },
  stoch: { name: 'Stochastic', overlay: false, params: { k: 14, d: 3, smooth: 3 }, colors: ['#4fc3f7', '#ff8a65'], levels: [80, 20],
    calc: (b, p) => {
      const raw = b.map((_, i) => { if (i < p.k - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - p.k + 1; j <= i; j++) { h = Math.max(h, b[j].high); l = Math.min(l, b[j].low); } return h === l ? 50 : (b[i].close - l) / (h - l) * 100; });
      const k = smaNull(raw, p.smooth), d = smaNull(k, p.d);
      return [out(b, k), out(b, d)];
    } },
  atr: { name: 'ATR', overlay: false, params: { length: 14 }, colors: ['#ffb74d'], calc: (b, p) => [out(b, atrArr(b, p.length))] },
  adx: { name: 'ADX', overlay: false, params: { length: 14 }, colors: ['#fff176', '#26a69a', '#ef5350'], levels: [25],
    calc: (b, p) => {
      const n = p.length, pdm = [0], ndm = [0], tr = [b[0].high - b[0].low];
      for (let i = 1; i < b.length; i++) {
        const u = b[i].high - b[i - 1].high, d = b[i - 1].low - b[i].low;
        pdm.push(u > d && u > 0 ? u : 0); ndm.push(d > u && d > 0 ? d : 0);
        tr.push(Math.max(b[i].high - b[i].low, Math.abs(b[i].high - b[i - 1].close), Math.abs(b[i].low - b[i - 1].close)));
      }
      const atr = rmaArr(tr, n), pp = rmaArr(pdm, n), nn = rmaArr(ndm, n);
      const pdi = atr.map((a, i) => a ? 100 * pp[i] / a : null), ndi = atr.map((a, i) => a ? 100 * nn[i] / a : null);
      const dx = pdi.map((x, i) => x == null || x + ndi[i] === 0 ? null : 100 * Math.abs(x - ndi[i]) / (x + ndi[i]));
      const f = dx.findIndex(x => x != null); const adx = [...Array(Math.max(0, f)).fill(null), ...rmaArr(dx.slice(f), n)];
      return [out(b, adx), out(b, pdi), out(b, ndi)];
    } },
  cci: { name: 'CCI', overlay: false, params: { length: 20 }, colors: ['#4db6ac'], levels: [100, -100],
    calc: (b, p) => { const tp = pick(b, 'hlc3'), m = smaArr(tp, p.length); return [out(b, tp.map((x, i) => { if (m[i] == null) return null; let md = 0; for (let j = i - p.length + 1; j <= i; j++) md += Math.abs(tp[j] - m[i]); md /= p.length; return md ? (x - m[i]) / (0.015 * md) : 0; }))]; } },
  obv: { name: 'OBV', overlay: false, params: {}, colors: ['#81c784'],
    calc: (b) => { let o = 0; return [b.map((x, i) => { if (i) o += x.close > b[i - 1].close ? x.volume : x.close < b[i - 1].close ? -x.volume : 0; return { time: x.time, value: o }; })]; } },
  willr: { name: 'Williams %R', overlay: false, params: { length: 14 }, colors: ['#f06292'], levels: [-20, -80],
    calc: (b, p) => [out(b, b.map((_, i) => { if (i < p.length - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - p.length + 1; j <= i; j++) { h = Math.max(h, b[j].high); l = Math.min(l, b[j].low); } return h === l ? -50 : (h - b[i].close) / (h - l) * -100; }))] },
  mfi: { name: 'MFI', overlay: false, params: { length: 14 }, colors: ['#9ccc65'], levels: [80, 20],
    calc: (b, p) => {
      const tp = pick(b, 'hlc3');
      return [out(b, b.map((_, i) => { if (i < p.length) return null; let pos = 0, neg = 0; for (let j = i - p.length + 1; j <= i; j++) { const f = tp[j] * b[j].volume; if (tp[j] > tp[j - 1]) pos += f; else if (tp[j] < tp[j - 1]) neg += f; } return neg ? 100 - 100 / (1 + pos / neg) : 100; }))];
    } },
};

function smaNull(v, n) { return v.map((_, i) => { if (i < n - 1) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) { if (v[j] == null) return null; s += v[j]; } return s / n; }); }
export function atrArr(b, n) {
  const tr = b.map((x, i) => i ? Math.max(x.high - x.low, Math.abs(x.high - b[i - 1].close), Math.abs(x.low - b[i - 1].close)) : x.high - x.low);
  return rmaArr(tr, n);
}
export function rsiArr(v, n) {
  const g = [0], l = [0];
  for (let i = 1; i < v.length; i++) { const d = v[i] - v[i - 1]; g.push(Math.max(d, 0)); l.push(Math.max(-d, 0)); }
  const ag = rmaArr(g.slice(1), n), al = rmaArr(l.slice(1), n);
  return [null, ...ag.map((x, i) => x == null ? null : al[i] === 0 ? 100 : 100 - 100 / (1 + x / al[i]))];
}
