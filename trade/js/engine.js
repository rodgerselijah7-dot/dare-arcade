// DARE Trade — paper trading engine.
// Pure logic, no DOM. Signed position quantities (negative = short).

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const round = (n, d = 8) => Math.round(n * 10 ** d) / 10 ** d;

export const DEFAULT_SETTINGS = {
  startingBalance: 100000,
  commissionPerShare: 0,     // $ per share/unit (stocks)
  commissionPct: 0,          // % of notional (crypto-style)
  minCommission: 0,
  slippageBps: 2,            // market/stop fills move against you by this many basis points
  allowShort: true,
  leverage: 4,               // intraday buying power multiple (like a US margin day-trading account)
  dailyLossLimit: 0,         // $ — 0 = off. Blocks new risk once hit.
  maxPositionPct: 0,         // % of equity per position — 0 = off
  accountType: 'margin',     // 'margin' (leverage, shorting, PDT rule) | 'cash' (no shorting, T+1 settlement)
  fillModel: 'realistic',    // 'realistic' = cross the spread, size impact, limit queue | 'basic' = fill at last price
  maxRiskPct: 2,             // planned risk per trade the coach holds you to (% of equity)
  maintLongPct: 25,          // maintenance margin on long stock (% of position value) — FINRA minimum
  maintShortPct: 30,         // maintenance margin on short stock
  borrowRate: 0.3,           // annual % fee to borrow easy-to-borrow shares for shorts
  htbRate: 30,               // annual % fee for hard-to-borrow shares
  partialFills: true,        // realistic mode: limit orders fill in pieces as volume trades at your price
};

// Heavily shorted names brokers usually mark hard-to-borrow (higher borrow fee)
export const HARD_TO_BORROW = new Set(['GME', 'AMC', 'MSTR', 'CVNA', 'UPST', 'BYND', 'RIVN', 'LCID', 'SMCI', 'COIN', 'PLUG', 'NKLA']);

export function newAccount(name = 'Main', settings = {}) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  return {
    id: uid(), name, createdAt: Date.now(),
    settings: s,
    cash: s.startingBalance,
    positions: {},   // sym -> { qty, avg, realized, fees, openedAt }
    orders: [],      // working orders
    orderLog: [],    // filled / cancelled / rejected (most recent first, capped)
    fills: [],       // every execution
    trades: [],      // closed round trips
    equityCurve: [], // [{t, v}]
    dayStart: { date: dayKey(Date.now()), equity: s.startingBalance },
    journal: {},     // tradeId -> { notes, tags, setup, rating, mood }
    unsettled: [],   // cash accounts: [{ amt, at }] sale proceeds waiting to settle
    discipline: { consecLosses: 0, cooldownUntil: 0, lastLossAt: 0, lastLossSize: 0 },
    episodes: {},    // sym -> open-position coaching record
    sessions: {},    // dayKey -> { plan, review }
    challenge: null, // { type, ... , status }
    pdt: { restrictedUntil: 0 },
  };
}

export function nextSettlement(ts) {
  const d = new Date(ts); d.setHours(0, 0, 0, 0);
  do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6);
  return d.getTime();
}

export function dayKey(ts) { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }

export class Engine {
  constructor(account, { onEvent } = {}) {
    this.a = account;
    this.prices = {}; // sym -> last
    this.quotes = {}; // sym -> {bid, ask}
    this.onEvent = onEvent || (() => {});
    this.books = {};          // sym -> { bids, asks, t } latest depth snapshot (for realistic fills)
    this.guard = null;        // (order, ctx) => error string | null  — market rules, challenges, tilt
    this.canFill = null;      // (order) => bool — e.g. market closed
    this.instant = () => true; // (sym) => settles instantly? (crypto yes, stocks T+1)
    account.settings = { ...DEFAULT_SETTINGS, ...account.settings };
    for (const k of ['unsettled', 'episodes', 'sessions']) account[k] ||= k === 'unsettled' ? [] : {};
    account.discipline ||= { consecLosses: 0, cooldownUntil: 0, lastLossAt: 0, lastLossSize: 0 };
    account.pdt ||= { restrictedUntil: 0 };
  }

