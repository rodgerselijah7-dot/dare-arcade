// DARE Trade courses (client): catalog, course pages, lessons with quizzes, practice assignments graded from
// the student's own trades, and certificates of completion. Lesson content comes from the server for owners.
import { icon } from './icons.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const dayStart = ts => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const keyDate = k => { const [y, m, d] = String(k).split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const PASS = 2; // quiz answers needed (out of 3)

export class Courses {
  constructor(app) { this.app = app; this.cache = {}; }
  get S() { return (this.app.state.courses ||= {}); }
  prog(cid) { return (this.S[cid] ||= { lessons: {} }); }
  lp(cid, lid) { const p = this.prog(cid); return (p.lessons[lid] ||= {}); }
  get store() { return this.app.store; }

  // ---------- grading ----------
  evalTask(task, st) {
    if (!task) return { done: true, have: 0, need: 0 };
    const app = this.app, a = app.engine.a, L = app.state.learn || {}, start = st?.t || Infinity;
    if (task.also) { const x = this.evalTask({ ...task, also: null }, st), y = this.evalTask(task.also, st); return { done: x.done && y.done, have: (x.done ? 1 : 0) + (y.done ? 1 : 0), need: 2, parts: [x, y] }; }
    switch (task.type) {
      case 'orders': {
        const filled = (a.orderLog || []).filter(o => o.status === 'filled' && (o.createdAt || 0) >= start);
        const m = filled.filter(o => o.type === 'market').length, l = filled.filter(o => o.type === 'limit').length;
        return { done: m >= task.market && l >= task.limit, have: Math.min(m, task.market) + Math.min(l, task.limit), need: task.market + task.limit, detail: `Market ${Math.min(m, task.market)}/${task.market} · Limit ${Math.min(l, task.limit)}/${task.limit}` };
      }
      case 'drill': { const best = L.drillBest?.[task.drill]?.score || 0; return { done: best >= task.min, have: Math.min(best, task.min), need: task.min, detail: `Best score ${best}/10` }; }
      case 'replay': { const n = (app.state.replayAccount?.trades || []).length - (st?.base?.replay || 0); return { done: n >= task.n, have: Math.max(0, Math.min(n, task.n)), need: task.n }; }
      case 'watchlist': { const base = new Set(st?.base?.watch || []), n = (app.state.watchlist || []).filter(x => !base.has(x)).length; return { done: n >= task.n, have: Math.min(n, task.n), need: task.n, detail: `${Math.min(n, task.n)} of ${task.n} new symbols` }; }
      case 'plan': {
        const ok = Object.entries(a.sessions || {}).some(([k, s]) => s.plan && s.plan.maxTrades && s.plan.maxLoss && keyDate(k) >= dayStart(start));
        return { done: ok, have: ok ? 1 : 0, need: 1, detail: ok ? 'Session plan written' : 'No session plan yet' };
      }
      case 'trades': {
        const j = a.journal || {};
        const ok = (a.trades || []).filter(t => (t.closedAt || 0) >= start
          && (!task.stop || t.stop != null) && (!task.target || t.target != null)
          && (!task.maxRisk || (t.riskPct != null && t.riskPct <= task.maxRisk * 1.05))
          && (!task.clean || (Array.isArray(t.flags) && !t.flags.length))
          && (!task.journal || (j[t.id]?.notes || '').trim().length >= 10)
          && (!task.setup || !!j[t.id]?.setup)).length;
        return { done: ok >= task.n, have: Math.min(ok, task.n), need: task.n };
      }
    }
    return { done: false, have: 0, need: 1 };
  }
  lessonDone(cid, l) { const p = this.lp(cid, l.id); return !!(p.quiz >= PASS && p.done); }
  courseState(c) {
    const n = c.lessons.length, done = c.lessons.filter(l => this.lessonDone(c.id, l)).length;
    return { n, done, complete: done === n };
  }
  // check running assignments after trades, drills and plans
  check() {
    let changed = false;
    for (const [cid, p] of Object.entries(this.S)) for (const [lid, lp] of Object.entries(p.lessons || {})) {
      if (lp.done || !lp.start || !lp.task) continue;
      if (this.evalTask(lp.task, lp.start).done) { lp.done = Date.now(); changed = true; this.app.ui.toast(`Assignment complete: ${lp.title || 'lesson'}`, 'buy', 5000); }
    }
    if (changed) { this.app.save(); this.app.academy?.rerender?.(); }
  }

