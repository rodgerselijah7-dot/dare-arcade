// DARE Trade — real-market rules: sessions & holidays, PDT, SSR, LULD-style halts, tilt guard, challenges.
import { isCrypto } from './data.js';
import { dayKey, newAccount } from './engine.js';

// NYSE full-day closures and 1:00 PM ET early closes
const HOLIDAYS = new Set(['2025-12-25', '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24']);
const EARLY = new Set(['2026-11-27', '2026-12-24', '2027-11-26']);

const fmtET = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function etParts(ts = Date.now()) {
  const p = Object.fromEntries(fmtET.formatToParts(new Date(ts)).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, wd: p.weekday, min: (+p.hour % 24) * 60 + +p.minute };
}
export const etDay = (ts) => etParts(ts).date;

export function session(sym, ts = Date.now()) {
  if (isCrypto(sym)) return { state: '24/7', label: '24/7 market' };
  const { date, wd, min } = etParts(ts);
  if (wd === 'Sat' || wd === 'Sun' || HOLIDAYS.has(date)) return { state: 'closed', label: HOLIDAYS.has(date) ? 'Market holiday' : 'Weekend — closed' };
  const close = EARLY.has(date) ? 13 * 60 : 16 * 60;
  if (min >= 9 * 60 + 30 && min < close) return { state: 'regular', label: EARLY.has(date) ? 'Regular session (early close 1 PM ET)' : 'Regular session' };
  if (min >= 4 * 60 && min < 9 * 60 + 30) return { state: 'pre', label: 'Pre-market' };
  if (min >= close && min < 20 * 60) return { state: 'post', label: 'After-hours' };
  return { state: 'closed', label: 'Closed' };
}

export const CHALLENGES = {
  prop50: { name: 'Prop Evaluation · $50K', balance: 50000, target: 8, dailyLoss: 5, maxDD: 10, trailing: false, minDays: 5, maxRiskPct: 1,
    rules: ['Reach +8% profit ($4,000)', 'Never lose 5% of the starting balance in one day', 'Never fall 10% below the starting balance', 'Trade at least 5 different days', 'Be flat (no open positions) when you hit the target'] },
  trail25: { name: 'Trailing Drawdown Eval · $25K', balance: 25000, target: 6, dailyLoss: 3, maxDD: 4, trailing: true, minDays: 3, maxRiskPct: 1,
    rules: ['Reach +6% profit ($1,500)', 'Daily loss limit 3%', 'Max drawdown 4% that trails your highest equity (stops trailing at breakeven)', 'Trade at least 3 different days'] },
  small1k: { name: 'Small Account Builder · $1K → $2K', balance: 1000, target: 100, dailyLoss: 10, maxDD: 30, trailing: false, minDays: 5, maxRiskPct: 2, hardRisk: true, cash: true,
    rules: ['Cash account: no margin, no shorting, T+1 settlement', 'Every entry needs a stop, risking 2% or less', 'Double the account to $2,000', 'Never fall 30% below $1,000'] },
  consistency: { name: '10-Session Consistency', balance: 25000, target: null, dailyLoss: 2, maxDD: 6, trailing: false, sessions: 10, greenNeeded: 7, maxRiskPct: 1,
    rules: ['Trade 10 sessions', 'Finish green on at least 7 of them', 'Daily loss limit 2%', 'Max drawdown 6%'] },
  discipline: { name: 'Discipline Week', balance: 25000, target: null, dailyLoss: 3, maxDD: 8, trailing: false, sessions: 5, cleanOnly: true, maxRiskPct: 1, checklist: true,
    rules: ['Trade 5 sessions', 'Zero coaching flags (no missing stops, revenge trades, moved stops, adding to losers, oversizing)', 'Pre-trade checklist on every entry', 'P&L does not matter — process does'] },
};

export class Rules {
  constructor(app) { this.app = app; this.hist = {}; this.halts = {}; }
  get prefs() { return this.app.state.prefs; }

  install(engine, { replay = false } = {}) {
    engine.instant = isCrypto;
    if (replay) { engine.guard = (o, c) => this.tiltGuard(engine, o, c); return; }
    engine.guard = (o, c) => this.guard(engine, o, c);
    engine.canFill = (o) => this.canFill(o);
  }

  live(sym) { return !this.app.market.isSimulated(sym); }

  canFill(o) {
    if (!this.prefs.enforceHours || isCrypto(o.symbol) || !this.live(o.symbol)) return !this.halted(o.symbol);
    const st = session(o.symbol).state;
    if (this.halted(o.symbol)) return false;
    if (st === 'regular') return true;
    if (st === 'pre' || st === 'post') return o.type === 'limit';
    return false;
  }