  // ---------- valuation ----------
  mark(sym) { return this.prices[sym] ?? this.a.positions[sym]?.avg ?? 0; }
  positionValue() { return Object.entries(this.a.positions).reduce((s, [k, p]) => s + p.qty * this.mark(k), 0); }
  grossExposure() { return Object.entries(this.a.positions).reduce((s, [k, p]) => s + Math.abs(p.qty * this.mark(k)), 0); }
  equity() { return this.a.cash + this.positionValue(); }
  unrealized(sym) { const p = this.a.positions[sym]; return p ? (this.mark(sym) - p.avg) * p.qty : 0; }
  totalUnrealized() { return Object.keys(this.a.positions).reduce((s, k) => s + this.unrealized(k), 0); }
  unsettledCash(now = Date.now()) {
    this.a.unsettled = (this.a.unsettled || []).filter(u => u.at > now);
    return this.a.unsettled.reduce((s, u) => s + u.amt, 0);
  }
  settledCash() { return this.a.cash - this.unsettledCash(); }
  buyingPower() {
    if (this.a.settings.accountType === 'cash') return Math.max(0, this.settledCash());
    return Math.max(0, this.equity() * this.a.settings.leverage - this.grossExposure());
  }
  dayPnL() { this.rollDay(); return this.equity() - this.a.dayStart.equity; }
  rollDay() {
    const k = dayKey(Date.now());
    this.accrueBorrow();
    if (this.a.dayStart.date !== k) this.a.dayStart = { date: k, equity: this.equity() };
  }

  // ---------- margin ----------
  maintenance() {
    const s = this.a.settings;
    return Object.entries(this.a.positions).reduce((m, [k, p]) => m + Math.abs(p.qty * this.mark(k)) * (p.qty > 0 ? s.maintLongPct : s.maintShortPct) / 100, 0);
  }
  // Margin call: equity below maintenance → the broker liquidates positions (largest first) to restore it.
  checkMargin(ts = Date.now()) {
    if (this.a.settings.accountType !== 'margin' || this._liquidating) return;
    const ps = Object.keys(this.a.positions); if (!ps.length) { this.a.marginWarned = false; return; }
    const eq = this.equity(), req = this.maintenance();
    if (eq < req) {
      this._liquidating = true;
      try {
        const order = ps.sort((x, y) => Math.abs(this.a.positions[y].qty * this.mark(y)) - Math.abs(this.a.positions[x].qty * this.mark(x)));
        this.emit('margin', { type: 'liquidation', equity: eq, requirement: req });
        for (const sym of order) {
          if (this.equity() >= this.maintenance() * 1.1) break;
          const p = this.a.positions[sym]; if (!p) continue;
          this.cancelAll(sym, 'Margin call');
          this.placeOrder({ symbol: sym, side: p.qty > 0 ? 'sell' : 'buy', qty: Math.abs(p.qty), type: 'market', reduceOnly: true, label: 'Margin call liquidation' });
        }
        (this.a.marginCalls ||= []).unshift({ t: ts, equity: eq, requirement: req });
      } finally { this._liquidating = false; }
    } else if (eq < req * 1.25) {
      if (!this.a.marginWarned) { this.a.marginWarned = true; this.emit('margin', { type: 'warning', equity: eq, requirement: req }); }
    } else this.a.marginWarned = false;
  }

  // ---------- short borrow fees (accrue daily on short stock positions) ----------
  borrowRate(sym) { const s = this.a.settings; return HARD_TO_BORROW.has(sym) ? s.htbRate : s.borrowRate; }
  accrueBorrow(now = Date.now()) {
    const last = this.a.lastAccrual || now; this.a.lastAccrual = now;
    const days = (now - last) / 864e5; if (days < 1 / 24) { if (!this.a.lastAccrual) this.a.lastAccrual = now; return; }
    let total = 0;
    for (const [sym, p] of Object.entries(this.a.positions)) {
      if (p.qty >= 0 || this.instant(sym)) continue;
      const fee = Math.abs(p.qty * this.mark(sym)) * this.borrowRate(sym) / 100 / 360 * days;
      p.fees += fee; total += fee;
    }
    if (total > 0) { this.a.cash -= total; this.a.borrowFees = (this.a.borrowFees || 0) + total; this.emit('fee', { kind: 'borrow', amount: total }); }
  }

