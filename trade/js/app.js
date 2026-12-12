// DARE Trade — app core: state, persistence, data routing, replay, alerts, hotkeys.
import { Engine, newAccount } from './engine.js';
import { Market, DEFAULT_WATCHLIST, isCrypto } from './data.js';
import { ChartPane } from './chart.js';
import { UI } from './ui.js';
import { Rules } from './rules.js';
import { Coach } from './coach.js';
import { Academy } from './academy.js';
import { Palette } from './palette.js';
import { Sync } from './sync.js';
import { Tour } from './tour.js';
import { Home } from './home.js';
import { Mode } from './mode.js';
import { Store } from './store.js';
import { Courses } from './courses.js';

const KEY = 'dare-trade:v1';
const uid = () => Math.random().toString(36).slice(2, 10);

function loadState() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!s) {
    const main = newAccount('Main ($100K)');
    s = {
      accounts: [main], activeId: main.id,
      replayAccount: newAccount('Replay', { startingBalance: 100000 }),
      watchlist: [...DEFAULT_WATCHLIST], alerts: [], drawings: {},
      layout: 1, panes: [{ symbol: 'BTC-USD', tf: '5m', type: 'candles' }],
      prefs: {},
      onboarded: false,
    };
  }
  s.prefs = { theme: 'dark', sound: true, notify: false, demo: false, name: '', hotkeys: true, confirmOrders: false, drawColor: null, stickyTool: false, accent: 'violet',
    enforceHours: true, pdtRule: true, ssrRule: true, halts: true, tilt: true, tiltLosses: 3, tiltCooldown: 15, checklist: true, ...s.prefs };
  if (s.prefs.drawColor === '#f5b942') s.prefs.drawColor = null; // follow the theme accent
  for (const p of s.panes || []) for (const i of p.indicators || []) if (i.color === '#f5b942' || i.color === '#e0e0e0') i.color = '#a1a1aa';
  if (!s.prefs.mode) s.prefs.mode = (s.accounts || []).reduce((n, a) => n + (a.trades?.length || 0), 0) >= 10 ? 'pro' : 'beginner';
  s.prefs.checklistMode ||= s.prefs.checklist === false ? 'off' : 'every'; // every entry | first entry of each session | off
  s.learn ||= { done: {}, xp: 0, drillBest: {}, seen: {}, group: 'DARE' };
  return s;
}

class App {
  constructor() {
    this.state = loadState();
    document.documentElement.dataset.theme = this.state.prefs.theme;
    document.documentElement.dataset.accent = this.state.prefs.accent || 'violet';
    this.market = new Market();
    this.market.demo = this.state.prefs.demo;
    this.lastPx = {};
    this.rules = new Rules(this);
    this.coach = new Coach(this);
    this.engine = this.makeEngine(this.account);
    this.panes = []; this.activePane = null;
    this.tool = 'cursor'; this.subs = new Map();
    this.replay = null;
    this.ui = new UI(this);
    this.academy = new Academy(this);
    this.palette = new Palette(this);
    this.sync = new Sync(this);
    this.tour = new Tour(this);
    this.home = new Home(this);
    this.mode = new Mode(this);
    this.store = new Store(this);
    this.courses = new Courses(this);
  }

  get account() { return this.state.accounts.find(a => a.id === this.state.activeId) || this.state.accounts[0]; }
  get alerts() { return this.state.alerts; }
  get watchlist() { return this.state.watchlist; }
  get drawColor() { return this.state.prefs.drawColor; }
  get stickyTool() { return this.state.prefs.stickyTool; }
  get activeEngine() { return this.replay ? this.replay.engine : this.engine; }
  engineFor(pane) { return this.replay && this.replay.pane === pane ? this.replay.engine : this.engine; }

