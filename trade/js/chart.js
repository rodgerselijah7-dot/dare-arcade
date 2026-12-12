// DARE Trade — chart pane: candles, indicators, drawings, order lines, replay.
import { INDICATORS } from './indicators.js';
import { tfSec, applyTrade } from './data.js';
import { icon } from './icons.js';

const LW = window.LightweightCharts;
const { createChart, CandlestickSeries, BarSeries, LineSeries, AreaSeries, HistogramSeries, BaselineSeries, createSeriesMarkers, CrosshairMode, LineStyle } = LW;

const uid = () => Math.random().toString(36).slice(2, 9);
// current accent color from the active theme (Settings → Display)
export const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--amber').trim() || '#8b7cf6';
const accentA = (a) => `rgba(${getComputedStyle(document.documentElement).getPropertyValue('--amber-rgb').trim() || '139,124,246'},${a})`;
const OLD_GOLD = '#f5b942';
export const fmtPrice = (p) => {
  if (p == null || !isFinite(p)) return '—';
  const a = Math.abs(p);
  const d = a >= 1000 ? 2 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
  return p.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
};
const precisionFor = (p) => { const a = Math.abs(p); return a >= 1 ? 2 : a >= 0.01 ? 4 : 6; };

export const DRAW_TOOLS = [
  { id: 'cursor', icon: icon('cursor'), name: 'Cursor (Esc)' },
  { id: 'trend', icon: icon('trend'), name: 'Trend line', pts: 2 },
  { id: 'ray', icon: icon('ray'), name: 'Ray', pts: 2 },
  { id: 'hline', icon: icon('hline'), name: 'Horizontal line', pts: 1 },
  { id: 'vline', icon: icon('vline'), name: 'Vertical line', pts: 1 },
  { id: 'rect', icon: icon('rect'), name: 'Rectangle', pts: 2 },
  { id: 'fib', icon: icon('fib'), name: 'Fib retracement', pts: 2 },
  { id: 'long', icon: icon('long'), name: 'Long position (risk/reward)', pts: 2 },
  { id: 'short', icon: icon('short'), name: 'Short position (risk/reward)', pts: 2 },
  { id: 'measure', icon: icon('measure'), name: 'Measure', pts: 2 },
  { id: 'text', icon: icon('text'), name: 'Text note', pts: 1 },
];
const FIBS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];

function heikinAshi(bars) {
  const out = []; let prev = null;
  for (const b of bars) {
    const close = (b.open + b.high + b.low + b.close) / 4;
    const open = prev ? (prev.open + prev.close) / 2 : (b.open + b.close) / 2;
    const h = { time: b.time, open, close, high: Math.max(b.high, open, close), low: Math.min(b.low, open, close), volume: b.volume };
    out.push(h); prev = h;
  }
  return out;
}

export class ChartPane {
  constructor(app, el, { symbol, tf, type = 'candles', indicators }) {
    this.app = app; this.el = el; this.symbol = symbol; this.tf = tf; this.type = type;
    this.bars = []; this.indicators = []; this.priceLines = []; this.dirty = true; this.pending = false;
    this.replay = null; this.selected = null; this.draft = null; this.dragging = null;
    el.classList.add('pane');
    el.innerHTML = `<div class="chart-host"></div><canvas class="overlay"></canvas>
      <div class="legend"><div class="lg-main"></div><div class="lg-inds"></div></div>
      <div class="pane-badge"></div><div class="draw-bar hidden"></div>`;
    this.host = el.querySelector('.chart-host');
    this.canvas = el.querySelector('.overlay');
    this.ctx = this.canvas.getContext('2d');
    this.legendMain = el.querySelector('.lg-main');
    this.legendInds = el.querySelector('.lg-inds');
    this.badge = el.querySelector('.pane-badge');
    this.drawBar = el.querySelector('.draw-bar');

    this.chart = createChart(this.host, this.chartOptions());
    this.makeMainSeries();
    this.markers = createSeriesMarkers(this.series, []);
    (indicators || [{ id: 'volume' }, { id: 'ema', params: { length: 9 } }, { id: 'ema', params: { length: 21 }, color: '#a1a1aa' }, { id: 'vwap' }]).forEach(i => this.addIndicator(i.id, i.params, i.color, false));

    this.chart.subscribeCrosshairMove(p => { this.crosshair = p; this.updateLegend(p); this.dirty = true; });
    this.chart.timeScale().subscribeVisibleLogicalRangeChange(() => { this.dirty = true; });
    this.chart.subscribeClick(p => this.onClick(p));
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    this.bindPointer();
    this.loop = () => { if (this.dead) return; if (this.dirty) { this.dirty = false; this.drawOverlay(); } this.raf = requestAnimationFrame(this.loop); };
    this.raf = requestAnimationFrame(this.loop);
    el.addEventListener('pointerdown', () => app.setActivePane(this), true);
    this.load();
  }

  chartOptions() {
    const dark = document.documentElement.dataset.theme !== 'light';
    const grid = dark ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    return {
      autoSize: true,
      layout: { background: { color: 'transparent' }, textColor: dark ? '#9a9ca5' : '#444', fontFamily: 'Inter, system-ui, sans-serif', attributionLogo: false },
      grid: { vertLines: { color: grid }, horzLines: { color: grid } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: dark ? '#26272c' : '#ddd', scaleMargins: { top: 0.08, bottom: 0.22 } },
      timeScale: { borderColor: dark ? '#26272c' : '#ddd', timeVisible: true, secondsVisible: false, rightOffset: 8 },
      localization: { priceFormatter: fmtPrice },
    };
  }
  applyTheme() { this.chart.applyOptions(this.chartOptions()); if (['line', 'area'].includes(this.type)) { this.makeMainSeries(); this.setMainData(); } this.refreshOverlays(); this.drawBar.dataset.for = ''; this.dirty = true; }

