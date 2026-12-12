// DARE Trade store (client): purchases, Pro access, course ownership and upgrade prompts.
// Purchases are tied to a DARE code (the same code used for DARE Arcade unlocks). The code is kept in app state,
// so it travels with device sync. The server is the source of truth: entitlements are re-checked every few hours.
import { icon } from './icons.js';

const API = '/api/trade?s=shop';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12).replace(/(.{4})(?=.)/g, '$1-');
const PRO_FEATURES = {
  replay: ['Replay Lab', 'Trade famous market days and practice regimes bar by bar.'],
  challenges: ['Challenges', 'Prop-firm style challenges with profit targets and drawdown rules.'],
  layouts: ['Multi-chart layouts', 'Watch two or four charts side by side.'],
  accounts: ['Multiple practice accounts', 'Run separate accounts for different strategies or small-account practice.'],
  coach: ['Coach seats', 'Teach more than 5 students in a class.'],
};

export class Store {
  constructor(app) {
    this.app = app; this.cat = null;
    setTimeout(() => this.fromURL(), 600);
    setInterval(() => this.refresh(), 3 * 3600e3);
  }
  get P() { return (this.app.state.purchases ||= {}); }
  get code() { return this.P.code || ''; }
  get ents() { return this.P.ents || { courses: [], pro: { active: false }, coach: { active: false, seats: 0 } }; }
  get isPro() {
    const p = this.ents.pro; if (!p?.active) return false;
    return !p.until || p.until > Date.now() - 3 * 864e5; // small grace period while offline
  }
  owns(courseId) { return (this.ents.courses || []).includes(courseId); }
  get online() { return location.protocol === 'https:' || location.hostname === 'localhost'; }

