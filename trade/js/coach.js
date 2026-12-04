// DARE Trade — coach: mistake detector, R-multiples, edge report, Mastery Score, session report cards.
import { dayKey } from './engine.js';

export const FLAGS = {
  'no-stop': { label: 'No stop loss', tip: 'Every trade needs a pre-defined exit if you are wrong. Use a bracket or add TP/SL right after entry.', term: 'stop-loss' },
  'widened': { label: 'Moved stop further away', tip: 'Widening a stop turns a planned small loss into an unplanned big one. Stops only move toward profit.', term: 'stop-loss' },
  'removed-stop': { label: 'Removed the stop', tip: 'Cancelling a stop with the position still open leaves the risk undefined.', term: 'stop-loss' },
  'add-loser': { label: 'Added to a loser', tip: 'Averaging down increases size exactly when the trade is proving you wrong.', term: 'averaging-down' },
  'revenge': { label: 'Revenge trade', tip: 'Entered within 2 minutes of a loss. Take a reset before the next trade.', term: 'revenge-trading' },
  'oversized': { label: 'Oversized', tip: 'Risk on this trade was above your max risk per trade.', term: 'position-sizing' },
  'blown-stop': { label: 'Lost more than planned', tip: 'The loss exceeded 1.3R — the stop was missing, too far, or slipped badly.', term: 'r-multiple' },
  'early-exit': { label: 'Cut winner early', tip: 'Closed a winner at under half the planned reward. Let the plan work or trail the stop.', term: 'risk-reward' },
  'overtrade': { label: 'Overtrading', tip: 'More trades than your session plan allowed.', term: 'overtrading' },
  'no-plan': { label: 'Skipped checklist', tip: 'No pre-trade plan was recorded for this entry.', term: 'trading-plan' },
};

export class Coach {
  constructor(app) { this.app = app; }

  onEvent(engine, type, d) {
    const a = engine.a;
    if (type === 'order') this.onOrder(engine, d);
    if (type === 'modify') this.onModify(engine, d);
    if (type === 'cancel') this.onCancel(engine, d);
    if (type === 'fill') this.onFill(engine, d);
  }

  protective(ep, o) {
    return ep && o && (o.type === 'stop' || o.type === 'trailing_stop' || o.type === 'stop_limit') && (o.side === 'sell') === (ep.side === 'long');
  }
  onOrder(engine, o) {
    const ep = engine.a.episodes[o.symbol];
    if (this.protective(ep, o) && !ep.stop) ep.stop = o.stopPrice;
  }
  onModify(engine, { order: o, before }) {
    const ep = engine.a.episodes[o.symbol];
    if (!this.protective(ep, o)) return;
    const d0 = Math.abs(ep.entry - before.stopPrice), d1 = Math.abs(ep.entry - o.stopPrice);
    const wrongSide = ep.side === 'long' ? o.stopPrice < before.stopPrice : o.stopPrice > before.stopPrice;
    if (wrongSide && d1 > d0 + 1e-9) { ep.widened = true; this.app.ui.toast('Coach: you just moved your stop further away. Stops should only move toward profit.', 'warn', 6000); }
    ep.stop = o.stopPrice;
  }
  onCancel(engine, o) {
    const ep = engine.a.episodes[o.symbol];
    if (this.protective(ep, o) && o.reason === 'Cancelled' && engine.a.positions[o.symbol]) {
      const still = engine.a.orders.some(x => x.symbol === o.symbol && this.protective(ep, x));
      if (!still) ep.removedStop = true;
    }
  }

  onFill(engine, { fill, order, closed }) {
    const a = engine.a, sym = fill.symbol, pos = a.positions[sym], now = fill.time;
    let ep = a.episodes[sym];
    if (closed) { this.close(engine, closed, ep); delete a.episodes[sym]; ep = null; }
    if (pos && !ep) {
      const d = a.discipline || {};
      a.episodes[sym] = ep = {
        openedAt: now, side: pos.qty > 0 ? 'long' : 'short', entry: pos.avg, qty: Math.abs(pos.qty), equity: engine.equity(),
        plan: order.plan || null, stop: order.plan?.stop || order.stopLoss || null, target: order.plan?.target || order.takeProfit || null,
        adds: 0, addsToLoser: 0, widened: false, afterLoss: d.lastLossAt && now - d.lastLossAt < 120000,
      };
      // a protective stop placed before the fill (e.g. resting OCO) counts
      const st = a.orders.find(o => o.symbol === sym && this.protective(ep, o));
      if (!ep.stop && st) ep.stop = st.stopPrice;
    } else if (pos && ep && !closed) {
      const adding = (fill.side === 'buy') === (ep.side === 'long');
      if (adding) {
        ep.adds++;
        const losing = ep.side === 'long' ? fill.price < ep.entry : fill.price > ep.entry;
        if (losing) ep.addsToLoser++;
        ep.entry = pos.avg; ep.qty = Math.max(ep.qty, Math.abs(pos.qty));
      }
    }
  }

