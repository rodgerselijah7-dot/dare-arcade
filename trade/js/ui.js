// DARE Trade — interface: ticket, watchlist, DOM, tape, portfolio, journal, analytics, modals.
import { stats, sizePosition, DEFAULT_SETTINGS } from './engine.js';
import { TIMEFRAMES, isCrypto } from './data.js';
import { INDICATORS } from './indicators.js';
import { DRAW_TOOLS, fmtPrice } from './chart.js';
import { SETUPS as PLAYBOOK } from './learn.js';
import { icon } from './icons.js';
import { session, CHALLENGES } from './rules.js';
import { dayKey } from './engine.js';
export const ACCENTS = [['violet', 'Violet', '#8b7cf6', 'Default · stands apart from P&L colors'], ['platinum', 'Platinum', '#e6e4df', 'Minimal carbon & silver'], ['cyan', 'Ice cyan', '#5fd4e8', 'Clean, techy'], ['cobalt', 'Cobalt', '#5b7cff', 'Bold blue'], ['gold', 'Classic gold', '#f5b942', 'The original DARE look']];
const T = (id, label) => `<span class="term" data-term="${id}">${label}</span>`;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n, sign = false) => {
  if (n == null || !isFinite(n)) return '—';
  const s = Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '-' : sign ? '+' : '') + '$' + s;
};
const pct = (n) => (n >= 0 ? '+' : '') + (isFinite(n) ? n.toFixed(2) : '0.00') + '%';
const cls = (n) => n > 0 ? 'up' : n < 0 ? 'down' : '';
const qtyFmt = (q) => +(+q).toFixed(6);
const ago = (t) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const dur = (ms) => { const m = ms / 60000; return m < 1 ? `${Math.round(ms / 1000)}s` : m < 60 ? `${m.toFixed(0)}m` : m < 1440 ? `${(m / 60).toFixed(1)}h` : `${(m / 1440).toFixed(1)}d`; };

const SETUPS = ['Breakout', 'Pullback', 'Reversal', 'VWAP', 'Gap & Go', 'Range', 'Trend follow', 'Scalp', 'News', 'Other'];
const MOODS = ['Calm', 'Confident', 'Focused', 'FOMO', 'Fearful', 'Revenge', 'Bored', 'Impatient'];

export class UI {
  constructor(app) {
    this.app = app;
    const u = app.state.ui || {};
    this.t = { side: 'buy', type: 'market', qty: 1, limit: '', stop: '', trail: '', trailUnit: '$', tif: 'gtc', bracket: false, tp: '', sl: '', riskPct: 1, ...(u.ticket || {}), limit: '', stop: '', tp: '', sl: '' };
    this.tape = []; this.ref = {}; this.perfSrc = 'main';
    this.btab = ['positions', 'orders', 'history', 'journal', 'perf'].includes(u.btab) ? u.btab : 'positions';
    this.stab = u.stab || 'watch'; this.wsort = u.wsort || 'custom';
    this.activity = []; this.unread = 0;
    this.audio = null;
  }

  // ================= mount =================
  // remembers where you left off: tabs, ticket defaults, watchlist sort
  saveUI() {
    const { side, type, qty, trailUnit, tif, bracket, riskPct, trail } = this.t;
    this.app.state.ui = { ...(this.app.state.ui || {}), btab: this.btab, stab: this.stab, wsort: this.wsort, ticket: { side, type, qty, trailUnit, tif, bracket, riskPct, trail } };
    clearTimeout(this._su); this._su = setTimeout(() => this.app.save(), 400);
  }

  mount() {
    $$('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
    this.renderTop(); this.renderTools(); this.renderTicket();
    $('#cmdBtn').onclick = () => this.palette();
    const br = $('#top .brand'); if (br) { br.style.cursor = 'pointer'; br.title = 'Home'; br.onclick = () => this.app.home.show(); }
    $('#homeBtn').onclick = () => this.app.home.show();
    $('#viewBtn').onclick = (e) => { e.stopPropagation(); const w = $('#viewWrap'), r = $('#viewBtn').getBoundingClientRect(), pop = $('#viewPop'); pop.style.top = `${r.bottom + 6}px`; pop.style.left = `${Math.min(r.left, innerWidth - 210)}px`; w.classList.toggle('open'); };
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#viewWrap')) $('#viewWrap')?.classList.remove('open'); });
    $('#inboxBtn').onclick = () => this.inbox();
    $('#drawToggle').onclick = () => { document.body.classList.toggle('show-tools'); $('#drawToggle').classList.toggle('on', document.body.classList.contains('show-tools')); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); };
    $('#cmd').addEventListener('pointerdown', (e) => { if (e.target.id === 'cmd') this.closePalette(); });
    $$('#sideTabs button').forEach(b => b.onclick = () => this.setSideTab(b.dataset.tab));
    $$('#btabs button').forEach(b => b.onclick = () => { this.btab = b.dataset.tab; this.renderBottom(); this.saveUI(); });
    $$('#mnav button').forEach(b => b.onclick = () => this.setView(b.dataset.view));
    $('#qbBuy').onclick = () => this.quickMarket('buy');
    $('#qbSell').onclick = () => this.quickMarket('sell');
    $('#qbFlat').onclick = () => this.app.activeEngine.flatten(this.app.activePane.symbol);
    $('#qbQty').oninput = (e) => { this.t.qty = +e.target.value; const q = $('#tQty'); if (q) q.value = e.target.value; };
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu')) this.closeMenu(); });
    $('#modal').addEventListener('pointerdown', (e) => { if (e.target.id === 'modal') this.closeModal(); });
    setInterval(() => this.pollBook(), 1500);
    setInterval(() => this.refreshAccount(), 1000);
    this.setView('chart');
    this.setSideTab(this.stab);
    this.renderStatus(this.app.market.status);
  }