  // ---------- orders ----------
  /**
   * o: { symbol, side:'buy'|'sell', qty, type:'market'|'limit'|'stop'|'stop_limit'|'trailing_stop',
   *      limitPrice, stopPrice, trailAmount, trailPercent, tif:'day'|'gtc'|'ioc',
   *      takeProfit, stopLoss (bracket prices), reduceOnly }
   */
  placeOrder(o) {
    const sym = o.symbol;
    const order = {
      id: uid(), symbol: sym, side: o.side, qty: +o.qty, type: o.type || 'market',
      limitPrice: o.limitPrice != null && o.limitPrice !== '' ? +o.limitPrice : null,
      stopPrice: o.stopPrice != null && o.stopPrice !== '' ? +o.stopPrice : null,
      trailAmount: o.trailAmount ? +o.trailAmount : null,
      trailPercent: o.trailPercent ? +o.trailPercent : null,
      tif: o.tif || 'gtc', status: 'working', createdAt: Date.now(),
      takeProfit: o.takeProfit ? +o.takeProfit : null,
      stopLoss: o.stopLoss ? +o.stopLoss : null,
      reduceOnly: !!o.reduceOnly, parentId: o.parentId || null, ocoId: o.ocoId || null, plan: o.plan || null,
      triggered: false, hwm: null, lwm: null, label: o.label || null,
    };
    const err = this.validate(order);
    if (err) return this.reject(order, err);

    if (order.type === 'trailing_stop') {
      const px = this.prices[sym];
      order.hwm = px; order.lwm = px;
      order.stopPrice = this.trailStop(order);
    }
    this.a.orders.push(order);
    this.emit('order', order);
    // try immediate execution
    if (this.prices[sym] != null) this.evaluate(sym, this.prices[sym]);
    if (order.tif === 'ioc' && order.status === 'working') this.cancel(order.id, 'IOC not filled');
    return order;
  }

  validate(o) {
    if (!o.symbol) return 'No symbol';
    if (!(o.qty > 0)) return 'Quantity must be greater than 0';
    if (!['buy', 'sell'].includes(o.side)) return 'Bad side';
    if (['limit', 'stop_limit'].includes(o.type) && !(o.limitPrice > 0)) return 'Limit price required';
    if (['stop', 'stop_limit'].includes(o.type) && !(o.stopPrice > 0)) return 'Stop price required';
    if (o.type === 'trailing_stop' && !(o.trailAmount > 0 || o.trailPercent > 0)) return 'Trail amount or % required';
    if (o.type === 'trailing_stop' && this.prices[o.symbol] == null) return 'No price yet';
    if (o.type === 'market' && this.prices[o.symbol] == null) return 'No price yet — wait for data';
    const s = this.a.settings;
    const pos = this.a.positions[o.symbol]?.qty || 0;
    const signed = o.side === 'buy' ? o.qty : -o.qty;
    const reducing = pos !== 0 && Math.sign(signed) !== Math.sign(pos) && Math.abs(signed) <= Math.abs(pos);
    if (o.reduceOnly && !reducing) return 'Reduce-only order would increase position';
    if (this.guard) { const g = this.guard(o, { reducing, pos, signed }); if (g) return g; }
    if (o.parentId) return null; // bracket children validated with parent
    if (!reducing && s.accountType === 'cash' && pos + signed < -1e-12) return 'Cash accounts cannot sell short — switch to a margin account in Settings';
    if (!reducing) {
      if (!s.allowShort && pos + signed < -1e-12) return 'Short selling is turned off in settings';
      if (s.dailyLossLimit > 0 && -this.dayPnL() >= s.dailyLossLimit) return `Daily loss limit ($${s.dailyLossLimit}) reached — only closing orders allowed today`;
      const px = o.limitPrice || o.stopPrice || this.prices[o.symbol] || 0;
      const addNotional = Math.abs(signed) * px;
      if (addNotional > this.buyingPower() + 1e-6) return `Insufficient buying power ($${this.buyingPower().toFixed(2)} available)`;
      if (s.maxPositionPct > 0) {
        const after = Math.abs(pos + signed) * px;
        if (after > this.equity() * s.maxPositionPct / 100) return `Exceeds max position size (${s.maxPositionPct}% of equity)`;
      }
    }
    return null;
  }

