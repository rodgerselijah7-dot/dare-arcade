// DARE Trade — command palette: one search box for symbols, actions, chart tools, Academy content and glossary terms.
import { TIMEFRAMES, isCrypto, POPULAR_STOCKS } from './data.js';
import { INDICATORS } from './indicators.js';
import { DRAW_TOOLS } from './chart.js';
import { GLOSSARY, MODULES, SETUPS } from './learn.js';
import { DRILLS } from './drills.js';
import { FAMOUS } from './scenarios.js';
import { icon } from './icons.js';
import { ACCENTS } from './ui.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GROUP_ORDER = ['Recent', 'Symbols', 'Trade', 'Chart', 'Go to', 'Practice', 'Learn', 'Glossary', 'Settings'];

export class Palette {
  constructor(app) { this.app = app; this.sel = 0; this.items = []; }

  commands() {
    const A = this.app, ui = A.ui, ac = A.academy, p = A.activePane, sym = p?.symbol, eng = A.activeEngine;
    const mob = () => innerWidth < 900;
    const bottom = (t) => () => { ui.btab = t; ui.renderBottom(); ui.saveUI(); if (mob()) ui.setView('portfolio'); };
    const c = [];
    const add = (g, label, run, { kw = '', sub = '', ic = '', key = '' } = {}) => c.push({ g, label, run, kw: kw.toLowerCase(), sub, ic, key });
    // trade
    const pos = eng.a.positions[sym];
    add('Trade', `Buy ${sym} at market`, () => ui.quickMarket('buy'), { kw: 'long enter purchase', ic: 'bolt', key: 'Shift B' });
    add('Trade', `Sell ${sym} at market`, () => ui.quickMarket('sell'), { kw: 'short exit', ic: 'bolt', key: 'Shift S' });
    if (pos) {
      add('Trade', `Close ${sym} position`, () => eng.flatten(sym), { kw: 'flatten exit', ic: 'x', key: 'Shift F' });
      add('Trade', `Reverse ${sym} position`, () => eng.reverse(sym), { kw: 'flip', key: 'Shift R' });
      add('Trade', `Add take profit / stop loss to ${sym}`, () => ui.protectModal(sym), { kw: 'protect oco bracket tp sl' });
    }
    add('Trade', 'Flatten all positions', async () => { if (await ui.ask('Close every position and cancel all orders?', { danger: true, ok: 'Flatten all' })) eng.flatten(); }, { kw: 'close everything panic', ic: 'x' });
    add('Trade', `Cancel all ${sym} orders`, () => eng.cancelAll(sym), { kw: 'orders', key: 'Shift C' });
    add('Trade', `New price alert on ${sym}`, () => ui.alertModal(), { kw: 'notify bell', ic: 'bell', key: 'Alt A' });
    add('Trade', 'Alerts & activity inbox', () => ui.inbox(), { kw: 'notifications log history messages', ic: 'bell', key: 'Alt I' });
    // chart
    for (const t of TIMEFRAMES) add('Chart', `Timeframe ${t.id}`, () => { p.setTimeframe(t.id); ui.renderTop(); }, { kw: 'interval tf minute hour day', key: String(TIMEFRAMES.indexOf(t) + 1) });
    for (const [v, n] of [['candles', 'Candles'], ['hollow', 'Hollow candles'], ['ha', 'Heikin Ashi'], ['bars', 'OHLC bars'], ['line', 'Line'], ['area', 'Area'], ['baseline', 'Baseline']]) add('Chart', `Chart type: ${n}`, () => { p.setType(v); ui.renderTop(); }, { kw: 'style' });
    for (const n of [1, 2, 4]) add('Chart', `Layout: ${n} chart${n > 1 ? 's' : ''}`, () => { A.setLayout(n); ui.renderTop(); }, { kw: 'grid split multi' });
    for (const [id, d] of Object.entries(INDICATORS)) add('Chart', `Add indicator: ${d.name}`, () => p.addIndicator(id), { kw: `${id} study overlay`, ic: 'activity' });
    for (const t of DRAW_TOOLS.filter(t => t.id !== 'cursor')) add('Chart', `Draw: ${t.name}`, () => A.setTool(t.id), { kw: 'drawing tool line', ic: 'trend' });
    add('Chart', 'Reset chart view', () => { p.chart.timeScale().resetTimeScale(); p.chart.priceScale('right').applyOptions({ autoScale: true }); }, { kw: 'zoom fit' });
    add('Chart', `Clear drawings on ${sym}`, async () => { if (await ui.ask(`Clear all drawings on ${sym}?`, { danger: true })) { A.drawingsFor(sym).length = 0; A.saveDrawings(); A.panes.forEach(x => x.dirty = true); } }, { kw: 'erase remove' });
    // go to
    for (const [t, n] of [['positions', 'Positions'], ['orders', 'Working orders'], ['history', 'Order history & executions'], ['journal', 'Trade journal'], ['perf', 'Performance stats']]) add('Go to', n, bottom(t), { kw: 'portfolio', ic: 'briefcase' });
    for (const [t, n, ic] of [['home', 'Academy home', 'cap'], ['session', 'Session plan & report card', 'clipboard'], ['coach', 'Coach: Mastery Score & edge report', 'compass'], ['challenges', 'Challenges', 'flag'], ['community', 'Community: Weekly Cup, reviews, mentors', 'users'], ['calc', 'Calculators', 'calc'], ['glossary', 'Glossary', 'book'], ['lessons', 'Lessons', 'cap'], ['setups', 'Setup playbook', 'target'], ['drills', 'Drills', 'timer'], ['replay', 'Replay Lab', 'replay']]) add('Go to', n, () => ac.open(t), { kw: 'academy', ic });
    for (const [s, n] of [['account', 'Accounts'], ['trading', 'Trading costs & leverage'], ['rules', 'Market rules & discipline'], ['display', 'Display & sounds'], ['data', 'Market data & setup'], ['backup', 'Backup & restore'], ['keys', 'Keyboard shortcuts']]) add('Settings', `Settings: ${n}`, () => ui.settings(s), { kw: 'preferences options', ic: 'gear' });
    const pr = A.state.prefs;
    const toggle = (k, label, after) => add('Settings', `${pr[k] ? 'Turn off' : 'Turn on'}: ${label}`, () => { pr[k] = !pr[k]; A.save(); after?.(); ui.toast(`${label}: ${pr[k] ? 'on' : 'off'}`, 'info', 1500); ui.renderTicket(); }, { kw: 'toggle', ic: 'sliders' });
    for (const [m, n] of [['every', 'every entry'], ['first', 'first entry of each session'], ['off', 'off']]) add('Settings', `Pre-trade checklist: ${n}`, () => { pr.checklistMode = m; A.save(); ui.toast(`Checklist: ${n}`, 'info', 1500); }, { kw: 'checklist plan discipline toggle', ic: 'clipboard' });
    add('Learn', A.mode.beginner ? 'Switch to Pro mode (show every tool)' : 'Switch to Beginner mode (essentials only)', () => A.mode.set(A.mode.beginner ? 'pro' : 'beginner'), { kw: 'beginner pro mode simple advanced experience easy', ic: 'gear' });
    add('Learn', 'Home screen', () => A.home.show(), { kw: 'home start dashboard resume continue', ic: 'home' });
    add('Learn', 'Take the guided tour', () => A.tour.start(), { kw: 'help tutorial walkthrough how to start onboarding', ic: 'help' });
    toggle('tilt', 'Tilt guard'); toggle('sound', 'Sounds'); toggle('hotkeys', 'Trading hotkeys'); toggle('enforceHours', 'Market hours');
    add('Settings', pr.demo ? 'Use live market data' : 'Switch to demo market', () => A.setDemo(!pr.demo), { kw: 'simulated offline live data', ic: 'sliders' });
    add('Settings', `Theme: ${pr.theme === 'dark' ? 'Light' : 'Carbon (dark)'}`, () => { pr.theme = pr.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = pr.theme; A.panes.forEach(x => x.applyTheme()); A.save(); }, { kw: 'dark light mode color', ic: 'sliders' });
    for (const [id, n] of ACCENTS) add('Settings', `Accent color: ${n}`, () => A.setAccent(id), { kw: 'theme colour color style violet purple gold silver blue', ic: 'sliders' });
    add('Settings', 'Sync across devices', () => ui.settings('account'), { kw: 'phone computer backup cloud link device code', ic: 'replay' });
    add('Go to', 'Classroom: join a class or coach students', () => ac.open('classroom'), { kw: 'tutor teacher coach student class dashboard', ic: 'users' });
    add('Settings', 'Export journal as CSV', () => ui.exportCSV(), { kw: 'download spreadsheet' });
    // practice
    add('Practice', 'Start bar replay on this chart', () => A.beginReplayPick(), { kw: 'rewind history', ic: 'replay' });
    add('Practice', 'Blind replay (symbol & date hidden)', () => ac.blindReplay(), { kw: 'mystery random', ic: 'shuffle' });
    for (const f of FAMOUS) add('Practice', `Replay: ${f.title}`, () => ac.famous(f), { sub: `${f.sym} · ${f.date}`, kw: 'famous day history', ic: 'replay' });
    for (const [id, d] of Object.entries(DRILLS)) add('Practice', `Drill: ${d.name}`, () => ac.open('drills', id), { kw: 'quiz timed practice', ic: 'timer' });
    // learn
    for (const m of MODULES) for (const l of m.lessons) add('Learn', `Lesson: ${l.title}`, () => ac.open('lessons', l.id), { sub: m.name, kw: l.terms.join(' '), ic: 'cap' });
    for (const s of SETUPS) add('Learn', `Setup: ${s.name}`, () => ac.open('setups', s.id), { sub: s.summary, kw: 'pattern strategy', ic: 'target' });
    for (const t of GLOSSARY) add('Glossary', t.term, () => ac.term(t.id), { sub: t.def, kw: `${t.id} ${t.cat} define meaning what is`, ic: 'book' });
    return c;
  }

