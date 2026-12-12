// DARE Trade store: paid courses, the Pro subscription and Coach seats, sold through Stripe Checkout.
// Purchases attach to the DARE Arcade unlock code (one code per buyer email, shared with arcade game purchases),
// stored in Redis as arc:lic:<CODE> — trade purchases live under lic.trade.
//
//   GET  ?s=shop&op=catalog                         -> courses (outline), bundle, pro, coach
//   POST ?s=shop  { op:'checkout', item, code?, seats? } -> { url }        item: course id | course-bundle | trade-pro | trade-coach
//   GET  ?s=shop&op=claim&session_id=cs_...         -> { code, ents }      after Stripe redirects back
//   GET  ?s=shop&op=me&code=XXXX-XXXX-XXXX          -> { ents }
//   POST ?s=shop  { op:'restore', email }            -> emails the code (needs RESEND_API_KEY)
//   POST ?s=shop  { op:'portal', code }              -> { url } Stripe billing portal (cancel, card, invoices)
//   POST ?s=shop  { op:'seats', code, seats }        -> change Coach plan seats (prorated)
//   GET  ?s=shop&op=lesson&course=&lesson=&code=    -> lesson body, quiz, task (free preview or owned)
//   POST ?s=shop  { op:'cert', code, course, name }  -> { id } certificate of completion
//   POST ?s=shop&op=hook&session_id=cs_...          -> grants + emails the receipt (called by the arcade's Stripe webhook)
//   GET  ?s=shop&op=verify&id=                      -> { name, course, date }
// Env: STRIPE_SECRET_KEY, Upstash Redis. Optional: RESEND_API_KEY + FROM_EMAIL (receipts / restore), SITE_URL, OWNER_EMAIL.
import { redis, hasRedis, body, randomCode } from './_redis.js';
import { COURSES, BUNDLE, PRO, COACH, courseById, outline } from './_courses.js';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const clean = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const isCode = c => c.length === 12 && [...c].every(ch => ABC.includes(ch));
const fmt = c => c.replace(/(.{4})(?=.)/g, '$1-');
const SITE = req => (process.env.SITE_URL || `https://${(req.headers || {}).host}`).replace(/\/$/, '');
const PAID = s => ['paid', 'no_payment_required'].includes(s.payment_status);
const one = async (...cmd) => (await redis(cmd))[0];

/* ---------- Stripe over REST ---------- */
function form(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out); else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(v));
  }
  return out.join('&');
}
export async function stripe(method, path, params) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method, headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params ? form(params) : undefined,
  });
  const d = await r.json();
  if (!r.ok) { const e = new Error((d.error && d.error.message) || 'Stripe error'); e.stripe = d.error; throw e; }
  return d;
}