  reject(order, reason) {
    order.status = 'rejected'; order.reason = reason;
    this.log(order);
    this.emit('reject', order);
    return order;
  }

  cancel(id, reason = 'Cancelled') {
    const i = this.a.orders.findIndex(o => o.id === id);
    if (i < 0) return false;
    const [o] = this.a.orders.splice(i, 1);
    o.status = 'cancelled'; o.reason = o.filledQty ? `${reason} — ${+o.filledQty.toFixed(6)} of ${+o.qty.toFixed(6)} had filled` : reason; o.closedAt = Date.now();
    this.log(o); this.emit('cancel', o);
    return true;
  }
  cancelAll(sym, reason = 'Cancelled') { [...this.a.orders].filter(o => !sym || o.symbol === sym).forEach(o => this.cancel(o.id, reason)); }

  modify(id, changes) {
    const o = this.a.orders.find(x => x.id === id);
    if (!o) return null;
    const before = { ...o };
    for (const k of ['qty', 'limitPrice', 'stopPrice', 'trailAmount', 'trailPercent']) if (changes[k] != null) o[k] = +changes[k];
    if (o.type === 'trailing_stop' && (changes.trailAmount || changes.trailPercent)) o.stopPrice = this.trailStop(o);
    this.emit('modify', { order: o, before });
    if (this.prices[o.symbol] != null) this.evaluate(o.symbol, this.prices[o.symbol]);
    return o;
  }

  flatten(sym) {
    const syms = sym ? [sym] : Object.keys(this.a.positions);
    for (const s of syms) {
      this.cancelAll(s, 'Flatten');
      const p = this.a.positions[s];
      if (p && p.qty) this.placeOrder({ symbol: s, side: p.qty > 0 ? 'sell' : 'buy', qty: Math.abs(p.qty), type: 'market', label: 'Flatten' });
    }
  }
  reverse(sym) {
    const p = this.a.positions[sym];
    if (!p || !p.qty) return;
    this.cancelAll(sym, 'Reverse');
    this.placeOrder({ symbol: sym, side: p.qty > 0 ? 'sell' : 'buy', qty: Math.abs(p.qty) * 2, type: 'market', label: 'Reverse' });
  }

  trailStop(o) {
    const off = (ref) => o.trailAmount || ref * o.trailPercent / 100;
    return o.side === 'sell' ? o.hwm - off(o.hwm) : o.lwm + off(o.lwm);
  }

  // ---------- price updates ----------
  setQuote(sym, bid, ask) { this.quotes[sym] = { bid, ask }; }

  onPrice(sym, price, ts = Date.now(), size = 0) {
    if (!(price > 0)) return;
    this.prices[sym] = price;
    this.evaluate(sym, price, ts, size);
    if (this.a.positions[sym]) this.checkMargin(ts);
  }

  // high/low aware evaluation (used by replay so intrabar levels fill correctly)
  onBar(sym, bar) {
    const path = bar.close >= bar.open ? [bar.open, bar.low, bar.high, bar.close] : [bar.open, bar.high, bar.low, bar.close];
    const q = (bar.volume || 0) / 4;
    for (const p of path) { this.prices[sym] = p; this.evaluate(sym, p, bar.time * 1000, q); }
  }

  evaluate(sym, px, ts = Date.now(), size = 0) {
    let guard = 0;
    let progressed = true;
    while (progressed && guard++ < 20) {
      progressed = false;
      for (const o of [...this.a.orders]) {
        if (o.symbol !== sym || o.status !== 'working' || o.parentId && !o.active) continue;
        if (this.canFill && !this.canFill(o)) continue;
        const r = this.check(o, px, size);
        size = 0; // a trade's volume only counts once toward queue position
        if (r != null) { const f = typeof r === 'number' ? { px: r } : r; this.execute(o, f.px, ts, f.qty); progressed = o.status !== 'working'; }
      }
    }
  }