  close(engine, t, ep) {
    const a = engine.a, prefs = this.app.state.prefs, max = a.settings.maxRiskPct || 2;
    ep ||= { openedAt: t.openedAt, entry: t.entry, qty: t.qty, side: t.side, equity: engine.equity() - t.pnl };
    const risk = ep.stop ? Math.abs(ep.entry - ep.stop) * t.qty : null;
    t.riskDollars = risk; t.riskPct = risk ? risk / ep.equity * 100 : null;
    t.R = risk ? t.pnl / risk : null;
    t.plannedR = ep.stop && ep.target ? Math.abs(ep.target - ep.entry) / Math.abs(ep.entry - ep.stop) : null;
    t.plan = ep.plan; t.stop = ep.stop; t.target = ep.target;
    const f = [];
    const hold = t.closedAt - t.openedAt;
    if (!ep.stop && hold > 30000) f.push('no-stop');
    if (ep.widened) f.push('widened');
    if (ep.removedStop) f.push('removed-stop');
    if (ep.addsToLoser) f.push('add-loser');
    if (ep.afterLoss) f.push('revenge');
    if (t.riskPct != null && t.riskPct > max * 1.05) f.push('oversized');
    if ((t.R != null && t.R < -1.3) || (risk == null && -t.pnl > ep.equity * max / 100)) f.push('blown-stop');
    if (t.plannedR && t.pnl > 0 && t.R != null && t.R < 0.5 * t.plannedR && !/take profit/i.test(t.exitReason || '')) f.push('early-exit');
    const plan = a.sessions?.[dayKey(t.closedAt)]?.plan;
    if (plan?.maxTrades && a.trades.filter(x => dayKey(x.closedAt) === dayKey(t.closedAt)).length > plan.maxTrades) f.push('overtrade');
    if (prefs.checklistMode === 'every' && !ep.plan) f.push('no-plan');
    t.flags = f.map(id => ({ id, label: FLAGS[id].label }));
    if (ep.plan) a.journal[t.id] = { setup: ep.plan.setup || '', notes: ep.plan.thesis ? `Plan: ${ep.plan.thesis}` : '', mood: ep.plan.mood || '', tags: [], rating: 0, ...(a.journal[t.id] || {}) };
    this.app.rules.onTradeClosed(engine, t);
    const rTxt = t.R != null ? ` (${t.R >= 0 ? '+' : ''}${t.R.toFixed(2)}R)` : '';
    setTimeout(() => this.app.ui.toast(f.length ? `Coach${rTxt}: ${t.flags.map(x => x.label).join(' · ')}` : `Coach${rTxt}: Clean execution — you followed the process`, f.length ? 'warn' : 'buy', 6000), 400);
  }

  // ---------- analytics ----------
  bucketize(trades, keyFn) {
    const g = {};
    for (const t of trades) { const k = keyFn(t); if (k == null || k === '') continue; (g[k] ||= []).push(t); }
    return Object.entries(g).map(([k, list]) => {
      const n = list.length, wins = list.filter(t => t.pnl > 0).length, net = list.reduce((s, t) => s + t.pnl, 0);
      const rs = list.filter(t => t.R != null);
      return { k, n, win: wins / n * 100, net, exp: net / n, avgR: rs.length ? rs.reduce((s, t) => s + t.R, 0) / rs.length : null };
    }).sort((a, b) => b.exp - a.exp);
  }

  edge(a) {
    const tr = a.trades, j = id => a.journal[id] || {};
    const hold = t => { const m = (t.closedAt - t.openedAt) / 60000; return m < 5 ? 'Under 5 min' : m < 30 ? '5–30 min' : m < 120 ? '30 min – 2 h' : 'Over 2 h'; };
    const hr = t => { const h = new Date(t.openedAt).getHours(); return `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`; };
    const groups = {
      'Setup': this.bucketize(tr, t => j(t.id).setup || t.plan?.setup),
      'Time of day (entry)': this.bucketize(tr, hr),
      'Weekday': this.bucketize(tr, t => new Date(t.openedAt).toLocaleDateString(undefined, { weekday: 'long' })),
      'Direction': this.bucketize(tr, t => t.side === 'long' ? 'Long' : 'Short'),
      'Hold time': this.bucketize(tr, hold),
      'Mindset': this.bucketize(tr, t => j(t.id).mood || t.plan?.mood),
      'Process': this.bucketize(tr, t => t.flags == null ? null : t.flags.length ? 'Trades with flags' : 'Clean trades'),
      'Checklist': this.bucketize(tr, t => t.flags == null ? null : t.plan ? 'With checklist' : 'Without checklist'),
      'Symbol': this.bucketize(tr, t => t.symbol),
    };
    const all = Object.entries(groups).flatMap(([g, rows]) => rows.filter(r => r.n >= 5).map(r => ({ ...r, g })));
    const best = all.length ? all.reduce((x, y) => y.exp > x.exp ? y : x) : null;
    const leak = all.length ? all.reduce((x, y) => y.exp < x.exp ? y : x) : null;
    const flagCount = {};
    for (const t of tr) for (const f of t.flags || []) flagCount[f.id] = (flagCount[f.id] || 0) + 1;
    return { groups, best, leak, flagCount };
  }