  halted(sym) { return (this.halts[sym] || 0) > Date.now(); }

  tiltGuard(engine, o, { reducing }) {
    if (reducing) return null;
    const d = engine.a.discipline;
    if (this.prefs.tilt && d.cooldownUntil > Date.now()) {
      const m = Math.ceil((d.cooldownUntil - Date.now()) / 60000);
      return `Tilt guard: ${d.consecLosses} losses in a row — new entries pause for ${m} more min. Step away, review the trades, reset.`;
    }
    return null;
  }

  guard(engine, o, ctx) {
    const a = engine.a, sym = o.symbol, stock = !isCrypto(sym), { reducing, pos, signed } = ctx;
    const c = a.challenge;
    if (c && c.status !== 'active' && !reducing) return `This challenge has ${c.status === 'passed' ? 'been passed' : 'ended'} — start a new one or switch accounts`;
    if (this.halted(sym)) return `${sym} is halted (volatility pause) — trading resumes ${new Date(this.halts[sym]).toLocaleTimeString()}`;
    if (stock && this.prefs.enforceHours && this.live(sym)) {
      const st = session(sym).state;
      if ((st === 'pre' || st === 'post') && o.type !== 'limit') return `${st === 'pre' ? 'Pre-market' : 'After-hours'} trading accepts limit orders only`;
    }
    const tilt = this.tiltGuard(engine, o, ctx); if (tilt) return tilt;
    if (reducing) return null;
    // Short-sale restriction (Rule 201): after a 10% drop from prior close, shorts must be priced above the bid
    if (stock && this.prefs.ssrRule && pos + signed < 0 && this.ssr(sym)) {
      const bid = engine.quotes[sym]?.bid || engine.prices[sym];
      if (o.type !== 'limit' || !(o.limitPrice > bid)) return `${sym} is on SSR (down 10%+ from prior close): short sales must be limit orders priced above the bid (${bid?.toFixed(2)})`;
    }
    // Pattern day trader rule
    if (stock && this.prefs.pdtRule && a.settings.accountType === 'margin') {
      if (a.pdt?.restrictedUntil > Date.now() && engine.equity() < 25000)
        return `PDT restriction: account flagged as a pattern day trader under $25,000 — closing orders only until ${new Date(a.pdt.restrictedUntil).toLocaleDateString()} (or bring equity to $25K)`;
    }
    // challenge per-trade risk rule
    if (c?.status === 'active' && CHALLENGES[c.type]?.hardRisk) {
      const r = o.plan?.riskPct;
      if (!o.plan?.stop) return 'Challenge rule: every entry needs a stop loss (use Bracket or the checklist)';
      if (r > CHALLENGES[c.type].maxRiskPct + 1e-9) return `Challenge rule: this trade risks ${r.toFixed(2)}% — max is ${CHALLENGES[c.type].maxRiskPct}%`;
    }
    return null;
  }

  ssr(sym) { const ref = this.app.ui?.ref?.[sym], px = this.app.lastPx[sym]; return ref > 0 && px > 0 && px <= ref * 0.9; }

  dayTradesUsed(a, now = Date.now()) {
    // last 5 business days (ET)
    const days = new Set(); let t = now;
    while (days.size < 5) { const p = etParts(t); if (p.wd !== 'Sat' && p.wd !== 'Sun') days.add(p.date); t -= 864e5; }
    return a.trades.filter(x => x.dayTrade && days.has(etDay(x.closedAt))).length;
  }

  // ---- hooks ----
  onTick(sym, px) {
    if (isCrypto(sym) || !this.prefs.halts) return;
    const h = (this.hist[sym] ||= []), now = Date.now();
    h.push({ t: now, px }); while (h.length && now - h[0].t > 300000) h.shift();
    if (this.halted(sym) || h.length < 20 || now - h[0].t < 120000) return;
    const ref = h.reduce((s, x) => s + x.px, 0) / h.length, band = ref >= 3 ? 0.05 : 0.1;
    if (Math.abs(px / ref - 1) > band) {
      this.halts[sym] = now + 5 * 60000; this.hist[sym] = [];
      this.app.ui.toast(`${sym} HALTED — moved more than ${band * 100}% vs its 5-minute average (limit up/limit down). Resumes in 5 min.`, 'alert', 8000);
    }
  }