  // Price a market-style fill. Realistic: cross the spread, walk the order book (or apply size impact), plus base slippage.
  slip(o, px) {
    const buy = o.side === 'buy', s = this.a.settings;
    const base = s.slippageBps / 10000;
    if (s.fillModel !== 'realistic') return buy ? px * (1 + base) : px * (1 - base);
    let ref = px;
    const q = this.quotes[o.symbol];
    if (q && q.bid > 0 && q.ask > 0 && Math.abs((buy ? q.ask : q.bid) / px - 1) < 0.01) ref = buy ? q.ask : q.bid;
    const book = this.books[o.symbol];
    if (book && Date.now() - book.t < 15000) {
      const levels = buy ? book.asks : book.bids;
      if (levels?.length && Math.abs(levels[0][0] / ref - 1) < 0.01) {
        let left = o.qty, cost = 0, last = levels[0][0];
        for (const [p, sz] of levels) { const take = Math.min(left, sz); cost += take * p; left -= take; last = p; if (left <= 1e-12) break; }
        if (left > 1e-12) cost += left * last * (buy ? 1 + 0.001 : 1 - 0.001); // beyond visible depth
        const avg = cost / o.qty;
        return buy ? avg * (1 + base / 2) : avg * (1 - base / 2);
      }
    }
    const notional = o.qty * px;
    const impact = 8 * Math.sqrt(notional / 100000) / 10000; // ~8 bps per $100K, grows with sqrt(size)
    return buy ? ref * (1 + base + impact) : ref * (1 - base - impact);
  }

  // Limit fill rules. Realistic: fills at your price only if the market trades through it,
  // or trades at it long enough to clear the queue of orders ahead of you.
  limitFill(o, px, size) {
    const buy = o.side === 'buy', L = o.limitPrice;
    if (this.a.settings.fillModel !== 'realistic') return (buy ? px <= L : px >= L) ? (buy ? Math.min(px, L) : Math.max(px, L)) : null;
    const eps = Math.max(L * 2e-6, L >= 1 ? 0.005 : 0.00005);
    if (o.queueAhead == null) {
      const book = this.books[o.symbol], side = book && (buy ? book.bids : book.asks);
      const lvl = side?.find(r => Math.abs(r[0] - L) <= eps);
      o.queueAhead = lvl ? lvl[1] : o.qty * (0.5 + Math.random());
      o.queueFilled = 0;
    }
    if (buy ? px < L - eps : px > L + eps) return L;            // traded through: the rest fills
    if (Math.abs(px - L) <= eps) {                               // trading at our price: work through the queue
      o.queueFilled += size || 0;
      o.touches = (o.touches || 0) + 1;
      if (!size && o.touches >= 6) return L;
      const past = o.queueFilled - o.queueAhead - (o.queueUsed || 0); // volume that reached us after the queue cleared
      if (past > 1e-12) {
        const left = o.qty - (o.filledQty || 0);
        if (!this.a.settings.partialFills || past >= left) return L;
        o.queueUsed = (o.queueUsed || 0) + past;
        return { px: L, qty: past };
      }
    }
    return null;
  }

  // returns fill price or null
  check(o, px, size = 0) {
    const buy = o.side === 'buy';
    switch (o.type) {
      case 'market': return this.slip(o, px);
      case 'limit': return this.limitFill(o, px, size);
      case 'stop':
        if (buy ? px >= o.stopPrice : px <= o.stopPrice) return this.slip(o, px);
        return null;
      case 'stop_limit':
        if (!o.triggered && (buy ? px >= o.stopPrice : px <= o.stopPrice)) { o.triggered = true; this.emit('trigger', o); }
        if (o.triggered) return this.limitFill(o, px, size);
        return null;
      case 'trailing_stop':
        o.hwm = Math.max(o.hwm ?? px, px); o.lwm = Math.min(o.lwm ?? px, px);
        o.stopPrice = this.trailStop(o);
        if (buy ? px >= o.stopPrice : px <= o.stopPrice) return this.slip(o, px);
        return null;
    }
    return null;
  }

  commission(qty, px) {
    const s = this.a.settings;
    const c = qty * s.commissionPerShare + qty * px * s.commissionPct / 100;
    return c > 0 ? Math.max(c, s.minCommission) : 0;
  }

