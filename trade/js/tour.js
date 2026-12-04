// DARE Trade — guided first-run tour: spotlights each part of the screen with a short explanation.
const $ = (s, r = document) => r.querySelector(s);
const vis = el => el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;

const STEPS = [
  { sel: ['#symBtn'], title: 'Pick a market', text: 'Tap here, or just start typing anywhere on the chart, to switch between crypto like BTC-USD and stocks like AAPL. The dot shows live (green) or demo (amber) prices.' },
  { sel: ['#tfs', '#tfSel'], title: 'Timeframe', text: 'Each candle covers this much time. Read direction on a higher timeframe (1h), time entries on a lower one (1m–5m).' },
  { sel: ['.pane.active', '#charts .pane'], title: 'Your chart', text: 'Right-click (or long-press on a phone) at any price to place an order, set an alert or draw a line. Drag order lines to move them. Tap an indicator in the top-left to change it.', pad: -40 },
  { sel: ['#tools', '#drawToggle'], title: 'Drawing tools', text: 'Trend lines, Fibonacci, rectangles and the long/short risk-reward tool. Double-click a risk-reward box to send it to the order ticket.' },
  { sel: ['#ticket', '#mnav [data-view=trade]'], title: 'Order ticket', text: 'Buy or sell with market, limit, stop and trailing orders. Turn on Bracket to attach a stop loss and target. The pre-trade checklist makes you state your plan before every entry.' },
  { sel: ['#btabs', '#mnav [data-view=portfolio]'], title: 'Portfolio', text: 'Open positions, working orders, every execution, your trade journal and performance stats. Each closed trade is graded by the coach.' },
  { sel: ['#cmdBtn'], title: 'Search everything', text: 'Ctrl+K (or this button) finds symbols, actions, indicators, lessons and every glossary term in one place.' },
  { sel: ['#replayBtn'], title: 'Bar replay', text: 'Rewind any chart and trade the past bar by bar, without seeing what comes next. Replay results go to a separate practice account.' },
  { sel: ['#acadBtn', '#mnav [data-view=academy]'], title: 'Academy', text: 'Lessons, setups, drills, calculators, challenges, your coach and Mastery Score, and the Classroom for tutoring.' },
  { sel: ['#inboxBtn'], title: 'Alerts & activity', text: 'Price alerts and a log of every fill, coach note and rule warning live here.' },
  { sel: [], title: 'You’re set', text: 'Best first step: write today’s session plan, then take one small trade with a stop. Prices are real; the money is practice.', final: true },
];

export class Tour {
  constructor(app) { this.app = app; }
  start(opts = {}) {
    this.end(true);
    this.fromHome = !!opts.fromHome;
    this.i = 0; this.el = document.createElement('div'); this.el.className = 'tour';
    document.body.appendChild(this.el);
    this.onResize = () => this.show();
    addEventListener('resize', this.onResize);
    // move through the tour at your own pace: arrow keys step, Esc leaves
    this.onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!STEPS[this.i]?.final) this.go(this.i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); this.back(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.end(); }
    };
    addEventListener('keydown', this.onKey, true);
    this.show();
  }
  target(step) { for (const s of step.sel) { const el = $(s); if (vis(el)) return el; } return null; }
  show() {
    let step = STEPS[this.i];
    while (step && !step.final && !this.target(step)) step = STEPS[++this.i];
    if (!step) return this.end();
    const el = this.target(step), n = STEPS.length;
    const r = el ? el.getBoundingClientRect() : null, pad = 6;
    const hole = r ? { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: Math.max(28, r.height + pad * 2) } : null;
    const W = innerWidth, H = innerHeight, cw = Math.min(330, W - 24);
    let cx = W / 2 - cw / 2, cy = H / 2 - 90;
    if (hole) {
      const below = hole.y + hole.h + 12, above = hole.y - 12;
      cy = below + 190 < H ? below : above - 190 > 0 ? above - 190 : Math.max(12, H - 210);
      cx = Math.min(W - cw - 12, Math.max(12, hole.x + hole.w / 2 - cw / 2));
      if (hole.h > H * 0.5) { cy = hole.y + 20; cx = Math.min(W - cw - 12, hole.x + 20); }
    }
    this.el.innerHTML = `${hole ? `<div class="tour-hole" style="left:${hole.x}px;top:${hole.y}px;width:${hole.w}px;height:${hole.h}px"></div>` : '<div class="tour-dim"></div>'}
      <div class="tour-card" style="left:${cx}px;top:${cy}px;width:${cw}px"><small>Step ${this.i + 1} of ${n}</small><b>${step.title}</b><p>${step.text}</p>
      <div class="tour-dots">${STEPS.map((x, k) => `<button data-j="${k}" class="${k === this.i ? 'on' : ''}" title="${x.title}" aria-label="Step ${k + 1}: ${x.title}"></button>`).join('')}</div>
      <div class="tour-btns">${step.final ? `<button class="btn sm" data-t="back">Back</button>${this.fromHome ? '<button class="btn sm" data-t="end">Home</button>' : ''}<button class="btn sm" data-t="trade">Start trading</button><button class="btn sm primary-s" data-t="plan">Write my plan</button>` : `<button class="linkish" data-t="end">${this.fromHome ? 'Exit tour' : 'Skip tour'}</button>${this.i ? '<button class="btn sm" data-t="back">Back</button>' : ''}<button class="btn sm primary-s" data-t="next">Next</button>`}</div></div>`;
    this.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const t = b.dataset.t;
      if (t === 'next') this.go(this.i + 1);
      if (t === 'back') this.back();
      if (t === 'end') this.end();
      if (t === 'trade') { this.fromHome = false; this.end(); }
      if (t === 'plan') { this.fromHome = false; this.end(); this.app.academy.open('session'); }
    });
    this.el.querySelectorAll('[data-j]').forEach(b => b.onclick = () => this.go(+b.dataset.j));
  }
  go(i) { this.i = Math.max(0, Math.min(STEPS.length - 1, i)); this.show(); }
  back() {
    let i = this.i - 1;
    while (i > 0 && !STEPS[i].final && !this.target(STEPS[i])) i--;
    if (i >= 0) { this.i = i; this.show(); }
  }
  end(silent) {
    if (!this.el) return;
    removeEventListener('resize', this.onResize); removeEventListener('keydown', this.onKey, true);
    this.el.remove(); this.el = null;
    this.app.state.toured = true; this.app.save();
    if (!silent && this.fromHome) this.app.home?.show();
  }
}
