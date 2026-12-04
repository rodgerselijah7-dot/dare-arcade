// DARE Trade — home screen shown every time the app opens, with one tap to resume where you left off.
import { icon } from './icons.js';
import { MODULES, SETUPS, TERM } from './learn.js';
import { TIMEFRAMES } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const usd = (n, sign) => (sign && n > 0 ? '+' : n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const AC_NAMES = { home: 'Academy home', session: 'Session plan', coach: 'Coach', lessons: 'Lessons', setups: 'Setups', glossary: 'Glossary', calc: 'Calculators', drills: 'Drills', replay: 'Replay Lab', challenges: 'Challenges', classroom: 'Classroom', community: 'Community' };
const VIEW_NAMES = { chart: 'Chart', trade: 'Order ticket', watch: 'Markets', portfolio: 'Portfolio' };

export class Home {
  constructor(app) {
    this.app = app;
    this.place = { ...(app.state.ui?.place || { view: 'chart' }) }; // where the last visit ended (read before the UI resets it)
    this.ready = false;
  }

  // called by the UI whenever the user moves somewhere worth returning to
  track(place) {
    if (!this.ready || this.isOpen) return;
    const p = { view: place.view || 'chart' };
    if (p.view === 'academy') { p.tab = place.tab || 'home'; if (place.arg != null && ['lessons', 'setups', 'glossary', 'calc'].includes(p.tab)) p.arg = place.arg; }
    this.place = p;
    this.app.state.ui = { ...(this.app.state.ui || {}), place: p };
    clearTimeout(this._t); this._t = setTimeout(() => this.app.save(), 400);
  }

  get isOpen() { return document.body.classList.contains('home-open'); }

  describe(p = this.place) {
    const pane = this.app.state.panes?.[0] || {};
    const sym = this.app.activePane?.symbol || pane.symbol || '';
    const tf = TIMEFRAMES.find?.(t => t.id === (this.app.activePane?.tf || pane.tf))?.label || this.app.activePane?.tf || pane.tf || '';
    if (p.view === 'academy') {
      let sub = '';
      if (p.tab === 'lessons' && p.arg) for (const m of MODULES) { const l = m.lessons.find(x => x.id === p.arg); if (l) { sub = l.title; break; } }
      if (p.tab === 'setups' && p.arg) sub = SETUPS.find(s => s.id === p.arg)?.name || '';
      if (p.tab === 'glossary' && p.arg) sub = TERM[p.arg]?.term || '';
      return { title: `Academy · ${AC_NAMES[p.tab] || 'Home'}`, sub: sub || 'Pick up your learning where you stopped' };
    }
    if (p.view === 'chart') return { title: `${sym} chart`, sub: [tf && `${tf} timeframe`, this.app.state.layout > 1 ? `${this.app.state.layout}-chart layout` : ''].filter(Boolean).join(' · ') || 'Your last chart' };
    return { title: VIEW_NAMES[p.view] || 'Chart', sub: sym ? `Focused on ${sym}` : '' };
  }

  show() {
    const app = this.app, e = app.engine, a = app.account;
    let eq = 0, day = 0, pos = 0, ord = 0;
    try { eq = e.equity(); day = e.dayPnL(); pos = Object.keys(a.positions || {}).length; ord = (a.orders || []).length; } catch { }
    const r = this.describe();
    const h = new Date().getHours();
    const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const name = app.state.prefs?.name;
    const tiles = [['chart', 'chart', 'Chart', 'Trade live prices'], ['watch', 'list', 'Markets', 'Watchlist & movers'], ['lessons', 'cap', 'Lessons', 'Learn the craft'], ['drills', 'timer', 'Drills', 'Sharpen your reads'], ['replay', 'replay', 'Replay Lab', 'Trade famous days'], ['classroom', 'users', 'Classroom', 'Coach & students']];
    let el = $('#home');
    if (!el) { el = document.createElement('div'); el.id = 'home'; el.className = 'home'; document.body.appendChild(el); }
    el.innerHTML = `<div class="home-in">
      <div class="home-brand"><div class="wlogo">DARE<span>TRADE</span></div><p class="motto">Desired Ambitions Requires Execution</p></div>
      <p class="home-greet">${greet}${name ? `, ${esc(name)}` : ''}.</p>
      <button class="home-resume" data-resume><small>Continue where you left off</small><b>${esc(r.title)}</b>${r.sub ? `<span>${esc(r.sub)}</span>` : ''}<i>Resume ${icon('play', 14)}</i></button>
      <button class="home-tour" data-tour><i>${icon('compass', 20)}</i><span><b>Tour guide</b><small>Walk through every part of DARE Trade, one step at a time</small></span><em>Start</em></button>
      <div class="home-stats">
        <div><small>Equity</small><b>${usd(eq)}</b></div>
        <div><small>Today</small><b class="${day > 0 ? 'up' : day < 0 ? 'down' : ''}">${usd(day, true)}</b></div>
        <div><small>Positions</small><b>${pos}</b></div>
        <div><small>Working orders</small><b>${ord}</b></div>
      </div>
      <div class="home-tiles">${tiles.map(([id, ic, n, d]) => `<button data-go="${id}"><i>${icon(ic, 20)}</i><b>${n}</b><small>${d}</small></button>`).join('')}</div>
      <p class="home-foot">Practice only — paper money, real market prices. Nothing here is investment advice.</p>
    </div>`;
    el.querySelector('[data-resume]').onclick = () => this.resume();
    el.querySelector('[data-tour]').onclick = () => this.tour();
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => this.go(b.dataset.go));
    document.body.classList.add('home-open');
  }

  hide() { document.body.classList.remove('home-open'); setTimeout(() => window.dispatchEvent(new Event('resize')), 50); }

  resume() {
    const p = this.place;
    this.hide();
    if (p.view === 'academy') { this.app.ui.setView('academy'); this.app.academy.open(p.tab || 'home', p.arg); }
    else this.app.ui.setView(['chart', 'trade', 'watch', 'portfolio'].includes(p.view) ? p.view : 'chart');
  }

  tour() {
    this.app.ui.setView('chart'); // switched while home is still open, so Resume keeps your real last spot
    this.hide();
    setTimeout(() => this.app.tour.start({ fromHome: true }), 250);
  }

  go(id) {
    this.hide();
    if (id === 'chart' || id === 'watch') return this.app.ui.setView(id);
    if (id === 'replay' || id === 'classroom' || id === 'lessons' || id === 'drills') { this.app.ui.setView('academy'); this.app.academy.open(id); }
  }
}
