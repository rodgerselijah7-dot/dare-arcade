// DARE Trade — cross-device sync with a private sync code (no email or password needed).
// The code never leaves this device except to the app's own server over HTTPS, which stores data under its hash.
const API = '/api/trade?s=sync';
const KEY = 'dare-trade:v1';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function fnv(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + ':' + str.length; }
async function gzip(str) {
  const s = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(s).arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function gunzip(b64) {
  const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}
export function deviceName() {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows PC' : 'Browser';
}
export const validCode = c => /^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/.test(c);

// ---------- merge two copies of the app state (used when both devices changed) ----------
const activity = a => Math.max(a?.createdAt || 0, a?.fills?.[0]?.time || 0, a?.trades?.[0]?.closedAt || 0, a?.orderLog?.[0]?.closedAt || 0, ...(a?.orders || []).map(o => o.createdAt || 0));
function mergeAccount(x, y) {
  if (!x) return y; if (!y) return x;
  const [win, lose] = activity(y) > activity(x) ? [y, x] : [x, y];
  const m = JSON.parse(JSON.stringify(win));
  m.journal = { ...(lose.journal || {}), ...(win.journal || {}) };
  m.sessions = { ...(lose.sessions || {}), ...(win.sessions || {}) };
  return m;
}
const byId = (a = [], b = [], key = 'id') => { const m = new Map(); for (const x of b) m.set(x[key], x); for (const x of a) m.set(x[key], x); return [...m.values()]; };
export function mergeState(local, remote) {
  const out = JSON.parse(JSON.stringify(local));
  const ids = [...new Set([...(local.accounts || []).map(a => a.id), ...(remote.accounts || []).map(a => a.id)])];
  out.accounts = ids.map(id => mergeAccount(local.accounts?.find(a => a.id === id), remote.accounts?.find(a => a.id === id)));
  out.replayAccount = mergeAccount(local.replayAccount, remote.replayAccount);
  out.watchlist = [...new Set([...(local.watchlist || []), ...(remote.watchlist || [])])];
  out.alerts = byId(local.alerts, remote.alerts);
  out.drawings = { ...(remote.drawings || {}) };
  for (const [s, list] of Object.entries(local.drawings || {})) out.drawings[s] = byId(list, remote.drawings?.[s]);
  const L = local.learn || {}, R = remote.learn || {};
  const best = { ...(R.drillBest || {}) };
  for (const [k, v] of Object.entries(L.drillBest || {})) if (!best[k] || v.score > best[k].score || (v.score === best[k].score && v.time < best[k].time)) best[k] = v;
  out.learn = { ...R, ...L, done: { ...(R.done || {}), ...(L.done || {}) }, seen: { ...(R.seen || {}), ...(L.seen || {}) }, xp: Math.max(L.xp || 0, R.xp || 0), drillBest: best,
    sid: R.sid || L.sid, classes: byId(L.classes, R.classes, 'code'), coaching: byId(L.coaching, R.coaching, 'code'), mentorCodes: [...new Set([...(R.mentorCodes || []), ...(L.mentorCodes || [])])] };
  out.prefs = { ...local.prefs, name: local.prefs?.name || remote.prefs?.name || '' };
  if (!out.accounts.some(a => a.id === out.activeId)) out.activeId = out.accounts[0]?.id;
  out.purchases = local.purchases?.code ? local.purchases : remote.purchases || local.purchases;
  out.courses = JSON.parse(JSON.stringify(remote.courses || {}));
  for (const [cid, p] of Object.entries(local.courses || {})) { const o = (out.courses[cid] ||= { lessons: {} }); Object.assign(o, { ...p, lessons: { ...(o.lessons || {}) } }); for (const [lid, x] of Object.entries(p.lessons || {})) { const y = o.lessons[lid] || {}; o.lessons[lid] = { ...y, ...x, quiz: Math.max(x.quiz || 0, y.quiz || 0), done: x.done || y.done, start: x.start || y.start }; } }
  out.onboarded = local.onboarded || remote.onboarded; out.toured = local.toured || remote.toured;
  return out;
}

export class Sync {
  constructor(app) {
    this.app = app; this.busy = false;
    setInterval(() => this.tick(), 20000);
    setInterval(() => this.check(), 90000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.tick(true); else this.check(); });
    setTimeout(() => { this.fromLink(); this.check(); }, 1500);
  }
  get s() { return (this.app.state.sync ||= {}); }
  get on() { return !!this.s.code; }

  static newCode() {
    const b = crypto.getRandomValues(new Uint8Array(20));
    return Array.from(b, x => ALPHA[x % 32]).join('').match(/.{4}/g).join('-');
  }
  // trimmed copy of everything worth syncing (keeps payloads small)
  serialize() {
    const st = JSON.parse(JSON.stringify(this.app.state));
    delete st.sync;
    const trim = a => { if (!a) return; a.equityCurve = (a.equityCurve || []).slice(-3000); a.fills = (a.fills || []).slice(0, 1500); a.orderLog = (a.orderLog || []).slice(0, 300); a.trades = (a.trades || []).slice(0, 2000); };
    (st.accounts || []).forEach(trim); trim(st.replayAccount);
    return JSON.stringify(st);
  }
  async api(payload, method = 'POST') {
    const r = method === 'GET' ? await fetch(`${API}&${new URLSearchParams(payload)}`) : await fetch(API, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 503) throw Object.assign(new Error('Sync runs on the deployed site'), { offline: true });
    if (!r.ok) throw Object.assign(new Error(j.error || 'Sync failed'), { status: r.status, body: j });
    return j;
  }

  async tick(force) {
    if (!this.on || this.busy || !navigator.onLine) return;
    this.app.save?.();
    const str = this.serialize(), h = fnv(str);
    if (h === this.s.lastHash && !force) return;
    if (h === this.s.lastHash) return;
    await this.push(str, h);
  }
  async push(str = this.serialize(), h = fnv(str), forceWrite = false) {
    if (!this.on) return;
    this.busy = true;
    try {
      const at = Date.now();
      await this.api({ op: 'push', code: this.s.code, blob: await gzip(str), updatedAt: at, device: deviceName(), force: forceWrite });
      Object.assign(this.s, { lastHash: h, syncedAt: at, lastDevice: deviceName(), error: null });
      this.app.save?.(); this.app.ui.renderSyncStatus?.();
    } catch (e) {
      if (e.status === 409) await this.conflict(e.body.updatedAt);
      else { this.s.error = e.message; this.app.ui.renderSyncStatus?.(); }
    } finally { this.busy = false; }
  }
  // Another device saved newer progress: pull it, merge with anything changed here, apply live (no reload), push the merge.
  async check() {
    if (!this.on || this.busy || document.hidden || !navigator.onLine) return;
    if (this.app.replay) return; // apply after replay ends
    this.busy = true;
    try {
      const m = await this.api({ op: 'meta', code: this.s.code }, 'GET');
      if (!m.updatedAt || m.updatedAt <= (this.s.syncedAt || 0)) return;
      const r = await this.api({ op: 'pull', code: this.s.code }, 'GET');
      const remote = JSON.parse(await gunzip(r.blob));
      const localChanged = fnv(this.serialize()) !== this.s.lastHash;
      const merged = localChanged ? mergeState(JSON.parse(this.serialize()), remote) : { ...remote, prefs: { ...this.app.state.prefs }, ui: this.app.state.ui, panes: this.app.state.panes, layout: this.app.state.layout };
      this.app.replaceState(merged);
      this.s.syncedAt = r.updatedAt;
      this.s.lastHash = localChanged ? null : fnv(this.serialize());
      this.app.ui.note(`Synced progress from ${r.device || 'your other device'}${localChanged ? ' and merged it with this device' : ''}`, 'info');
      this.busy = false;
      if (localChanged) await this.push(undefined, undefined, true);
    } catch { /* offline or not deployed */ } finally { this.busy = false; }
  }
  async conflict() { this.s.syncedAt = 0; await this.check(); }
  async pullApply(code = this.s.code) {
    const r = await this.api({ op: 'pull', code }, 'GET');
    const obj = JSON.parse(await gunzip(r.blob));
    const str = JSON.stringify(obj);
    obj.sync = { code, syncedAt: r.updatedAt, lastHash: fnv(this.serializeObj(obj)), lastDevice: r.device };
    this.app.frozen = true; // stop the app from saving its old state over the pulled data while reloading
    localStorage.setItem(KEY, JSON.stringify(obj));
    location.reload();
  }
  serializeObj(obj) { const c = JSON.parse(JSON.stringify(obj)); delete c.sync; return JSON.stringify(c); }

  async enable() {
    this.s.code = Sync.newCode(); this.s.lastHash = null;
    await this.push(undefined, undefined, true);
    return this.s.code;
  }
  async link(code) {
    code = code.trim().toUpperCase().replace(/[^A-Z2-9]/g, '').match(/.{1,4}/g)?.join('-') || '';
    if (!validCode(code)) throw new Error('Sync codes look like ABCD-EFGH-JKLM-NPQR-STUV');
    const m = await this.api({ op: 'meta', code }, 'GET');
    if (!m.updatedAt) throw new Error('Nothing has been synced with that code yet');
    if (!(await this.app.ui.ask(`Replace this device's DARE Trade data with the progress synced from ${m.device || 'your other device'} (${new Date(m.updatedAt).toLocaleString()})?`, { ok: 'Replace & sync', danger: true }))) return false;
    await this.pullApply(code);
    return true;
  }
  disable() { this.app.state.sync = {}; this.app.save(); }
  shareLink() { return `${location.origin}${location.pathname}#sync=${this.s.code}`; }
  async fromLink() {
    const m = location.hash.match(/#sync=([A-Z2-9-]{24})/i);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (this.s.code === m[1].toUpperCase()) return;
    try { await this.link(m[1]); } catch (e) { this.app.ui.toast(e.message, 'warn'); }
  }
}