  makeEngine(account, replay = false) {
    const e = new Engine(account, { onEvent: (t, d) => this.onEngineEvent(t, d, replay, e) });
    e.isReplay = replay;
    this.rules.install(e, { replay });
    if (!replay) for (const [s, p] of Object.entries(this.lastPx || {})) e.prices[s] = p;
    return e;
  }

  start() {
    this.ui.mount();
    this.buildLayout();
    this.warned = new Set();
    this.market.onStatus((st, sym) => {
      this.ui.renderStatus(st);
      if (!sym) return;
      const kind = isCrypto(sym) ? 'crypto' : 'stocks';
      if (kind === 'crypto' && !this.cryptoOnDemo) {
        this.cryptoOnDemo = true; // move every crypto stream (some were opened on Coinbase) to the demo market
        for (const [s, u] of this.subs) if (isCrypto(s)) {
          this.market.fallback.add(s);
          if (typeof u === 'function') { u(); this.subs.set(s, this.market.subscribe(s, m => this.onTick(m))); }
        }
      }
      if (this.warned.has(kind)) return; this.warned.add(kind);
      this.ui.note(kind === 'crypto' ? 'Live crypto data is unreachable right now — showing demo prices' : st.alpaca === 'not-configured' ? 'Stock data isn\'t connected yet — stocks show demo prices (see Settings → Data)' : 'Live stock data is unreachable — showing demo prices', 'warn');
      this.ui.renderWatch();
    });
    this.syncSubscriptions();
    setInterval(() => { this.engine.snapshot(); this.engine.rollDay(); }, 15000);
    setInterval(() => this.rules.evaluate(this.engine), 3000);
    setInterval(() => { if (!document.hidden) this.academy.reportAll(); }, 300000);
    setInterval(() => this.save(), 5000);
    window.addEventListener('beforeunload', () => this.save());
    document.addEventListener('keydown', e => this.hotkey(e));
    this.ui.refreshAll();
    this.mode.apply();
    this.home.ready = true;
    if (/^#tour$/i.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search); this.state.onboarded = true; setTimeout(() => this.tour.start(), 800); }
    else if (!this.state.onboarded) this.ui.welcome();
    else if (!/[?&](purchase|code)=/.test(location.search)) this.home.show(); // every launch starts on the home screen; Resume returns to where you left off
  }

  save() {
    if (this.frozen) return;
    try {
      this.state.layoutPanes = undefined;
      this.state.panes = this.panes.map(p => ({ symbol: p.symbol, tf: p.tf, type: p.type, indicators: p.indicators.map(i => ({ id: i.id, params: i.params, color: i.color })) }));
      localStorage.setItem(KEY, JSON.stringify(this.state));
    } catch (e) { console.warn('save failed', e); }
  }
  saveDrawings() { clearTimeout(this._ds); this._ds = setTimeout(() => this.save(), 300); }
  drawingsFor(sym) { return (this.state.drawings[sym] ||= []); }

  // ---------- layout ----------
  buildLayout() {
    const host = document.getElementById('charts');
    this.panes.forEach(p => p.destroy()); this.panes = [];
    host.innerHTML = ''; host.dataset.layout = this.state.layout;
    const n = this.state.layout;
    const cfgs = this.state.panes;
    const fallbackSyms = ['BTC-USD', 'ETH-USD', 'SOL-USD', 'AAPL'];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div'); host.appendChild(el);
      const cfg = cfgs[i] || { symbol: fallbackSyms[i] || 'BTC-USD', tf: cfgs[0]?.tf || '5m', type: 'candles', indicators: [{ id: 'volume' }] };
      this.panes.push(new ChartPane(this, el, cfg));
    }
    this.setActivePane(this.panes[0]);
  }
  setLayout(n) { if (n > 1 && !this.store.allow('layouts')) return; if (this.replay) this.stopReplay(); this.save(); this.state.layout = n; this.buildLayout(); this.syncSubscriptions(); this.save(); }