  // ---------- views ----------
  async render(b, arg) {
    const cat = await this.store.catalog();
    if (!cat) { b.innerHTML = `<div class="card"><h3>Courses</h3><p class="muted">Courses are available on the DARE Arcade site. Open darearcade.vercel.app/trade to browse and buy them.</p></div>`; return; }
    const [cid, sub] = String(arg || '').split('/');
    const c = cat.courses.find(x => x.id === cid);
    if (!c) return this.renderCatalog(b, cat);
    if (sub === 'cert') return this.renderCert(b, c);
    if (sub === 'sheet') return this.renderSheet(b, c);
    if (sub) return this.renderLesson(b, c, sub);
    return this.renderCourse(b, c, cat);
  }
  renderCatalog(b, cat) {
    const S = this.store, owned = id => S.owns(id), allOwned = cat.courses.every(c => owned(c.id));
    b.innerHTML = `<div class="crs-head"><h2>Courses</h2><p class="muted">Learn a skill, then practice it on live prices. Every lesson ends with an assignment the platform checks from your own practice trades.</p></div>
      <div class="crs-grid">${cat.courses.map(c => { const st = this.courseState(c); return `<div class="card crs">
        <span class="crs-lvl">${esc(c.level)}</span><h3>${esc(c.name)}</h3><p>${esc(c.tagline)}</p>
        <ul>${c.outcomes.map(o => `<li>${icon('check', 13)} ${esc(o)}</li>`).join('')}</ul>
        <div class="crs-foot">${owned(c.id) ? `<div class="bar"><i style="width:${st.done / st.n * 100}%"></i></div><small>${st.done} of ${st.n} lessons complete</small><button class="btn sm primary-s" data-open="${c.id}">${st.done ? 'Continue' : 'Start course'}</button>`
          : `<b class="price">$${c.price}</b><button class="btn sm" data-open="${c.id}">Free preview</button><button class="btn sm primary-s" data-buy="${c.id}">Buy course</button>`}</div></div>`; }).join('')}
      </div>
      ${allOwned ? '' : `<div class="card crs-bundle"><div><h3>${esc(cat.bundle.name)}</h3><p class="muted">Every course for $${cat.bundle.price} — save $${cat.courses.reduce((s, c) => s + c.price, 0) - cat.bundle.price}.</p></div><button class="btn primary-s" data-buy="${cat.bundle.id}">Get all three · $${cat.bundle.price}</button></div>`}
      ${S.isPro ? '' : `<div class="card crs-bundle"><div><h3>DARE Trade Pro · $${cat.pro.price}/month</h3><p class="muted">${cat.pro.perks.join(' · ')}.</p></div><button class="btn" data-buy="trade-pro">Get Pro</button></div>`}
      <p class="crs-code"><button class="linkish" data-havecode>Already bought? Enter your DARE code</button></p>
      <p class="disclaimer">Courses are educational and use paper trading only. Nothing in them is investment advice, and no course can promise trading results. Try lesson 1 of any course free — all sales are final. <a href="terms.html" target="_blank">Terms</a></p>`;
    $$('[data-open]', b).forEach(x => x.onclick = () => this.app.academy.open('courses', x.dataset.open));
    $$('[data-buy]', b).forEach(x => x.onclick = () => S.checkout(x.dataset.buy));
    $('[data-havecode]', b).onclick = () => S.enterCode();
  }
  renderCourse(b, c) {
    const own = this.store.owns(c.id), st = this.courseState(c);
    b.innerHTML = `<button class="linkish back" data-back>${icon('chevL', 14)} All courses</button>
      <div class="crs-head"><span class="crs-lvl">${esc(c.level)}</span><h2>${esc(c.name)}</h2><p>${esc(c.tagline)}</p>
      ${own ? `<div class="bar"><i style="width:${st.done / st.n * 100}%"></i></div><small class="muted">${st.done} of ${st.n} lessons complete</small>` : `<div class="qbtns"><button class="btn primary-s" data-buy="${c.id}">Buy course · $${c.price}</button></div>`}</div>
      <ol class="crs-lessons">${c.lessons.map((l, i) => { const open = own || l.free, done = own && this.lessonDone(c.id, l); return `<li class="${done ? 'done' : ''}"><button data-lesson="${l.id}" ${open ? '' : 'data-locked'}>
        <i>${done ? icon('check', 14) : i + 1}</i><span><b>${l.capstone ? 'Capstone: ' : ''}${esc(l.title.replace(/^Capstone: /, ''))}</b><small>${l.minutes} min read · quiz · ${l.capstone ? 'capstone project' : 'practice assignment'}${l.free && !own ? ' · <em>Free preview</em>' : ''}</small></span>${open ? '' : `<em class="lock">${icon('lock', 14)}</em>`}</button></li>`; }).join('')}</ol>
      ${own ? `<div class="card crs-bundle"><div><h3>Cheat sheet</h3><p class="muted">Every formula, rule and checklist from this course on one printable page.</p></div><button class="btn" data-sheet>Open cheat sheet</button></div>` : `<p class="muted crs-incl">Includes ${c.lessons.length} lessons (about ${c.lessons.reduce((s, l) => s + l.minutes, 0)} minutes of reading), ${c.lessons.length * 3} quiz questions, ${c.lessons.length} graded practice assignments including a capstone, a printable cheat sheet and a certificate of completion. Lesson 1 is free to preview; all sales are final.</p>`}
      ${own && st.complete ? `<div class="card crs-bundle"><div><h3>Course complete</h3><p class="muted">Print your certificate of completion.</p></div><button class="btn primary-s" data-cert>View certificate</button></div>` : ''}`;
    $('[data-back]', b).onclick = () => this.app.academy.open('courses');
    $$('[data-buy]', b).forEach(x => x.onclick = () => this.store.checkout(x.dataset.buy));
    $$('[data-lesson]', b).forEach(x => x.onclick = () => x.hasAttribute('data-locked') ? this.store.checkout(c.id) : this.app.academy.open('courses', `${c.id}/${x.dataset.lesson}`));
    const ce = $('[data-cert]', b); if (ce) ce.onclick = () => this.app.academy.open('courses', `${c.id}/cert`);
    const sh = $('[data-sheet]', b); if (sh) sh.onclick = () => this.app.academy.open('courses', `${c.id}/sheet`);
  }
  async lesson(cid, lid) {
    const k = `${cid}/${lid}`; if (this.cache[k]) return this.cache[k];
    const r = await this.store.api({ op: 'lesson', course: cid, lesson: lid, code: this.store.code });
    return (this.cache[k] = r.lesson);
  }
  async renderLesson(b, c, lid) {
    const idx = c.lessons.findIndex(l => l.id === lid), meta = c.lessons[idx];
    if (!meta) return this.renderCourse(b, c);
    b.innerHTML = `<p class="muted">Loading lesson…</p>`;
    let l; try { l = await this.lesson(c.id, lid); } catch (e) {
      b.innerHTML = `<button class="linkish back" data-back>${icon('chevL', 14)} ${esc(c.name)}</button><div class="card"><h3>${esc(meta.title)}</h3><p>${esc(e.message)}</p><div class="qbtns"><button class="btn primary-s" data-buy>Buy course · $${c.price}</button><button class="btn" data-havecode>I have a code</button></div></div>`;
      $('[data-back]', b).onclick = () => this.app.academy.open('courses', c.id); $('[data-buy]', b).onclick = () => this.store.checkout(c.id); $('[data-havecode]', b).onclick = () => this.store.enterCode(); return;
    }
    const own = this.store.owns(c.id), p = this.lp(c.id, lid);
    p.read ||= Date.now(); p.title = l.title; p.task = l.task; this.app.save();
    const ev = this.evalTask(l.task, p.start), next = c.lessons[idx + 1];
    if (p.start && !p.done && ev.done) { p.done = Date.now(); this.app.save(); }
    b.innerHTML = `<button class="linkish back" data-back>${icon('chevL', 14)} ${esc(c.name)}</button>
      <article class="lesson crs-lesson"><small class="muted">Lesson ${idx + 1} of ${c.lessons.length} · ${l.minutes} min</small><h2>${esc(l.title)}</h2>${l.body.map(x => `<p>${md(x)}</p>`).join('')}</article>
      <div class="card crs-quiz"><h4>Check your understanding</h4>${l.quiz.map((q, i) => `<div class="qq" data-q="${i}"><p><b>${i + 1}.</b> ${esc(q.q)}</p>${q.a.map((a, j) => `<label><input type="radio" name="q${i}" value="${j}" ${p.answers?.[i] === j ? 'checked' : ''}> ${esc(a)}</label>`).join('')}<p class="why" hidden></p></div>`).join('')}
        <div class="qbtns"><button class="btn sm primary-s" data-check>Check answers</button><span class="muted" data-score>${p.quiz != null ? `Best: ${p.quiz}/${l.quiz.length}` : ''}</span></div></div>
      <div class="card crs-task ${p.done ? 'done' : ''}"><h4>Practice assignment</h4><p>${esc(l.task.text)}</p>
        ${!own ? `<p class="muted">Buy the course to unlock assignments, progress tracking and your certificate.</p><div class="qbtns"><button class="btn sm primary-s" data-buy>Buy course · $${c.price}</button></div>`
          : p.done ? `<p class="up">${icon('check', 14)} Complete</p>`
          : p.start ? `<div class="bar"><i style="width:${ev.need ? ev.have / ev.need * 100 : 0}%"></i></div><p class="muted">${ev.detail || `${ev.have} of ${ev.need}`} · counts activity since ${new Date(p.start.t).toLocaleString()}</p><div class="qbtns"><button class="btn sm" data-go>Go practice</button><button class="btn sm" data-recheck>Check progress</button></div>`
          : `<div class="qbtns"><button class="btn sm primary-s" data-start>Start assignment</button></div><p class="muted small">Only practice you do after you tap Start counts.</p>`}</div>
      <div class="crs-nav">${next ? `<button class="btn" data-next>${own || next.free ? 'Next lesson' : 'Next lesson (course)'}: ${esc(next.title)}</button>` : `<button class="btn" data-back2>Back to course</button>`}</div>`;
    $('[data-back]', b).onclick = () => this.app.academy.open('courses', c.id);
    const nx = $('[data-next]', b); if (nx) nx.onclick = () => this.app.academy.open('courses', `${c.id}/${next.id}`);
    const bk = $('[data-back2]', b); if (bk) bk.onclick = () => this.app.academy.open('courses', c.id);
    const by = $('[data-buy]', b); if (by) by.onclick = () => this.store.checkout(c.id);
    $('[data-check]', b).onclick = () => {
      let score = 0; p.answers = [];
      l.quiz.forEach((q, i) => {
        const pick = $(`input[name=q${i}]:checked`, b), box = $(`[data-q="${i}"]`, b), why = $('.why', box);
        const v = pick ? +pick.value : null; p.answers[i] = v;
        const ok = v === q.c; if (ok) score++;
        box.classList.toggle('ok', ok); box.classList.toggle('bad', !ok);
        why.hidden = false; why.textContent = (ok ? 'Correct. ' : `Answer: ${q.a[q.c]}. `) + q.why;
      });
      p.quiz = Math.max(p.quiz || 0, score); this.app.save();
      $('[data-score]', b).textContent = score >= PASS ? `${score}/${l.quiz.length} — passed` : `${score}/${l.quiz.length} — get ${PASS} right to pass`;
      if (score >= PASS) this.app.academy?.xp?.(10, 'Quiz passed');
    };
    const sb = $('[data-start]', b); if (sb) sb.onclick = () => { p.start = { t: Date.now(), base: { replay: (this.app.state.replayAccount?.trades || []).length, watch: [...(this.app.state.watchlist || [])] } }; this.app.save(); this.renderLesson(b, c, lid); };
    const rc = $('[data-recheck]', b); if (rc) rc.onclick = () => this.renderLesson(b, c, lid);
    const go = $('[data-go]', b); if (go) go.onclick = () => this.goPractice(l.task);
  }
  goPractice(task) {
    const ac = this.app.academy, t = task.also ? task : task;
    if (t.type === 'drill') return ac.open('drills', t.drill);
    if (t.type === 'plan') return ac.open('session');
    if (t.type === 'replay') { if (this.store.isPro) return ac.open('replay'); ac.close(); this.app.ui.toast('Pick a chart and press Replay to rewind it', 'info', 5000); return; }
    ac.close(); this.app.ui.setView(innerWidth <= 900 ? 'trade' : 'chart');
  }
  async renderSheet(b, c) {
    b.innerHTML = '<p class="muted">Loading…</p>';
    try {
      const r = await this.store.api({ op: 'sheet', course: c.id, code: this.store.code });
      b.innerHTML = `<button class="linkish back" data-back>${icon('chevL', 14)} ${esc(c.name)}</button>
        <div class="cert sheet" id="certBox"><small>DARE TRADE ACADEMY · CHEAT SHEET</small><h2 class="sheet-h">${esc(r.name)}</h2><ol>${r.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol><p class="cert-note">Paper-trading education. Not investment advice.</p></div>
        <div class="qbtns"><button class="btn" data-print>Print or save as PDF</button></div>`;
      $('[data-print]', b).onclick = () => { document.body.classList.add('printing-cert'); window.print(); setTimeout(() => document.body.classList.remove('printing-cert'), 500); };
    } catch (e) { b.innerHTML = `<button class="linkish back" data-back>${icon('chevL', 14)} ${esc(c.name)}</button><p>${esc(e.message)}</p>`; }
    $('[data-back]', b).onclick = () => this.app.academy.open('courses', c.id);
  }
  renderCert(b, c) {
    const p = this.prog(c.id), st = this.courseState(c);
    if (!st.complete || !this.store.owns(c.id)) return this.renderCourse(b, c);
    const name = p.certName || this.app.state.prefs?.name || '';
    b.innerHTML = `<button class="linkish back" data-back>${icon('chevL', 14)} ${esc(c.name)}</button>
      <div class="cert" id="certBox"><small>DARE TRADE ACADEMY</small><h1>Certificate of Completion</h1><p>This certifies that</p><h2>${esc(name || 'Your name')}</h2><p>completed the coursework and practice assignments for</p><h3>${esc(c.name)}</h3>
        <p class="cert-date">${new Date(p.completed || Date.now()).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}${p.certId ? ` · Certificate ${esc(p.certId)}` : ''}</p><p class="cert-motto">Desired Ambitions Requires Execution</p>
        <p class="cert-note">Paper-trading education. This certificate is not a license or professional qualification.</p></div>
      <div class="form inline"><label>Name on certificate<input id="certName" value="${esc(name)}" maxlength="60"></label><button class="btn primary-s" data-issue>${p.certId ? 'Update' : 'Issue certificate'}</button><button class="btn" data-print>Print or save as PDF</button></div>`;
    $('[data-back]', b).onclick = () => this.app.academy.open('courses', c.id);
    $('[data-print]', b).onclick = () => { document.body.classList.add('printing-cert'); window.print(); setTimeout(() => document.body.classList.remove('printing-cert'), 500); };
    $('[data-issue]', b).onclick = async () => {
      const nm = $('#certName', b).value.trim(); if (!nm) return this.app.ui.toast('Add your name first', 'warn');
      try { const r = await this.store.api({ op: 'cert', code: this.store.code, course: c.id, name: nm }, 'POST'); Object.assign(p, { certName: nm, certId: r.id, completed: p.completed || Date.now() }); this.app.save(); this.renderCert(b, c); }
      catch (e) { Object.assign(p, { certName: nm, completed: p.completed || Date.now() }); this.app.save(); this.renderCert(b, c); this.app.ui.toast(e.message, 'warn'); }
    };
  }
}
