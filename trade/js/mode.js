// DARE Trade — Beginner / Pro experience.
// Beginner mode keeps every feature in the app but shows only what a new trader needs,
// adds a step-by-step starter path, and explains realistic market rules the first time they happen.
import { MODULES } from './learn.js';

const LESSONS = MODULES.flatMap(m => m.lessons);

// plain-English notes shown once each (beginner mode) when a realistic rule kicks in
const EXPLAIN = {
  partial: ['Partial fill', 'Only part of your limit order filled. A limit order waits in line at your price, and there may not be enough buyers or sellers there to fill all of it at once. The rest stays working until it fills or you cancel it.'],
  marginWarn: ['Margin warning', 'You are trading with borrowed buying power, and your losses are getting close to the minimum the broker requires you to keep. If it keeps falling, the broker will close your positions for you. Reduce your size or close a trade.'],
  marginCall: ['Margin call', 'Your account fell below the minimum the broker requires when trading with borrowed money, so positions were closed automatically, biggest first. Real brokers do this to protect themselves. Smaller size and a stop loss on every trade prevent it.'],
  borrow: ['Borrow fee', 'When you sell short you are selling shares you borrowed, and the lender charges a small daily fee while you hold the short. Hard-to-borrow stocks charge more.'],
  pdt: ['Pattern day trader rule', 'In the US, accounts under $25,000 that trade on margin get only 3 day trades (buy and sell the same stock in one day) in any 5 trading days. DARE Trade enforces it so your practice matches real life. Crypto is not affected.'],
  halt: ['Trading halt', 'The exchange paused this stock because the price moved too far, too fast. Nobody can trade it until it reopens, usually a few minutes later.'],
  ssr: ['Short sale restriction', 'This stock fell 10% or more today, so short sales are only allowed above the current best bid for the rest of today and tomorrow. It slows down selling pressure.'],
  power: ['Not enough buying power', 'This order costs more than your account can cover. Lower the quantity, or use the 10% / 25% / 50% buttons on the ticket to size it automatically.'],
  hours: ['Market closed', 'US stocks trade 9:30 AM to 4:00 PM Eastern on weekdays, with extended hours before and after. Outside those hours stock orders wait or are rejected. Crypto trades 24/7 if you want to practice now.'],
  settle: ['Unsettled cash', 'In a cash account, money from a sale takes one business day to settle before you can trade with it again. That is the real T+1 rule.'],
  guard: ['Discipline guard', 'Your own trading rules (like a daily loss limit or a cool-down after losses) paused new trades. This is a feature real traders use to stop emotional trading.'],
};

export class Mode {
  constructor(app) { this.app = app; }
  get P() { return this.app.state.prefs; }
  get beginner() { return this.P.mode !== 'pro'; }

  apply() {
    document.body.classList.toggle('beginner', this.beginner);
    document.body.classList.toggle('pro', !this.beginner);
    if (this.beginner) {
      const ui = this.app.ui;
      if (ui?.t && !['market', 'limit'].includes(ui.t.type)) ui.t.type = 'market';
      if (['book', 'tape'].includes(ui?.stab)) ui.setSideTab?.('watch');
      if (this.app.state.layout > 1) this.app.setLayout?.(1);
      document.body.classList.remove('show-tools');
    }
  }

  set(mode, quiet) {
    if (this.P.mode === mode) return;
    this.P.mode = mode;
    if (mode === 'beginner' && this.app.ui?.t) this.app.ui.t.bracket = true;
    this.app.save();
    this.apply();
    this.app.ui.renderTicket?.(); this.app.ui.refreshAll?.(); this.app.academy?.rerender?.();
    if (this.app.home?.isOpen) this.app.home.show();
    setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    if (!quiet) this.app.ui.toast(mode === 'pro' ? 'Pro mode on: every tool is visible' : 'Beginner mode on: the essentials, with guidance', 'info');
  }