  setActivePane(p) {
    if (this.activePane === p) return;
    this.activePane = p;
    this.panes.forEach(x => x.el.classList.toggle('active', x === p && this.panes.length > 1));
    if (this.subs) this.syncSubscriptions();
    this.ui.onActivePane(p);
  }
  onPaneLoaded(p) { if (p === this.activePane) this.ui.onActivePane(p); }

  setTool(t) { this.tool = t; this.ui.renderTools(); document.body.classList.toggle('drawing', t !== 'cursor'); this.panes.forEach(p => { p.draft = null; p.dirty = true; }); }

  // ---------- data routing ----------
  neededSymbols() {
    const s = new Set(this.watchlist);
    this.panes.forEach(p => { if (!p.scenario) s.add(p.symbol); });
    Object.keys(this.engine.a.positions).forEach(x => s.add(x));
    this.engine.a.orders.forEach(o => s.add(o.symbol));
    this.alerts.filter(a => a.active).forEach(a => s.add(a.symbol));
    return s;
  }
  syncSubscriptions() {
    const need = this.neededSymbols();
    for (const [sym, unsub] of this.subs) if (!need.has(sym)) { if (typeof unsub === 'function') unsub(); this.subs.delete(sym); }
    for (const sym of need) if (!this.subs.has(sym)) {
      // stocks/crypto that already failed fall back to simulation automatically inside Market
      const go = async () => {
        if (!isCrypto(sym) && !this.market.demo && this.market.status.alpaca === 'unknown') await this.market.history(sym, '1D').catch(() => {});
        if (!isCrypto(sym) && this.market.status.alpaca === 'not-configured') this.market.fallback.add(sym);
        if (isCrypto(sym) && this.market.status.coinbase === 'offline') this.market.fallback.add(sym);
        if (this.subs.get(sym) !== 'pending') return;
        this.subs.set(sym, this.market.subscribe(sym, m => this.onTick(m)));
      };
      this.subs.set(sym, 'pending'); go();
    }
    this.ui.loadWatchStats();
    const focus = new Set(this.panes.filter(p => !p.scenario).map(p => p.symbol));
    if (this.activePane && !this.activePane.scenario) focus.add(this.activePane.symbol);
    Object.keys(this.engine.a.positions).forEach(s => focus.add(s)); this.engine.a.orders.forEach(o => focus.add(o.symbol));
    this.market.setFocus([this.activePane?.symbol, ...focus].filter(Boolean));
  }
  resubscribeAll() {
    for (const [, unsub] of this.subs) if (typeof unsub === 'function') unsub();
    this.subs.clear(); this.market.fallback.clear();
    this.syncSubscriptions(); this.panes.forEach(p => p.load());
  }

  onTick(m) {
    if (m.type === 'ref') { if (m.open24) this.ui.ref[m.symbol] = m.open24; return; }
    const sym = m.symbol, px = m.price;
    if (!(px > 0)) return;
    const prev = this.lastPx[sym];
    this.lastPx[sym] = px;
    if (m.bid && m.ask) this.engine.setQuote(sym, m.bid, m.ask);
    this.rules.onTick(sym, px);
    this.engine.onPrice(sym, px, Date.now(), m.size || 0);
    this.panes.forEach(p => p.onTrade(m));
    if (prev != null) this.checkAlerts(sym, prev, px);
    this.ui.onTick(m);
  }