  onTradeClosed(engine, t) {
    const a = engine.a;
    if (!isCrypto(t.symbol) && etDay(t.openedAt) === etDay(t.closedAt)) {
      t.dayTrade = true;
      if (this.prefs.pdtRule && a.settings.accountType === 'margin' && engine.equity() < 25000 && !engine.isReplay) {
        const used = this.dayTradesUsed(a);
        if (used >= 4) { a.pdt.restrictedUntil = Date.now() + 90 * 864e5; this.app.ui.toast('Flagged as a Pattern Day Trader: 4 day trades in 5 business days with under $25K. New stock entries are blocked for 90 days (closing allowed).', 'alert', 12000); }
        else if (used === 3) this.app.ui.toast('PDT warning: 3 day trades used in the last 5 business days. A 4th day trade under $25K flags the account.', 'warn', 8000);
      }
    }
    // tilt tracking
    const d = a.discipline;
    if (t.pnl < 0) {
      d.consecLosses++; d.lastLossAt = t.closedAt; d.lastLossSize = t.qty;
      const lim = this.prefs.tiltLosses || 3;
      if (this.prefs.tilt && d.consecLosses >= lim) {
        d.cooldownUntil = Date.now() + (this.prefs.tiltCooldown || 15) * 60000;
        this.app.ui.toast(`Tilt guard: ${d.consecLosses} losses in a row. Entries paused ${this.prefs.tiltCooldown || 15} min. Breathe, review, reset.`, 'alert', 9000);
      }
    } else d.consecLosses = 0;
  }

  // ---- challenges ----
  startChallenge(type) {
    const def = CHALLENGES[type];
    const acct = newAccount(def.name, { ...this.app.account.settings, startingBalance: def.balance, ...(def.cash ? { accountType: 'cash', leverage: 1, allowShort: false } : { accountType: 'margin' }), maxRiskPct: def.maxRiskPct, dailyLossLimit: 0 });
    acct.challenge = { type, status: 'active', startedAt: Date.now(), peak: def.balance, days: {}, reason: '' };
    this.app.state.accounts.push(acct);
    if (def.checklist) this.app.state.prefs.checklistMode = 'every';
    this.app.switchAccount(acct.id);
    this.app.ui.toast(`${def.name} started. Rules are live — good luck.`, 'info', 6000);
  }

  evaluate(engine) {
    const a = engine.a, c = a.challenge; if (!c || c.status !== 'active') return;
    const def = CHALLENGES[c.type], start = def.balance, eq = engine.equity();
    c.peak = Math.max(c.peak, eq);
    const today = dayKey(Date.now());
    const dayPnl = engine.dayPnL();
    c.days[today] = dayPnl;
    // static: fixed floor below the start. trailing: floor follows peak equity, then locks at breakeven.
    const trailFloor = def.trailing ? Math.min(c.peak - start * def.maxDD / 100, start) : start * (1 - def.maxDD / 100);
    const fail = (reason) => {
      c.status = 'failed'; c.reason = reason; c.endedAt = Date.now();
      engine.flatten();
      this.app.ui.challengeResult(a, false);
    };
    if (eq <= trailFloor) return fail(`Max drawdown hit: equity ${eq.toFixed(2)} fell to the ${def.trailing ? 'trailing ' : ''}limit of ${trailFloor.toFixed(2)}`);
    if (-dayPnl >= start * def.dailyLoss / 100) return fail(`Daily loss limit hit: -$${(-dayPnl).toFixed(2)} today (limit ${def.dailyLoss}% = $${(start * def.dailyLoss / 100).toFixed(0)})`);
    if (def.cleanOnly && a.trades.some(t => t.closedAt >= c.startedAt && t.flags?.length)) {
      const t = a.trades.find(t => t.closedAt >= c.startedAt && t.flags?.length);
      return fail(`Coaching flag on ${t.symbol}: ${t.flags.map(f => f.label).join(', ')}`);
    }
    const tradeDays = new Set(a.trades.filter(t => t.closedAt >= c.startedAt).map(t => dayKey(t.closedAt)));
    c.tradingDays = tradeDays.size;
    const flat = !Object.keys(a.positions).length;
    const pass = () => { c.status = 'passed'; c.endedAt = Date.now(); this.app.ui.challengeResult(a, true); };
    if (def.target && eq >= start * (1 + def.target / 100) && tradeDays.size >= def.minDays && flat) return pass();
    if (def.sessions) {
      const done = [...tradeDays].filter(d => d !== today || flat);
      c.sessionsDone = done.length;
      if (done.length >= def.sessions) {
        if (def.greenNeeded) { const green = done.filter(d => (c.days[d] ?? 0) > 0).length; c.green = green; return green >= def.greenNeeded ? pass() : fail(`Only ${green} of ${def.sessions} sessions were green (needed ${def.greenNeeded})`); }
        return pass();
      }
    }
  }
}