  score(item, q) {
    const l = item.label.toLowerCase();
    if (!q) return 1;
    if (l === q) return 10;
    if (l.startsWith(q)) return 6;
    if (l.split(/[\s:(·/-]+/).some(w => w.startsWith(q))) return 4;
    if (l.includes(q)) return 3;
    const words = q.split(/\s+/).filter(Boolean);
    const hay = `${l} ${item.kw} ${item.sub.toLowerCase()}`;
    if (words.every(w => hay.includes(w))) return item.g === 'Glossary' ? 1.2 : 1.5;
    return 0;
  }

  async open(q = '', mode) {
    this.mode = mode;
    const el = $('#cmd');
    el.innerHTML = `<div class="cmd-box"><div class="cmd-in">${icon('search', 18)}<input id="cmdQ" placeholder="${mode === 'symbols' ? 'Search symbols — BTC, ETH, AAPL, SPY…' : 'Search symbols, actions, indicators, lessons, terms…'}" autocomplete="off" autocapitalize="off" spellcheck="false"><kbd>Esc</kbd></div><div id="cmdR" class="cmd-r"></div>
      <div class="cmd-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> run</span><span><kbd>Esc</kbd> close</span></div></div>`;
    el.classList.add('open');
    const inp = $('#cmdQ');
    inp.value = q;
    this.cmds = mode === 'symbols' ? [] : this.commands();
    const run = async () => { await this.render(inp.value); };
    inp.oninput = run;
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.move(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Enter') { e.preventDefault(); this.exec(this.sel); }
      else if (e.key === 'Escape') { e.preventDefault(); this.close(); }
    };
    await run();
    setTimeout(() => { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 20);
  }

  async render(raw) {
    const q = raw.trim().toLowerCase(), token = (this.token = Math.random());
    let items = [];
    const recent = (this.app.state.ui?.recent || []).filter(s => s !== this.app.activePane?.symbol);
    if (!q) {
      items.push(...recent.slice(0, 5).map(s => this.symItem(s, 'Recent')));
      if (this.mode !== 'symbols') items.push(...this.cmds.filter(c => ['Trade', 'Go to'].includes(c.g)).slice(0, 12));
      else items.push(...this.app.watchlist.filter(s => !recent.includes(s)).map(s => this.symItem(s, 'Symbols')));
    } else {
      const syms = (await this.app.market.search(q)).slice(0, this.mode === 'symbols' ? 30 : 6);
      if (token !== this.token) return;
      if (this.mode === 'symbols') items.push(...syms.map(s => this.symItem(s, 'Symbols')));
      else {
        // symbols compete on relevance with commands: a known ticker that matches beats a guess
        const known = new Set([...this.app.watchlist, ...(this.app.state.ui?.recent || [])]);
        const listed = s => isCrypto(s) || POPULAR_STOCKS.includes(s);
        const symScore = s => { const l = s.toLowerCase(); if (!listed(s) && !known.has(s)) return 1; return known.has(s) && l.startsWith(q) ? 7 : l === q ? 5 : l.startsWith(q) ? 3.5 : 1; };
        const scored = [...syms.map(s => ({ c: this.symItem(s, 'Symbols'), s: symScore(s) })), ...this.cmds.map(c => ({ c, s: this.score(c, q) * ({ Glossary: 0.6, Learn: 0.85, Settings: 0.9 }[c.g] || 1) })).filter(x => x.s > 0)];
        const byGroup = {};
        for (const x of scored.sort((a, b) => b.s - a.s)) { (byGroup[x.c.g] ||= []).push(x.c); }
        const limits = { Glossary: q.length >= 2 ? 6 : 0, Learn: 5, Practice: 5, Chart: 8, Settings: 5, 'Go to': 6, Trade: 6 };
        const groups = Object.keys(byGroup).sort((a, b) => (scored.find(x => x.c.g === b)?.s || 0) - (scored.find(x => x.c.g === a)?.s || 0) || GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b));
        for (const g of groups) items.push(...byGroup[g].slice(0, limits[g] ?? 6));
      }
    }
    this.items = items; this.sel = 0;
    const R = $('#cmdR'); if (!R) return;
    let last = '';
    R.innerHTML = items.length ? items.map((it, i) => {
      const head = it.g !== last ? `<div class="cmd-g">${esc(it.g)}</div>` : ''; last = it.g;
      return `${head}<button class="cmd-i ${i === 0 ? 'on' : ''}" data-i="${i}">${it.ic ? icon(it.ic, 15) : '<span class="ic-sp"></span>'}<span class="cmd-l">${esc(it.label)}${it.sub ? `<small>${esc(it.sub.length > 90 ? it.sub.slice(0, 88) + '…' : it.sub)}</small>` : ''}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}</button>`;
    }).join('') : `<div class="empty">No results for “${esc(raw)}”</div>`;
    R.querySelectorAll('.cmd-i').forEach(b => { b.onclick = () => this.exec(+b.dataset.i); b.onmousemove = () => this.highlight(+b.dataset.i); });
  }

  symItem(s, g) {
    const px = this.app.lastPx[s];
    return { g, label: s, sub: `${isCrypto(s) ? 'Crypto' : 'US stock'}${px ? ` · ${px.toLocaleString(undefined, { maximumFractionDigits: px < 1 ? 6 : 2 })}` : ''}${this.app.watchlist.includes(s) ? ' · in watchlist' : ''}`, ic: 'chart',
      run: () => { this.app.activePane.setSymbol(s); this.app.ui.onActivePane(this.app.activePane); this.remember(s); if (innerWidth < 900) this.app.ui.setView('chart'); } };
  }
  remember(s) {
    const u = (this.app.state.ui ||= {});
    u.recent = [s, ...(u.recent || []).filter(x => x !== s)].slice(0, 8);
    this.app.save();
  }
  highlight(i) { this.sel = i; document.querySelectorAll('#cmdR .cmd-i').forEach(b => b.classList.toggle('on', +b.dataset.i === i)); }
  move(d) {
    if (!this.items.length) return;
    this.highlight((this.sel + d + this.items.length) % this.items.length);
    document.querySelector(`#cmdR .cmd-i[data-i="${this.sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  exec(i) { const it = this.items[i]; if (!it) return; this.close(); setTimeout(() => it.run(), 10); }
  close() { const el = $('#cmd'); el.classList.remove('open'); el.innerHTML = ''; }
  isOpen() { return $('#cmd').classList.contains('open'); }
}