  async api(params, method = 'GET') {
    const r = method === 'GET' ? await fetch(`${API}&${new URLSearchParams(params)}`) : await fetch(API, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'The store is available on the DARE Arcade site.'), { status: r.status });
    return j;
  }
  async catalog() {
    if (this.cat) return this.cat;
    try { this.cat = await this.api({ op: 'catalog' }); } catch { this.cat = null; }
    return this.cat;
  }
  async refresh(force) {
    if (!this.code) return;
    if (!force && this.P.checked && Date.now() - this.P.checked < 3 * 3600e3) return;
    try { const r = await this.api({ op: 'me', code: this.code }); this.P.ents = r.ents; this.P.checked = Date.now(); this.app.save(); this.changed(); }
    catch (e) { if (e.status === 404) { this.P.ents = null; this.app.save(); this.changed(); } }
  }
  changed() { this.app.academy?.rerender?.(); if (this.app.home?.isOpen) this.app.home.show(); this.app.ui.renderAcct?.(); }

  async useCode(code) {
    code = fmtCode(code);
    const r = await this.api({ op: 'me', code });
    Object.assign(this.P, { code: r.code, ents: r.ents, checked: Date.now() }); this.app.save(); this.changed();
    return r.ents;
  }
  async checkout(item, extra = {}) {
    if (!this.online) return this.app.ui.toast('Purchases work on the DARE Arcade site (darearcade.vercel.app/trade).', 'warn', 6000);
    this.app.ui.toast('Opening secure checkout…', 'info', 2500);
    try { const r = await this.api({ op: 'checkout', item, code: this.code, ...extra }, 'POST'); this.app.save(); location.href = r.url; }
    catch (e) { this.app.ui.toast(e.message, 'warn', 6000); }
  }
  async portal() {
    try { const r = await this.api({ op: 'portal', code: this.code }, 'POST'); location.href = r.url; } catch (e) { this.app.ui.toast(e.message, 'warn', 6000); }
  }
  async restore(email) { return this.api({ op: 'restore', email }, 'POST'); }

  // back from Stripe Checkout (?purchase=cs_...) or a gift link (?code=XXXX-XXXX-XXXX)
  async fromURL() {
    const u = new URL(location.href), p = u.searchParams.get('purchase'), c = u.searchParams.get('code');
    if (!p && !c) { this.refresh(); return; }
    u.searchParams.delete('purchase'); u.searchParams.delete('code'); history.replaceState(null, '', u.pathname + u.search + u.hash);
    if (p === 'cancelled') return this.app.ui.toast('Checkout cancelled. Nothing was charged.', 'info');
    try {
      if (p) {
        let r = null;
        for (let i = 0; i < 4 && !r?.paid; i++) { r = await this.api({ op: 'claim', session_id: p }); if (!r.paid) await new Promise(z => setTimeout(z, 2000)); }
        if (!r?.paid) return this.app.ui.toast('Your payment is still processing. It will unlock automatically in a minute.', 'info', 8000);
        Object.assign(this.P, { code: r.code, ents: r.ents, checked: Date.now() }); this.app.save(); this.changed();
        this.thanks(r);
      } else {
        const e = await this.useCode(c);
        this.app.ui.toast(`Code added: ${this.summary(e)}`, 'buy', 6000);
      }
    } catch (e) { this.app.ui.toast(e.message, 'warn', 7000); }
  }
  summary(e = this.ents) {
    const parts = [];
    if (e.pro?.active) parts.push('Pro');
    if (e.courses?.length) parts.push(`${e.courses.length} course${e.courses.length > 1 ? 's' : ''}`);
    if (e.coach?.active) parts.push(`coach plan (${e.coach.seats} students)`);
    return parts.join(' · ') || 'nothing for DARE Trade yet';
  }
  thanks(r) {
    const course = r.item?.startsWith('course-') && r.item !== 'course-bundle';
    this.app.ui.modal('You\'re all set', `<div class="store-thanks"><div class="st-ic">${icon('check', 28)}</div><h3>${esc(r.name)} is unlocked</h3>
      <p>Your DARE code is <b class="mono">${esc(r.code)}</b>. We also emailed it with your receipt. Use it to unlock your purchases on another device (Settings → Accounts → Purchases), or turn on sync.</p>
      <div class="qbtns">${course || r.item === 'course-bundle' ? '<button class="btn primary" data-open="courses">Start learning</button>' : r.item === 'trade-coach' ? '<button class="btn primary" data-open="classroom">Open Classroom</button>' : '<button class="btn primary" data-open="replay">Try Replay Lab</button>'}</div></div>`, (b) => {
      b.querySelector('[data-open]').onclick = (e) => { this.app.ui.closeModal(); this.app.home?.hide(); this.app.ui.setView('academy'); this.app.academy.open(e.target.dataset.open, course ? r.item : undefined); };
    });
  }

  // returns true when allowed; otherwise shows the upgrade prompt
  allow(feature) {
    if (this.isPro) return true;
    if (feature === 'coach' && this.ents.coach?.active) return true;
    this.upsell(feature); return false;
  }
  upsellHTML(feature) {
    const [n, d] = PRO_FEATURES[feature] || ['Pro feature', ''];
    return `<div class="upsell"><span class="up-tag">PRO</span><h3>${esc(n)}</h3><p>${esc(d)}</p>
      <ul>${['Replay Lab with famous market days', 'Prop-firm style challenges', 'Two- and four-chart layouts', 'Multiple practice accounts'].map(x => `<li>${icon('check', 14)} ${x}</li>`).join('')}</ul>
      <div class="qbtns"><button class="btn primary" data-buy="trade-pro">Get Pro · $12/month</button><button class="btn" data-havecode>I have a code</button></div>
      <p class="muted small">Cancel anytime. Everything else in DARE Trade stays free. <a href="terms.html" target="_blank">Terms</a></p></div>`;
  }
  bindUpsell(root) {
    root.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => this.checkout(b.dataset.buy));
    root.querySelectorAll('[data-havecode]').forEach(b => b.onclick = () => this.enterCode());
  }
  upsell(feature) {
    this.app.ui.modal('DARE Trade Pro', this.upsellHTML(feature), (b) => this.bindUpsell(b));
  }
  async enterCode() {
    const v = await this.app.ui.ask('Enter your DARE code\n\nIt\'s on your receipt email, like ABCD-EFGH-JKLM.', { input: true, ok: 'Unlock' });
    if (!v) return;
    try { const e = await this.useCode(v); this.app.ui.closeModal(); this.app.ui.toast(`Unlocked: ${this.summary(e)}`, 'buy', 6000); }
    catch (e) { this.app.ui.toast(e.message, 'warn', 6000); }
  }

  // Settings → Accounts → Purchases
  renderPurchases(el) {
    if (!el) return;
    const e = this.ents, has = !!this.code;
    const until = t => t ? new Date(t).toLocaleDateString() : '';
    el.innerHTML = `${has ? `<p>DARE code <b class="mono">${esc(fmtCode(this.code))}</b>${e.email ? ` <span class="muted">· ${esc(e.email)}</span>` : ''}</p>
      <ul class="plist"><li><b>Pro</b> ${e.pro?.active ? `<span class="up">Active</span>${e.pro.cancelAt ? ` · ends ${until(e.pro.cancelAt)}` : e.pro.until ? ` · renews ${until(e.pro.until)}` : ''}` : '<span class="muted">Not active</span>'}</li>
      <li><b>Courses</b> ${e.courses?.length ? e.courses.length + ' owned' : '<span class="muted">None yet</span>'}</li>
      <li><b>Coach plan</b> ${e.coach?.active ? `<span class="up">${e.coach.seats} students</span>` : '<span class="muted">Free (up to 5 students per class)</span>'}</li></ul>` : '<p class="muted">No purchases on this device yet. Bought on another device? Enter your code or restore by email.</p>'}
      <div class="qbtns">${has ? '' : '<button class="btn sm primary-s" data-pro>Get Pro</button>'}<button class="btn sm" data-code>${has ? 'Use a different code' : 'Enter code'}</button><button class="btn sm" data-restore>Restore by email</button>${e.manage ? '<button class="btn sm" data-portal>Manage subscription</button>' : ''}${has ? '<button class="btn sm" data-refresh>Refresh</button>' : ''}</div>`;
    const on = (s, f) => { const x = el.querySelector(s); if (x) x.onclick = f; };
    on('[data-pro]', () => this.checkout('trade-pro'));
    on('[data-code]', () => this.enterCode().then(() => this.renderPurchases(el)));
    on('[data-portal]', () => this.portal());
    on('[data-refresh]', async () => { await this.refresh(true); this.renderPurchases(el); this.app.ui.toast('Purchases refreshed', 'info'); });
    on('[data-restore]', async () => {
      const em = await this.app.ui.ask('Restore purchases\n\nEnter the email you used at checkout. We\'ll email your DARE code to it.', { input: true, ok: 'Send code' });
      if (!em) return;
      try { const r = await this.restore(em); this.app.ui.toast(r.message, 'info', 7000); } catch (err) { this.app.ui.toast(err.message, 'warn', 7000); }
    });
  }
}