  mastery(a) {
    const tr = a.trades.filter(t => t.flags != null).slice(0, 100);
    const n = tr.length;
    if (!n) return { score: 0, level: 'Rookie', parts: [], n: 0 };
    const clean = tr.filter(t => !t.flags.length).length / n * 100;
    const max = a.settings.maxRiskPct || 2;
    const riskOk = tr.filter(t => t.riskPct != null && t.riskPct <= max * 1.05).length / n * 100;
    const days = {};
    for (const t of tr) { const k = dayKey(t.closedAt); days[k] = (days[k] || 0) + t.pnl; }
    const dv = Object.values(days), green = dv.filter(v => v > 0).length / dv.length * 100;
    let peak = -Infinity, dd = 0; for (const p of a.equityCurve) { peak = Math.max(peak, p.v); dd = Math.max(dd, (peak - p.v) / peak * 100); }
    const consistency = Math.max(0, green - Math.max(0, dd - 5) * 4);
    const gw = tr.filter(t => t.pnl > 0).reduce((s, t) => s + t.pnl, 0), gl = -tr.filter(t => t.pnl <= 0).reduce((s, t) => s + t.pnl, 0);
    const pf = gl ? gw / gl : gw ? 3 : 0;
    const edge = Math.max(0, Math.min(100, (pf - 0.8) / 1.2 * 100));
    const experience = Math.min(100, n / 100 * 60 + dv.length / 20 * 40);
    const parts = [
      { k: 'Discipline', v: clean, w: 0.3, hint: '% of trades with zero coaching flags' },
      { k: 'Risk control', v: riskOk, w: 0.25, hint: `% of trades with a stop and risk ≤ ${max}%` },
      { k: 'Edge', v: edge, w: 0.2, hint: `Profit factor ${pf === Infinity ? '∞' : pf.toFixed(2)} (1.0 breakeven, 2.0 excellent)` },
      { k: 'Consistency', v: consistency, w: 0.15, hint: `${green.toFixed(0)}% green days, max drawdown ${dd.toFixed(1)}%` },
      { k: 'Experience', v: experience, w: 0.1, hint: `${n} graded trades over ${dv.length} days (goal: 100 trades / 20 days)` },
    ];
    const score = Math.round(parts.reduce((s, p) => s + p.v * p.w, 0));
    const level = score >= 85 ? 'Master' : score >= 70 ? 'Pro' : score >= 55 ? 'Trader' : score >= 40 ? 'Apprentice' : 'Rookie';
    return { score, level, parts, n };
  }

  reportCard(a, day = dayKey(Date.now())) {
    const tr = a.trades.filter(t => dayKey(t.closedAt) === day);
    const plan = a.sessions?.[day]?.plan;
    const net = tr.reduce((s, t) => s + t.pnl, 0);
    const graded = tr.filter(t => t.flags != null);
    const flags = graded.reduce((s, t) => s + t.flags.length, 0);
    const withStop = graded.filter(t => t.stop).length, withPlan = graded.filter(t => t.plan).length;
    let score = 100 - flags * 12;
    const notes = [];
    if (!plan) { score -= 10; notes.push('No session plan written'); }
    if (plan?.maxTrades && tr.length > plan.maxTrades) { score -= 10; notes.push(`Took ${tr.length} trades (plan max ${plan.maxTrades})`); }
    if (plan?.maxLoss && -net > plan.maxLoss) { score -= 15; notes.push(`Lost $${(-net).toFixed(0)} (plan max loss $${plan.maxLoss})`); }
    if (graded.length && withStop < graded.length) notes.push(`${graded.length - withStop} trade(s) without a stop`);
    score = Math.max(0, Math.min(100, score));
    const grade = !tr.length ? '—' : score >= 93 ? 'A' : score >= 85 ? 'A-' : score >= 78 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
    return { day, trades: tr.length, net, flags, withStop, withPlan, graded: graded.length, score, grade, notes, wins: tr.filter(t => t.pnl > 0).length };
  }
}