  makeMainSeries() {
    if (this.series) { this.markers?.detach?.(); this.chart.removeSeries(this.series); }
    const up = '#26a69a', down = '#ef5350';
    const t = this.type;
    if (t === 'candles' || t === 'ha' || t === 'hollow') this.series = this.chart.addSeries(CandlestickSeries, { upColor: t === 'hollow' ? 'rgba(0,0,0,0)' : up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down }, 0);
    else if (t === 'bars') this.series = this.chart.addSeries(BarSeries, { upColor: up, downColor: down }, 0);
    else if (t === 'line') this.series = this.chart.addSeries(LineSeries, { color: accent(), lineWidth: 2 }, 0);
    else if (t === 'area') this.series = this.chart.addSeries(AreaSeries, { lineColor: accent(), topColor: accentA(0.35), bottomColor: accentA(0), lineWidth: 2 }, 0);
    else if (t === 'baseline') this.series = this.chart.addSeries(BaselineSeries, { baseValue: { type: 'price', price: this.bars[0]?.close || 0 } }, 0);
    this.markers = createSeriesMarkers(this.series, []);
    this.priceLines = [];
  }
  setType(t) { this.type = t; this.makeMainSeries(); this.setMainData(); this.refreshOverlays(); this.app.save(); }

  transformed() {
    if (this.type === 'ha') return heikinAshi(this.bars);
    if (['line', 'area', 'baseline'].includes(this.type)) return this.bars.map(b => ({ time: b.time, value: b.close }));
    return this.bars;
  }
  setMainData() {
    const p = precisionFor(this.bars[this.bars.length - 1]?.close || 1);
    this.series.applyOptions({ priceFormat: { type: 'price', precision: p, minMove: 1 / 10 ** p } });
    if (this.type === 'baseline' && this.bars[0]) this.series.applyOptions({ baseValue: { type: 'price', price: this.bars[0].close } });
    this.series.setData(this.transformed());
  }

  async load() {
    const sym = this.symbol, tf = this.tf;
    this.loading = true; this.badge.textContent = 'Loading…'; this.badge.className = 'pane-badge show';
    const bars = await this.app.market.history(sym, tf);
    if (this.dead || sym !== this.symbol || tf !== this.tf || this.scenario) return;
    this.loading = false;
    this.bars = bars.map(b => ({ ...b }));
    this.allBars = null;
    this.setMainData();
    this.recalcIndicators();
    this.chart.timeScale().scrollToRealTime();
    const sim = this.app.market.isSimulated(sym);
    this.badge.textContent = sim ? 'DEMO DATA' : '';
    this.badge.className = 'pane-badge' + (sim ? ' show demo' : '');
    this.refreshOverlays(); this.updateLegend(); this.dirty = true;
    this.app.onPaneLoaded(this);
  }

  setSymbol(sym) { if (this.replay) this.app.stopReplay(); this.symbol = sym; this.selected = null; this.load(); this.app.syncSubscriptions(); this.app.save(); }
  setTimeframe(tf) { if (this.replay) this.app.stopReplay(); this.tf = tf; this.load(); this.app.save(); }

  // ---------- live data ----------
  onTrade(m) {
    if (this.dead || this.replay || this.loading || m.symbol !== this.symbol || !this.bars.length) return;
    applyTrade(this.bars, tfSec(this.tf), m.price, m.size, m.time);
    this.lastPrice = m.price;
    if (!this.pending) { this.pending = true; setTimeout(() => this.flush(), 200); }
  }
  flush() {
    this.pending = false;
    if (this.dead) return;
    if (!this.bars.length) return;
    const t = this.transformed();
    this.series.update(t[t.length - 1]);
    for (const ind of this.indicators) {
      if (ind.hidden) continue;
      const res = INDICATORS[ind.id].calc(this.bars, ind.params);
      res.forEach((arr, i) => { const pt = arr[arr.length - 1]; if (pt && ind.series[i]) { try { ind.series[i].update(pt); } catch {} } });
    }
    this.refreshPositionLine();
    if (!this.crosshair?.time) this.updateLegend();
    this.dirty = true;
  }