  onEngineEvent(type, d, replay, eng) {
    if (eng) this.coach.onEvent(eng, type, d);
    if (!replay) this.mode.explain(type, d);
    if (['fill', 'order', 'cancel', 'reject'].includes(type)) setTimeout(() => this.ui.renderTicketActions?.(), 0);
    if (type === 'fill' && !replay && eng) this.rules.evaluate(eng);
    if (type === 'fill') {
      const f = d.fill;
      this.ui.toast(`${replay ? '[Replay] ' : ''}${f.partial ? `Partial fill (${+d.order.filledQty.toFixed(6)} of ${+d.order.qty.toFixed(6)})` : 'Filled'}: ${f.side.toUpperCase()} ${+f.qty.toFixed(6)} ${f.symbol} @ ${f.price.toFixed(f.price < 1 ? 6 : 2)}${d.order.label ? ` · ${d.order.label}` : ''}`, f.side === 'buy' ? 'buy' : 'sell');
      this.ui.sound(f.side === 'buy' ? 880 : 660);
      if (d.closed && !replay) this.academy.reportSoon();
      if (d.closed) setTimeout(() => this.courses.check(), 300);
      if (d.closed) {
        const t = d.closed;
        setTimeout(() => this.ui.toast(`Closed ${t.symbol} ${t.side}: ${t.pnl >= 0 ? '+' : '-'}$${Math.abs(t.pnl).toFixed(2)}`, t.pnl >= 0 ? 'buy' : 'sell'), 150);
      }
      if (!replay) this.engine.snapshot();
    }
    if (type === 'margin') {
      if (d.type === 'warning') this.ui.toast(`Margin warning: equity $${d.equity.toFixed(0)} is close to the maintenance requirement ($${d.requirement.toFixed(0)}). Reduce size or the broker will liquidate.`, 'warn', 9000);
      else { this.ui.toast(`MARGIN CALL: equity fell below maintenance ($${d.requirement.toFixed(0)}). Positions were liquidated, largest first.`, 'alert', 12000); this.ui.sound(200, 0.4); }
    }
    if (type === 'fee' && d.kind === 'borrow') this.ui.note(`Short borrow fee charged: $${d.amount.toFixed(2)}`, 'info');
    if (type === 'reject') { this.ui.toast(`Order rejected: ${d.reason}`, 'warn'); this.ui.sound(220); }
    if (type === 'trigger') this.ui.toast(`Stop triggered: ${d.symbol} ${d.side} stop-limit now working at ${d.limitPrice}`, 'info');
    this.panes.forEach(p => p.refreshOverlays());
    this.ui.refreshAccountSoon();
    if (!replay && (type === 'order' || type === 'fill')) this.syncSubscriptions();
    this.saveDrawings();
  }

  moveLine(line, price) {
    if (line.kind === 'order') {
      const e = this.activeEngine;
      const o = e.a.orders.find(x => x.id === line.id);
      if (!o) return;
      if (o.type === 'trailing_stop') { this.ui.toast('Trailing stops follow price automatically — edit the trail amount instead', 'info'); this.panes.forEach(p => p.refreshOverlays()); return; }
      e.modify(o.id, { [line.field]: +price.toFixed(8) });
      this.ui.toast(`Moved ${o.label || o.type} to ${price.toFixed(price < 1 ? 6 : 2)}`, 'info');
    } else if (line.kind === 'alert') {
      const a = this.alerts.find(x => x.id === line.id); if (a) { a.price = price; a.cond = price > (this.lastPx[a.symbol] || 0) ? 'above' : 'below'; }
      this.save();
    }
    this.panes.forEach(p => p.refreshOverlays()); this.ui.refreshAll();
  }