  // ---------- starter path ----------
  steps() {
    const a = this.app.engine?.a || this.app.account || {}, L = this.app.state.learn || {}, done = L.done || {};
    const lessonsDone = LESSONS.filter(l => done[l.id]).length;
    const orders = [...(a.orders || []), ...(a.orderLog || [])];
    const usedStop = orders.some(o => o.type === 'stop' || o.type === 'trailing_stop' || /stop loss/i.test(o.label || '')) || (a.trades || []).some(t => t.stop);
    const journaled = Object.values(a.journal || {}).some(j => j && (j.notes || j.rating));
    const first = LESSONS[0];
    return [
      { id: 'tour', title: 'Take the tour', sub: 'Two minutes to learn your way around', done: !!this.app.state.toured, go: () => this.app.home.tour() },
      { id: 'lesson1', title: `Lesson 1: ${first?.title || 'How a market works'}`, sub: 'What a price really is and who sets it', done: !!(first && done[first.id]), go: () => this.academy('lessons', first?.id) },
      { id: 'trade', title: 'Place your first practice trade', sub: 'Buy a small amount from the Trade screen', done: (a.fills || []).length > 0, go: () => this.ticket(false) },
      { id: 'stop', title: 'Protect a trade with a stop loss', sub: 'Turn on "Protect this trade" before you buy', done: usedStop, go: () => this.ticket(true) },
      { id: 'drill', title: 'Do a 60-second drill', sub: 'Quick practice reading charts and terms', done: Object.keys(L.drillBest || {}).length > 0, go: () => this.academy('drills') },
      { id: 'lessons3', title: 'Finish 3 lessons', sub: `${Math.min(3, lessonsDone)} of 3 done`, done: lessonsDone >= 3, go: () => this.academy('lessons', LESSONS.find(l => !done[l.id])?.id) },
      { id: 'review', title: 'Close 5 trades and journal one', sub: `${Math.min(5, (a.trades || []).length)} of 5 closed · write what you learned`, done: (a.trades || []).length >= 5 && journaled, go: () => this.portfolio() },
    ];
  }
  progress() { const s = this.steps(); return { s, n: s.filter(x => x.done).length, total: s.length, next: s.find(x => !x.done) }; }

  academy(tab, arg) { this.app.home?.hide(); this.app.ui.setView('academy'); this.app.academy.open(tab, arg); }
  ticket(protect) {
    this.app.home?.hide();
    const ui = this.app.ui;
    if (protect) { ui.t.bracket = true; ui.prefillBracket?.(); }
    ui.renderTicket();
    if (innerWidth <= 900) ui.setView('trade'); else { ui.setView('chart'); document.getElementById('ticket')?.scrollIntoView({ block: 'nearest' }); }
  }
  portfolio() {
    this.app.home?.hide();
    const ui = this.app.ui; ui.btab = 'history'; ui.renderBottom?.();
    ui.setView(innerWidth <= 900 ? 'portfolio' : 'chart');
  }

  // ---------- explain realistic rules the first time ----------
  explain(type, d) {
    if (!this.beginner || this.app.replay) return;
    let key = null;
    if (type === 'fill' && d?.fill?.partial) key = 'partial';
    else if (type === 'margin') key = d?.type === 'warning' ? 'marginWarn' : 'marginCall';
    else if (type === 'fee' && d?.kind === 'borrow') key = 'borrow';
    else if (type === 'reject') {
      const r = String(d?.reason || '');
      key = /pattern day|pdt|day trade/i.test(r) ? 'pdt' : /halt|luld|paused/i.test(r) ? 'halt' : /short sale|ssr|uptick|rule 201/i.test(r) ? 'ssr'
        : /buying power|insufficient|not enough/i.test(r) ? 'power' : /closed|session|hours/i.test(r) ? 'hours' : /settle|t\+1|good faith/i.test(r) ? 'settle'
        : /tilt|cool|loss limit|max trades|guard|discipline/i.test(r) ? 'guard' : null;
    }
    if (!key) return;
    const L = (this.app.state.learn ||= {}); const seen = (L.explained ||= {});
    if (seen[key]) return;
    seen[key] = 1; this.app.save();
    const [title, text] = EXPLAIN[key];
    setTimeout(() => this.app.ui.ask(`${title}\n\n${text}`, { ok: 'Got it', cancel: false }), 350);
  }
}