  // ---------- indicators ----------
  addIndicator(id, params, color, save = true) {
    const def = INDICATORS[id]; if (!def) return;
    const ind = { uid: uid(), id, params: { ...def.params, ...(params || {}) }, series: [], color, hidden: false };
    const colors = color ? [color, ...def.colors.slice(1)] : def.colors;
    let pane = 0;
    if (!def.overlay && def.kind !== 'volume') pane = this.chart.panes().length;
    if (def.kind === 'volume') {
      const s = this.chart.addSeries(HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }, 0);
      s.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      const ma = this.chart.addSeries(LineSeries, { priceScaleId: 'vol', color: colors[1], lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }, 0);
      ind.series = [s, ma];
    } else if (def.kind === 'macd') {
      const a = this.chart.addSeries(LineSeries, { color: colors[0], lineWidth: 1.5, priceLineVisible: false }, pane);
      const b = this.chart.addSeries(LineSeries, { color: colors[1], lineWidth: 1.5, priceLineVisible: false }, pane);
      const h = this.chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, pane);
      ind.series = [a, b, h];
    } else {
      ind.series = colors.map((c, i) => this.chart.addSeries(LineSeries, {
        color: c, lineWidth: def.overlay ? 1.5 : 1.5, priceLineVisible: false, lastValueVisible: !def.overlay || i === 0,
        crosshairMarkerVisible: false, ...(def.style === 'dots' ? { lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 1.5 } : {}),
        ...(id === 'bb' && i > 0 ? { lineStyle: LineStyle.Dotted } : {}),
      }, pane));
      if (def.levels) def.levels.forEach(l => ind.series[0].createPriceLine({ price: l, color: 'rgba(150,150,150,.4)', lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: false }));
    }
    if (!def.overlay && def.kind !== 'volume') { try { this.chart.panes()[pane]?.setStretchFactor(0.35); } catch {} }
    this.indicators.push(ind);
    if (this.bars.length) this.calcOne(ind);
    this.renderLegendInds();
    if (save) this.app.save();
    return ind;
  }
  removeIndicator(u) {
    const i = this.indicators.findIndex(x => x.uid === u); if (i < 0) return;
    this.indicators[i].series.forEach(s => this.chart.removeSeries(s));
    this.indicators.splice(i, 1); this.renderLegendInds(); this.app.save(); this.dirty = true;
  }
  updateIndicator(u, params) {
    const ind = this.indicators.find(x => x.uid === u); if (!ind) return;
    ind.params = { ...ind.params, ...params }; this.calcOne(ind); this.renderLegendInds(); this.app.save();
  }
  toggleIndicator(u) {
    const ind = this.indicators.find(x => x.uid === u); if (!ind) return;
    ind.hidden = !ind.hidden; ind.series.forEach(s => s.applyOptions({ visible: !ind.hidden })); this.renderLegendInds();
  }
  calcOne(ind) { INDICATORS[ind.id].calc(this.bars, ind.params).forEach((arr, i) => ind.series[i]?.setData(arr)); }
  recalcIndicators() { this.indicators.forEach(i => this.calcOne(i)); }

  renderLegendInds() {
    this.legendInds.innerHTML = this.indicators.map(ind => {
      const def = INDICATORS[ind.id];
      const p = Object.values(ind.params).join(', ');
      const c = ind.color || def.colors[0];
      return `<div class="lg-ind ${ind.hidden ? 'off' : ''}" data-u="${ind.uid}"><i style="background:${c}"></i><span>${def.name}${p ? ` (${p})` : ''}</span><em data-v></em>
        <button data-act="hide" title="Show/hide">${icon('eye', 12)}</button><button data-act="edit" title="Settings">${icon('sliders', 12)}</button><button data-act="del" title="Remove">${icon('x', 12)}</button></div>`;
    }).join('');
    this.legendInds.querySelectorAll('.lg-ind').forEach(r => r.onclick = (e) => { if (!e.target.closest('button')) this.app.ui.editIndicator(this, r.dataset.u); });
    this.legendInds.querySelectorAll('button').forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      const u = b.closest('.lg-ind').dataset.u;
      if (b.dataset.act === 'del') this.removeIndicator(u);
      if (b.dataset.act === 'hide') this.toggleIndicator(u);
      if (b.dataset.act === 'edit') this.app.ui.editIndicator(this, u);
    });
  }

  updateLegend(p) {
    const b = p?.time ? this.bars.find(x => x.time === p.time) : this.bars[this.bars.length - 1];
    if (!b) { this.legendMain.innerHTML = `<b>${this.symbol}</b> <span class="muted">${this.tf}</span>`; return; }
    const i = this.bars.indexOf(b), prev = this.bars[i - 1];
    const ch = prev ? b.close - prev.close : 0, pct = prev ? ch / prev.close * 100 : 0;
    const cls = ch >= 0 ? 'up' : 'down';
    this.legendMain.innerHTML = `<b class="lg-sym">${this.symbol}</b> <span class="muted">${this.tf}</span>
      <span class="ohlc">O <em class="${cls}">${fmtPrice(b.open)}</em> H <em class="${cls}">${fmtPrice(b.high)}</em> L <em class="${cls}">${fmtPrice(b.low)}</em> C <em class="${cls}">${fmtPrice(b.close)}</em>
      <em class="${cls}">${ch >= 0 ? '+' : ''}${fmtPrice(ch)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)</em></span>`;
    // indicator values
    const vals = this.legendInds.querySelectorAll('.lg-ind');
    this.indicators.forEach((ind, k) => {
      const em = vals[k]?.querySelector('[data-v]'); if (!em) return;
      const v = ind.series.map(s => { const d = p?.seriesData?.get(s) ?? s.data()[s.data().length - 1]; return d?.value; }).filter(x => x != null);
      em.textContent = ind.id === 'volume' ? (v[0] != null ? Math.round(v[0]).toLocaleString() : '') : v.map(x => fmtPrice(x)).join(' / ');
    });
  }

  // ---------- orders, positions, fills, alerts on chart ----------
  refreshOverlays() { this.refreshOrderLines(); this.refreshMarkers(); }

  refreshOrderLines() {
    this.priceLines.forEach(l => { try { this.series.removePriceLine(l.line); } catch {} });
    this.priceLines = [];
    const eng = this.app.engineFor(this);
    const add = (price, color, title, meta, style = LineStyle.Dashed) => {
      const line = this.series.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title });
      this.priceLines.push({ line, price, ...meta });
    };
    for (const o of eng.a.orders.filter(o => o.symbol === this.symbol)) {
      const px = o.type === 'limit' || (o.type === 'stop_limit' && o.triggered) ? o.limitPrice : o.stopPrice;
      if (px == null) continue;
      const lbl = { limit: 'LMT', stop: 'STP', stop_limit: 'STP LMT', trailing_stop: 'TRAIL' }[o.type] || o.type;
      const color = o.label === 'Take profit' ? '#26a69a' : o.label === 'Stop loss' ? '#ef5350' : o.side === 'buy' ? '#42a5f5' : '#ff7043';
      add(px, color, `${o.label ? o.label.toUpperCase() + ' ' : ''}${o.side.toUpperCase()} ${lbl} ${+o.qty.toFixed(6)}`, { kind: 'order', id: o.id, field: o.type === 'limit' || (o.type === 'stop_limit' && o.triggered) ? 'limitPrice' : 'stopPrice' });
    }
    if (!this.replay || this.app.replay?.pane === this) {
      for (const al of this.app.alerts.filter(a => a.symbol === this.symbol && a.active)) add(al.price, accent(), `ALERT ${al.cond === 'above' ? '≥' : al.cond === 'below' ? '≤' : '×'} ${al.note || ''}`.trim(), { kind: 'alert', id: al.id }, LineStyle.SparseDotted);
    }
    if (this.posLine) { try { this.series.removePriceLine(this.posLine); } catch {} }
    this.posLine = null;
    this.refreshPositionLine();
  }
  refreshPositionLine() {
    const eng = this.app.engineFor(this);
    const p = eng.a.positions[this.symbol];
    if (!p) { if (this.posLine) { try { this.series.removePriceLine(this.posLine); } catch {} this.posLine = null; } return; }
    const upnl = eng.unrealized(this.symbol);
    const title = `${p.qty > 0 ? 'LONG' : 'SHORT'} ${+Math.abs(p.qty).toFixed(6)}  ${upnl >= 0 ? '+' : ''}$${upnl.toFixed(2)}`;
    const color = upnl >= 0 ? '#26a69a' : '#ef5350';
    if (this.posLine) this.posLine.applyOptions({ price: p.avg, title, color });
    else this.posLine = this.series.createPriceLine({ price: p.avg, color, lineWidth: 2, lineStyle: LineStyle.Solid, axisLabelVisible: true, title });
  }
  refreshMarkers() {
    if (!this.bars.length) return this.markers.setMarkers([]);
    const eng = this.app.engineFor(this);
    const first = this.bars[0].time;
    const ms = [];
    for (const f of eng.a.fills) {
      if (f.symbol !== this.symbol) continue;
      const t = f.time / 1000; if (t < first) continue;
      const bt = this.barTimeAt(t); if (bt == null) continue;
      ms.push({ time: bt, position: f.side === 'buy' ? 'belowBar' : 'aboveBar', color: f.side === 'buy' ? '#42a5f5' : '#ff7043', shape: f.side === 'buy' ? 'arrowUp' : 'arrowDown', text: `${f.side === 'buy' ? 'B' : 'S'} ${+f.qty.toFixed(4)} @ ${fmtPrice(f.price)}` });
    }
    ms.sort((a, b) => a.time - b.time);
    if (ms.length > 200) ms.splice(0, ms.length - 200);
    this.markers.setMarkers(ms);
  }
  barTimeAt(t) {
    const b = this.bars; let lo = 0, hi = b.length - 1, r = null;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (b[m].time <= t) { r = b[m].time; lo = m + 1; } else hi = m - 1; }
    return r;
  }

  // ---------- coordinate helpers ----------
  t2l(t) {
    const b = this.bars, n = b.length, sec = tfSec(this.tf);
    if (!n) return 0;
    if (t <= b[0].time) return (t - b[0].time) / sec;
    if (t >= b[n - 1].time) return n - 1 + (t - b[n - 1].time) / sec;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m].time <= t) lo = m; else hi = m; }
    return lo + (t - b[lo].time) / (b[hi].time - b[lo].time);
  }
  l2t(l) {
    const b = this.bars, n = b.length, sec = tfSec(this.tf);
    if (!n) return 0;
    if (l <= 0) return b[0].time + l * sec;
    if (l >= n - 1) return b[n - 1].time + (l - n + 1) * sec;
    const i = Math.floor(l), f = l - i; return b[i].time + f * (b[i + 1].time - b[i].time);
  }
  x(t) { return this.chart.timeScale().logicalToCoordinate(this.t2l(t)); }
  y(p) { return this.series.priceToCoordinate(p); }
  pt(x, y) { const l = this.chart.timeScale().coordinateToLogical(x); const p = this.series.coordinateToPrice(y); return l == null || p == null ? null : { t: this.l2t(l), p }; }
  paneRect() {
    const w = this.host.clientWidth - (this.chart.priceScale('right').width() || 0);
    const h = this.chart.panes()[0]?.getHeight() || this.host.clientHeight;
    return { w, h };
  }

  // ---------- drawings ----------
  get drawings() { return this.app.drawingsFor(this.symbol); }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.el.clientWidth, h = this.el.clientHeight;
    this.canvas.width = w * dpr; this.canvas.height = h * dpr;
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dirty = true;
  }

  drawOverlay() {
    const ctx = this.ctx, { w, h } = this.paneRect();
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.bars.length) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    const list = [...this.drawings]; if (this.draft) list.push(this.draft);
    for (const d of list) this.renderDrawing(ctx, d, w, h, d === this.selected || d === this.draft);
    ctx.restore();
    this.positionDrawBar();
  }

  renderDrawing(ctx, d, w, h, sel) {
    const P = d.pts.map(p => ({ x: this.x(p.t), y: this.y(p.p) }));
    if (P.some(p => p.x == null || p.y == null)) { if (d.type !== 'hline' && d.type !== 'vline') return; }
    const color = !d.color || d.color === OLD_GOLD ? accent() : d.color; // undefined / legacy gold follow the theme
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = sel ? 2 : 1.5; ctx.setLineDash([]);
    ctx.font = '11px Inter, system-ui, sans-serif';
    const light = document.documentElement.dataset.theme === 'light';
    const label = (txt, x, y, bg = light ? 'rgba(255,255,255,.92)' : 'rgba(15,15,18,.85)', fg = color, align = 'left') => {
      const m = ctx.measureText(txt).width + 8;
      const lx = align === 'right' ? x - m : align === 'center' ? x - m / 2 : x;
      ctx.fillStyle = bg; ctx.fillRect(lx, y - 9, m, 16); ctx.fillStyle = fg; ctx.fillText(txt, lx + 4, y + 3);
    };
    const line = (a, b) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const [a, b] = P;
    switch (d.type) {
      case 'trend': if (b) line(a, b); break;
      case 'ray': if (b) { const dx = b.x - a.x, dy = b.y - a.y, k = dx ? (w * 2) / Math.abs(dx) : 0; line(a, dx ? { x: a.x + dx * k, y: a.y + dy * k } : b); } break;
      case 'hline': { const y = this.y(d.pts[0].p); if (y == null) return; line({ x: 0, y }, { x: w, y }); label(fmtPrice(d.pts[0].p), w - 2, y, undefined, color, 'right'); break; }
      case 'vline': { const x = this.x(d.pts[0].t); if (x == null) return; line({ x, y: 0 }, { x, y: h }); break; }
      case 'rect': if (b) { ctx.globalAlpha = 0.12; ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.globalAlpha = 1; ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); } break;
      case 'fib': if (b) {
        const p1 = d.pts[0].p, p2 = d.pts[1].p, x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x) + 60;
        const cols = ['#9e9e9e', '#ef5350', '#ff9800', '#4caf50', '#26a69a', '#29b6f6', '#9e9e9e', '#ab47bc'];
        FIBS.forEach((f, i) => {
          const pr = p2 + (p1 - p2) * f, y = this.y(pr); if (y == null) return;
          ctx.strokeStyle = cols[i]; line({ x: x1, y }, { x: x2, y });
          ctx.fillStyle = cols[i]; ctx.fillText(`${f} (${fmtPrice(pr)})`, x1 + 3, y - 3);
        });
        ctx.strokeStyle = color; ctx.setLineDash([4, 4]); line(a, b); ctx.setLineDash([]);
      } break;
      case 'measure': if (b) {
        const dp = d.pts[1].p - d.pts[0].p, pct = dp / d.pts[0].p * 100, bars = Math.round(this.t2l(d.pts[1].t) - this.t2l(d.pts[0].t));
        const up = dp >= 0; ctx.fillStyle = up ? 'rgba(38,166,154,.15)' : 'rgba(239,83,80,.15)';
        ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.strokeStyle = up ? '#26a69a' : '#ef5350'; line(a, b);
        label(`${dp >= 0 ? '+' : ''}${fmtPrice(dp)} (${pct.toFixed(2)}%)  ${bars} bars`, (a.x + b.x) / 2, Math.min(a.y, b.y) - 12, up ? '#26a69a' : '#ef5350', '#fff', 'center');
      } break;
      case 'long': case 'short': if (b) {
        const entry = d.pts[0].p, tgt = d.pts[1].p, stop = d.pts[2]?.p ?? entry - (tgt - entry) / 2;
        const xe = a.x, xr = b.x, ye = a.y, yt = this.y(tgt), ys = this.y(stop);
        ctx.fillStyle = 'rgba(38,166,154,.18)'; ctx.fillRect(xe, ye, xr - xe, yt - ye);
        ctx.fillStyle = 'rgba(239,83,80,.18)'; ctx.fillRect(xe, ye, xr - xe, ys - ye);
        ctx.strokeStyle = '#ddd'; line({ x: xe, y: ye }, { x: xr, y: ye });
        const rr = Math.abs(tgt - entry) / Math.abs(entry - stop || 1);
        const qty = this.app.ui?.riskQty?.(entry, stop) || 0;
        label(`Target ${fmtPrice(tgt)} (${((tgt - entry) / entry * 100).toFixed(2)}%)${qty ? `  +$${(Math.abs(tgt - entry) * qty).toFixed(0)}` : ''}`, xe + 2, yt + (yt < ye ? -10 : 10), '#26a69a', '#fff');
        label(`Stop ${fmtPrice(stop)} (${((stop - entry) / entry * 100).toFixed(2)}%)${qty ? `  -$${(Math.abs(entry - stop) * qty).toFixed(0)}` : ''}`, xe + 2, ys + (ys < ye ? -10 : 10), '#ef5350', '#fff');
        label(`R:R ${rr.toFixed(2)}${qty ? `  Qty ${+qty.toFixed(4)}` : ''}`, xe + 2, ye, light ? 'rgba(255,255,255,.95)' : 'rgba(15,15,18,.9)', light ? '#111' : '#fff');
      } break;
      case 'text': ctx.font = '13px Inter, system-ui, sans-serif'; label(d.text || '', a.x, a.y, accentA(0.15), color); break;
    }
    if (sel) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      this.handles(d).forEach(hp => { if (hp.x == null || hp.y == null) return; ctx.beginPath(); ctx.arc(hp.x, hp.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    }
  }

  handles(d) {
    if (d.type === 'hline') return [{ x: 40, y: this.y(d.pts[0].p), i: 0 }];
    if (d.type === 'vline') return [{ x: this.x(d.pts[0].t), y: 40, i: 0 }];
    const hs = d.pts.map((p, i) => ({ x: this.x(p.t), y: this.y(p.p), i }));
    if ((d.type === 'long' || d.type === 'short') && d.pts[1]) {
      if (!d.pts[2]) d.pts[2] = { t: d.pts[1].t, p: d.pts[0].p - (d.pts[1].p - d.pts[0].p) / 2 };
      hs[1].x = this.x(d.pts[0].t); // target handle sits on entry column
      hs[2] = { x: this.x(d.pts[0].t), y: this.y(d.pts[2].p), i: 2 };
      hs.push({ x: this.x(d.pts[1].t), y: this.y(d.pts[0].p), i: 3 }); // width handle
    }
    return hs;
  }

  hit(x, y) {
    const near = (a, b, p) => {
      const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
      return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    };
    const p = { x, y };
    for (const d of [...this.drawings].reverse()) {
      for (const h of this.handles(d)) if (h.x != null && Math.hypot(h.x - x, h.y - y) < 9) return { d, handle: h.i };
      const P = d.pts.map(q => ({ x: this.x(q.t), y: this.y(q.p) }));
      let hitBody = false;
      if (d.type === 'hline') hitBody = Math.abs(this.y(d.pts[0].p) - y) < 5;
      else if (d.type === 'vline') hitBody = Math.abs(this.x(d.pts[0].t) - x) < 5;
      else if (d.type === 'text') hitBody = P[0].x != null && x >= P[0].x && x <= P[0].x + 140 && Math.abs(y - P[0].y) < 10;
      else if (P.length >= 2 && P[0].x != null && P[1].x != null) {
        if (['rect', 'measure', 'long', 'short', 'fib'].includes(d.type)) {
          const ys = d.type === 'long' || d.type === 'short' ? [P[0].y, P[1].y, this.y(d.pts[2]?.p ?? d.pts[0].p)] : [P[0].y, P[1].y];
          hitBody = x >= Math.min(P[0].x, P[1].x) - 3 && x <= Math.max(P[0].x, P[1].x) + 3 && y >= Math.min(...ys) - 3 && y <= Math.max(...ys) + 3;
        } else hitBody = near(P[0], d.type === 'ray' ? { x: P[0].x + (P[1].x - P[0].x) * 50, y: P[0].y + (P[1].y - P[0].y) * 50 } : P[1], p) < 6;
      }
      if (hitBody) return { d, handle: null };
    }
    return null;
  }

  hitLine(y) {
    for (const l of this.priceLines) { const ly = this.y(l.price); if (ly != null && Math.abs(ly - y) < 6) return l; }
    return null;
  }

  bindPointer() {
    const el = this.el;
    let swallow = false, longPress = null, start = null;
    const local = e => { const r = this.host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const inPane = ({ x, y }) => { const { w, h } = this.paneRect(); return x >= 0 && x <= w && y >= 0 && y <= h; };

    const down = (e) => {
      if (e.button === 2) return;
      const p = local(e); start = { ...p, t: Date.now() };
      const tool = this.app.tool;
      if (!inPane(p)) return;
      // replay start-point picking
      if (this.replayPick) { e.stopPropagation(); swallow = true; const l = this.chart.timeScale().coordinateToLogical(p.x); this.replayPick = false; this.app.startReplayAt(this, Math.round(l)); return; }
      if (tool !== 'cursor') {
        e.stopPropagation(); swallow = true;
        const q = this.pt(p.x, p.y); if (!q) return;
        const def = DRAW_TOOLS.find(t => t.id === tool);
        if (!this.draft) {
          this.draft = { id: uid(), type: tool, pts: [q], color: tool === 'long' || tool === 'short' ? null : this.app.drawColor };
          if (tool === 'text') { const dft = this.draft; this.app.ui.ask('Note text', { input: true }).then(txt => { if (this.draft !== dft) return; if (txt) { dft.text = txt; this.commitDraft(); } else { this.draft = null; this.dirty = true; } }); }
          else if (def.pts === 1) this.commitDraft();
          else { this.draft.pts.push({ ...q }); this.dragging = { d: this.draft, handle: 1, creating: true }; }
        }
        this.dirty = true; return;
      }
      // existing drawing?
      const h = this.hit(p.x, p.y);
      if (h) {
        e.stopPropagation(); swallow = true;
        this.selected = h.d; this.dragging = { ...h, origin: this.pt(p.x, p.y), orig: JSON.parse(JSON.stringify(h.d.pts)) };
        this.dirty = true; return;
      }
      // order / alert line?
      const l = this.hitLine(p.y);
      if (l && p.x > 0) {
        e.stopPropagation(); swallow = true;
        this.dragging = { line: l }; this.el.classList.add('dragging-line'); return;
      }
      if (this.selected) { this.selected = null; this.dirty = true; }
      if (e.pointerType === 'touch') longPress = setTimeout(() => { longPress = null; this.openMenu(e.clientX, e.clientY, p); }, 550);
    };
    const move = (e) => {
      const p = local(e);
      if (longPress && start && Math.hypot(p.x - start.x, p.y - start.y) > 8) { clearTimeout(longPress); longPress = null; }
      if (!this.dragging) {
        if (this.app.tool === 'cursor' && inPane(p)) {
          const over = this.hit(p.x, p.y) ? 'move' : this.hitLine(p.y) ? 'ns-resize' : '';
          this.host.style.cursor = over;
        }
        if (this.draft) this.dirty = true;
        return;
      }
      e.preventDefault();
      const q = this.pt(p.x, p.y); if (!q) return;
      const dg = this.dragging;
      if (dg.line) { dg.line.line.applyOptions({ price: q.p }); dg.line.newPrice = q.p; return; }
      const d = dg.d;
      if (dg.creating) { d.pts[1] = q; }
      else if (dg.handle != null) {
        if (dg.handle === 3) d.pts[1].t = q.t;
        else if ((d.type === 'long' || d.type === 'short') && dg.handle >= 1) d.pts[dg.handle].p = q.p;
        else d.pts[dg.handle] = d.type === 'hline' ? { t: d.pts[0].t, p: q.p } : q;
      } else {
        const dt = q.t - dg.origin.t, dp = q.p - dg.origin.p;
        d.pts = dg.orig.map(o => ({ t: o.t + dt, p: o.p + dp }));
      }
      this.dirty = true;
    };
    const up = () => {
      if (longPress) { clearTimeout(longPress); longPress = null; }
      const dg = this.dragging; this.dragging = null; swallow = false;
      if (!dg) return;
      if (dg.line) {
        this.el.classList.remove('dragging-line');
        if (dg.line.newPrice != null) this.app.moveLine(dg.line, dg.line.newPrice);
        return;
      }
      if (dg.creating) {
        const d = dg.d, a = d.pts[0], b = d.pts[1];
        const tiny = Math.abs(this.x(a.t) - this.x(b.t)) < 4 && Math.abs(this.y(a.p) - this.y(b.p)) < 4;
        if (tiny) return; // wait for second click (click-click style)
        this.commitDraft(); return;
      }
      this.app.saveDrawings();
    };
    // click-click creation (second click finishes)
    el.addEventListener('pointerup', (e) => {
      if (this.draft && !this.dragging && this.draft.pts.length === 2 && Date.now() - (start?.t || 0) < 400) {
        const p = local(e); const q = this.pt(p.x, p.y); if (q) { this.draft.pts[1] = q; this.commitDraft(); }
      }
    });
    el.addEventListener('pointerdown', down, true);
    for (const ev of ['mousedown', 'touchstart']) el.addEventListener(ev, (e) => { if (swallow) e.stopPropagation(); }, true);
    this._onMove = (e) => {
      if (this.dead) return;
      if (this.draft && !this.dragging) { const p = local(e); const q = this.pt(p.x, p.y); if (q && this.draft.pts.length > 1) { this.draft.pts[1] = q; this.dirty = true; } }
      move(e);
    };
    this._onUp = () => { if (!this.dead) up(); };
    window.addEventListener('pointermove', this._onMove, { passive: false });
    window.addEventListener('pointerup', this._onUp);
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); const p = local(e); if (inPane(p)) this.openMenu(e.clientX, e.clientY, p); });
    el.addEventListener('dblclick', (e) => {
      const p = local(e); const h = this.hit(p.x, p.y);
      if (h && (h.d.type === 'long' || h.d.type === 'short')) this.sendPositionTool(h.d);
      if (h && h.d.type === 'text') this.app.ui.ask('Edit note', { input: true, value: h.d.text }).then(t => { if (t != null) { h.d.text = t; this.app.saveDrawings(); this.dirty = true; } });
    });
  }

  commitDraft() {
    const d = this.draft; this.draft = null; this.dragging = null;
    if (d.type === 'long' || d.type === 'short') {
      const e = d.pts[0].p; let t = d.pts[1].p;
      if (d.type === 'long' && t <= e) t = e + Math.abs(e - t || e * 0.01);
      if (d.type === 'short' && t >= e) t = e - Math.abs(e - t || e * 0.01);
      d.pts[1].p = t; d.pts[2] = { t: d.pts[1].t, p: e - (t - e) / 2 };
      if (d.pts[1].t <= d.pts[0].t) d.pts[1].t = this.l2t(this.t2l(d.pts[0].t) + 20);
    }
    this.app.drawingsFor(this.symbol).push(d);
    this.selected = d;
    if (!this.app.stickyTool) this.app.setTool('cursor');
    this.app.saveDrawings(); this.dirty = true;
  }

  positionDrawBar() {
    const d = this.selected;
    if (!d || !this.drawings.includes(d)) { this.drawBar.classList.add('hidden'); return; }
    const hs = this.handles(d).filter(h => h.x != null && h.y != null);
    if (!hs.length) { this.drawBar.classList.add('hidden'); return; }
    const x = Math.min(...hs.map(h => h.x)), y = Math.min(...hs.map(h => h.y));
    const { w } = this.paneRect();
    if (this.drawBar.dataset.for !== d.id) {
      this.drawBar.dataset.for = d.id;
      const pos = d.type === 'long' || d.type === 'short';
      this.drawBar.innerHTML = `${pos ? `<button data-a="send">${icon('ticket', 13)} Ticket</button>` : ''}
        ${['', '#4fc3f7', '#26a69a', '#ef5350', '#e0e0e0'].map(c => `<button class="sw" data-c="${c}" title="${c ? '' : 'Theme accent'}" style="background:${c || accent()}"></button>`).join('')}
        <button data-a="del" title="Delete (Del)">${icon('trash', 14)}</button>`;
      this.drawBar.querySelectorAll('button').forEach(b => b.onclick = (e) => {
        e.stopPropagation();
        if (b.dataset.c !== undefined) { d.color = b.dataset.c || null; this.app.saveDrawings(); this.dirty = true; }
        if (b.dataset.a === 'del') this.deleteSelected();
        if (b.dataset.a === 'send') this.sendPositionTool(d);
      });
    }
    this.drawBar.style.left = Math.max(4, Math.min(w - 220, x)) + 'px';
    this.drawBar.style.top = Math.max(4, y - 44) + 'px';
    this.drawBar.classList.remove('hidden');
  }

  deleteSelected() {
    if (!this.selected) return;
    const list = this.drawings; const i = list.indexOf(this.selected);
    if (i >= 0) list.splice(i, 1);
    this.selected = null; this.app.saveDrawings(); this.dirty = true;
  }

  sendPositionTool(d) {
    const entry = d.pts[0].p, tp = d.pts[1].p, sl = d.pts[2]?.p ?? entry - (tp - entry) / 2;
    this.app.ui.loadBracket({ symbol: this.symbol, side: d.type === 'long' ? 'buy' : 'sell', entry, tp, sl });
  }

  openMenu(cx, cy, p) {
    const q = this.pt(p.x, p.y); if (!q) return;
    const last = this.bars[this.bars.length - 1]?.close;
    const price = +q.p.toFixed(precisionFor(q.p));
    const above = price > last;
    this.app.ui.menu(cx, cy, [
      { label: `Buy ${above ? 'stop' : 'limit'} @ ${fmtPrice(price)}`, cls: 'buy', fn: () => this.app.ui.quickOrder(this.symbol, 'buy', above ? 'stop' : 'limit', price) },
      { label: `Sell ${above ? 'limit' : 'stop'} @ ${fmtPrice(price)}`, cls: 'sell', fn: () => this.app.ui.quickOrder(this.symbol, 'sell', above ? 'limit' : 'stop', price) },
      { label: `Set ticket price ${fmtPrice(price)}`, fn: () => this.app.ui.setTicketPrice(price) },
      { sep: true },
      { label: `Alert @ ${fmtPrice(price)}`, fn: () => this.app.addAlert({ symbol: this.symbol, price, cond: above ? 'above' : 'below' }) },
      { label: 'Horizontal line here', fn: () => { this.app.drawingsFor(this.symbol).push({ id: uid(), type: 'hline', pts: [q], color: this.app.drawColor }); this.app.saveDrawings(); this.dirty = true; } },
      { sep: true },
      { label: 'Reset chart view', fn: () => { this.chart.timeScale().resetTimeScale(); this.chart.priceScale('right').applyOptions({ autoScale: true }); } },
      { label: 'Clear drawings on ' + this.symbol, fn: async () => { if (await this.app.ui.ask('Remove all drawings on ' + this.symbol + '?', { danger: true })) { this.app.drawingsFor(this.symbol).length = 0; this.app.saveDrawings(); this.dirty = true; } } },
    ]);
  }

  onClick(p) { /* handled by pointer logic */ }

  // ---------- replay ----------
  enterReplay(idx) {
    const all = this.bars.map(b => ({ ...b }));
    idx = Math.max(30, Math.min(all.length - 2, idx));
    this.replay = { all, idx, playing: false, speed: 1 };
    this.bars = all.slice(0, idx + 1);
    this.setMainData(); this.recalcIndicators(); this.refreshOverlays();
    this.chart.timeScale().scrollToRealTime();
    this.badge.textContent = 'REPLAY'; this.badge.className = 'pane-badge show replay';
    this.dirty = true;
  }
  replayStep() {
    const r = this.replay; if (!r) return null;
    if (r.idx >= r.all.length - 1) { r.playing = false; return null; }
    r.idx++;
    const bar = { ...r.all[r.idx] };
    this.bars.push(bar);
    const t = this.transformed(); this.series.update(t[t.length - 1]);
    for (const ind of this.indicators) INDICATORS[ind.id].calc(this.bars, ind.params).forEach((arr, i) => { const pt = arr[arr.length - 1]; if (pt) ind.series[i]?.update(pt); });
    this.updateLegend(); this.dirty = true;
    return bar;
  }
  exitReplay() {
    if (!this.replay) return;
    this.replay = null;
    if (this.scenario) {
      const s = this.scenario; this.scenario = null;
      this.symbol = s.prev.symbol; this.tf = s.prev.tf;
      this.chart.applyOptions({ timeScale: { visible: true } });
      this.el.classList.remove('blind');
    }
    this.load();
  }
  loadScenario(bars, tf, label, { blind, reveal } = {}) {
    const prev = this.scenario?.prev || { symbol: this.symbol, tf: this.tf };
    this.scenario = { bars, tf, label, blind, reveal, prev };
    this.symbol = label; this.tf = tf; this.selected = null;
    this.bars = bars.map(b => ({ ...b }));
    this.setMainData(); this.recalcIndicators();
    this.chart.applyOptions({ timeScale: { visible: !blind } });
    this.el.classList.toggle('blind', !!blind);
  }

  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect();
    window.removeEventListener('pointermove', this._onMove); window.removeEventListener('pointerup', this._onUp);
    this.chart.remove(); this.el.innerHTML = '';
  }
}