  // ---------- alerts ----------
  addAlert({ symbol, price, cond = 'cross', note = '' }) {
    price = +(+price).toFixed(+price >= 1 ? 2 : 6);
    this.alerts.push({ id: uid(), symbol, price, cond, note, active: true, createdAt: Date.now() });
    this.ui.toast(`Alert set: ${symbol} ${cond === 'cross' ? 'crosses' : cond} ${price.toLocaleString(undefined, { maximumFractionDigits: price >= 1 ? 2 : 6 })}`, 'info');
    if (this.state.prefs.notify && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    this.syncSubscriptions(); this.panes.forEach(p => p.refreshOverlays()); this.ui.refreshAll(); this.save();
  }
  removeAlert(id) { this.state.alerts = this.alerts.filter(a => a.id !== id); this.panes.forEach(p => p.refreshOverlays()); this.ui.refreshAll(); this.save(); }
  checkAlerts(sym, prev, px) {
    for (const a of this.alerts) {
      if (!a.active || a.symbol !== sym) continue;
      const up = prev < a.price && px >= a.price, down = prev > a.price && px <= a.price;
      if ((a.cond === 'above' && up) || (a.cond === 'below' && down) || (a.cond === 'cross' && (up || down))) {
        a.active = false; a.firedAt = Date.now();
        const msg = `${sym} ${up ? 'crossed above' : 'crossed below'} ${a.price}${a.note ? ` — ${a.note}` : ''}`;
        this.ui.toast(msg, 'alert', 8000); this.ui.sound(1040, 0.25); setTimeout(() => this.ui.sound(1320, 0.2), 180);
        if (this.state.prefs.notify && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('DARE Trade alert', { body: msg, icon: 'icons/icon-192.png' }); } catch {} }
        this.panes.forEach(p => p.refreshOverlays()); this.ui.refreshAll(); this.save();
      }
    }
  }

  // ---------- replay ----------
  beginReplayPick() {
    const p = this.activePane; if (!p || !p.bars.length) return;
    if (this.replay) return this.stopReplay();
    p.replayPick = true;
    this.ui.toast('Bar Replay: tap the chart where you want to start (or use Random)', 'info', 6000);
    this.ui.showReplayBar(true, true);
  }
  startReplayAt(pane, idx) {
    if (this.replay) this.stopReplay(true);
    const engine = this.makeEngine(this.state.replayAccount, true);
    this.replay = { pane, engine, timer: null, speed: 1, startedAt: Date.now(), reveal: pane.scenario?.reveal || null };
    pane.enterReplay(idx);
    const last = pane.bars[pane.bars.length - 1];
    engine.onPrice(pane.symbol, last.close, last.time * 1000);
    this.ui.showReplayBar(true); this.ui.onActivePane(pane); this.ui.refreshAll();
    document.body.classList.add('replaying');
  }
  // Replay Lab: load a scenario (synthetic or historical) into the active pane and start replay
  startScenario({ bars, tf = '5m', label, blind, startIdx = 90, reveal }) {
    if (this.replay) this.stopReplay(true);
    const p = this.activePane;
    p.loadScenario(bars, tf, blind ? 'MYSTERY' : label, { blind, reveal });
    this.startReplayAt(p, startIdx);
    this.ui.toast(blind ? 'Blind replay: symbol and time are hidden. Press Play or the right arrow key to step. Exit to reveal.' : `Replay: ${label}. Press Play or the right arrow key to step.`, 'info', 6000);
    if (innerWidth < 900) this.ui.setView('chart');
  }
  replayRandom() {
    if (this.replay?.pane?.scenario) { const s = this.replay.pane.scenario; this.stopReplay(true); this.startScenario({ ...s, bars: s.bars, startIdx: 60 + Math.floor(Math.random() * Math.max(1, s.bars.length - 150)) }); return; }
    const p = this.replay?.pane || this.activePane; if (!p) return;
    p.replayPick = false;
    const all = p.replay?.all || p.bars;
    if (this.replay) { this.stopReplay(true); }
    const idx = 60 + Math.floor(Math.random() * Math.max(1, all.length - 200));
    this.startReplayAt(p, idx);
  }
  replayStep() {
    const r = this.replay; if (!r) return;
    const bar = r.pane.replayStep();
    if (!bar) { this.replayPause(); this.ui.toast('Replay reached the latest bar', 'info'); return; }
    r.engine.onBar(r.pane.symbol, bar);
    r.pane.refreshPositionLine();
    this.ui.refreshAccountSoon();
  }
  replayPlay() {
    const r = this.replay; if (!r) return;
    clearInterval(r.timer); r.playing = true;
    r.timer = setInterval(() => this.replayStep(), 1000 / r.speed);
    this.ui.showReplayBar(true);
  }
  replayPause() { const r = this.replay; if (!r) return; clearInterval(r.timer); r.playing = false; this.ui.showReplayBar(true); }
  replaySpeed(s) { const r = this.replay; if (!r) return; r.speed = s; if (r.playing) this.replayPlay(); this.ui.showReplayBar(true); }
  stopReplay(silent) {
    const r = this.replay;
    this.panes.forEach(p => p.replayPick = false);
    if (!r) { this.ui.showReplayBar(false); return; }
    clearInterval(r.timer);
    r.engine.cancelAll(); r.engine.flatten();
    this.replay = null;
    r.pane.exitReplay();
    document.body.classList.remove('replaying');
    if (!silent) { this.ui.showReplayBar(false); this.ui.toast('Replay ended — results are in Performance → Replay practice', 'info'); }
    if (r.reveal && !silent) {
      const tr = r.engine.a.trades.filter(t => t.closedAt >= r.startedAt), net = tr.reduce((s, t) => s + t.pnl, 0), clean = tr.filter(t => !t.flags?.length).length;
      this.ui.modal('Replay revealed', `<div class="reveal"><h3>${r.reveal.title}</h3><p>${r.reveal.story}</p><p>You took <b>${tr.length}</b> trade${tr.length === 1 ? '' : 's'} · net <b class="${net >= 0 ? 'up' : 'down'}">${net >= 0 ? '+' : '-'}$${Math.abs(net).toFixed(2)}</b> · ${clean}/${tr.length} clean executions.</p></div><button class="btn primary" id="rvOk">Got it</button>`, (b) => { b.querySelector('#rvOk').onclick = () => this.ui.closeModal(); });
    }
    this.ui.onActivePane(this.activePane); this.ui.refreshAll(); this.save();
    setTimeout(() => this.sync?.check(), 500);
  }