  setView(v) {
    if (v !== 'academy' && document.body.classList.contains('academy-open')) { $('#academy').classList.remove('open'); document.body.classList.remove('academy-open'); }
    document.body.dataset.view = v;
    $$('#mnav button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    if (v === 'trade' && innerWidth < 900) this.setSideTab(this.app.mode?.beginner ? 'watch' : 'book');
    if (v === 'watch' && innerWidth < 900) this.setSideTab('watch');
    if (v === 'more') this.settings();
    if (v === 'academy') this.app.academy.open();
    if (v !== 'more' && v !== 'academy') this.app.home?.track({ view: v });
    setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
  }
  setSideTab(t) {
    this.stab = t; this.saveUI();
    $$('#sideTabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    $$('#side .spanel').forEach(p => p.classList.toggle('on', p.id === t));
    if (t === 'watch') this.renderWatch(); if (t === 'book') this.pollBook(true); if (t === 'tape') this.renderTape();
  }

  // ================= top bar =================
  renderTop() {
    const p = this.app.activePane;
    const st = p ? this.statusFor(p.symbol) : { k: 'unknown', t: '' };
    $('#symBtn').innerHTML = `<i class="sdot st-${st.k}" title="${st.t}"></i><b>${esc(p?.symbol || '—')}</b><span class="caret">▾</span>`;
    $('#symBtn').title = `${st.t} · click or type any letter to change symbol`;
    $('#symBtn').onclick = () => this.palette('', 'symbols');
    $('#tfs').innerHTML = TIMEFRAMES.map(t => `<button data-tf="${t.id}" class="${p?.tf === t.id ? 'on' : ''}">${t.id}</button>`).join('');
    $$('#tfs button').forEach(b => b.onclick = () => { this.app.activePane.setTimeframe(b.dataset.tf); this.renderTop(); });
    $('#tfSel').innerHTML = TIMEFRAMES.map(t => `<option value="${t.id}" ${p?.tf === t.id ? 'selected' : ''}>${t.id}</option>`).join('');
    $('#tfSel').onchange = (e) => { this.app.activePane.setTimeframe(e.target.value); this.renderTop(); };
    const types = [['candles', 'Candles'], ['hollow', 'Hollow candles'], ['ha', 'Heikin Ashi'], ['bars', 'OHLC bars'], ['line', 'Line'], ['area', 'Area'], ['baseline', 'Baseline']];
    $('#typeSel').innerHTML = types.map(([v, n]) => `<option value="${v}" ${p?.type === v ? 'selected' : ''}>${n}</option>`).join('');
    $('#typeSel').onchange = (e) => this.app.activePane.setType(e.target.value);
    $('#indBtn').onclick = () => this.indicatorPicker();
    $$('#layoutBtns button').forEach(b => { b.classList.toggle('on', +b.dataset.l === this.app.state.layout); b.onclick = () => { this.app.setLayout(+b.dataset.l); this.renderTop(); }; });
    $('#replayBtn').onclick = () => this.app.beginReplayPick();
    $('#settingsBtn').onclick = () => this.settings();
    $('#acadBtn').onclick = () => this.app.academy.open('home');
    $('#sessBtn').onclick = () => this.app.academy.open('session');
    $('#acct').onclick = () => { this.btab = 'perf'; this.renderBottom(); if (innerWidth < 900) this.setView('portfolio'); };
  }

  renderTools() {
    const el = $('#tools');
    el.innerHTML = DRAW_TOOLS.map(t => `<button data-t="${t.id}" title="${t.name}" class="${this.app.tool === t.id ? 'on' : ''}">${t.icon}</button>`).join('')
      + `<span class="sep"></span><button data-x="sticky" title="Keep tool selected after drawing" class="${this.app.stickyTool ? 'on' : ''}">${icon('pin')}</button>
         <button data-x="clear" title="Clear drawings on this symbol">${icon('eraser')}</button>`;
    $$('button[data-t]', el).forEach(b => b.onclick = () => this.app.setTool(this.app.tool === b.dataset.t ? 'cursor' : b.dataset.t));
    $('[data-x=sticky]', el).onclick = () => { this.app.state.prefs.stickyTool = !this.app.state.prefs.stickyTool; this.renderTools(); this.app.save(); };
    $('[data-x=clear]', el).onclick = async () => { const s = this.app.activePane.symbol; if (await this.ask(`Clear all drawings on ${s}?`, { danger: true })) { this.app.drawingsFor(s).length = 0; this.app.saveDrawings(); this.app.panes.forEach(p => p.dirty = true); } };
  }

  statusFor(sym) {
    if (this.app.replay?.pane?.symbol === sym) return { k: 'demo', t: 'Replay data' };
    if (this.app.market.isSimulated(sym)) return { k: 'demo', t: 'Demo prices (simulated)' };
    const v = this.app.market.status[isCrypto(sym) ? 'coinbase' : 'alpaca'];
    return { k: v === 'live' ? 'live' : v === 'unknown' ? 'unknown' : 'offline', t: v === 'live' ? `Live data · ${isCrypto(sym) ? 'Coinbase' : 'Alpaca'}` : v === 'unknown' ? 'Connecting…' : 'Data offline' };
  }
  renderStatus() { if (this.app.activePane) this.renderTop(); }

  onActivePane(p) {
    if (!p) return;
    this.renderTop();
    this.tape = [];
    this.renderTicket(); this.renderTape(); this.pollBook(true); this.renderWatch();
  }

  // ================= account summary =================
  refreshAccountSoon() { clearTimeout(this._ra); this._ra = setTimeout(() => { this.refreshAccount(); this.renderBottom(); this.updateTicketCalc(); }, 60); }
  refreshAccount() {
    const e = this.app.activeEngine, eq = e.equity(), day = this.app.replay ? eq - e.a.settings.startingBalance : e.dayPnL(), open = e.totalUnrealized();
    const html = `${this.app.replay ? '<span class="tag replay">REPLAY</span>' : `<span class="acct-name">${esc(e.a.name)}</span>`}
      <div><small>Equity</small><b>${money(eq)}</b></div>
      <div><small>${this.app.replay ? 'Replay P&L' : 'Day P&L'}</small><b class="${cls(day)}">${money(day, true)}</b></div>
      <div class="hide-sm hide-lg"><small>Open P&L</small><b class="${cls(open)}">${money(open, true)}</b></div>
      <div class="hide-sm hide-lg"><small>Buying power</small><b>${money(e.buyingPower())}</b></div>`;
    if (html !== this._acctHtml) {
      this._acctHtml = html;
      $('#acct').innerHTML = html;
      const mob = html.replace(/ class="hide-sm hide-lg"/g, '');
      $$('.acctm').forEach(m => m.innerHTML = mob);
    }
    if (this.btab === 'positions') this.renderPositionsLive();
    this.renderRules();
  }
  challengeResult(a, passed) {
    const c = a.challenge, def = CHALLENGES[c.type];
    this.sound(passed ? 1320 : 220, 0.3);
    this.modal(passed ? 'Challenge passed' : 'Challenge failed', `<div class="reveal"><h3>${esc(def.name)}</h3>
      ${passed ? `<p>You hit the objective without breaking a rule. That’s the discipline evaluations test for.</p>` : `<p class="down">${esc(c.reason)}</p><p>That’s exactly how a real evaluation ends. Positions were closed. Review the trades that led here in your journal, then try again.</p>`}
      <p class="muted">Days traded: ${c.tradingDays || 0} · Peak equity ${money(c.peak)}</p></div>
      <button class="btn primary" id="crOk">${passed ? 'Celebrate, then start the next one' : 'Review my trades'}</button>`, (b) => { $('#crOk', b).onclick = () => { this.closeModal(); if (!passed) { this.btab = 'journal'; this.renderBottom(); } else this.app.academy.open('challenges'); }; });
  }

  // ================= watchlist =================
  async loadWatchStats() {
    for (const s of this.app.watchlist) {
      if (this.ref[s] != null) continue;
      this.ref[s] = 0;
      const st = await this.app.market.stats(s);
      if (st?.open) this.ref[s] = st.open;
      if (st?.last && !this.app.lastPx[s]) this.app.lastPx[s] = st.last;
    }
    this.renderWatch();
  }
  renderWatch() {
    const el = $('#watch'); if (!el) return;
    const sym = this.app.activePane?.symbol;
    const chg = s => { const px = this.app.lastPx[s], r = this.ref[s]; return px && r ? (px - r) / r * 100 : -Infinity; };
    const list = this.wsort === 'change' ? [...this.app.watchlist].sort((a, b) => chg(b) - chg(a)) : this.wsort === 'az' ? [...this.app.watchlist].sort() : this.app.watchlist;
    el.innerHTML = `<div class="watch-head"><button id="wAdd" class="btn sm">${icon('search', 13)} Add symbol</button>
      <select id="wSort" class="sel sm" title="Sort"><option value="custom" ${this.wsort === 'custom' ? 'selected' : ''}>My order</option><option value="change" ${this.wsort === 'change' ? 'selected' : ''}>Top movers</option><option value="az" ${this.wsort === 'az' ? 'selected' : ''}>A–Z</option></select></div>
      <div class="wrows">${list.map(s => {
        const px = this.app.lastPx[s], r = this.ref[s], ch = px && r ? (px - r) / r * 100 : null;
        const pos = this.app.engine.a.positions[s];
        return `<div class="wrow ${s === sym ? 'on' : ''}" data-s="${s}"><span class="ws">${s}${pos ? `<i class="pdot ${pos.qty > 0 ? 'up' : 'down'}" title="Open position"></i>` : ''}<small>${isCrypto(s) ? 'Crypto' : 'Stock'}${this.app.market.isSimulated(s) ? ' · demo' : ''}</small></span>
          <span class="wp" data-p>${px ? fmtPrice(px) : '—'}</span><span class="wc ${cls(ch)}" data-c>${ch == null ? '' : pct(ch)}</span><button class="wx" data-x title="Remove">${icon('x', 14)}</button></div>`;
      }).join('')}</div>`;
    $('#wSort').onchange = (e) => { this.wsort = e.target.value; this.saveUI(); this.renderWatch(); };
    $('#wAdd').onclick = () => this.symbolSearch('', s => { if (!this.app.watchlist.includes(s)) { this.app.watchlist.push(s); this.app.syncSubscriptions(); this.app.save(); this.renderWatch(); } });
    $$('.wrow', el).forEach(r => {
      r.onclick = (e) => {
        const s = r.dataset.s;
        if (e.target.closest('[data-x]')) { this.app.state.watchlist = this.app.watchlist.filter(x => x !== s); this.app.syncSubscriptions(); this.app.save(); this.renderWatch(); return; }
        this.app.activePane.setSymbol(s); this.onActivePane(this.app.activePane);
        if (innerWidth < 900) this.setView('chart');
      };
    });
  }
  flashWatch(m) {
    const r = $(`#watch .wrow[data-s="${CSS.escape(m.symbol)}"]`); if (!r) return;
    if (m.open24) this.ref[m.symbol] = m.open24;
    const p = $('[data-p]', r), c = $('[data-c]', r), prev = parseFloat(p.dataset.v);
    p.textContent = fmtPrice(m.price); p.dataset.v = m.price;
    const ref = this.ref[m.symbol]; if (ref) { const ch = (m.price - ref) / ref * 100; c.textContent = pct(ch); c.className = 'wc ' + cls(ch); }
    if (!isNaN(prev) && prev !== m.price) { r.classList.remove('fu', 'fd'); void r.offsetWidth; r.classList.add(m.price > prev ? 'fu' : 'fd'); }
  }

  // ================= ticks =================
  onTick(m) {
    if (this.stab === 'watch' || innerWidth >= 900) this.flashWatch(m);
    const sym = this.app.activePane?.symbol;
    if (m.symbol === sym && !this.app.replay) {
      if (m.size > 0) { this.tape.unshift(m); if (this.tape.length > 100) this.tape.length = 100; this.tapeDirty = true; }
      this.quote = m;
      if (!this._tq) this._tq = setTimeout(() => { this._tq = null; if (this.tapeDirty) this.renderTape(); this.renderQuote(); this.updateTicketCalc(); }, 250);
    }
  }
  renderTape() {
    this.tapeDirty = false;
    const el = $('#tape'); if (!el) return;
    const sizes = this.tape.map(t => t.size).sort((a, b) => a - b);
    const big = sizes[Math.floor(sizes.length * 0.9)] || Infinity;
    el.innerHTML = `<div class="tape-head"><span>Time</span><span>Price</span><span>Size</span></div>` + (this.app.replay ? '<div class="empty">Time & sales is paused during replay</div>' :
      this.tape.length ? this.tape.map((t, i) => {
        const side = t.side || (i < this.tape.length - 1 ? (t.price >= this.tape[i + 1].price ? 'buy' : 'sell') : 'buy');
        // Coinbase reports maker side; taker side is the opposite
        const taker = t.taker ? (t.side || side) : isCrypto(t.symbol) && t.side ? (t.side === 'buy' ? 'sell' : 'buy') : side;
        return `<div class="trow ${taker === 'buy' ? 'up' : 'down'} ${t.size >= big && this.tape.length > 10 ? 'big' : ''}"><span>${new Date(t.time * 1000).toLocaleTimeString()}</span><span>${fmtPrice(t.price)}</span><span>${qtyFmt(t.size)}</span></div>`;
      }).join('') : '<div class="empty">Waiting for trades…</div>');
  }
  renderQuote() {
    const m = this.quote, el = $('#tQuote'); if (!el || !m) return;
    const sp = m.ask && m.bid ? m.ask - m.bid : null;
    el.innerHTML = `<span class="bid">Bid <b>${fmtPrice(m.bid)}</b></span><span class="last">${fmtPrice(m.price)}</span><span class="ask">Ask <b>${fmtPrice(m.ask)}</b></span>${sp != null ? `<small>spread ${fmtPrice(sp)}</small>` : ''}`;
  }

  // ================= order book (DOM) =================
  async pollBook(force) {
    const el = $('#book'); if (!el) return;
    const visible = this.stab === 'book' && (innerWidth >= 900 || ['trade', 'watch'].includes(document.body.dataset.view));
    if (!visible && !force) return;
    const sym = this.app.activePane?.symbol; if (!sym) return;
    if (this.app.replay) { el.innerHTML = '<div class="empty">Order book is paused during replay</div>'; return; }
    const b = await this.app.market.book(sym);
    if (sym !== this.app.activePane?.symbol) return;
    if (b) this.app.engine.books[sym] = { ...b, t: Date.now() };
    if (!b) {
      const q = this.quote;
      el.innerHTML = `<div class="empty">Level 2 depth isn't included with the free stock data feed.<br>${q ? `Top of book — Bid <b class="up">${fmtPrice(q.bid)}</b> · Ask <b class="down">${fmtPrice(q.ask)}</b>` : ''}</div>`;
      return;
    }
    const asks = b.asks.slice(0, 12).reverse(), bids = b.bids.slice(0, 12);
    const max = Math.max(...[...asks, ...bids].map(r => r[1]), 1e-9);
    let cum = 0; const askCum = b.asks.slice(0, 12).map(r => (cum += r[1])).reverse(); cum = 0;
    const bidCum = bids.map(r => (cum += r[1]));
    const tot = (askCum[0] || 0) + (bidCum[bidCum.length - 1] || 0);
    const imb = tot ? (bidCum[bidCum.length - 1] || 0) / tot * 100 : 50;
    const pos = this.app.engine.a.positions[sym];
    const ords = this.app.engine.a.orders.filter(o => o.symbol === sym);
    const mark = (price, step) => ords.filter(o => Math.abs((o.limitPrice ?? o.stopPrice) - price) <= step / 2).map(o => `<i class="om ${o.side}">${o.side === 'buy' ? 'B' : 'S'}${qtyFmt(o.qty)}</i>`).join('');
    const step = Math.abs((b.asks[1]?.[0] ?? b.asks[0][0]) - b.asks[0][0]) || b.asks[0][0] * 0.0001;
    const row = (r, side, c) => `<div class="brow ${side}" data-p="${r[0]}"><span class="bbar" style="width:${(r[1] / max * 100).toFixed(1)}%"></span><span class="bp">${fmtPrice(r[0])}${pos && Math.abs(pos.avg - r[0]) <= step / 2 ? ' ◆' : ''}</span><span class="bs">${qtyFmt(r[1])}</span><span class="bc">${qtyFmt(c)}</span>${mark(r[0], step)}</div>`;
    const spread = b.asks[0][0] - b.bids[0][0];
    el.innerHTML = `<div class="book-head"><span>${T('level-2', 'Price ⓘ')}</span><span>Size</span><span>Total</span></div>
      ${asks.map((r, i) => row(r, 'ask', askCum[i])).join('')}
      <div class="bspread">${T('spread', 'Spread')} ${fmtPrice(spread)} (${(spread / b.asks[0][0] * 10000).toFixed(1)} bps)</div>
      ${bids.map((r, i) => row(r, 'bid', bidCum[i])).join('')}
      <div class="imb"><span style="width:${imb}%"></span></div><div class="imb-l"><span class="up">Bids ${imb.toFixed(0)}%</span><span class="down">Asks ${(100 - imb).toFixed(0)}%</span></div>
      <div class="hint">Tap a price to load it into the ticket</div>`;
    $$('.brow', el).forEach(r => r.onclick = () => this.setTicketPrice(+r.dataset.p));
  }

  // ================= ticket =================
  renderTicket() {
    const el = $('#ticket'); if (!el) return;
    const t = this.t, sym = this.app.activePane?.symbol || '';
    const unit = isCrypto(sym) ? sym.split('-')[0] : 'shares';
    const beg = this.app.mode?.beginner;
    if (beg && !['market', 'limit'].includes(t.type)) t.type = 'market';
    if (t.bracket && !t.sl && !t.tp) this.prefillBracket();
    el.innerHTML = `
      <div class="tk-head"><b>${esc(sym)}</b>${this.app.replay ? '<span class="tag replay">REPLAY</span>' : ''}<div id="tQuote" class="tquote"></div><div id="tRules" class="trules"></div></div>
      <div class="sidebtns"><button data-side="buy" class="${t.side === 'buy' ? 'on' : ''}">Buy</button><button data-side="sell" class="${t.side === 'sell' ? 'on' : ''}">${beg ? 'Sell' : 'Sell / Short'}</button></div>
      <div class="tk-grid">
        <label class="${beg ? 'full' : ''}">${T('market-order', beg ? 'How to buy/sell ⓘ' : 'Order type ⓘ')}<select id="tType">${(beg ? [['market', 'Market (right now)'], ['limit', 'Limit (at my price)']] : [['market', 'Market'], ['limit', 'Limit'], ['stop', 'Stop'], ['stop_limit', 'Stop limit'], ['trailing_stop', 'Trailing stop']]).map(([v, n]) => `<option value="${v}" ${t.type === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        ${beg ? '' : `<label>${T('time-in-force', 'Time in force ⓘ')}<select id="tTif">${[['gtc', 'GTC'], ['day', 'Day'], ['ioc', 'IOC']].map(([v, n]) => `<option value="${v}" ${t.tif === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}
        <label class="full">Quantity <small>(${unit})</small><div class="qtyrow"><button data-q="-">−</button><input id="tQty" type="number" inputmode="decimal" min="0" step="any" value="${t.qty}"><button data-q="+">＋</button></div></label>
        <div class="full quick"><small>${T('buying-power', 'Use buying power')}</small>${(beg ? [10, 25, 50] : [10, 25, 50, 100]).map(p => `<button data-bp="${p}">${p === 100 ? 'Max' : p + '%'}</button>`).join('')}</div>
        <label data-f="limit">Limit price<input id="tLimit" type="number" inputmode="decimal" step="any" value="${t.limit}"></label>
        <label data-f="stop">Stop price<input id="tStop" type="number" inputmode="decimal" step="any" value="${t.stop}"></label>
        <label data-f="trail" class="full">Trail by<div class="qtyrow"><input id="tTrail" type="number" inputmode="decimal" step="any" value="${t.trail}"><select id="tTrailU"><option ${t.trailUnit === '$' ? 'selected' : ''}>$</option><option ${t.trailUnit === '%' ? 'selected' : ''}>%</option></select></div></label>
      </div>
      <label class="chk"><input type="checkbox" id="tBracket" ${t.bracket ? 'checked' : ''}> ${beg ? 'Protect this trade (stop loss + profit target)' : 'Bracket (take profit + stop loss)'} ${T('bracket-order', 'ⓘ')}</label>
      <div class="tk-grid bracket ${t.bracket ? '' : 'hidden'}">
        <label>Take profit<input id="tTp" type="number" inputmode="decimal" step="any" value="${t.tp}"></label>
        <label>Stop loss<input id="tSl" type="number" inputmode="decimal" step="any" value="${t.sl}"></label>
        <div class="full risk"><label>${T('position-sizing', beg ? 'Risk per trade (% of account) ⓘ' : 'Risk % of equity ⓘ')}<input id="tRisk" type="number" step="0.1" min="0" value="${t.riskPct}"></label><button id="tSize" class="btn sm">Size it</button><span id="tRR" class="muted"></span></div>
      </div>
      <div id="tCalc" class="tcalc"></div>
      <button id="tSubmit" class="submit ${t.side}">—</button>
      <div id="tActs"></div>`;
    $$('.sidebtns button', el).forEach(b => b.onclick = () => { t.side = b.dataset.side; this.renderTicket(); });
    this.saveUI();
    const bind = (id, k, num = true) => { const i = $(id, el); i.oninput = () => { t[k] = num ? (i.value === '' ? '' : +i.value) : i.value; this.updateTicketCalc(); if (k === 'qty' || k === 'riskPct') this.saveUI(); if (k === 'qty') { const q = $('#qbQty'); if (q) q.value = i.value; } }; };
    bind('#tQty', 'qty'); bind('#tLimit', 'limit'); bind('#tStop', 'stop'); bind('#tTrail', 'trail'); bind('#tTp', 'tp'); bind('#tSl', 'sl'); bind('#tRisk', 'riskPct');
    $('#tType', el).onchange = (e) => { t.type = e.target.value; this.prefillPrices(); this.renderTicket(); };
    const tif = $('#tTif', el); if (tif) tif.onchange = (e) => t.tif = e.target.value;
    $('#tTrailU', el).onchange = (e) => t.trailUnit = e.target.value;
    $('#tBracket', el).onchange = (e) => { t.bracket = e.target.checked; if (t.bracket) this.prefillBracket(); this.renderTicket(); };
    $$('[data-q]', el).forEach(b => b.onclick = () => { const step = isCrypto(sym) ? (this.last(sym) > 1000 ? 0.01 : this.last(sym) > 1 ? 1 : 100) : 1; t.qty = Math.max(0, +((+t.qty || 0) + (b.dataset.q === '+' ? step : -step)).toFixed(6)); this.renderTicket(); });
    $$('[data-bp]', el).forEach(b => b.onclick = () => { const px = this.entryPrice(); if (!px) return; const bp = this.app.activeEngine.buyingPower() * +b.dataset.bp / 100; t.qty = isCrypto(sym) ? +(bp / px).toFixed(px > 100 ? 5 : 2) : Math.floor(bp / px); this.renderTicket(); });
    $('#tSize', el).onclick = () => this.sizeFromRisk();
    $('#tSubmit', el).onclick = () => this.submit();
    this.renderTicketActions();
    const show = { limit: ['limit', 'stop_limit'], stop: ['stop', 'stop_limit'], trail: ['trailing_stop'] };
    $$('[data-f]', el).forEach(l => l.classList.toggle('hidden', !show[l.dataset.f].includes(t.type)));
    $('#qbQty').value = t.qty;
    this.renderQuote(); this.updateTicketCalc(); this.renderRules();
  }
  // Close / reverse / cancel only appear when there is something to close or cancel
  renderTicketActions() {
    const el = $('#tActs'); if (!el) return;
    const sym = this.app.activePane?.symbol || '', e = this.app.activeEngine, ea = e?.a || {}, beg = this.app.mode?.beginner;
    const hasPos = !!(ea.positions?.[sym] && Math.abs(ea.positions[sym].qty) > 1e-12), hasOrd = (ea.orders || []).some(o => o.symbol === sym);
    const html = hasPos || hasOrd ? `<div class="tk-actions">${hasPos ? `<button data-a="flat">Close position</button>${beg ? '' : '<button data-a="rev">Reverse</button>'}` : ''}${hasOrd ? `<button data-a="cancel">Cancel ${beg ? 'my' : 'all'} orders</button>` : ''}</div>` : '';
    if (el.innerHTML === html) return;
    el.innerHTML = html;
    $$('[data-a]', el).forEach(b => b.onclick = () => { const a = b.dataset.a; a === 'flat' ? e.flatten(sym) : a === 'rev' ? e.reverse(sym) : e.cancelAll(sym); });
  }
  renderRules() {
    const el = $('#tRules'); if (!el) return;
    const sym = this.app.activePane?.symbol, e = this.app.activeEngine, a = e.a, R = this.app.rules, tags = [];
    if (this.app.replay) { el.innerHTML = '<span class="rtag">Replay practice account</span>'; return; }
    const ses = session(sym); const live = !this.app.market.isSimulated(sym);
    tags.push(`<span class="rtag s-${ses.state.replace('/', '')}">${T('market-hours', ses.state === '24/7' ? '24/7' : ses.label)}${!isCrypto(sym) && !live ? ' · demo (hours not enforced)' : ''}</span>`);
    if (this.app.mode?.beginner) { el.innerHTML = tags.join(''); return; }
    tags.push(`<span class="rtag">${T(a.settings.accountType === 'cash' ? 'cash-account' : 'margin-account', a.settings.accountType === 'cash' ? 'Cash acct' : `Margin ${a.settings.leverage}×`)}</span>`);
    if (!isCrypto(sym) && a.settings.accountType === 'margin' && this.app.state.prefs.pdtRule && e.equity() < 25000) tags.push(`<span class="rtag ${R.dayTradesUsed(a) >= 3 ? 'warn' : ''}">${T('pdt', `Day trades ${Math.max(0, 3 - R.dayTradesUsed(a))}/3 left`)}</span>`);
    if (a.settings.accountType === 'cash' && e.unsettledCash() > 0) tags.push(`<span class="rtag">${T('settlement', `${money(e.unsettledCash())} unsettled`)}</span>`);
    const pos = a.positions[sym];
    if (!isCrypto(sym) && a.settings.accountType === 'margin' && (this.t.side === 'sell' || pos?.qty < 0)) tags.push(`<span class="rtag ${e.borrowRate(sym) > 5 ? 'warn' : ''}">${T('short-selling', `Borrow ${e.borrowRate(sym)}%/yr${e.borrowRate(sym) > 5 ? ' · hard to borrow' : ''}`)}</span>`);
    if (a.settings.accountType === 'margin' && Object.keys(a.positions).length) { const m = e.maintenance(), q = e.equity(); if (m > 0) tags.push(`<span class="rtag ${q < m * 1.25 ? 'warn' : ''}">${T('margin-call', `Margin ${(q / m * 100).toFixed(0)}% of maint.`)}</span>`); }
    if (!isCrypto(sym) && R.ssr(sym)) tags.push(`<span class="rtag warn">${T('ssr', 'SSR active')}</span>`);
    if (R.halted(sym)) tags.push(`<span class="rtag warn">${T('halt', 'HALTED')}</span>`);
    if (a.discipline?.cooldownUntil > Date.now()) tags.push(`<span class="rtag warn">${T('tilt', `Cooldown ${Math.ceil((a.discipline.cooldownUntil - Date.now()) / 60000)}m`)}</span>`);
    if (a.challenge) tags.push(`<span class="rtag ${a.challenge.status === 'failed' ? 'warn' : ''}">Challenge: ${esc(CHALLENGES[a.challenge.type].name.split(' · ')[0])} · ${a.challenge.status}</span>`);
    el.innerHTML = tags.join('');
  }
  last(sym) { return this.app.activeEngine.prices[sym] || this.app.lastPx[sym] || this.app.activePane?.bars?.at(-1)?.close || 0; }
  entryPrice() { const t = this.t, sym = this.app.activePane?.symbol; return t.type === 'limit' || t.type === 'stop_limit' ? +t.limit || this.last(sym) : t.type === 'stop' ? +t.stop || this.last(sym) : this.last(sym); }
  round(p) { const d = p >= 1 ? 2 : p >= 0.01 ? 4 : 6; return +p.toFixed(d); }
  prefillPrices() {
    const px = this.last(this.app.activePane?.symbol); if (!px) return;
    const t = this.t, dir = t.side === 'buy' ? 1 : -1;
    if (t.type === 'limit' && !t.limit) t.limit = this.round(px * (1 - dir * 0.002));
    if (t.type === 'stop' && !t.stop) t.stop = this.round(px * (1 + dir * 0.002));
    if (t.type === 'stop_limit') { if (!t.stop) t.stop = this.round(px * (1 + dir * 0.002)); if (!t.limit) t.limit = this.round(+t.stop * (1 + dir * 0.001)); }
    if (t.type === 'trailing_stop' && !t.trail) { t.trail = 1; t.trailUnit = '%'; }
  }
  prefillBracket() {
    const e = this.entryPrice(); if (!e) return;
    const dir = this.t.side === 'buy' ? 1 : -1;
    if (!this.t.sl) this.t.sl = this.round(e * (1 - dir * 0.005));
    if (!this.t.tp) this.t.tp = this.round(e * (1 + dir * 0.01));
  }
  riskQty(entry, stop) {
    const eq = this.app.activeEngine.equity();
    const q = sizePosition({ equity: eq, riskPct: this.t.riskPct || 1, entry, stop });
    return isCrypto(this.app.activePane?.symbol || '') ? q : Math.floor(q);
  }
  sizeFromRisk() {
    const entry = this.entryPrice(), stop = +this.t.sl || +this.t.stop;
    if (!entry || !stop) return this.toast('Set a stop loss first, then size from risk', 'warn');
    const q = this.riskQty(entry, stop);
    if (!(q > 0)) return this.toast('Stop is too close to entry to size', 'warn');
    this.t.qty = +q.toFixed(6); this.renderTicket();
  }
  updateTicketCalc() {
    const el = $('#tCalc'); if (!el) return;
    const t = this.t, sym = this.app.activePane?.symbol, e = this.app.activeEngine;
    const px = this.entryPrice(), notional = px * (+t.qty || 0);
    const fee = e.commission(+t.qty || 0, px);
    let rr = '';
    if (t.bracket && t.tp && t.sl && px) {
      const risk = Math.abs(px - t.sl), rew = Math.abs(t.tp - px);
      rr = `${T('risk-reward', 'R:R')} <b>${(rew / (risk || 1)).toFixed(2)}</b> · risk <b class="down">${money(risk * t.qty)}</b> · reward <b class="up">${money(rew * t.qty)}</b>`;
      const rrEl = $('#tRR'); if (rrEl) rrEl.innerHTML = `${((risk * t.qty) / e.equity() * 100).toFixed(2)}% of equity at risk`;
    }
    el.innerHTML = `<div><span>Est. ${t.side === 'buy' ? 'cost' : 'proceeds'}</span><b>${money(notional)}</b></div><div><span>Commission</span><b>${money(fee)}</b></div><div><span>${T('buying-power', 'Buying power')}</span><b>${money(e.buyingPower())}</b></div>${rr ? `<div class="full">${rr}</div>` : ''}`;
    const lbl = { market: 'Market', limit: 'Limit', stop: 'Stop', stop_limit: 'Stop limit', trailing_stop: 'Trailing stop' }[t.type];
    const pos = e.a.positions[sym]?.qty || 0;
    const verb = t.side === 'buy' ? (pos < 0 ? 'Buy to cover' : 'Buy') : (pos > 0 ? 'Sell' : 'Sell short');
    $('#tSubmit').textContent = `${verb} ${qtyFmt(t.qty || 0)} ${sym} · ${lbl}`;
    $('#tSubmit').className = `submit ${t.side}`;
  }
  setTicketPrice(p) {
    const t = this.t, px = this.last(this.app.activePane?.symbol);
    if (t.type === 'market') t.type = (t.side === 'buy') === (p < px) ? 'limit' : 'stop';
    if (t.type === 'stop') t.stop = p; else t.limit = p;
    this.renderTicket();
    if (innerWidth < 900) this.setView('trade');
    this.toast(`Ticket price set to ${fmtPrice(p)}`, 'info', 1500);
  }
  loadBracket({ symbol, side, entry, tp, sl }) {
    if (this.app.activePane.symbol !== symbol) this.app.activePane.setSymbol(symbol);
    const px = this.last(symbol);
    Object.assign(this.t, { side, bracket: true, tp: this.round(tp), sl: this.round(sl) });
    const near = Math.abs(entry - px) / px < 0.0005;
    if (near) this.t.type = 'market';
    else { this.t.type = (side === 'buy') === (entry < px) ? 'limit' : 'stop'; if (this.t.type === 'limit') this.t.limit = this.round(entry); else this.t.stop = this.round(entry); }
    const q = this.riskQty(entry, sl); if (q > 0) this.t.qty = +q.toFixed(6);
    this.renderTicket();
    if (innerWidth < 900) this.setView('trade');
    this.toast('Position tool loaded into ticket — review and submit', 'info');
  }
  buildOrder() {
    const t = this.t, sym = this.app.activePane.symbol;
    const o = { symbol: sym, side: t.side, qty: +t.qty, type: t.type, tif: t.tif };
    if (t.type === 'limit' || t.type === 'stop_limit') o.limitPrice = +t.limit;
    if (t.type === 'stop' || t.type === 'stop_limit') o.stopPrice = +t.stop;
    if (t.type === 'trailing_stop') { if (t.trailUnit === '%') o.trailPercent = +t.trail; else o.trailAmount = +t.trail; }
    if (t.bracket) {
      const e = this.entryPrice(), buy = t.side === 'buy';
      if (t.tp && (buy ? +t.tp <= e : +t.tp >= e)) { this.toast('Take profit must be on the profit side of entry', 'warn'); return null; }
      if (t.sl && (buy ? +t.sl >= e : +t.sl <= e)) { this.toast('Stop loss must be on the loss side of entry', 'warn'); return null; }
      o.takeProfit = +t.tp || null; o.stopLoss = +t.sl || null;
      if (o.stopLoss) { const eq = this.app.activeEngine.equity(); o.plan = { stop: o.stopLoss, target: o.takeProfit, riskPct: Math.abs(e - o.stopLoss) * o.qty / eq * 100, source: 'bracket' }; }
    }
    return o;
  }
  isOpening(o) {
    const e = this.app.activeEngine, pos = e.a.positions[o.symbol]?.qty || 0, signed = o.side === 'buy' ? o.qty : -o.qty;
    return !(pos !== 0 && Math.sign(signed) !== Math.sign(pos) && Math.abs(signed) <= Math.abs(pos));
  }
  // Routes every new entry through the pre-trade checklist when it's on. Returns the order to send, or null.
  async gate(o) {
    const mode = this.app.state.prefs.checklistMode || 'every';
    if (mode === 'off' || !this.isOpening(o)) return o;
    const sess = (this.app.activeEngine.a.sessions ||= {})[dayKey(Date.now())] ||= {};
    if (mode === 'first' && sess.checklistDone) return o;
    const plan = await this.checklist(o);
    if (plan === null) return null;
    if (plan) {
      sess.checklistDone = true; this.lastPlan = { setup: plan.setup, mood: plan.mood };
      o.plan = { ...(o.plan || {}), ...plan };
      if (plan.stop && !o.stopLoss && o.type !== 'trailing_stop') { o.stopLoss = plan.stop; if (plan.target) o.takeProfit = plan.target; }
    }
    return o;
  }
  checklist(o) {
    return new Promise(resolve => {
      const e = this.app.activeEngine, eq = e.equity(), max = e.a.settings.maxRiskPct || 2;
      const entry = o.limitPrice || o.stopPrice || this.last(o.symbol), buy = o.side === 'buy';
      const planSetups = e.a.sessions?.[dayKey(Date.now())]?.plan?.setups || [];
      const names = [...new Set([...planSetups, ...PLAYBOOK.map(s => s.name), 'Other'])];
      const stop0 = o.stopLoss || o.plan?.stop || '', tgt0 = o.takeProfit || o.plan?.target || '';
      let done = false; const finish = (v) => { if (done) return; done = true; this._onModalClose = null; this.closeModal(); resolve(v); };
      this.modal(`Pre-trade checklist · ${o.side === 'buy' ? 'Buy' : 'Sell'} ${qtyFmt(o.qty)} ${esc(o.symbol)}`, `
        <p class="muted">If you can’t fill this out, you don’t have a trade yet. ${T('trading-plan', 'Why this matters')}</p>
        <div class="form"><label>Setup<select id="cS">${names.map(n => `<option ${this.lastPlan?.setup === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <label>Mindset right now<select id="cM">${MOODS.map(m => `<option ${this.lastPlan?.mood === m ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <label class="full">Thesis — why here, why now?<input id="cT" placeholder="Reclaimed VWAP on volume; prior high is the target" maxlength="200"></label>
        <label>${T('stop-loss', 'Stop loss')}<input id="cStop" type="number" step="any" value="${stop0}"></label>
        <label>${T('take-profit', 'Target')}<input id="cTgt" type="number" step="any" value="${tgt0}"></label></div>
        <div id="cCalc" class="ccalc"></div>
        <label class="chk"><input type="checkbox" class="cc"> This is an A+ setup from my plan</label>
        <label class="chk"><input type="checkbox" class="cc"> My risk is within my max (${max}% per trade)</label>
        <label class="chk"><input type="checkbox" class="cc"> I’m not chasing, bored, or trading to win back a loss</label>
        <button class="btn primary" id="cGo" disabled>Send order</button>
        <button class="linkish" id="cSkip">Send without a plan (the coach will flag it)</button>`, (b) => {
        const calc = () => {
          const st = +$('#cStop', b).value, tg = +$('#cTgt', b).value;
          const wrong = st && (buy ? st >= entry : st <= entry);
          const risk = st && !wrong ? Math.abs(entry - st) * o.qty : 0, rp = risk / eq * 100, rr = st && tg ? Math.abs(tg - entry) / Math.abs(entry - st) : 0;
          $('#cCalc', b).innerHTML = !st ? '<span class="down">Set a stop to see your risk</span>' : wrong ? '<span class="down">Stop is on the wrong side of entry</span>'
            : `Risk <b class="${rp > max ? 'down' : ''}">${money(risk)} (${rp.toFixed(2)}%)</b>${rr ? ` · ${T('risk-reward', 'R:R')} <b>${rr.toFixed(2)}</b>` : ''}${rp > max ? ` · <span class="down">over your ${max}% max — reduce size</span>` : ''}`;
          const ok = $('#cT', b).value.trim().length >= 4 && st && !wrong && $$('.cc', b).every(c => c.checked);
          $('#cGo', b).disabled = !ok;
          return { st, tg, rp };
        };
        $$('input, select', b).forEach(i => { i.oninput = calc; i.onchange = calc; }); calc();
        $('#cGo', b).onclick = () => { const { st, tg, rp } = calc(); finish({ setup: $('#cS', b).value, mood: $('#cM', b).value, thesis: $('#cT', b).value.trim(), stop: st || null, target: tg || null, riskPct: rp, checklist: true }); };
        $('#cSkip', b).onclick = () => finish(false);
        this._onModalClose = () => { if (!done) { done = true; resolve(null); } };
        setTimeout(() => $('#cT', b)?.focus(), 50);
      });
    });
  }
  async submit() {
    let o = this.buildOrder(); if (!o) return;
    o = await this.gate(o); if (!o) return;
    if (this.app.state.prefs.confirmOrders && !(await this.ask(`Send ${o.side.toUpperCase()} ${o.qty} ${o.symbol} (${o.type.replace('_', ' ')})?`, { ok: 'Send order' }))) return;
    const r = this.app.activeEngine.placeOrder(o);
    if (r.status === 'working') this.toast(`Order working: ${o.side} ${o.qty} ${o.symbol} ${o.type.replace('_', ' ')}`, 'info');
    this.refreshAccountSoon();
  }
  async quickMarket(side) {
    const sym = this.app.activePane.symbol;
    const qty = +this.t.qty || 1;
    const o = await this.gate({ symbol: sym, side, qty, type: 'market' }); if (!o) return;
    this.app.activeEngine.placeOrder(o);
  }
  async quickOrder(symbol, side, type, price) {
    let o = { symbol, side, qty: +this.t.qty || 1, type };
    if (type === 'limit') o.limitPrice = price; else o.stopPrice = price;
    o = await this.gate(o); if (!o) return;
    const r = this.app.activeEngine.placeOrder(o);
    if (r.status === 'working') this.toast(`${side.toUpperCase()} ${type} ${o.qty} @ ${fmtPrice(price)} working`, 'info');
  }

  // ================= bottom panel =================
  refreshAll() { this.refreshAccount(); this.renderBottom(); this.renderWatch(); this.updateTicketCalc(); }
  renderBottom() {
    $$('#btabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.btab));
    const e = this.app.activeEngine;
    const counts = { positions: Object.keys(e.a.positions).length, orders: e.a.orders.length, alerts: this.app.alerts.filter(a => a.active).length };
    $$('#btabs button').forEach(b => { const c = counts[b.dataset.tab]; b.querySelector('i')?.remove(); if (c) b.insertAdjacentHTML('beforeend', `<i>${c}</i>`); });
    const body = $('#bbody');
    const fn = { positions: 'positionsHTML', orders: 'ordersHTML', history: 'historyHTML', journal: 'journalHTML', perf: 'perfHTML', alerts: 'alertsHTML', leaders: 'leadersHTML' }[this.btab];
    body.innerHTML = this[fn]();
    this.bindBottom(body);
  }
  renderPositionsLive() {
    const e = this.app.activeEngine;
    $$('#bbody tr[data-pos]').forEach(tr => {
      const s = tr.dataset.pos, p = e.a.positions[s]; if (!p) return;
      const u = e.unrealized(s), m = e.mark(s);
      tr.querySelector('[data-l]').textContent = fmtPrice(m);
      const ue = tr.querySelector('[data-u]'); ue.textContent = money(u, true); ue.className = cls(u);
      const pe = tr.querySelector('[data-up]'); pe.textContent = pct(u / Math.abs(p.avg * p.qty) * 100); pe.className = cls(u);
    });
  }
  positionsHTML() {
    const e = this.app.activeEngine, ps = Object.entries(e.a.positions);
    if (!ps.length) return `<div class="empty">No open positions. Place a trade from the ticket, the chart (right-click / long-press), or hotkeys <kbd>Shift+B</kbd> / <kbd>Shift+S</kbd>.</div>`;
    return `<table><thead><tr><th>Symbol</th><th>Side</th><th>Qty</th><th>Avg</th><th>Last</th><th>Open P&L</th><th>%</th><th>Realized</th><th></th></tr></thead><tbody>${ps.map(([s, p]) => {
      const u = e.unrealized(s);
      return `<tr data-pos="${s}"><td><a data-sym="${s}">${s}</a></td><td class="${p.qty > 0 ? 'up' : 'down'}">${p.qty > 0 ? 'Long' : 'Short'}</td><td>${qtyFmt(Math.abs(p.qty))}</td><td>${fmtPrice(p.avg)}</td><td data-l>${fmtPrice(e.mark(s))}</td><td data-u class="${cls(u)}">${money(u, true)}</td><td data-up class="${cls(u)}">${pct(u / Math.abs(p.avg * p.qty) * 100)}</td><td class="${cls(p.realized)}">${money(p.realized - p.fees, true)}</td>
        <td class="acts"><button data-protect="${s}">TP/SL</button><button data-close="${s}">Close</button><button data-half="${s}">½</button><button data-rev="${s}">Rev</button></td></tr>`;
    }).join('')}</tbody></table><div class="tfoot"><button class="btn sm danger" data-flatall>Flatten all</button></div>`;
  }
  ordersHTML() {
    const e = this.app.activeEngine, os = e.a.orders;
    if (!os.length) return `<div class="empty">No working orders. Drag order lines on the chart to move them.</div>`;
    return `<table><thead><tr><th>Symbol</th><th>Side</th><th>Type</th><th>Qty</th><th>Price</th><th>TIF</th><th>Notes</th><th></th></tr></thead><tbody>${os.map(o => {
      const price = o.type === 'trailing_stop' ? `${fmtPrice(o.stopPrice)} <small>(trail ${o.trailPercent ? o.trailPercent + '%' : '$' + o.trailAmount})</small>` : o.type === 'stop_limit' ? `${fmtPrice(o.stopPrice)} → ${fmtPrice(o.limitPrice)}` : fmtPrice(o.limitPrice ?? o.stopPrice);
      return `<tr><td><a data-sym="${o.symbol}">${o.symbol}</a></td><td class="${o.side === 'buy' ? 'up' : 'down'}">${o.side}</td><td>${o.type.replace('_', ' ')}${o.triggered ? ' (triggered)' : ''}</td><td>${o.filledQty && !o.parentId ? `<span class="partial">${qtyFmt(o.filledQty)} / </span>` : ''}${qtyFmt(o.qty)}</td><td>${price}</td><td>${o.tif.toUpperCase()}</td><td>${esc(o.label || '')}${o.takeProfit || o.stopLoss ? ` <small>TP ${fmtPrice(o.takeProfit)} / SL ${fmtPrice(o.stopLoss)}</small>` : ''}</td>
        <td class="acts">${o.type !== 'market' ? `<button data-edit="${o.id}">Edit</button>` : ''}<button data-cancel="${o.id}">Cancel</button></td></tr>`;
    }).join('')}</tbody></table><div class="tfoot"><button class="btn sm" data-cancelall>Cancel all</button></div>`;
  }
  historyHTML() {
    const e = this.app.activeEngine;
    const fills = e.a.fills.slice(0, 200), log = e.a.orderLog.slice(0, 200);
    return `<div class="split2"><div><h4>Executions</h4>${fills.length ? `<table><thead><tr><th>Time</th><th>Symbol</th><th>Side</th><th>Qty</th><th>Price</th><th>Fee</th></tr></thead><tbody>${fills.map(f => `<tr><td>${ago(f.time)}</td><td>${f.symbol}</td><td class="${f.side === 'buy' ? 'up' : 'down'}">${f.side}</td><td>${qtyFmt(f.qty)}</td><td>${fmtPrice(f.price)}</td><td>${money(f.fee)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No executions yet</div>'}</div>
      <div><h4>Order log</h4>${log.length ? `<table><thead><tr><th>Time</th><th>Symbol</th><th>Order</th><th>Status</th></tr></thead><tbody>${log.map(o => `<tr><td>${ago(o.closedAt || o.createdAt)}</td><td>${o.symbol}</td><td>${o.side} ${qtyFmt(o.qty)} ${o.type.replace('_', ' ')}</td><td class="st-${o.status}">${o.status}${o.reason ? ` <small>${esc(o.reason)}</small>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No orders yet</div>'}</div></div>`;
  }
  journalHTML() {
    const e = this.app.activeEngine, tr = e.a.trades;
    if (!tr.length) return `<div class="empty">Closed trades land here automatically. Tap any trade to journal your setup, emotions and lessons.</div>`;
    return `<div class="tfoot top"><button class="btn sm" data-csv>Export CSV</button></div><table class="jt"><thead><tr><th>Closed</th><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Exit</th><th>Net P&L</th><th>%</th><th>R</th><th>Hold</th><th>Coach</th><th>Setup</th><th>Notes</th></tr></thead><tbody>${tr.slice(0, 300).map(t => {
      const j = e.a.journal[t.id] || {};
      return `<tr data-trade="${t.id}" class="click"><td>${ago(t.closedAt)}</td><td>${t.symbol}</td><td class="${t.side === 'long' ? 'up' : 'down'}">${t.side}</td><td>${qtyFmt(t.qty)}</td><td>${fmtPrice(t.entry)}</td><td>${fmtPrice(t.exit)}</td><td class="${cls(t.pnl)}"><b>${money(t.pnl, true)}</b></td><td class="${cls(t.pnl)}">${pct(t.returnPct)}</td><td class="${cls(t.R)}">${t.R != null ? (t.R >= 0 ? '+' : '') + t.R.toFixed(2) + 'R' : '—'}</td><td>${dur(t.holdMs)}</td><td>${t.flags == null ? '' : t.flags.length ? t.flags.map(f => `<span class="flag">${esc(f.label)}</span>`).join('') : '<span class="up">Clean</span>'}</td><td>${esc(j.setup || '')}${j.mood ? ` <small>${esc(j.mood)}</small>` : ''}${j.rating ? ` <small>${j.rating}/5</small>` : ''}</td><td class="notes">${esc((j.notes || '').slice(0, 60))}${j.notes ? '' : '<span class="muted">＋ add</span>'}</td></tr>`;
    }).join('')}</tbody></table>`;
  }
  perfHTML() {
    const acct = this.perfSrc === 'replay' ? this.app.state.replayAccount : this.app.account;
    const s = stats(acct);
    const start = acct.settings.startingBalance, eqv = acct === this.app.engine.a ? this.app.engine.equity() : (acct.equityCurve.at(-1)?.v ?? start + s.net);
    const ret = (eqv - start) / start * 100;
    const box = (l, v, c = '') => `<div class="sbox"><small>${l}</small><b class="${c}">${v}</b></div>`;
    // setup/mood breakdown from journal
    const bySetup = {}, byMood = {};
    for (const t of acct.trades) { const j = acct.journal[t.id]; if (j?.setup) bySetup[j.setup] = (bySetup[j.setup] || 0) + t.pnl; if (j?.mood) byMood[j.mood] = (byMood[j.mood] || 0) + t.pnl; }
    const bars = (obj) => { const ent = Object.entries(obj).sort((a, b) => b[1] - a[1]); const mx = Math.max(...ent.map(e => Math.abs(e[1])), 1); return ent.length ? ent.map(([k, v]) => `<div class="hb"><span>${esc(k)}</span><div><i class="${v >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(v) / mx * 100}%"></i></div><b class="${cls(v)}">${money(v, true)}</b></div>`).join('') : '<div class="muted">Not enough data yet</div>'; };
    const hourly = s.byHour.map((v, h) => [h, v]).filter(([, v]) => v);
    return `<div class="perf">
      <div class="perf-top"><div class="seg"><button data-src="main" class="${this.perfSrc === 'main' ? 'on' : ''}">${esc(this.app.account.name)}</button><button data-src="replay" class="${this.perfSrc === 'replay' ? 'on' : ''}">Replay practice</button></div>
        ${this.perfSrc === 'replay' ? '<button class="btn sm" data-resetreplay>Reset replay stats</button>' : ''}</div>
      <div class="sgrid">${box('Equity', money(eqv))}${box('Total return', pct(ret), cls(ret))}${box('Net P&L', money(s.net, true), cls(s.net))}${box('Trades', s.trades)}
        ${box(T('win-rate', 'Win rate'), s.winRate.toFixed(1) + '%')}${box(T('profit-factor', 'Profit factor'), s.profitFactor === Infinity ? '∞' : s.profitFactor.toFixed(2))}${box(T('expectancy', 'Expectancy'), money(s.expectancy, true), cls(s.expectancy))}${box(T('max-drawdown', 'Max drawdown'), s.maxDrawdownPct.toFixed(2) + '%', s.maxDrawdownPct ? 'down' : '')}
        ${box('Avg win', money(s.avgWin), 'up')}${box('Avg loss', money(-s.avgLoss), 'down')}${box('Largest win', money(s.largestWin), 'up')}${box('Largest loss', money(s.largestLoss), 'down')}
        ${box('Avg hold', s.trades ? dur(s.avgHoldMin * 60000) : '—')}${box('Best streak', s.bestStreak + 'W')}${box('Worst streak', s.worstStreak + 'L')}${box('Fees paid', money(s.fees))}</div>
      <div class="tfoot"><button class="btn sm" data-coach>Open Coach: Mastery Score, edge report, mistakes</button></div>
      <h4>Equity curve</h4><div id="eqChart" class="eqchart"></div>
      <div class="split2"><div><h4>Daily P&L — ${new Date().toLocaleString(undefined, { month: 'long', year: 'numeric' })}</h4>${this.calendar(s.byDay)}</div>
        <div><h4>P&L by symbol</h4>${bars(s.bySymbol)}<h4>By setup</h4>${bars(bySetup)}<h4>By mindset</h4>${bars(byMood)}<h4>By hour closed</h4>${bars(Object.fromEntries(hourly.map(([h, v]) => [`${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`, v])))}</div></div>
    </div>`;
  }
  calendar(byDay) {
    const d = new Date(), y = d.getFullYear(), m = d.getMonth();
    const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    let html = '<div class="cal">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<b>${x}</b>`).join('');
    for (let i = 0; i < first; i++) html += '<span></span>';
    for (let i = 1; i <= days; i++) { const v = byDay[`${y}-${m + 1}-${i}`]; html += `<span class="${v > 0 ? 'pos' : v < 0 ? 'neg' : ''} ${i === d.getDate() ? 'today' : ''}"><em>${i}</em>${v ? `<small>${v >= 0 ? '+' : '-'}$${Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(1) + 'k' : Math.abs(v).toFixed(0)}</small>` : ''}</span>`; }
    return html + '</div>';
  }
  alertsHTML() {
    const al = this.app.alerts;
    return `<div class="tfoot top"><button class="btn sm" data-newalert>＋ New alert</button><span class="muted">Tip: right-click / long-press the chart, or <kbd>Alt+A</kbd>. Drag alert lines to move them.</span></div>
      ${al.length ? `<table><thead><tr><th>Symbol</th><th>Condition</th><th>Price</th><th>Note</th><th>Status</th><th></th></tr></thead><tbody>${al.map(a => `<tr><td>${a.symbol}</td><td>${a.cond === 'cross' ? 'crosses' : a.cond}</td><td>${fmtPrice(a.price)}</td><td>${esc(a.note)}</td><td>${a.active ? '<span class="up">active</span>' : `<span class="muted">fired ${a.firedAt ? ago(a.firedAt) : ''}</span>`}</td><td class="acts">${a.active ? '' : `<button data-rearm="${a.id}">Re-arm</button>`}<button data-delalert="${a.id}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">No alerts yet</div>'}`;
  }
  leadersHTML() {
    setTimeout(() => this.loadLeaders(), 0);
    return `<div class="tfoot top"><button class="btn sm" data-submitlb>Post my score</button><span class="muted">Ranks total return on your main paper account.</span></div><div id="lb"><div class="empty">Loading leaderboard…</div></div>`;
  }
  async loadLeaders(post) {
    const el = $('#lb'); if (!el) return;
    try {
      const r = await fetch('/api/trade?s=leaderboard', post ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(post) } : undefined);
      if (r.status === 503 || r.status === 404) { el.innerHTML = '<div class="empty">Leaderboard isn\'t switched on yet — it needs the Upstash Redis keys on the server (see Settings → Data).</div>'; return; }
      const j = await r.json();
      const me = this.app.account.id;
      el.innerHTML = j.rows?.length ? `<table><thead><tr><th>#</th><th>Trader</th><th>Return</th><th>Trades</th><th>Win %</th></tr></thead><tbody>${j.rows.map((x, i) => `<tr class="${x.id === me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(x.name)}</td><td class="${cls(x.returnPct)}"><b>${pct(x.returnPct)}</b></td><td>${x.trades ?? ''}</td><td>${x.win ?? ''}%</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No scores yet — be the first.</div>';
    } catch { el.innerHTML = '<div class="empty">Leaderboard is only available on the deployed site.</div>'; }
  }

  bindBottom(body) {
    const e = this.app.activeEngine;
    const on = (sel, fn) => $$(sel, body).forEach(b => b.onclick = (ev) => { ev.stopPropagation(); fn(b, ev); });
    on('[data-sym]', b => { this.app.activePane.setSymbol(b.dataset.sym); this.onActivePane(this.app.activePane); if (innerWidth < 900) this.setView('chart'); });
    on('[data-close]', b => { const s = b.dataset.close; e.cancelAll(s, 'Close'); const p = e.a.positions[s]; if (p) e.placeOrder({ symbol: s, side: p.qty > 0 ? 'sell' : 'buy', qty: Math.abs(p.qty), type: 'market', label: 'Close' }); });
    on('[data-half]', b => { const s = b.dataset.half, p = e.a.positions[s]; if (p) e.placeOrder({ symbol: s, side: p.qty > 0 ? 'sell' : 'buy', qty: isCrypto(s) ? +(Math.abs(p.qty) / 2).toFixed(8) : Math.max(1, Math.floor(Math.abs(p.qty) / 2)), type: 'market', label: 'Scale out' }); });
    on('[data-rev]', b => e.reverse(b.dataset.rev));
    on('[data-protect]', b => this.protectModal(b.dataset.protect));
    on('[data-flatall]', async () => { if (await this.ask('Close every position and cancel all orders?', { danger: true, ok: 'Flatten all' })) e.flatten(); });
    on('[data-cancel]', b => e.cancel(b.dataset.cancel));
    on('[data-cancelall]', () => e.cancelAll());
    on('[data-edit]', b => this.editOrderModal(b.dataset.edit));
    on('[data-trade]', b => this.journalModal(b.dataset.trade));
    on('[data-csv]', () => this.exportCSV());
    on('[data-coach]', () => this.app.academy.open('coach'));
    on('[data-src]', b => { this.perfSrc = b.dataset.src; this.renderBottom(); });
    on('[data-resetreplay]', async () => { if (await this.ask('Reset replay practice stats?', { danger: true, ok: 'Reset' })) this.app.resetReplayAccount(); });
    on('[data-newalert]', () => this.alertModal());
    on('[data-delalert]', b => this.app.removeAlert(b.dataset.delalert));
    on('[data-rearm]', b => { const a = this.app.alerts.find(x => x.id === b.dataset.rearm); if (a) { a.active = true; this.app.syncSubscriptions(); this.app.panes.forEach(p => p.refreshOverlays()); this.renderBottom(); this.app.save(); } });
    on('[data-submitlb]', async () => {
      let name = this.app.state.prefs.name || await this.ask('Leaderboard name (20 characters max)', { input: true }); if (!name) return;
      this.app.state.prefs.name = name; this.app.save();
      const acct = this.app.account, s = stats(acct);
      this.loadLeaders({ id: acct.id, name, returnPct: (this.app.engine.equity() - acct.settings.startingBalance) / acct.settings.startingBalance * 100, trades: s.trades, winRate: s.winRate });
    });
    if (this.btab === 'perf') this.drawEquity();
  }
  drawEquity() {
    const el = $('#eqChart'); if (!el) return;
    const acct = this.perfSrc === 'replay' ? this.app.state.replayAccount : this.app.account;
    const LW = window.LightweightCharts;
    this.eqChart?.remove();
    const dark = document.documentElement.dataset.theme !== 'light';
    this.eqChart = LW.createChart(el, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: dark ? '#9a9ca5' : '#444', attributionLogo: false }, grid: { vertLines: { visible: false }, horzLines: { color: dark ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)' } }, rightPriceScale: { borderVisible: false }, timeScale: { borderVisible: false, timeVisible: true }, handleScroll: false, handleScale: false });
    const s = this.eqChart.addSeries(LW.BaselineSeries, { baseValue: { type: 'price', price: acct.settings.startingBalance }, lineWidth: 2 });
    let pts = [...new Map(acct.equityCurve.map(p => [Math.floor(p.t / 1000), p.v])).entries()].map(([time, value]) => ({ time, value }));
    if (acct === this.app.engine.a) pts.push({ time: Math.floor(Date.now() / 1000), value: this.app.engine.equity() });
    pts = [...new Map(pts.map(p => [p.time, p])).values()].sort((a, b) => a.time - b.time);
    if (pts.length < 2) pts = [{ time: Math.floor(acct.createdAt / 1000), value: acct.settings.startingBalance }, ...pts].filter((p, i, a) => !i || p.time > a[i - 1].time);
    s.setData(pts); this.eqChart.timeScale().fitContent();
  }

  // ================= modals =================
  modal(title, html, onMount, cls = '') {
    const m = $('#modal');
    m.innerHTML = `<div class="mbox ${cls}"><div class="mhead"><b>${title}</b><button class="mx">${icon('x', 14)}</button></div><div class="mbody">${html}</div></div>`;
    m.classList.add('open');
    $('.mx', m).onclick = () => this.closeModal();
    onMount?.($('.mbody', m));
  }
  closeModal() { const cb = this._onModalClose; this._onModalClose = null; cb?.(); $('#modal').classList.remove('open'); $('#modal').innerHTML = ''; if (document.body.dataset.view === 'more') this.setView('chart'); }

  symbolSearch(initial = '', pick) {
    this.modal('Symbol search', `<input id="sq" class="big" placeholder="Search BTC, ETH, AAPL, TSLA…" value="${esc(initial)}" autocomplete="off" autocapitalize="characters"><div id="sres" class="sres"></div>`, (b) => {
      const q = $('#sq', b), res = $('#sres', b);
      const run = async () => {
        const hits = await this.app.market.search(q.value || '');
        res.innerHTML = hits.map(s => `<button data-s="${s}"><b>${s}</b><small>${isCrypto(s) ? 'Crypto · Coinbase' : 'US stock · Alpaca'}</small>${this.app.watchlist.includes(s) ? `<i>${icon('star', 13)}</i>` : ''}</button>`).join('') || '<div class="empty">No matches</div>';
        $$('button', res).forEach(x => x.onclick = () => { this.closeModal(); if (pick) pick(x.dataset.s); else { this.app.activePane.setSymbol(x.dataset.s); this.onActivePane(this.app.activePane); } });
      };
      q.oninput = run; q.onkeydown = (e) => { if (e.key === 'Enter') $('button', res)?.click(); };
      run(); setTimeout(() => { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 30);
    });
  }

  indicatorPicker() {
    const p = this.app.activePane;
    const groups = { 'Overlays (on price)': Object.entries(INDICATORS).filter(([, d]) => d.overlay), 'Oscillators & volume (own pane)': Object.entries(INDICATORS).filter(([, d]) => !d.overlay) };
    this.modal('Indicators', `<input id="iq" class="big" placeholder="Filter indicators…">${Object.entries(groups).map(([g, list]) => `<h4>${g}</h4><div class="ilist">${list.map(([id, d]) => `<button data-i="${id}">${d.name}</button>`).join('')}</div>`).join('')}
      <h4>On this chart</h4><div class="ilist on">${p.indicators.map(i => `<span>${INDICATORS[i.id].name} (${Object.values(i.params).join(', ')})</span>`).join('') || '<span class="muted">None</span>'}</div>`, (b) => {
      $$('[data-i]', b).forEach(x => x.onclick = () => { p.addIndicator(x.dataset.i); this.toast(`${INDICATORS[x.dataset.i].name} added`, 'info', 1200); this.indicatorPicker(); });
      $('#iq', b).oninput = (e) => $$('[data-i]', b).forEach(x => x.classList.toggle('hidden', !x.textContent.toLowerCase().includes(e.target.value.toLowerCase())));
    });
  }
  editIndicator(pane, u) {
    const ind = pane.indicators.find(x => x.uid === u); if (!ind) return;
    const def = INDICATORS[ind.id];
    this.modal(`${def.name} settings`, `<div class="form">${Object.entries(ind.params).map(([k, v]) => `<label>${k}<input type="number" step="any" data-k="${k}" value="${v}"></label>`).join('')}
      <label>Color<input type="color" id="ic" value="${ind.color || def.colors[0]}"></label></div><button class="btn primary" id="isave">Apply</button>
      <div class="qbtns"><button class="btn sm" id="ihide">${ind.hidden ? 'Show' : 'Hide'} on chart</button><button class="btn sm danger" id="idel">Remove indicator</button></div>`, (b) => {
      $('#ihide', b).onclick = () => { pane.toggleIndicator(u); this.closeModal(); };
      $('#idel', b).onclick = () => { pane.removeIndicator(u); this.closeModal(); };
      $('#isave', b).onclick = () => {
        const params = {}; $$('[data-k]', b).forEach(i => params[i.dataset.k] = +i.value);
        const color = $('#ic', b).value;
        if (color !== (ind.color || def.colors[0])) { ind.color = color; ind.series[0].applyOptions({ color, lineColor: color }); }
        pane.updateIndicator(u, params); this.closeModal();
      };
    });
  }

  alertModal(prefill = {}) {
    const sym = prefill.symbol || this.app.activePane.symbol, px = prefill.price || this.app.lastPx[sym] || '';
    this.modal('New price alert', `<div class="form"><label>Symbol<input id="aS" value="${sym}"></label>
      <label>Condition<select id="aC"><option value="cross">Crosses</option><option value="above">Crosses above</option><option value="below">Crosses below</option></select></label>
      <label>Price<input id="aP" type="number" step="any" value="${px}"></label><label class="full">Note<input id="aN" placeholder="e.g. Breakout level — watch for volume"></label></div>
      <label class="chk"><input type="checkbox" id="aNotify" ${this.app.state.prefs.notify ? 'checked' : ''}> Also send a device notification</label>
      <button class="btn primary" id="aGo">Create alert</button>`, (b) => {
      $('#aGo', b).onclick = async () => {
        const n = $('#aNotify', b).checked; this.app.state.prefs.notify = n;
        if (n && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
        this.app.addAlert({ symbol: $('#aS', b).value.trim().toUpperCase(), cond: $('#aC', b).value, price: +$('#aP', b).value, note: $('#aN', b).value });
        this.closeModal();
      };
    });
  }

  protectModal(sym) {
    const e = this.app.activeEngine, p = e.a.positions[sym]; if (!p) return;
    const long = p.qty > 0, px = e.mark(sym);
    const r = (x) => this.round(x);
    this.modal(`Protect ${sym} ${long ? 'long' : 'short'}`, `<p class="muted">Adds a take-profit and stop-loss as a one-cancels-other pair for your ${qtyFmt(Math.abs(p.qty))} ${long ? 'long' : 'short'} (avg ${fmtPrice(p.avg)}, last ${fmtPrice(px)}).</p>
      <div class="form"><label>Take profit<input id="pT" type="number" step="any" value="${r(long ? Math.max(px, p.avg) * 1.01 : Math.min(px, p.avg) * 0.99)}"></label>
      <label>Stop loss<input id="pS" type="number" step="any" value="${r(long ? Math.min(px, p.avg) * 0.995 : Math.max(px, p.avg) * 1.005)}"></label>
      <label class="full chk"><input type="checkbox" id="pTr"> Use a trailing stop instead of a fixed stop</label>
      <label>Trail %<input id="pTp" type="number" step="0.1" value="1"></label></div>
      <button class="btn primary" id="pGo">Place TP/SL</button>`, (b) => {
      $('#pGo', b).onclick = () => {
        const oco = Math.random().toString(36).slice(2);
        const side = long ? 'sell' : 'buy', qty = Math.abs(p.qty), tp = +$('#pT', b).value, sl = +$('#pS', b).value;
        if (tp) e.placeOrder({ symbol: sym, side, qty, type: 'limit', limitPrice: tp, ocoId: oco, reduceOnly: true, label: 'Take profit' });
        if ($('#pTr', b).checked) e.placeOrder({ symbol: sym, side, qty, type: 'trailing_stop', trailPercent: +$('#pTp', b).value, ocoId: oco, reduceOnly: true, label: 'Stop loss' });
        else if (sl) e.placeOrder({ symbol: sym, side, qty, type: 'stop', stopPrice: sl, ocoId: oco, reduceOnly: true, label: 'Stop loss' });
        this.closeModal();
      };
    });
  }

  editOrderModal(id) {
    const e = this.app.activeEngine, o = e.a.orders.find(x => x.id === id); if (!o) return;
    const f = [];
    f.push(`<label>Quantity<input data-k="qty" type="number" step="any" value="${o.qty}"></label>`);
    if (o.limitPrice != null) f.push(`<label>Limit price<input data-k="limitPrice" type="number" step="any" value="${o.limitPrice}"></label>`);
    if (o.stopPrice != null && o.type !== 'trailing_stop') f.push(`<label>Stop price<input data-k="stopPrice" type="number" step="any" value="${o.stopPrice}"></label>`);
    if (o.type === 'trailing_stop') f.push(o.trailPercent ? `<label>Trail %<input data-k="trailPercent" type="number" step="any" value="${o.trailPercent}"></label>` : `<label>Trail $<input data-k="trailAmount" type="number" step="any" value="${o.trailAmount}"></label>`);
    this.modal(`Edit ${o.side} ${o.type.replace('_', ' ')} · ${o.symbol}`, `<div class="form">${f.join('')}</div><button class="btn primary" id="oSave">Save changes</button>`, (b) => {
      $('#oSave', b).onclick = () => { const ch = {}; $$('[data-k]', b).forEach(i => ch[i.dataset.k] = +i.value); e.modify(id, ch); this.app.panes.forEach(p => p.refreshOverlays()); this.renderBottom(); this.closeModal(); };
    });
  }

  journalModal(tid) {
    const a = this.app.activeEngine.a, t = a.trades.find(x => x.id === tid); if (!t) return;
    const j = a.journal[tid] || {};
    this.modal(`Journal · ${t.symbol} ${t.side}`, `<div class="jsum"><span class="${cls(t.pnl)}"><b>${money(t.pnl, true)}</b> (${pct(t.returnPct)})</span><span>${qtyFmt(t.qty)} @ ${fmtPrice(t.entry)} → ${fmtPrice(t.exit)}</span><span>Held ${dur(t.holdMs)} · exit: ${esc(t.exitReason || '')}${t.R != null ? ` · <b>${t.R >= 0 ? '+' : ''}${t.R.toFixed(2)}R</b>` : ''}</span>
      ${t.plan?.thesis ? `<span>Plan: ${esc(t.plan.thesis)}${t.stop ? ` · stop ${fmtPrice(t.stop)}` : ''}${t.target ? ` · target ${fmtPrice(t.target)}` : ''}</span>` : ''}
      ${t.flags ? `<span>${t.flags.length ? t.flags.map(f => `<span class="flag">${esc(f.label)}</span>`).join(' ') : '<span class="up">Clean execution</span>'}</span>` : ''}</div>
      <div class="form"><label>Setup<select id="jS"><option value="">—</option>${[...new Set([...(j.setup ? [j.setup] : []), ...PLAYBOOK.map(x => x.name), ...SETUPS])].map(s => `<option ${j.setup === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>Mindset<select id="jM"><option value="">—</option>${MOODS.map(s => `<option ${j.mood === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="full">Execution rating<div class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-r="${n}" class="${(j.rating || 0) >= n ? 'on' : ''}">${icon('star', 22)}</button>`).join('')}</div></label>
      <label class="full">Did I follow my plan? What would I repeat or change?<textarea id="jN" rows="5">${esc(j.notes || '')}</textarea></label>
      <label class="full">Tags<input id="jT" value="${esc((j.tags || []).join(', '))}" placeholder="a-setup, early entry, news"></label></div>
      <button class="btn primary" id="jSave">Save journal entry</button><button class="btn" id="jShare" style="width:100%;margin-top:8px">Share for review</button>`, (b) => {
      $('#jShare', b).onclick = () => { const jj = { setup: $('#jS', b).value, mood: $('#jM', b).value, notes: $('#jN', b).value }; this.app.academy.shareTrade(t, jj); };
      let rating = j.rating || 0;
      $$('[data-r]', b).forEach(x => x.onclick = () => { rating = +x.dataset.r; $$('[data-r]', b).forEach(y => y.classList.toggle('on', +y.dataset.r <= rating)); });
      $('#jSave', b).onclick = () => {
        a.journal[tid] = { setup: $('#jS', b).value, mood: $('#jM', b).value, rating, notes: $('#jN', b).value, tags: $('#jT', b).value.split(',').map(s => s.trim()).filter(Boolean) };
        this.app.save(); this.closeModal(); this.renderBottom(); this.toast('Journal saved', 'info', 1200);
      };
    });
  }

  settings(sec = this.setSec || 'account') {
    const st = this.app.state, a = this.app.account, s = a.settings, pr = st.prefs;
    this.modal('Settings', `<nav class="stabs"><button data-st="account">Accounts</button><button data-st="trading" class="pro-only">Trading</button><button data-st="rules" class="pro-only">Rules & discipline</button><button data-st="display">Display</button><button data-st="data" class="pro-only">Data</button><button data-st="backup">Backup</button><button data-st="keys" class="pro-only">Shortcuts</button></nav>
      <section class="ssec" data-sec="account"><h4>Experience</h4><div class="modepick">${[['beginner', 'Beginner', 'The essentials, a starter path, and plain-English help when market rules kick in'], ['pro', 'Pro', 'Every tool visible: advanced orders, order book, drawing tools, replay, layouts, all settings']].map(([id, n, d]) => `<button data-mode="${id}" class="${(this.app.state.prefs.mode || 'beginner') === id ? 'on' : ''}"><b>${n}</b><small>${d}</small></button>`).join('')}</div><h4>Purchases</h4><div id="purchBox" class="card purch"></div><h4>Sync across devices</h4><div id="syncBox" class="card sync"></div><h4>Accounts</h4>
      <div class="accts">${st.accounts.map(x => `<div class="acc ${x.id === a.id ? 'on' : ''}"><b>${esc(x.name)}</b><small>start ${money(x.settings.startingBalance)} · ${x.trades.length} trades</small>
        ${x.id === a.id ? '<span class="tag">active</span>' : `<button data-sw="${x.id}">Switch</button>`}<button data-rs="${x.id}">Reset</button>${st.accounts.length > 1 ? `<button data-del="${x.id}">Delete</button>` : ''}</div>`).join('')}</div>
      <div class="form inline"><label>New account name<input id="nN" placeholder="Small account challenge"></label><label>Starting balance<input id="nB" type="number" value="25000"></label><button class="btn" id="nGo">Create</button></div>
      <div class="presets"><span class="muted">Small-account starts (cash, T+1):</span><button data-small="500">$500</button><button data-small="2000">$2,000</button><button data-small="5000">$5,000</button></div>
      </section><section class="ssec" data-sec="trading"><h4>Trading rules (${esc(a.name)})</h4>
      <div class="form">
        <label>Commission per share/unit ($)<input data-s="commissionPerShare" type="number" step="0.001" value="${s.commissionPerShare}"></label>
        <label>Commission % of trade<input data-s="commissionPct" type="number" step="0.01" value="${s.commissionPct}"></label>
        <label>Minimum commission ($)<input data-s="minCommission" type="number" step="0.01" value="${s.minCommission}"></label>
        <label>Slippage on market/stop fills (bps)<input data-s="slippageBps" type="number" step="0.5" value="${s.slippageBps}"></label>
        <label>Buying power multiple (leverage)<input data-s="leverage" type="number" step="0.5" min="1" value="${s.leverage}"></label>
        <label>Daily loss limit ($, 0 = off)<input data-s="dailyLossLimit" type="number" step="50" value="${s.dailyLossLimit}"></label>
        <label>Max position size (% equity, 0 = off)<input data-s="maxPositionPct" type="number" step="1" value="${s.maxPositionPct}"></label>
        <label>${T('margin-account', 'Account type ⓘ')}<select data-s="accountType"><option value="margin" ${s.accountType === 'margin' ? 'selected' : ''}>Margin (leverage, shorting, PDT rule)</option><option value="cash" ${s.accountType === 'cash' ? 'selected' : ''}>Cash (no shorting, T+1 settlement)</option></select></label>
        <label>${T('slippage', 'Fill model ⓘ')}<select data-s="fillModel"><option value="realistic" ${s.fillModel === 'realistic' ? 'selected' : ''}>Realistic — spread, book depth, queue</option><option value="basic" ${s.fillModel === 'basic' ? 'selected' : ''}>Basic — fill at last price</option></select></label>
        <label>${T('margin-call', 'Maintenance margin, longs (%) ⓘ')}<input data-s="maintLongPct" type="number" step="5" min="10" value="${s.maintLongPct ?? 25}"></label>
        <label>Maintenance margin, shorts (%)<input data-s="maintShortPct" type="number" step="5" min="10" value="${s.maintShortPct ?? 30}"></label>
        <label>${T('short-selling', 'Borrow fee, easy to borrow (%/yr) ⓘ')}<input data-s="borrowRate" type="number" step="0.1" min="0" value="${s.borrowRate ?? 0.3}"></label>
        <label>Borrow fee, hard to borrow (%/yr)<input data-s="htbRate" type="number" step="1" min="0" value="${s.htbRate ?? 30}"></label>
        <label class="chk"><input type="checkbox" data-s="partialFills" ${s.partialFills !== false ? 'checked' : ''}> ${T('partial-fill', 'Partial fills (realistic mode)')}</label>
        <label>${T('one-percent-rule', 'Max risk per trade (%) ⓘ')}<input data-s="maxRiskPct" type="number" step="0.25" min="0.1" value="${s.maxRiskPct ?? 2}"></label>
        <label class="chk"><input type="checkbox" data-s="allowShort" ${s.allowShort ? 'checked' : ''}> Allow short selling</label>
      </div>
      </section><section class="ssec" data-sec="rules"><h4>Real-market rules & discipline</h4>
      <div class="form">
        <label class="chk"><input type="checkbox" data-p="enforceHours" ${pr.enforceHours ? 'checked' : ''}> ${T('market-hours', 'Enforce stock market hours')} (live data)</label>
        <label class="chk"><input type="checkbox" data-p="pdtRule" ${pr.pdtRule ? 'checked' : ''}> ${T('pdt', 'Pattern day trader rule')}</label>
        <label class="chk"><input type="checkbox" data-p="ssrRule" ${pr.ssrRule ? 'checked' : ''}> ${T('ssr', 'Short-sale restriction')}</label>
        <label class="chk"><input type="checkbox" data-p="halts" ${pr.halts ? 'checked' : ''}> ${T('luld', 'Volatility halts (LULD)')}</label>
        <label>${T('trading-plan', 'Pre-trade checklist ⓘ')}<select data-p="checklistMode"><option value="every" ${pr.checklistMode === 'every' ? 'selected' : ''}>Every entry</option><option value="first" ${pr.checklistMode === 'first' ? 'selected' : ''}>First entry of each session</option><option value="off" ${pr.checklistMode === 'off' ? 'selected' : ''}>Off</option></select></label>
        <label class="chk"><input type="checkbox" data-p="tilt" ${pr.tilt ? 'checked' : ''}> ${T('tilt', 'Tilt guard (cooldown after losses)')}</label>
        <label>Losses in a row before cooldown<input data-p="tiltLosses" type="number" min="2" max="10" value="${pr.tiltLosses}"></label>
        <label>Cooldown length (min)<input data-p="tiltCooldown" type="number" min="1" max="240" value="${pr.tiltCooldown}"></label>
      </div>
      <div class="presets"><span class="muted">Presets:</span><button data-pre="stock">Stock broker (free)</button><button data-pre="pdt">Pro per-share</button><button data-pre="crypto">Crypto exchange (0.4%)</button><button data-pre="cash">Cash account (1×, no shorts)</button></div>
      </section><section class="ssec" data-sec="display"><h4>Display & controls</h4>
      <div class="form">
        <div class="full"><small class="muted">Accent color</small><div class="accents">${ACCENTS.map(([id, n, c, note]) => `<button class="accent-opt ${(pr.accent || 'violet') === id ? 'on' : ''}" data-accent="${id}"><i style="background:${c}"></i><span>${n}<small>${note}</small></span></button>`).join('')}</div></div>
        <label>Theme<select data-p="theme"><option value="dark" ${pr.theme === 'dark' ? 'selected' : ''}>Carbon (dark)</option><option value="light" ${pr.theme === 'light' ? 'selected' : ''}>Light</option></select></label>
        <label class="chk"><input type="checkbox" data-p="sound" ${pr.sound ? 'checked' : ''}> Sounds on fills & alerts</label>
        <label class="chk"><input type="checkbox" data-p="notify" ${pr.notify ? 'checked' : ''}> Device notifications for alerts</label>
        <label class="chk"><input type="checkbox" data-p="hotkeys" ${pr.hotkeys ? 'checked' : ''}> Trading hotkeys</label>
        <label class="chk"><input type="checkbox" data-p="confirmOrders" ${pr.confirmOrders ? 'checked' : ''}> Confirm before sending orders</label>
      </div>
      </section><section class="ssec" data-sec="data"><h4>Market data</h4>
      <div class="form"><label class="chk full"><input type="checkbox" id="demo" ${pr.demo ? 'checked' : ''}> Demo market (simulated prices for everything — works offline)</label></div>
      <div class="datahelp">
        <p><b>Crypto</b> streams live from Coinbase — no setup needed.</p>
        <p><b>Stocks</b> stream from Alpaca's free market data once the site has keys. Make a free account at alpaca.markets, copy the paper-trading API key and secret, and add them in Vercel → Project → Settings → Environment Variables as <code>ALPACA_KEY_ID</code> and <code>ALPACA_SECRET_KEY</code>, then redeploy. Until then, stocks show demo data.</p>
        <p><b>Leaderboard</b> needs <code>UPSTASH_REDIS_REST_URL</code> and <code>UPSTASH_REDIS_REST_TOKEN</code> in the same place.</p>
      </div>
      </section><section class="ssec" data-sec="backup"><h4>Backup</h4>
      <div class="presets"><button id="bExp">Export backup</button><button id="bImp">Import backup</button><button id="bWipe" class="danger">Erase everything</button><input type="file" id="bFile" accept="application/json" hidden></div>
    </section><section class="ssec" data-sec="keys">${this.keysHTML()}</section>`, (b) => {
      this.renderSyncStatus();
      const show = (id) => { this.setSec = id; $$('.stabs button', b).forEach(x => x.classList.toggle('on', x.dataset.st === id)); $$('.ssec', b).forEach(x => x.classList.toggle('on', x.dataset.sec === id)); b.scrollTop = 0; };
      $$('.stabs button', b).forEach(x => x.onclick = () => show(x.dataset.st));
      if (this.app.mode?.beginner && ['trading', 'rules', 'data', 'keys'].includes(sec)) sec = 'account';
      show(sec);
      this.app.store.renderPurchases($('#purchBox', b));
      $$('[data-mode]', b).forEach(x => x.onclick = () => { this.app.mode.set(x.dataset.mode); this.closeModal(); this.settings('account'); });
      $$('[data-s]', b).forEach(i => i.onchange = () => { s[i.dataset.s] = i.type === 'checkbox' ? i.checked : i.tagName === 'SELECT' ? i.value : +i.value; if (i.dataset.s === 'accountType' && i.value === 'cash') { s.leverage = 1; s.allowShort = false; } this.app.save(); this.refreshAll(); this.renderTicket(); });
      $$('[data-p]', b).forEach(i => i.onchange = async () => {
        pr[i.dataset.p] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value;
        if (i.dataset.p === 'theme') { document.documentElement.dataset.theme = i.value; this.app.panes.forEach(p => p.applyTheme()); }
        if (i.dataset.p === 'notify' && i.checked && 'Notification' in window) await Notification.requestPermission();
        this.app.save();
      });
      const presets = { stock: { commissionPerShare: 0, commissionPct: 0, minCommission: 0, slippageBps: 2, leverage: 4, allowShort: true }, pdt: { commissionPerShare: 0.005, commissionPct: 0, minCommission: 1, slippageBps: 1, leverage: 4, allowShort: true }, crypto: { commissionPerShare: 0, commissionPct: 0.4, minCommission: 0, slippageBps: 5, leverage: 1, allowShort: false }, cash: { leverage: 1, allowShort: false, accountType: 'cash' } };
      $$('[data-pre]', b).forEach(x => x.onclick = () => { Object.assign(s, presets[x.dataset.pre]); this.app.save(); this.settings(); this.toast('Preset applied', 'info', 1200); });
      $$('[data-sw]', b).forEach(x => x.onclick = () => { this.app.switchAccount(x.dataset.sw); this.settings(); });
      $$('[data-rs]', b).forEach(x => x.onclick = async () => { if (await this.ask('Reset this account to its starting balance? All its trades and history will be erased.', { danger: true, ok: 'Reset account' })) { this.app.resetAccount(x.dataset.rs); this.settings(); } });
      $$('[data-del]', b).forEach(x => x.onclick = async () => { if (await this.ask('Delete this account permanently?', { danger: true, ok: 'Delete' })) { this.app.deleteAccount(x.dataset.del); this.settings(); } });
      $$('[data-accent]', b).forEach(x => x.onclick = () => { this.app.setAccent(x.dataset.accent); $$('[data-accent]', b).forEach(y => y.classList.toggle('on', y === x)); });
      $$('[data-small]', b).forEach(x => x.onclick = () => { const bal = +x.dataset.small; this.app.createAccount(`Small account $${bal.toLocaleString()}`, bal); Object.assign(this.app.account.settings, { accountType: 'cash', leverage: 1, allowShort: false }); this.app.save(); this.settings(); this.toast('Cash account created: no margin, no shorting, T+1 settlement', 'info'); });
      $('#nGo', b).onclick = () => { const n = $('#nN', b).value.trim() || 'Account ' + (st.accounts.length + 1), bal = +$('#nB', b).value || 25000; this.app.createAccount(n, bal); this.settings(); };
      $('#demo', b).onchange = (e) => { this.app.setDemo(e.target.checked); this.renderStatus(this.app.market.status); };
      $('#bExp', b).onclick = () => this.download(`dare-trade-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(st), 'application/json');
      $('#bImp', b).onclick = () => $('#bFile', b).click();
      $('#bFile', b).onchange = async (e) => { try { const j = JSON.parse(await e.target.files[0].text()); if (!j.accounts) throw 0; this.app.frozen = true; localStorage.setItem('dare-trade:v1', JSON.stringify(j)); location.reload(); } catch { this.toast('That file isn\'t a DARE Trade backup', 'warn'); } };
      $('#bWipe', b).onclick = async () => { if (await this.ask('Erase all accounts, drawings, alerts and settings on this device?', { danger: true, ok: 'Erase everything' })) { this.app.frozen = true; localStorage.removeItem('dare-trade:v1'); location.reload(); } };
    }, 'wide');
  }

  help() { this.settings('keys'); }
  renderSyncStatus() {
    const el = $('#syncBox'); if (!el) return;
    const S = this.app.sync, s = S.s;
    if (!S.on) {
      el.innerHTML = `<p>Keep your accounts, journal, drawings, alerts and Academy progress the same on your phone and computer. No email or password: you get a private sync code.</p>
        <div class="qbtns"><button class="btn sm primary-s" data-son>Turn on sync</button></div>
        <div class="numrow"><input id="syncIn" placeholder="Have a code? XXXX-XXXX-XXXX-XXXX-XXXX" autocapitalize="characters"><button class="btn sm" data-slink>Link this device</button></div>`;
      $('[data-son]', el).onclick = async () => { try { await S.enable(); this.toast('Sync is on. Use your code to link your other devices.', 'info'); } catch (e) { S.disable(); this.toast(e.message, 'warn'); } this.renderSyncStatus(); };
      $('[data-slink]', el).onclick = async () => { try { await S.link($('#syncIn', el).value); } catch (e) { this.toast(e.message, 'warn'); } };
      return;
    }
    el.innerHTML = `<p>Sync is <b class="up">on</b>${s.syncedAt ? ` · last synced ${new Date(s.syncedAt).toLocaleString()}${s.lastDevice ? ` from ${esc(s.lastDevice)}` : ''}` : ''}${s.error ? ` · <span class="down">${esc(s.error)}</span>` : ''}</p>
      <p>Your private sync code — anyone with it can see and change your DARE Trade data, so keep it to yourself:</p>
      <div class="scode"><code id="scode">${'•'.repeat(4)}-${'•'.repeat(4)}-${'•'.repeat(4)}-${'•'.repeat(4)}-${esc(s.code.slice(-4))}</code><button class="btn sm" data-reveal>Show</button><button class="btn sm" data-copy>Copy code</button><button class="btn sm" data-clink>Copy link for my other device</button></div>
      <p class="muted small">On your other device open DARE Trade → Settings → Accounts → Link this device, or open the copied link there.</p>
      <div class="qbtns"><button class="btn sm" data-snow>Sync now</button><button class="btn sm danger" data-soff>Turn off on this device</button></div>`;
    const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); this.toast(msg, 'info', 1800); } catch { this.ask('Copy this:', { input: true, value: t, ok: 'Done' }); } };
    $('[data-reveal]', el).onclick = (e) => { $('#scode', el).textContent = s.code; e.target.remove(); };
    $('[data-copy]', el).onclick = () => copy(s.code, 'Sync code copied');
    $('[data-clink]', el).onclick = () => copy(S.shareLink(), 'Link copied — open it on your other device');
    $('[data-snow]', el).onclick = async () => { s.lastHash = null; await S.tick(true); await S.check(); this.renderSyncStatus(); this.toast('Synced', 'info', 1200); };
    $('[data-soff]', el).onclick = async () => { if (await this.ask('Turn off sync on this device? Your data stays here and on the server; you can link again with the code.', { ok: 'Turn off' })) { S.disable(); this.renderSyncStatus(); } };
  }
  palette(q, mode) { this.app.palette.open(q, mode); }
  closePalette() { this.app.palette.close(); }
  keysHTML() {
    const rows = [['Ctrl + K  or  /', 'Search everything: symbols, actions, indicators, lessons, terms'], ['Search “tour”', 'Replay the guided tour'], ['Shift + B / S', 'Market buy / sell (ticket qty)'], ['Shift + F', 'Flatten current symbol'], ['Shift + R', 'Reverse position'], ['Shift + C', 'Cancel all orders on symbol'], ['1 – 7', 'Timeframe 1m → 1D'], ['Type any letter', 'Jump to a symbol'], ['Alt + I', 'Alerts & activity inbox'], ['Alt + T / Y / H / V', 'Trend line / ray / horizontal / vertical'], ['Alt + R / F / M / N', 'Rectangle / Fib / measure / note'], ['Alt + L / S', 'Long / short position tool'], ['Alt + A', 'Alert at last price'], ['Del', 'Delete selected drawing'], ['Esc', 'Cursor / close'], ['Space / →', 'Replay play-pause / step'], ['Right-click or long-press chart', 'Trade, alert or draw at that price'], ['Drag order or alert lines', 'Move the order / alert'], ['Double-click position tool', 'Send entry, target and stop to ticket']];
    setTimeout(() => { const t = document.getElementById('replayTour'); if (t) t.onclick = () => { this.closeModal(); setTimeout(() => this.app.tour.start(), 250); }; });
    return `<button class="btn sm primary-s" id="replayTour" style="margin-bottom:10px">Replay the guided tour</button><table class="keys">${rows.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</table>
      <p class="muted">DARE Trade is a practice simulator. Prices are real (or simulated in demo mode); money and orders are not. Nothing here is investment advice.</p>`;
  }

  welcome() {
    this.modal('Welcome to DARE Trade', `<div class="welcome"><div class="wlogo">DARE<span>TRADE</span></div><p class="motto">Desired Ambitions Requires Execution</p>
      <p>You've got <b>${money(this.app.account.settings.startingBalance)}</b> in paper money. Prices are live, your money is not — practice without risk.</p>
      <p class="wq">How much trading have you done?</p>
      <div class="modepick"><button data-wm="beginner" class="on"><b>I'm new to trading</b><small>Start simple with a step-by-step path. Every tool unlocks when you're ready.</small></button><button data-wm="pro"><b>I've traded before</b><small>Show every tool: advanced orders, order book, drawing tools, replay and layouts.</small></button></div>
      <button class="btn primary" id="wGo">Let's go</button><p class="muted wsmall">You can switch anytime in Settings.</p></div>`, (b) => {
      let pick = 'beginner';
      $$('[data-wm]', b).forEach(x => x.onclick = () => { pick = x.dataset.wm; $$('[data-wm]', b).forEach(y => y.classList.toggle('on', y === x)); });
      $('#wGo', b).onclick = () => { this.app.state.onboarded = true; this.app.state.prefs.mode = pick === 'pro' ? 'beginner' : 'pro'; this.app.mode.set(pick, true); if (pick === 'beginner') { this.t.bracket = true; this.renderTicket(); } this.app.save(); this.closeModal(); if (!this.app.state.toured) setTimeout(() => this.app.tour.start(), 300); };
    });
  }

  // ================= replay bar =================
  showReplayBar(on, picking) {
    const el = $('#replayBar');
    el.classList.toggle('on', !!on);
    $('#replayBtn').classList.toggle('on', !!on);
    if (!on) return;
    const r = this.app.replay;
    el.innerHTML = picking && !r ? `<span>Tap the chart to pick a start bar</span><button data-r="random">${icon('shuffle')} Random</button><button data-r="exit" title="Cancel">${icon('x')}</button>`
      : `<span class="tag replay">REPLAY</span><button data-r="${r?.playing ? 'pause' : 'play'}">${r?.playing ? icon('pause') : icon('play')}</button><button data-r="step" title="Next bar">${icon('step')}</button>
         <select data-r="speed">${[0.5, 1, 2, 5, 10, 20].map(s => `<option value="${s}" ${r?.speed === s ? 'selected' : ''}>${s}×</option>`).join('')}</select>
         <button data-r="random" title="Jump to a random point">${icon('shuffle')}</button><button data-r="exit">Exit</button>`;
    $$('[data-r]', el).forEach(b => {
      if (b.tagName === 'SELECT') b.onchange = () => this.app.replaySpeed(+b.value);
      else b.onclick = () => ({ play: () => this.app.replayPlay(), pause: () => this.app.replayPause(), step: () => this.app.replayStep(), random: () => this.app.replayRandom(), exit: () => this.app.stopReplay() })[b.dataset.r]();
    });
  }

  // ================= misc =================
  // In-page replacement for confirm()/prompt(), which embedded pages and some installed apps block.
  ask(msg, { input = false, value = '', ok = 'OK', danger = false, cancel = true } = {}) {
    return new Promise(resolve => {
      const d = $('#dialog');
      const [head, ...rest] = String(msg).split('\n\n');
      d.innerHTML = `<div class="mbox"><div class="mbody">${rest.length ? `<h4 class="dlg-h">${esc(head)}</h4><p>${esc(rest.join('\n\n'))}</p>` : `<p>${esc(msg)}</p>`}${input ? `<input id="dlgIn" class="big" value="${esc(value)}">` : ''}
        <div class="dlg-btns">${cancel ? '<button class="btn" data-no>Cancel</button>' : ''}<button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button></div></div></div>`;
      d.classList.add('open');
      const done = (v) => { d.classList.remove('open'); d.innerHTML = ''; resolve(v); };
      $('[data-yes]', d).onclick = () => done(input ? $('#dlgIn', d).value : true);
      const no = $('[data-no]', d); if (no) no.onclick = () => done(input ? null : false);
      d.onpointerdown = (e) => { if (e.target === d) done(input ? null : false); };
      const i = $('#dlgIn', d);
      if (i) { setTimeout(() => i.focus(), 30); i.onkeydown = (e) => { if (e.key === 'Enter') done(i.value); if (e.key === 'Escape') done(null); }; }
    });
  }
  menu(x, y, items) {
    const m = $('#menu');
    m.innerHTML = items.map((it, i) => it.sep ? '<hr>' : `<button data-i="${i}" class="${it.cls || ''}">${esc(it.label)}</button>`).join('');
    m.style.left = Math.min(x, innerWidth - 240) + 'px'; m.style.top = Math.min(y, innerHeight - items.length * 34 - 10) + 'px';
    m.classList.add('open');
    $$('button', m).forEach(b => b.onclick = () => { this.closeMenu(); items[+b.dataset.i].fn(); });
  }
  closeMenu() { $('#menu')?.classList.remove('open'); }

  // Activity log: every message is kept in the inbox; only the newest few pop up, duplicates are merged.
  log(msg, kind) {
    const last = this.activity[0];
    if (last && last.msg === msg && Date.now() - last.t < 15000) { last.n = (last.n || 1) + 1; last.t = Date.now(); return false; }
    this.activity.unshift({ msg, kind, t: Date.now() }); if (this.activity.length > 80) this.activity.length = 80;
    if (!$('#cmd.open') && !this._inboxOpen) { this.unread++; this.renderBadge(); }
    return true;
  }
  renderBadge() { const b = $('#inboxBadge'); if (b) { b.textContent = this.unread > 9 ? '9+' : this.unread || ''; b.classList.toggle('on', this.unread > 0); } }
  note(msg, kind = 'info') { this.log(msg, kind); }
  toast(msg, kind = 'info', ms = 3500) {
    if (!this.log(msg, kind)) return;
    const box = $('#toasts');
    const t = document.createElement('div'); t.className = `toast ${kind}`; t.textContent = msg;
    t.onclick = () => t.remove();
    box.appendChild(t);
    const life = Math.min(ms, kind === 'alert' ? 8000 : 4500);
    setTimeout(() => t.classList.add('out'), life); setTimeout(() => t.remove(), life + 400);
    while (box.children.length > 3) box.firstChild.remove();
  }
  inbox() {
    this.unread = 0; this.renderBadge(); this._inboxOpen = true;
    const al = this.app.alerts, ago2 = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`; };
    this.modal('Alerts & activity', `
      <div class="ib-head"><h4>Price alerts</h4><button class="btn sm" data-new>${icon('bell', 13)} New alert</button></div>
      ${al.length ? `<div class="ib-list">${al.map(a => `<div class="ib-row"><b>${esc(a.symbol)}</b><span>${a.cond === 'cross' ? 'crosses' : a.cond} ${fmtPrice(a.price)}</span><small>${esc(a.note || '')}</small><span class="${a.active ? 'up' : 'muted'}">${a.active ? 'active' : 'fired'}</span>${a.active ? '' : `<button data-rearm="${a.id}">Re-arm</button>`}<button data-del="${a.id}" title="Delete">${icon('x', 13)}</button></div>`).join('')}</div>` : '<p class="muted">No alerts. Right-click / long-press the chart or press Alt+A to set one at a price.</p>'}
      <div class="ib-head"><h4>Activity</h4>${this.activity.length ? '<button class="btn sm" data-clear>Clear</button>' : ''}</div>
      ${this.activity.length ? `<div class="ib-list">${this.activity.map(x => `<div class="ib-act k-${x.kind}"><span>${esc(x.msg)}${x.n > 1 ? ` <small>×${x.n}</small>` : ''}</span><small>${ago2(x.t)}</small></div>`).join('')}</div>` : '<p class="muted">Fills, coach notes, rule warnings and data changes show up here.</p>'}`, (b) => {
      $('[data-new]', b).onclick = () => this.alertModal();
      $('[data-clear]', b)?.addEventListener('click', () => { this.activity = []; this.inbox(); });
      $$('[data-del]', b).forEach(x => x.onclick = () => { this.app.removeAlert(x.dataset.del); this.inbox(); });
      $$('[data-rearm]', b).forEach(x => x.onclick = () => { const a = al.find(y => y.id === x.dataset.rearm); if (a) { a.active = true; this.app.syncSubscriptions(); this.app.panes.forEach(p => p.refreshOverlays()); this.app.save(); } this.inbox(); });
      this._onModalClose = () => { this._inboxOpen = false; };
    }, 'wide');
  }
  sound(freq = 880, dur = 0.12) {
    if (!this.app.state.prefs.sound) return;
    try {
      this.audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = this.audio.createOscillator(), g = this.audio.createGain();
      o.frequency.value = freq; o.type = 'sine'; g.gain.setValueAtTime(0.08, this.audio.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, this.audio.currentTime + dur);
      o.connect(g).connect(this.audio.destination); o.start(); o.stop(this.audio.currentTime + dur);
    } catch {}
  }
  exportCSV() {
    const a = this.app.activeEngine.a;
    const rows = [['closed', 'symbol', 'side', 'qty', 'entry', 'exit', 'net_pnl', 'return_pct', 'fees', 'hold_min', 'setup', 'mood', 'rating', 'notes']];
    for (const t of a.trades) { const j = a.journal[t.id] || {}; rows.push([new Date(t.closedAt).toISOString(), t.symbol, t.side, t.qty, t.entry, t.exit, t.pnl.toFixed(2), t.returnPct.toFixed(3), t.fees.toFixed(2), (t.holdMs / 60000).toFixed(1), j.setup || '', j.mood || '', j.rating || '', (j.notes || '').replace(/\n/g, ' ')]); }
    this.download('dare-trade-journal.csv', rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  }
  download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
}