async function sendEmail(to, subject, text) {
  if (!process.env.RESEND_API_KEY || !to) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.FROM_EMAIL || 'DARE Arcade <orders@resend.dev>', to, subject, text }),
  });
  return r.ok;
}
async function limited(key, n, secs) {
  const k = `arc:rl:${key}:${Math.floor(Date.now() / 1000 / secs)}`;
  const c = await one('INCR', k); if (c === 1) await one('EXPIRE', k, secs);
  return c > n;
}
const ip = req => String(((req.headers || {})['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown');

/* ---------- licenses (shared with the arcade) ---------- */
async function getLic(code) { const raw = await one('GET', `arc:lic:${code}`); return raw ? JSON.parse(raw) : null; }
async function putLic(code, lic) { await one('SET', `arc:lic:${code}`, JSON.stringify(lic)); }
const compOk = lic => !lic.revoked && !(lic.expires && Date.parse(lic.expires) <= Date.now());

// keep subscription status fresh (Stripe is the source of truth; checked at most every 6 hours)
async function refreshSubs(code, lic) {
  const subs = lic.trade?.subs || {}; let changed = false;
  for (const [k, s] of Object.entries(subs)) {
    if (!s?.id || (s.checked && Date.now() - s.checked < 6 * 3600e3)) continue;
    try {
      const x = await stripe('GET', `subscriptions/${s.id}`);
      Object.assign(s, { status: x.status, until: (x.current_period_end || x.items?.data?.[0]?.current_period_end || 0) * 1000, seats: k === 'coach' ? (x.quantity || x.items?.data?.[0]?.quantity || s.seats) : s.seats, cancelAt: x.cancel_at ? x.cancel_at * 1000 : null, checked: Date.now() });
      changed = true;
    } catch { /* keep last known state */ }
  }
  if (changed) await putLic(code, lic);
}
const subActive = s => s && ['active', 'trialing', 'past_due'].includes(s.status) && (!s.until || s.until > Date.now() - 3 * 864e5);

export function entitlements(lic) {
  const comp = lic.comp ? compOk(lic) : true, g = comp ? (lic.games || []) : [];
  const t = lic.trade || {}, subs = t.subs || {};
  const courses = new Set(t.courses || []);
  if (g.includes('trade-courses') || g.includes('trade-all')) COURSES.forEach(c => courses.add(c.id));
  g.filter(x => courseById(x)).forEach(x => courses.add(x));
  const proComp = g.includes('trade-pro') || g.includes('trade-all');
  const pro = proComp ? { active: true, source: 'gift', until: lic.expires ? Date.parse(lic.expires) : null } : subs.pro ? { active: subActive(subs.pro), source: 'subscription', until: subs.pro.until || null, cancelAt: subs.pro.cancelAt || null, status: subs.pro.status } : { active: false };
  const coachComp = g.includes('trade-coach') || g.includes('trade-all');
  const coach = coachComp ? { active: true, seats: 50, source: 'gift' } : subs.coach ? { active: subActive(subs.coach), seats: subs.coach.seats || 0, until: subs.coach.until || null, cancelAt: subs.coach.cancelAt || null, source: 'subscription', status: subs.coach.status } : { active: false, seats: 0 };
  return { courses: [...courses], pro, coach, manage: !!(subs.pro?.customer || subs.coach?.customer), email: (lic.email || '').replace(/^(.).*(@.*)$/, '$1•••$2') };
}
export async function entsFor(code) {
  code = clean(code); if (!isCode(code)) return null;
  const lic = await getLic(code); if (!lic) return null;
  await refreshSubs(code, lic);
  return entitlements(lic);
}
// coach seats for a class: free seats plus whatever the coach's license holds
export async function coachSeats(code) {
  const e = code ? await entsFor(code) : null;
  return e?.coach?.active ? Math.max(COACH.freeSeats, e.coach.seats) : COACH.freeSeats;
}

// Grant a paid Checkout Session. Safe to run twice (webhook + confirmation page).
export async function grantSession(s) {
  const id = s.id, meta = s.metadata || {}, email = String(s.customer_details?.email || '').trim().toLowerCase();
  const done = await one('GET', `arc:lic-sess:${id}`);
  if (done) return { code: done, first: false };
  let code = clean(meta.code);
  if (!(isCode(code) && await getLic(code))) code = (email && await one('GET', `arc:lic-email:${email}`)) || '';
  if (!code) { for (let i = 0; i < 5 && !code; i++) { const c = await randomCode(12, ABC); if (!(await getLic(c))) code = c; } }
  const claimed = await one('SET', `arc:lic-sess:${id}`, code, 'NX');
  if (!claimed) return { code: await one('GET', `arc:lic-sess:${id}`), first: false };
  const lic = (await getLic(code)) || { email, games: [], sessions: [], created: new Date().toISOString() };
  if (!lic.email && email) lic.email = email;
  lic.sessions = [...new Set([...(lic.sessions || []), id])].slice(-50);
  const t = (lic.trade ||= { courses: [], subs: {} }); t.subs ||= {}; t.courses ||= [];
  const item = meta.item;
  if (item === BUNDLE.id) t.courses = [...new Set([...t.courses, ...BUNDLE.courses])];
  else if (courseById(item)) t.courses = [...new Set([...t.courses, item])];
  else if (item === PRO.id || item === COACH.id) {
    const k = item === PRO.id ? 'pro' : 'coach';
    let sub = null; try { if (s.subscription) sub = await stripe('GET', `subscriptions/${typeof s.subscription === 'string' ? s.subscription : s.subscription.id}`); } catch { }
    t.subs[k] = { id: sub?.id || s.subscription || null, customer: s.customer || sub?.customer || null, status: sub?.status || 'active',
      until: ((sub?.current_period_end || sub?.items?.data?.[0]?.current_period_end) || (Date.now() / 1000 + 31 * 86400)) * 1000,
      seats: k === 'coach' ? (sub?.quantity || sub?.items?.data?.[0]?.quantity || +meta.seats || COACH.freeSeats) : undefined, checked: Date.now() };
  }
  await putLic(code, lic);
  if (lic.email) await one('SET', `arc:lic-email:${lic.email}`, code);
  return { code, first: true, email: lic.email, item };
}
const itemName = id => id === BUNDLE.id ? BUNDLE.name : id === PRO.id ? PRO.name : id === COACH.id ? COACH.name : courseById(id)?.name || id;
function receipt(site, code, item) {
  return `Thanks for your purchase: ${itemName(item)}.\n\nOpen DARE Trade: ${site}/trade/?code=${fmt(code)}\n\nYour DARE code: ${fmt(code)}\n\nOn another phone or computer, open DARE Trade, go to Settings → Accounts → Purchases and enter this code. It also works for anything you buy in the DARE Arcade with this email.\n\nDARE Trade is a practice platform for education only. Nothing in it is investment advice.\n\nDesired Ambitions Requires Execution.`;
}
// called by the arcade's Stripe webhook for checkouts marked kind=trade
export async function handleCheckoutCompleted(session, site) {
  const full = await stripe('GET', `checkout/sessions/${session.id}`);
  if (!PAID(full)) return;
  const g = await grantSession(full);
  if (g?.first !== undefined && await one('SET', `arc:mail:${full.id}`, '1', 'NX', 'EX', 2592000)) {
    if (g.email) await sendEmail(g.email, `Your DARE Trade purchase: ${itemName(g.item || full.metadata?.item)}`, receipt(site, g.code, g.item || full.metadata?.item)).catch(() => { });
    const total = (full.amount_total || 0) / 100;
    await one('LPUSH', 'arc:orders', JSON.stringify({ ref: full.id.slice(-8).toUpperCase(), session: full.id, email: g.email, games: [full.metadata?.item], total, created: new Date(full.created * 1000).toISOString(), app: 'trade' }));
    await sendEmail(process.env.OWNER_EMAIL, `DARE Trade sale: ${itemName(full.metadata?.item)} $${total.toFixed(2)}`, `${g.email || 'No email'} bought ${itemName(full.metadata?.item)}.\nTotal: $${total.toFixed(2)}`).catch(() => { });
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const b = req.method === 'POST' ? body(req) : {}, q = req.query || {}, op = b.op || q.op;
  try {
    if (op === 'catalog') { res.setHeader('Cache-Control', 'public, s-maxage=300'); return res.json({ courses: outline(), bundle: BUNDLE, pro: PRO, coach: COACH, live: !!process.env.STRIPE_SECRET_KEY && hasRedis() }); }
    if (!hasRedis()) return res.status(503).json({ error: 'Purchases are available on the DARE Arcade site.' });

    if (op === 'checkout' && req.method === 'POST') {
      if (!process.env.STRIPE_SECRET_KEY) return res.status(503).json({ error: 'Checkout is not set up yet.' });
      if (await limited(`tchk:${ip(req)}`, 20, 600)) return res.status(429).json({ error: 'Too many checkout attempts. Try again in a few minutes.' });
      const item = String(b.item || ''), code = clean(b.code), site = SITE(req);
      const course = courseById(item);
      if (!course && ![BUNDLE.id, PRO.id, COACH.id].includes(item)) return res.status(400).json({ error: 'That item is not for sale.' });
      const meta = { source: 'dare-arcade', kind: 'trade', item, code: isCode(code) ? code : '' };
      const common = {
        allow_promotion_codes: true, billing_address_collection: 'auto', automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === 'true' },
        custom_text: { submit: { message: `All sales are final and non-refundable. Educational paper-trading content, not investment advice. Terms: ${site}/trade/terms.html` } },
        success_url: `${site}/trade/?purchase={CHECKOUT_SESSION_ID}`, cancel_url: `${site}/trade/?purchase=cancelled`, metadata: meta,
      };
      const desc = 'Educational practice content. Not investment advice. No guarantee of trading results.';
      let params;
      if (course || item === BUNDLE.id) {
        const p = course || BUNDLE;
        params = { ...common, mode: 'payment', line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: Math.round(p.price * 100), product_data: { name: `${p.name} (DARE Trade course${course ? '' : 's'})`, description: desc, metadata: { trade_item: item } } } }],
          payment_intent_data: { metadata: meta, description: `DARE Trade: ${p.name}` } };
      } else {
        const p = item === PRO.id ? PRO : COACH, seats = Math.max(1, Math.min(500, Math.floor(+b.seats || 10)));
        params = { ...common, mode: 'subscription', line_items: [{ quantity: p.perSeat ? seats : 1, ...(p.perSeat ? { adjustable_quantity: { enabled: true, minimum: 1, maximum: 500 } } : {}),
          price_data: { currency: 'usd', unit_amount: Math.round(p.price * 100), recurring: { interval: p.interval }, product_data: { name: p.perSeat ? `${p.name} (DARE Trade, per student)` : `${p.name} (monthly)`, metadata: { trade_item: item } } } }],
          subscription_data: { metadata: meta, description: `DARE Trade: ${p.name}` } };
        if (p.perSeat) meta.seats = String(seats);
      }
      const s = await stripe('POST', 'checkout/sessions', params);
      return res.json({ url: s.url });
    }

    if (op === 'claim') {
      const id = String(q.session_id || b.session_id || '');
      if (!/^cs_[A-Za-z0-9_]+$/.test(id) || !process.env.STRIPE_SECRET_KEY) return res.status(400).json({ error: 'Purchase not found.' });
      const s = await stripe('GET', `checkout/sessions/${id}`);
      if (s.metadata?.kind !== 'trade') return res.status(404).json({ error: 'Purchase not found.' });
      if (!PAID(s)) return res.json({ paid: false });
      const g = await grantSession(s);
      return res.json({ paid: true, code: fmt(g.code), item: s.metadata.item, name: itemName(s.metadata.item), ents: await entsFor(g.code) });
    }

    if (op === 'hook' && req.method === 'POST') { // called by the arcade's Stripe webhook; safe to repeat
      const id = String(q.session_id || '');
      if (!/^cs_[A-Za-z0-9_]+$/.test(id) || !process.env.STRIPE_SECRET_KEY) return res.status(400).json({ error: 'bad session' });
      const s = await stripe('GET', `checkout/sessions/${id}`);
      if (s.metadata?.kind !== 'trade') return res.json({ ok: true, skipped: true });
      await handleCheckoutCompleted(s, SITE(req));
      return res.json({ ok: true });
    }
    if (op === 'me') {
      if (await limited(`tme:${ip(req)}`, 120, 600)) return res.status(429).json({ error: 'Too many requests.' });
      const code = clean(q.code || b.code);
      if (!isCode(code)) return res.status(400).json({ error: 'Codes are 12 letters and numbers, like ABCD-EFGH-JKLM.' });
      const ents = await entsFor(code);
      if (!ents) return res.status(404).json({ error: 'We couldn\'t find that code. Check your receipt email.' });
      return res.json({ code: fmt(code), ents });
    }

    if (op === 'restore' && req.method === 'POST') {
      if (await limited(`trest:${ip(req)}`, 5, 3600)) return res.status(429).json({ error: 'Too many tries. Wait a while and try again.' });
      const em = String(b.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return res.status(400).json({ error: 'Enter the email you used at checkout.' });
      if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: 'Email restore isn\'t available. Use the code from your receipt.' });
      const code = await one('GET', `arc:lic-email:${em}`);
      if (code) await sendEmail(em, 'Your DARE code', receipt(SITE(req), code, 'your purchases').replace('Thanks for your purchase: your purchases.\n\n', 'Here is your DARE code.\n\n')).catch(() => { });
      return res.json({ ok: true, message: 'If that email has made a purchase, we\'ve sent its code to it.' });
    }

    if (op === 'portal' && req.method === 'POST') {
      const code = clean(b.code); const lic = isCode(code) && await getLic(code);
      const cust = lic && (lic.trade?.subs?.pro?.customer || lic.trade?.subs?.coach?.customer);
      if (!cust) return res.status(404).json({ error: 'No subscription found for this code.' });
      try { const p = await stripe('POST', 'billing_portal/sessions', { customer: cust, return_url: `${SITE(req)}/trade/` }); return res.json({ url: p.url }); }
      catch { return res.status(502).json({ error: 'Subscription management isn\'t available yet. Reply to your receipt email to change or cancel.' }); }
    }

    if (op === 'seats' && req.method === 'POST') { // change Coach plan seats (prorated by Stripe)
      const code = clean(b.code); const lic = isCode(code) && await getLic(code); const sub = lic?.trade?.subs?.coach;
      const n = Math.floor(+b.seats);
      if (!sub?.id) return res.status(404).json({ error: 'No coach plan found for this code.' });
      if (!(n >= 1 && n <= 500)) return res.status(400).json({ error: 'Choose between 1 and 500 students.' });
      const x = await stripe('GET', `subscriptions/${sub.id}`);
      const item = x.items?.data?.[0]; if (!item) return res.status(409).json({ error: 'Subscription not found.' });
      await stripe('POST', `subscriptions/${sub.id}`, { items: { 0: { id: item.id, quantity: n } }, proration_behavior: 'create_prorations' });
      Object.assign(sub, { seats: n, checked: 0 }); await putLic(code, lic);
      return res.json({ ents: await entsFor(code) });
    }
    if (op === 'lesson') {
      const c = courseById(String(q.course || '')), l = c?.lessons.find(x => x.id === q.lesson);
      if (!l) return res.status(404).json({ error: 'Lesson not found.' });
      if (!l.free) {
        const e = await entsFor(q.code);
        if (!e?.courses.includes(c.id)) return res.status(402).json({ error: 'Buy this course to open this lesson.' });
      }
      return res.json({ course: c.id, lesson: { id: l.id, title: l.title, minutes: l.minutes, body: l.body, quiz: l.quiz, task: l.task, free: !!l.free } });
    }

    if (op === 'sheet') {
      const c = courseById(String(q.course || '')); const e = c && await entsFor(q.code);
      if (!e?.courses.includes(c.id)) return res.status(402).json({ error: 'The cheat sheet comes with the course.' });
      return res.json({ course: c.id, name: c.name, items: c.cheatsheet || [] });
    }
    if (op === 'cert' && req.method === 'POST') {
      const c = courseById(String(b.course || '')); const e = c && await entsFor(b.code);
      if (!e?.courses.includes(c.id)) return res.status(402).json({ error: 'Certificates are for course owners.' });
      const name = String(b.name || '').replace(/[<>]/g, '').trim().slice(0, 60);
      if (!name) return res.status(400).json({ error: 'Add the name to print on the certificate.' });
      const key = `arc:tcert:${clean(b.code)}:${c.id}`;
      let id = await one('GET', key);
      if (!id) { id = await randomCode(10, ABC); await redis(['SET', key, id], ['SET', `arc:tcertid:${id}`, JSON.stringify({ name, course: c.name, date: Date.now() })]); }
      else { const raw = await one('GET', `arc:tcertid:${id}`); const x = raw ? JSON.parse(raw) : {}; await one('SET', `arc:tcertid:${id}`, JSON.stringify({ ...x, name, course: c.name, date: x.date || Date.now() })); }
      return res.json({ id });
    }
    if (op === 'verify') {
      const raw = await one('GET', `arc:tcertid:${clean(q.id)}`);
      if (!raw) return res.status(404).json({ error: 'Certificate not found.' });
      return res.json(JSON.parse(raw));
    }
    return res.status(400).json({ error: 'Unknown request.' });
  } catch (e) {
    console.error('shop', e.stripe || e);
    return res.status(502).json({ error: e.stripe ? 'Checkout couldn\'t start. Try again in a minute.' : 'Something went wrong. Try again.' });
  }
}