  // Swap in a whole new state (from sync) without reloading the page
  replaceState(obj) {
    obj.sync = this.state.sync;
    this.state = obj;
    this.engine = this.makeEngine(this.account);
    for (const [s, p] of Object.entries(this.lastPx)) this.engine.prices[s] = p;
    this.panes.forEach(p => { p.refreshOverlays(); p.dirty = true; });
    this.syncSubscriptions(); this.ui.refreshAll(); this.ui.renderTicket(); this.academy.rerender();
    this.save();
  }

  // ---------- accounts ----------
  switchAccount(id) {
    if (this.replay) this.stopReplay();
    this.state.activeId = id;
    this.engine = this.makeEngine(this.account);
    for (const [s, p] of Object.entries(this.lastPx)) this.engine.prices[s] = p;
    this.panes.forEach(p => p.refreshOverlays()); this.syncSubscriptions(); this.ui.refreshAll(); this.save();
  }
  createAccount(name, balance) {
    if (this.state.accounts.length >= 1 && !this.store.allow('accounts')) return;
    const a = newAccount(name, { ...this.account.settings, startingBalance: +balance });
    this.state.accounts.push(a); this.switchAccount(a.id);
  }
  resetAccount(id = this.state.activeId) {
    const old = this.state.accounts.find(a => a.id === id); if (!old) return;
    const fresh = newAccount(old.name, old.settings); fresh.id = old.id;
    this.state.accounts[this.state.accounts.indexOf(old)] = fresh;
    if (id === this.state.activeId) this.switchAccount(id);
  }
  resetReplayAccount() { this.state.replayAccount = newAccount('Replay', this.state.replayAccount.settings); this.save(); this.ui.refreshAll(); }
  deleteAccount(id) {
    if (this.state.accounts.length < 2) return;
    this.state.accounts = this.state.accounts.filter(a => a.id !== id);
    if (this.state.activeId === id) this.switchAccount(this.state.accounts[0].id); else this.save();
  }