  execute(o, px, ts, part) {
    const sym = o.symbol;
    const remaining = o.qty - (o.filledQty || 0);
    // reduce-only children may need trimming if the position shrank
    let qty = part != null ? Math.min(part, remaining) : remaining;
    const pos = this.a.positions[sym];
    if (o.reduceOnly || o.parentId) {
      const cur = pos?.qty || 0;
      const reducing = cur !== 0 && (o.side === 'sell') === (cur > 0);
      if (!reducing) { this.cancel(o.id, 'Position already closed'); return; }
      qty = Math.min(qty, Math.abs(cur));
    }
    px = round(px, 8);
    const fee = this.commission(qty, px);
    const signed = o.side === 'buy' ? qty : -qty;
    this.a.cash -= signed * px + fee;
    if (this.a.settings.accountType === 'cash' && signed < 0 && !this.instant(sym)) {
      (this.a.unsettled ||= []).push({ amt: qty * px - fee, at: nextSettlement(ts) }); // T+1: sale proceeds settle next business day
    }
    const closed = this.applyFill(sym, signed, px, fee, ts, o);

    const fill = { id: uid(), orderId: o.id, symbol: sym, side: o.side, qty, price: px, fee, time: ts, type: o.type, label: o.label };
    this.a.fills.unshift(fill);
    if (this.a.fills.length > 5000) this.a.fills.length = 5000;

    // record progress; the order stays working until fully filled
    const prevFilled = o.filledQty || 0;
    o.filledQty = round(prevFilled + qty);
    o.fillPrice = prevFilled ? (o.fillPrice * prevFilled + px * qty) / o.filledQty : px;
    fill.partial = o.filledQty < o.qty - 1e-10;
    const done = !fill.partial || o.reduceOnly || o.parentId; // exits trimmed to the position are complete
    if (done) {
      this.a.orders = this.a.orders.filter(x => x.id !== o.id);
      o.status = 'filled'; o.closedAt = ts;
      this.log(o);
      // OCO: cancel siblings
      if (o.ocoId) for (const s of this.a.orders.filter(x => x.ocoId === o.ocoId && x.id !== o.id)) this.cancel(s.id, 'OCO sibling filled');
    }

    // bracket: arm children on the first fill, grow them with each partial fill
    if ((o.takeProfit || o.stopLoss) && !o.parentId) {
      const kids = this.a.orders.filter(x => x.parentId === o.id);
      if (kids.length) kids.forEach(k => { k.qty = o.filledQty; });
      else {
        const exitSide = o.side === 'buy' ? 'sell' : 'buy';
        const oco = uid();
        if (o.takeProfit) this.a.orders.push(this.child(o, { side: exitSide, type: 'limit', limitPrice: o.takeProfit, ocoId: oco, label: 'Take profit' }));
        if (o.stopLoss) this.a.orders.push(this.child(o, { side: exitSide, type: 'stop', stopPrice: o.stopLoss, ocoId: oco, label: 'Stop loss' }));
      }
    }
    this.emit('fill', { fill, order: o, closed });
  }

  child(parent, x) {
    return {
      id: uid(), symbol: parent.symbol, qty: parent.filledQty, tif: 'gtc', status: 'working', createdAt: Date.now(),
      parentId: parent.id, active: true, reduceOnly: true, limitPrice: null, stopPrice: null, triggered: false, ...x,
    };
  }

  applyFill(sym, signed, px, fee, ts, order) {
    let p = this.a.positions[sym];
    let closed = null;
    if (!p || p.qty === 0) {
      p = this.a.positions[sym] = { qty: 0, avg: 0, realized: 0, fees: 0, openedAt: ts, entries: [], maxQty: 0, mfe: 0, mae: 0 };
    }
    p.fees += fee;
    const same = p.qty === 0 || Math.sign(p.qty) === Math.sign(signed);
    if (same) {
      const nq = p.qty + signed;
      p.avg = (p.avg * Math.abs(p.qty) + px * Math.abs(signed)) / Math.abs(nq);
      p.qty = round(nq);
      p.maxQty = Math.max(p.maxQty, Math.abs(p.qty));
      p.entries.push({ px, qty: signed, t: ts });
    } else {
      const closeQty = Math.min(Math.abs(signed), Math.abs(p.qty));
      const pnl = (px - p.avg) * closeQty * Math.sign(p.qty);
      p.realized += pnl;
      const remaining = Math.abs(signed) - closeQty;
      p.qty = round(p.qty + Math.sign(signed) * closeQty);
      if (Math.abs(p.qty) < 1e-10) {
        // round trip complete
        closed = {
          id: uid(), symbol: sym, side: Math.sign(signed) < 0 ? 'long' : 'short',
          qty: p.maxQty, entry: p.avg, exit: px, openedAt: p.openedAt, closedAt: ts,
          pnl: p.realized - p.fees, gross: p.realized, fees: p.fees,
          returnPct: (p.realized / (p.avg * p.maxQty)) * 100,
          holdMs: ts - p.openedAt, exitReason: order?.label || order?.type,
        };
        this.a.trades.unshift(closed);
        delete this.a.positions[sym];
        if (remaining > 1e-12) {
          // flipped through zero → open new position on the other side
          this.a.positions[sym] = { qty: round(Math.sign(signed) * remaining), avg: px, realized: 0, fees: 0, openedAt: ts, entries: [{ px, qty: Math.sign(signed) * remaining, t: ts }], maxQty: remaining };
        }
      }
    }
    return closed;
  }

  log(o) {
    this.a.orderLog.unshift({ ...o });
    if (this.a.orderLog.length > 1000) this.a.orderLog.length = 1000;
  }

  snapshot(t = Date.now()) {
    const v = this.equity();
    const c = this.a.equityCurve;
    const last = c[c.length - 1];
    if (last && t - last.t < 60000) last.v = v; else c.push({ t, v });
    if (c.length > 20000) c.splice(0, c.length - 20000);
  }

  emit(type, data) { try { this.onEvent(type, data); } catch (e) { console.error(e); } }
}

// ---------- analytics ----------
export function stats(account) {
  const tr = account.trades;
  const wins = tr.filter(t => t.pnl > 0), losses = tr.filter(t => t.pnl <= 0);
  const sum = a => a.reduce((s, t) => s + t.pnl, 0);
  const gw = sum(wins), gl = -sum(losses);
  let peak = -Infinity, maxDD = 0;
  for (const p of account.equityCurve) { peak = Math.max(peak, p.v); maxDD = Math.max(maxDD, (peak - p.v) / peak); }
  // streaks
  let best = 0, worst = 0, cur = 0;
  for (const t of [...tr].reverse()) {
    cur = t.pnl > 0 ? (cur > 0 ? cur + 1 : 1) : (cur < 0 ? cur - 1 : -1);
    best = Math.max(best, cur); worst = Math.min(worst, cur);
  }
  const bySymbol = {}, byHour = Array(24).fill(0), byDay = {};
  for (const t of tr) {
    bySymbol[t.symbol] = (bySymbol[t.symbol] || 0) + t.pnl;
    byHour[new Date(t.closedAt).getHours()] += t.pnl;
    const k = dayKey(t.closedAt); byDay[k] = (byDay[k] || 0) + t.pnl;
  }
  return {
    trades: tr.length, wins: wins.length, losses: losses.length,
    winRate: tr.length ? wins.length / tr.length * 100 : 0,
    net: sum(tr), grossWin: gw, grossLoss: gl,
    profitFactor: gl ? gw / gl : (gw ? Infinity : 0),
    avgWin: wins.length ? gw / wins.length : 0,
    avgLoss: losses.length ? gl / losses.length : 0,
    expectancy: tr.length ? sum(tr) / tr.length : 0,
    largestWin: wins.length ? Math.max(...wins.map(t => t.pnl)) : 0,
    largestLoss: losses.length ? Math.min(...losses.map(t => t.pnl)) : 0,
    avgHoldMin: tr.length ? tr.reduce((s, t) => s + t.holdMs, 0) / tr.length / 60000 : 0,
    maxDrawdownPct: maxDD * 100, bestStreak: best, worstStreak: -worst,
    fees: tr.reduce((s, t) => s + t.fees, 0),
    bySymbol, byHour, byDay,
  };
}

export function sizePosition({ equity, riskPct, riskDollars, entry, stop }) {
  const risk = riskDollars > 0 ? riskDollars : equity * (riskPct || 0) / 100;
  const per = Math.abs(entry - stop);
  if (!(per > 0) || !(risk > 0)) return 0;
  return risk / per;
}