  setAccent(id) {
    this.state.prefs.accent = id; document.documentElement.dataset.accent = id;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#0d0d0f');
    this.panes.forEach(p => p.applyTheme()); this.ui.drawEquity?.(); this.save();
  }
  setDemo(on) {
    this.state.prefs.demo = on; this.market.demo = on; this.warned.clear(); this.cryptoOnDemo = false; this.resubscribeAll(); this.ui.renderStatus(this.market.status); this.save();
  }

  // ---------- hotkeys ----------
  hotkey(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); this.palette.isOpen() ? this.palette.close() : this.palette.open(); return; }
    if (this.palette.isOpen()) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { this.setTool('cursor'); this.panes.forEach(p => { p.selected = null; p.replayPick = false; p.dirty = true; }); this.ui.closeMenu(); this.ui.closeModal(); document.querySelector('#termbox')?.classList.remove('open'); return; }
    if ((k === 'delete' || k === 'backspace') && this.activePane?.selected) { e.preventDefault(); this.activePane.deleteSelected(); return; }
    if (!this.state.prefs.hotkeys) return;
    const sym = this.activePane?.symbol;
    if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const map = { b: () => this.ui.quickMarket('buy'), s: () => this.ui.quickMarket('sell'), f: () => this.activeEngine.flatten(sym), c: () => this.activeEngine.cancelAll(sym), r: () => this.activeEngine.reverse(sym) };
      if (map[k]) { e.preventDefault(); map[k](); return; }
    }
    if (e.altKey && !e.ctrlKey) {
      const tools = { t: 'trend', h: 'hline', v: 'vline', r: 'rect', f: 'fib', l: 'long', s: 'short', m: 'measure', n: 'text', y: 'ray' };
      if (tools[k] || tools[e.code?.replace('Key', '').toLowerCase()]) { e.preventDefault(); this.setTool(tools[k] || tools[e.code.replace('Key', '').toLowerCase()]); return; }
      if (k === 'i' || e.code === 'KeyI') { e.preventDefault(); this.ui.inbox(); return; }
      if (k === 'a' || e.code === 'KeyA') { e.preventDefault(); const p = this.activePane; const px = this.lastPx[p.symbol]; if (px) this.addAlert({ symbol: p.symbol, price: px, cond: 'cross' }); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.replay) {
      if (k === ' ') { e.preventDefault(); this.replay.playing ? this.replayPause() : this.replayPlay(); return; }
      if (k === 'arrowright') { e.preventDefault(); this.replayStep(); return; }
    }
    const tfs = { 1: '1m', 2: '5m', 3: '15m', 4: '30m', 5: '1h', 6: '4h', 7: '1D' };
    if (tfs[k] && this.activePane) { this.activePane.setTimeframe(tfs[k]); this.ui.renderTop(); return; }
    if (k === '/') { e.preventDefault(); this.palette.open(); return; }
    if (/^[a-z]$/.test(k) && !e.shiftKey && !document.querySelector('.modal.open, .academy.open')) { e.preventDefault(); this.palette.open(e.key.toUpperCase(), 'symbols'); }
  }
}

const app = new App();
window.dareTrade = app;
app.start();

// Auto-update: when a new version is deployed, reload into it (the home screen's Resume brings you back).
const BUILD = '2026.12.12-1';
async function checkUpdate() {
  try {
    if (document.hidden || window.dareTrade?.replay) return;
    const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) return;
    const { v } = await r.json();
    if (!v || v === BUILD) return;
    const last = +sessionStorage.getItem('dt-upd') || 0; if (Date.now() - last < 60000) return; // never loop
    sessionStorage.setItem('dt-upd', Date.now());
    window.dareTrade?.save?.();
    const reg = await navigator.serviceWorker?.getRegistration?.(); await reg?.update?.().catch(() => {});
    location.reload();
  } catch { }
}
if (location.protocol === 'https:') { setTimeout(checkUpdate, 3000); setInterval(checkUpdate, 600000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); }); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
