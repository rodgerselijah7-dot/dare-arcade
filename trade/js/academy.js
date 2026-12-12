// DARE Trade — Academy: learning hub, session planning, drills, Replay Lab, coach, challenges, community.
import { GLOSSARY, TERM, CATS, MODULES, SETUPS } from './learn.js';
import { DRILLS, grade, drawCandles } from './drills.js';
import { genScenario, REGIME_LIST, FAMOUS, regimeName } from './scenarios.js';
import { CHALLENGES } from './rules.js';
import { FLAGS } from './coach.js';
import { stats, dayKey } from './engine.js';
import { fmtPrice } from './chart.js';
import { icon } from './icons.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n, sign) => n == null || !isFinite(n) ? '—' : (n < 0 ? '-' : sign ? '+' : '') + '$' + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cls = n => n > 0 ? 'up' : n < 0 ? 'down' : '';
const num = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : 0; };
const T = (id, label) => `<span class="term" data-term="${id}">${label ?? TERM[id]?.term ?? id}</span>`;
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - y) / 864e5 + 1) / 7)).padStart(2, '0')}`;
}

// grouped so the menu reads as a path: plan → learn → practice → review → connect
const TABS = [['home', 'home', 'Home', ''], ['courses', 'star', 'Courses', ''], ['session', 'clipboard', 'Session plan', 'Plan & review'], ['coach', 'compass', 'Coach', 'Plan & review'], ['lessons', 'cap', 'Lessons', 'Learn'], ['setups', 'target', 'Setups', 'Learn'], ['glossary', 'book', 'Glossary', 'Learn'], ['calc', 'calc', 'Calculators', 'Learn'], ['drills', 'timer', 'Drills', 'Practice'], ['replay', 'replay', 'Replay Lab', 'Practice'], ['challenges', 'flag', 'Challenges', 'Practice'], ['classroom', 'cap', 'Classroom', 'Connect'], ['community', 'users', 'Community', 'Connect']];

export class Academy {
  constructor(app) {
    this.app = app; this.tab = 'home';
    document.addEventListener('click', (e) => { const t = e.target.closest('[data-term]'); if (t) { e.preventDefault(); e.stopPropagation(); this.term(t.dataset.term); } }, true);
  }
  get L() { return (this.app.state.learn ||= { done: {}, xp: 0, drillBest: {}, seen: {}, group: 'DARE' }); }
  get acct() { return this.app.account; }
  xp(n, why) { this.L.xp += n; this.app.ui.toast(`+${n} XP · ${why}`, 'info', 1800); this.app.save(); }

  // Beginner mode shows the essentials; the rest of the Academy unlocks in Pro mode
  get tabs() { return this.app.mode?.beginner ? TABS.filter(t => ['home', 'courses', 'coach', 'lessons', 'glossary', 'drills', 'classroom'].includes(t[0])) : TABS; }
  open(tab = this.tab, arg) {
    const tabs = this.tabs;
    if (!tabs.some(t => t[0] === tab) && this.app.mode?.beginner && !['replay', 'session', 'setups', 'calc', 'challenges', 'community'].includes(tab)) tab = 'home';
    this.tab = tab; this.arg = arg;
    this.app.home?.track({ view: 'academy', tab, arg });
    const el = $('#academy');
    el.classList.add('open'); document.body.classList.add('academy-open');
    el.innerHTML = `<div class="ac-head"><b>DARE <span>ACADEMY</span></b><span class="ac-xp">${this.L.xp} XP</span><button class="ac-x" title="Close">${icon('x', 16)}</button></div>
      <nav class="ac-nav">${tabs.map(([id, ic, n, g], i) => `${g && g !== tabs[i - 1][3] ? `<span class="ac-g">${g}</span>` : ''}<button data-tab="${id}" class="${id === tab ? 'on' : ''}"><i>${icon(ic)}</i>${n}</button>`).join('')}${this.app.mode?.beginner ? `<button class="ac-more" data-promode><i>${icon('plus')}</i>More tools</button>` : ''}</nav>
      <div class="ac-body" id="acBody"></div>`;
    $('.ac-x', el).onclick = () => this.close();
    $$('.ac-nav button[data-tab]', el).forEach(b => b.onclick = () => this.open(b.dataset.tab));
    const pm = $('[data-promode]', el); if (pm) pm.onclick = async () => { if (await this.app.ui.ask('More tools\n\nPro mode adds Session plans, Setups, Calculators, Replay Lab, Challenges and Community, plus advanced orders, the order book and drawing tools. Switch to Pro mode? You can switch back anytime in Settings.', { ok: 'Switch to Pro' })) this.app.mode.set('pro'); };
    $('.ac-nav .on', el)?.scrollIntoView({ inline: 'center', block: 'nearest' });
    const body = $('#acBody', el);
    this[`r_${tab}`](body, arg);
    body.scrollTop = 0;
  }
  close() { $('#academy').classList.remove('open'); document.body.classList.remove('academy-open'); if (document.body.dataset.view === 'academy') this.app.ui.setView('chart'); else this.app.home?.track({ view: document.body.dataset.view || 'chart' }); this.app.ui.refreshAll(); }
  rerender() { if ($('#academy').classList.contains('open')) this.open(this.tab, this.arg); }

  go(action) {
    const [k, v] = action.split(':');
    if (k === 'drill') return this.open('drills', v);
    if (k === 'scenario') return this.startRegime(v);
    if (k === 'tab') return this.open(v);
    if (k === 'setting') { this.close(); return this.app.ui.settings(); }
    if (k === 'indicators') { this.close(); return this.app.ui.indicatorPicker(); }
    if (k === 'side') { this.close(); this.app.ui.setSideTab(v); if (innerWidth < 900) this.app.ui.setView('trade'); }
  }

  // ---------- term card ----------
  term(id) {
    const t = TERM[id]; if (!t) return;
    this.L.seen[id] = 1;
    const d = $('#termbox');
    d.innerHTML = `<div class="mbox"><div class="mhead"><b>${esc(t.term)}</b><button class="mx">${icon('x', 16)}</button></div><div class="mbody">${this.termHTML(t)}
      <button class="btn sm" data-open>Open full glossary</button></div></div>`;
    d.classList.add('open');
    $('.mx', d).onclick = () => d.classList.remove('open');
    d.onpointerdown = e => { if (e.target === d) d.classList.remove('open'); };
    $('[data-open]', d).onclick = () => { d.classList.remove('open'); this.open('glossary', id); };
  }
  termHTML(t) {
    return `<span class="chip">${esc(t.cat)}</span><p class="def">${esc(t.def)}</p>
      ${t.how ? `<p><b>How it’s used:</b> ${esc(t.how)}</p>` : ''}
      ${t.formula ? `<div class="formula"><small>Formula / function</small><code>${esc(t.formula)}</code></div>` : ''}
      ${t.example ? `<p class="ex"><b>Example:</b> ${esc(t.example)}</p>` : ''}
      ${t.rel.length ? `<div class="rel">Related: ${t.rel.map(r => TERM[r] ? T(r) : '').join(' ')}</div>` : ''}`;
  }

  // ---------- home ----------
  r_home(b) {
    const m = this.app.coach.mastery(this.acct), lessons = MODULES.flatMap(x => x.lessons), done = lessons.filter(l => this.L.done[l.id]).length;
    const next = lessons.find(l => !this.L.done[l.id]);
    const today = dayKey(Date.now()), sess = this.acct.sessions?.[today], rc = this.app.coach.reportCard(this.acct);
    const c = this.acct.challenge;
    const beg = this.app.mode?.beginner, sp = beg ? this.app.mode.progress() : null;
    b.innerHTML = `<div class="ac-grid">
      ${beg ? `<div class="card wide"><h4>Your starter path · ${sp.n} of ${sp.total}</h4><div class="bar"><i style="width:${sp.n / sp.total * 100}%"></i></div>
        <ol class="spath">${sp.s.map((x, i) => `<li class="${x.done ? 'done' : x === sp.next ? 'next' : ''}"><button data-sp="${i}"><i>${x.done ? icon('check', 14) : i + 1}</i><span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span></button></li>`).join('')}</ol></div>` : ''}
      <div class="card hero"><div class="ring" style="--p:${m.score}"><b>${m.score}</b><small>${T('mastery-score', 'Mastery')}</small></div>
        <div><h3>${m.level}</h3><p class="muted">${m.n ? `Graded on your last ${m.n} trades. Process beats P&L — clean trades raise it.` : 'Close a few trades to get your first Mastery Score.'}</p>
        <button class="btn sm" data-go="tab:coach">See the breakdown</button></div></div>
      <div class="card"><h4>Today’s session</h4>${sess?.plan ? `<p>Plan written · Bias <b>${esc(sess.plan.bias || '—')}</b> · Max ${sess.plan.maxTrades || '—'} trades</p>` : '<p class="muted">No plan yet. Pros write one before the open.</p>'}
        <p>Report card: <b class="grade g-${rc.grade[0]}">${rc.grade}</b> · ${rc.trades} trades · <span class="${cls(rc.net)}">${money(rc.net, true)}</span></p><button class="btn sm" data-go="tab:session">${sess?.plan ? 'Review session' : 'Write today’s plan'}</button></div>
      <div class="card"><h4>Learning path</h4><div class="bar"><i style="width:${done / lessons.length * 100}%"></i></div><p>${done} of ${lessons.length} lessons complete</p>
        ${next ? `<button class="btn sm primary-s" data-lesson="${next.id}">Next: ${esc(next.title)}</button>` : '<p class="up">All lessons complete</p>'}</div>
      <div class="card"><h4>Challenge</h4>${c ? `<p><b>${esc(CHALLENGES[c.type].name)}</b> — <span class="st-${c.status}">${c.status}</span></p>` : '<p class="muted">Test yourself under prop-firm rules.</p>'}<button class="btn sm" data-go="tab:challenges">${c ? 'View progress' : 'Start a challenge'}</button></div>
      <div class="card"><h4>Quick reps</h4><div class="qbtns"><button class="btn sm" data-blind>Blind replay</button><button class="btn sm" data-go="drill:sizing">Sizing drill</button><button class="btn sm" data-go="drill:patterns">Pattern drill</button><button class="btn sm" data-go="drill:terms">Vocab drill</button></div></div>
      <div class="card"><h4>Term of the day</h4>${(() => { const t = GLOSSARY[Math.floor(Date.now() / 864e5) % GLOSSARY.length]; return `<p><b>${T(t.id)}</b> — ${esc(t.def)}</p>`; })()}</div>
    </div><p class="disclaimer">DARE Trade is a practice simulator. Nothing here is investment advice.</p>`;
    this.bindCommon(b);
    if (beg) { $$('.ac-grid > .card', b).forEach(c => { const h = c.querySelector('h4')?.textContent || ''; if (/^(Challenge|Today’s session|Learning path)/.test(h)) c.remove(); }); $('[data-blind]', b)?.remove(); $$('[data-sp]', b).forEach(x => x.onclick = () => sp.s[+x.dataset.sp].go()); }
    const bl = $('[data-blind]', b); if (bl) bl.onclick = () => this.blindReplay();
  }
  bindCommon(b) {
    $$('[data-go]', b).forEach(x => x.onclick = () => this.go(x.dataset.go));
    $$('[data-lesson]', b).forEach(x => x.onclick = () => this.open('lessons', x.dataset.lesson));
  }

  r_courses(b, arg) { return this.app.courses.render(b, arg); }

  // ---------- session plan & report card ----------
  r_session(b) {
    const a = this.acct, day = dayKey(Date.now());
    const s = (a.sessions[day] ||= {}), p = s.plan || {}, rv = s.review || {};
    const rc = this.app.coach.reportCard(a, day);
    const past = Object.keys(a.sessions).filter(d => d !== day).sort((x, y) => new Date(y) - new Date(x)).slice(0, 14);
    const tr = a.trades.filter(t => dayKey(t.closedAt) === day);
    b.innerHTML = `<h2>Session — ${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
      <div class="ac-2col"><div class="card"><h4>Pre-market ${T('trading-plan', 'plan')}</h4><div class="form">
        <label>Market bias<select id="sBias">${['', 'Bullish', 'Bearish', 'Neutral / range', 'Wait for confirmation'].map(x => `<option ${p.bias === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label>Focus symbols<input id="sSyms" value="${esc(p.symbols || this.app.activePane?.symbol || '')}" placeholder="BTC-USD, SPY"></label>
        <label class="full">Key levels (support, resistance, VWAP, prior high/low)<textarea id="sLevels" rows="3" placeholder="BTC: 95,200 support · 97,800 resistance">${esc(p.levels || '')}</textarea></label>
        <label class="full">${T('a-plus-setup', 'A+ setups')} I’ll trade today<div class="checks">${SETUPS.map(x => `<label class="chk"><input type="checkbox" data-setup="${esc(x.name)}" ${(p.setups || []).includes(x.name) ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}</div></label>
        <label>Max trades today<input id="sMax" type="number" min="1" value="${p.maxTrades || 5}"></label>
        <label>${T('daily-loss-limit', 'Max loss today ($)')}<input id="sLoss" type="number" min="0" value="${p.maxLoss || Math.round(a.settings.startingBalance * 0.02)}"></label>
        <label class="full">My rules<textarea id="sRules" rows="3">${esc(p.rules || 'Stop on every trade. Risk ≤ 1% per trade. No trades in the first 5 minutes. Walk away after 2 losses in a row.')}</textarea></label>
        <label class="full">How am I feeling? (be honest)<select id="sMood">${['', 'Sharp & rested', 'Okay', 'Tired', 'Stressed', 'Distracted', 'Overconfident'].map(x => `<option ${p.mood === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      </div><button class="btn primary" id="sSave">${s.plan ? 'Update plan' : 'Lock in plan (+20 XP)'}</button></div>
      <div class="card"><h4>End-of-day report card</h4><div class="report"><div class="big-grade g-${rc.grade[0]}">${rc.grade}</div><div>
        <p>${rc.trades} trades · ${rc.wins} wins · <span class="${cls(rc.net)}">${money(rc.net, true)}</span></p>
        <p>Process score <b>${rc.score}</b>/100 · ${rc.flags} coaching flag${rc.flags === 1 ? '' : 's'} · ${rc.withStop}/${rc.graded} with stops · ${rc.withPlan}/${rc.graded} with checklist</p>
        ${rc.notes.length ? `<ul class="notes">${rc.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}</div></div>
        ${tr.length ? `<table><thead><tr><th>Trade</th><th>R</th><th>P&L</th><th>Flags</th></tr></thead><tbody>${tr.map(t => `<tr><td>${t.symbol} ${t.side}</td><td>${t.R != null ? t.R.toFixed(2) : '—'}</td><td class="${cls(t.pnl)}">${money(t.pnl, true)}</td><td>${(t.flags || []).map(f => `<span class="flag">${esc(f.label)}</span>`).join('') || '<span class="up">clean</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No closed trades yet today.</p>'}
        <div class="form"><label class="full">What went well?<textarea id="rGood" rows="2">${esc(rv.good || '')}</textarea></label>
        <label class="full">What will I do differently tomorrow?<textarea id="rBad" rows="2">${esc(rv.bad || '')}</textarea></label>
        <label class="full">Lesson of the day<input id="rLesson" value="${esc(rv.lesson || '')}"></label></div>
        <button class="btn primary" id="rSave">Save review (+20 XP)</button></div></div>
      ${past.length ? `<h4>Past sessions</h4><div class="past">${past.map(d => { const r = this.app.coach.reportCard(a, d); return `<div class="pday"><b class="grade g-${r.grade[0]}">${r.grade}</b><span>${d}</span><span class="${cls(r.net)}">${money(r.net, true)}</span><small>${esc(a.sessions[d]?.review?.lesson || '')}</small></div>`; }).join('')}</div>` : ''}`;
    $('#sSave', b).onclick = () => {
      const first = !s.plan;
      s.plan = { bias: $('#sBias', b).value, symbols: $('#sSyms', b).value, levels: $('#sLevels', b).value, setups: $$('[data-setup]:checked', b).map(x => x.dataset.setup), maxTrades: num($('#sMax', b).value), maxLoss: num($('#sLoss', b).value), rules: $('#sRules', b).value, mood: $('#sMood', b).value, t: Date.now() };
      this.app.save(); this.app.courses?.check(); if (first) this.xp(20, 'Session plan written'); else this.app.ui.toast('Plan updated', 'info', 1200);
      this.rerender();
    };
    $('#rSave', b).onclick = () => { const first = !s.review; s.review = { good: $('#rGood', b).value, bad: $('#rBad', b).value, lesson: $('#rLesson', b).value, grade: rc.grade }; this.app.save(); if (first) this.xp(20, 'Session reviewed'); else this.app.ui.toast('Review saved', 'info', 1200); };
  }

  // ---------- lessons ----------
  r_lessons(b, id) {
    const all = MODULES.flatMap(m => m.lessons);
    const l = all.find(x => x.id === id);
    if (!l) {
      b.innerHTML = `<h2>Lessons</h2>${MODULES.map((m, mi) => `<div class="card"><h4>Module ${mi + 1} · ${m.name}</h4><div class="llist">${m.lessons.map(x => `<button data-lesson="${x.id}" class="${this.L.done[x.id] ? 'done' : ''}"><span>${this.L.done[x.id] ? icon('check', 14) : '○'}</span>${esc(x.title)}<small>${x.terms.length} terms · ${x.quiz.length}-question quiz</small></button>`).join('')}</div></div>`).join('')}`;
      return this.bindCommon(b);
    }
    const idx = all.indexOf(l), next = all[idx + 1];
    b.innerHTML = `<button class="back" data-back>← All lessons</button><h2>${esc(l.title)}</h2>
      <div class="card lesson">${l.body.map(p => `<p>${p}</p>`).join('')}<div class="rel">Key terms: ${l.terms.map(t => T(t)).join(' ')}</div></div>
      <div class="card"><h4>Check yourself</h4><div class="quiz">${l.quiz.map((q, i) => `<div class="qz" data-i="${i}"><p><b>${i + 1}.</b> ${esc(q[0])}</p>${q[1].map((o, j) => `<label class="opt"><input type="radio" name="q${i}" value="${j}">${esc(o)}</label>`).join('')}<div class="why"></div></div>`).join('')}</div>
        <button class="btn primary" id="qGo">Check answers</button><div id="qRes"></div></div>
      <div class="card"><h4>Practice it</h4><button class="btn" data-go="${l.practice.go}">${icon('play', 13)} ${esc(l.practice.label)}</button></div>
      ${next ? `<button class="btn" data-lesson="${next.id}">Next lesson: ${esc(next.title)} →</button>` : ''}`;
    $('[data-back]', b).onclick = () => this.open('lessons');
    this.bindCommon(b);
    $('#qGo', b).onclick = () => {
      let right = 0;
      l.quiz.forEach((q, i) => {
        const el = $(`.qz[data-i="${i}"]`, b), v = $(`input[name=q${i}]:checked`, el);
        const ok = v && +v.value === q[2]; if (ok) right++;
        el.classList.toggle('ok', !!ok); el.classList.toggle('bad', !ok);
        $('.why', el).innerHTML = `${ok ? 'Correct.' : `Answer: <b>${esc(q[1][q[2]])}</b>`} ${esc(q[3] || '')}`;
      });
      const pass = right >= Math.ceil(l.quiz.length * 0.66);
      $('#qRes', b).innerHTML = `<p class="${pass ? 'up' : 'down'}"><b>${right}/${l.quiz.length}</b> — ${pass ? 'Lesson complete!' : 'Review and try again.'}</p>`;
      if (pass && !this.L.done[l.id]) { this.L.done[l.id] = right; this.xp(50, 'Lesson complete'); }
    };
  }

  // ---------- setups ----------
  r_setups(b, id) {
    const s = SETUPS.find(x => x.id === id);
    if (!s) {
      b.innerHTML = `<h2>Setup playbook</h2><p class="muted">The patterns day traders build careers on. Study one, then drill it in Replay Lab until it’s automatic.</p>
        <div class="ac-grid">${SETUPS.map(x => `<button class="card setup" data-s="${x.id}"><h4>${esc(x.name)}</h4><p>${esc(x.summary)}</p></button>`).join('')}</div>`;
      return $$('[data-s]', b).forEach(x => x.onclick = () => this.open('setups', x.dataset.s));
    }
    const row = (k, v) => `<div class="srow"><b>${k}</b><span>${esc(v)}</span></div>`;
    b.innerHTML = `<button class="back" data-back>← Playbook</button><h2>${esc(s.name)}</h2><p>${esc(s.summary)}</p>
      <div class="ac-2col"><div class="card"><h4>Conditions (all must be true)</h4><ul>${s.conditions.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
        ${row('Entry', s.entry)}${row('Stop', s.stop)}${row('Target', s.target)}${row('Invalidation', s.invalid)}</div>
      <div class="card"><h4>Common mistakes</h4><ul>${s.mistakes.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
        <h4>Chart kit</h4><p>${s.indicators.map(i => ({ volume: T('volume'), bb: T('bollinger-bands'), ema: T('ema'), atr: T('atr'), vwap: T('vwap'), rsi: T('rsi'), adx: T('adx') }[i])).join(' · ')}</p>
        <canvas class="mini" id="setupPrev"></canvas>
        <div class="qbtns"><button class="btn primary-s" data-practice>Practice in Replay Lab</button><button class="btn sm" data-kit>Add chart kit</button></div></div></div>`;
    $('[data-back]', b).onclick = () => this.open('setups');
    requestAnimationFrame(() => drawCandles($('#setupPrev', b), genScenario(s.regime, { n: 80, vol: 0.0014, seed: s.id.length * 977 })));
    $('[data-practice]', b).onclick = () => this.startRegime(s.regime, s.name);
    $('[data-kit]', b).onclick = () => { const p = this.app.activePane; const have = new Set(p.indicators.map(i => i.id)); s.indicators.forEach(i => { if (!have.has(i)) p.addIndicator(i); }); this.app.ui.toast(`Chart kit for ${s.name} added`, 'info', 1500); };
  }

  // ---------- glossary ----------
  r_glossary(b, focus) {
    b.innerHTML = `<h2>Glossary <small class="muted">${GLOSSARY.length} terms · ${Object.keys(this.L.seen).length} viewed</small></h2>
      <input id="gq" class="big" placeholder="Search terms, definitions, formulas…" value="${focus && TERM[focus] ? esc(TERM[focus].term) : ''}">
      <div class="chips" id="gcats"><button data-c="" class="on">All</button>${CATS.map(c => `<button data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div id="glist" class="glist"></div>`;
    let cat = '';
    const render = () => {
      const q = $('#gq', b).value.toLowerCase().trim();
      const list = GLOSSARY.filter(t => (!cat || t.cat === cat) && (!q || (t.term + ' ' + t.def + ' ' + t.formula + ' ' + t.how).toLowerCase().includes(q)));
      $('#glist', b).innerHTML = list.map(t => `<details ${t.id === focus || list.length === 1 ? 'open' : ''} data-id="${t.id}"><summary><b>${esc(t.term)}</b><small>${esc(t.cat)}</small>${t.formula ? '<i title="Has a formula">ƒ</i>' : ''}</summary>${this.termHTML(t)}</details>`).join('') || '<div class="empty">No matching terms</div>';
      $$('details', b).forEach(d => d.ontoggle = () => { if (d.open) { this.L.seen[d.dataset.id] = 1; } });
    };
    $('#gq', b).oninput = render;
    $$('#gcats button', b).forEach(x => x.onclick = () => { cat = x.dataset.c; $$('#gcats button', b).forEach(y => y.classList.toggle('on', y === x)); render(); });
    render();
    if (focus) setTimeout(() => $(`details[data-id="${focus}"]`, b)?.scrollIntoView({ block: 'center' }), 50);
  }

  // ---------- calculators ----------
  r_calc(b) {
    const eq = Math.round(this.app.activeEngine.equity()), px = this.app.lastPx[this.app.activePane?.symbol] || 100;
    const card = (id, title, term, fields, formula) => `<div class="card calc" data-calc="${id}"><h4>${title} ${T(term, 'ⓘ')}</h4><div class="form">${fields.map(([k, l, v]) => `<label>${l}<input type="number" step="any" data-k="${k}" value="${v}"></label>`).join('')}</div><div class="out" data-out></div><code class="fx">${formula}</code></div>`;
    b.innerHTML = `<h2>Calculators</h2><p class="muted">The functions behind every risk decision. Change any input — results update live.</p><div class="ac-grid">
      ${card('size', 'Position size', 'position-sizing', [['eq', 'Equity ($)', eq], ['risk', 'Risk per trade (%)', 1], ['entry', 'Entry', +px.toFixed(2)], ['stop', 'Stop', +(px * 0.99).toFixed(2)]], 'Qty = (Equity × Risk%) ÷ |Entry − Stop|')}
      ${card('rr', 'Risk : reward & targets', 'risk-reward', [['entry', 'Entry', 100], ['stop', 'Stop', 98], ['target', 'Target', 106]], 'R:R = |Target − Entry| ÷ |Entry − Stop|  ·  Break-even = 1 ÷ (1 + R:R)')}
      ${card('exp', 'Expectancy', 'expectancy', [['win', 'Win rate (%)', 45], ['aw', 'Average win ($)', 300], ['al', 'Average loss ($)', 150], ['n', 'Trades per month', 60]], 'E = Win% × AvgWin − Loss% × AvgLoss')}
      ${card('dd', 'Drawdown recovery', 'drawdown-recovery', [['d', 'Drawdown (%)', 20]], 'Gain needed = D ÷ (1 − D)')}
      ${card('comp', 'Compounding', 'compounding', [['start', 'Starting balance ($)', eq], ['r', 'Return per period (%)', 1], ['n', 'Periods', 52]], 'End = Start × (1 + r)ⁿ')}
      ${card('ruin', 'Risk of ruin (Monte Carlo)', 'risk-of-ruin', [['win', 'Win rate (%)', 45], ['rr', 'Avg R:R', 2], ['risk', 'Risk per trade (%)', 1], ['n', 'Trades', 200], ['dd', 'Ruin = drawdown of (%)', 30]], '2,000 simulated sequences of N trades; ruin = equity falls by the chosen %')}
    </div>`;
    const calcs = {
      size: v => { const per = Math.abs(v.entry - v.stop), risk = v.eq * v.risk / 100, q = per ? risk / per : 0; return `<b>${Math.floor(q).toLocaleString()}</b> shares <small>(${q.toFixed(4)} units)</small><br>Risk ${money(risk)} · Position ${money(q * v.entry)} · ${(q * v.entry / v.eq * 100).toFixed(1)}% of equity`; },
      rr: v => { const r = Math.abs(v.entry - v.stop), rw = Math.abs(v.target - v.entry), rr = r ? rw / r : 0, dir = v.target > v.entry ? 1 : -1; return `R:R <b>${rr.toFixed(2)} : 1</b> · break-even win rate <b>${(100 / (1 + rr)).toFixed(1)}%</b><br>1R ${fmtPrice(v.entry + dir * r)} · 2R ${fmtPrice(v.entry + dir * 2 * r)} · 3R ${fmtPrice(v.entry + dir * 3 * r)}`; },
      exp: v => { const w = v.win / 100, e = w * v.aw - (1 - w) * v.al, pf = (1 - w) * v.al ? w * v.aw / ((1 - w) * v.al) : Infinity; return `Expectancy <b class="${cls(e)}">${money(e, true)}</b> per trade · profit factor ≈ <b>${pf === Infinity ? '∞' : pf.toFixed(2)}</b><br>≈ ${money(e * v.n, true)} per month at ${v.n} trades`; },
      dd: v => { const d = Math.min(v.d, 99.9) / 100; return `Need <b>+${(d / (1 - d) * 100).toFixed(1)}%</b> to get back to even<br><small>${[10, 20, 30, 50, 75].map(x => `−${x}% → +${(x / (100 - x) * 100).toFixed(0)}%`).join(' · ')}</small>`; },
      comp: v => { const end = v.start * Math.pow(1 + v.r / 100, v.n); return `Ending balance <b>${money(end)}</b> (${((end / v.start - 1) * 100).toFixed(1)}% total)`; },
      ruin: v => {
        let ruined = 0; const ends = [];
        for (let s = 0; s < 2000; s++) {
          let eq = 1, peak = 1, dead = false;
          for (let i = 0; i < v.n; i++) { const risk = eq * v.risk / 100; eq += Math.random() < v.win / 100 ? risk * v.rr : -risk; peak = Math.max(peak, eq); if ((peak - eq) / peak >= v.dd / 100) { dead = true; break; } }
          if (dead) ruined++; ends.push(eq);
        }
        ends.sort((a, b) => a - b);
        return `Chance of a ${v.dd}% drawdown: <b class="${ruined / 20 > 10 ? 'down' : 'up'}">${(ruined / 20).toFixed(1)}%</b><br>Median result after ${v.n} trades: <b>${((ends[1000] - 1) * 100).toFixed(1)}%</b> · worst 5%: ${((ends[100] - 1) * 100).toFixed(1)}%`;
      },
    };
    $$('.calc', b).forEach(c => {
      const run = () => { const v = {}; $$('[data-k]', c).forEach(i => v[i.dataset.k] = num(i.value)); $('[data-out]', c).innerHTML = calcs[c.dataset.calc](v); };
      $$('input', c).forEach(i => i.oninput = run); run();
    });
  }

  // ---------- drills ----------
  r_drills(b, id) {
    if (!id || !DRILLS[id]) {
      b.innerHTML = `<h2>Drills</h2><p class="muted">10 questions, against the clock. Speed and accuracy both count — that’s what live markets demand.</p>
        <div class="ac-grid">${Object.entries(DRILLS).map(([k, d]) => { const best = this.L.drillBest[k]; return `<button class="card drill" data-d="${k}"><span class="dicon">${d.icon}</span><h4>${d.name}</h4><p>${d.desc}</p><small>${best ? `Best: ${best.score}/10 in ${best.time}s` : 'Not attempted'}</small></button>`; }).join('')}</div>`;
      return $$('[data-d]', b).forEach(x => x.onclick = () => this.open('drills', x.dataset.d));
    }
    const D = DRILLS[id], st = { i: 0, score: 0, t0: Date.now(), q: null, answered: false };
    const next = () => {
      if (st.i >= 10) return finish();
      st.q = D.gen(); st.answered = false;
      const q = st.q;
      b.innerHTML = `<button class="back" data-back>← Drills</button><div class="drill-top"><h2>${D.icon} ${D.name}</h2><span class="muted">Q${st.i + 1}/10 · ${st.score} correct · <span id="dt">0</span>s</span></div>
        <div class="card dq"><div class="prompt">${q.prompt}</div>${q.bars || q.candles ? '<canvas class="mini big" id="dqc"></canvas>' : ''}
        ${q.kind === 'num' ? `<div class="numrow"><input id="dqa" type="number" inputmode="decimal" step="any" class="big" placeholder="Your answer"><button class="btn primary-s" id="dqgo">Submit</button></div>` : `<div class="opts">${q.options.map((o, j) => `<button class="opt-b" data-j="${j}">${esc(o)}</button>`).join('')}</div>`}
        <div id="dqf" class="feedback"></div></div>`;
      $('[data-back]', b).onclick = () => { clearInterval(st.timer); this.open('drills'); };
      if (q.bars || q.candles) requestAnimationFrame(() => drawCandles($('#dqc', b), q.bars || q.candles));
      const answer = (val, btn) => {
        if (st.answered) return; st.answered = true;
        const ok = grade(q, val); if (ok) st.score++;
        if (q.kind === 'choice') { $$('.opt-b', b).forEach((x, j) => x.classList.add(j === q.answer ? 'right' : x === btn ? 'wrong' : 'dim')); }
        $('#dqf', b).innerHTML = `<p class="${ok ? 'up' : 'down'}"><b>${ok ? 'Correct' : `Not quite — answer: ${q.kind === 'num' ? q.answer : esc(q.options[q.answer])}`}</b></p>${q.explain ? `<p>${q.explain}</p>` : ''}${q.term ? `<p>Learn more: ${T(q.term)}</p>` : ''}<button class="btn primary-s" id="dqn">${st.i >= 9 ? 'Finish' : 'Next →'}</button>`;
        $('#dqn', b).onclick = () => { st.i++; next(); }; $('#dqn', b).focus();
      };
      if (q.kind === 'num') { const inp = $('#dqa', b); $('#dqgo', b).onclick = () => answer(inp.value); inp.onkeydown = e => { if (e.key === 'Enter') answer(inp.value); }; setTimeout(() => inp.focus(), 30); }
      else $$('.opt-b', b).forEach(x => x.onclick = () => answer(x.dataset.j, x));
    };
    const finish = () => {
      clearInterval(st.timer);
      const time = Math.round((Date.now() - st.t0) / 1000), best = this.L.drillBest[id];
      const isBest = !best || st.score > best.score || (st.score === best.score && time < best.time);
      if (isBest) this.L.drillBest[id] = { score: st.score, time };
      b.innerHTML = `<button class="back" data-back>← Drills</button><div class="card center"><h2>${D.icon} ${st.score}/10</h2><p>${time}s ${isBest ? '· <b class="up">New personal best!</b>' : `· best ${best.score}/10 in ${best.time}s`}</p>
        <p class="muted">${st.score >= 9 ? 'Locked in. Try going faster.' : st.score >= 7 ? 'Solid. A few more reps and it’s automatic.' : 'Review the lesson, then run it again.'}</p><div class="qbtns"><button class="btn primary-s" data-again>Run it again</button><button class="btn" data-back2>All drills</button></div></div>`;
      this.xp(st.score * 5, `${D.name} drill`); this.app.courses?.check();
      $('[data-back]', b).onclick = $('[data-back2]', b).onclick = () => this.open('drills');
      $('[data-again]', b).onclick = () => this.open('drills', id);
    };
    st.timer = setInterval(() => { const e = $('#dt', b); if (e) e.textContent = Math.round((Date.now() - st.t0) / 1000); else clearInterval(st.timer); }, 500);
    next();
  }

  // ---------- Replay Lab ----------
  r_replay(b) {
    if (!this.app.store.isPro) { b.innerHTML = this.app.store.upsellHTML('replay'); this.app.store.bindUpsell(b); return; }
    b.innerHTML = `<h2>Replay Lab</h2><p class="muted">Trade past or simulated price action bar by bar. Plan, execute, journal — exactly like live. Results go to your separate Replay practice account.</p>
      <div class="card"><h4>Blind replay</h4><p>A random market and date with the symbol and time hidden, so you can’t lean on hindsight. Revealed when you exit.</p><button class="btn primary-s" data-blind>Start blind replay</button></div>
      <div class="card"><h4>Famous market days</h4><p class="muted">Real historical data when live data is connected (stocks need Alpaca keys); otherwise a simulated version of the same kind of day.</p>
        <div class="fam">${FAMOUS.map(f => `<button data-f="${f.id}"><b>${esc(f.title)}</b><small>${f.sym} · ${f.date}</small><span>${esc(f.story)}</span></button>`).join('')}</div></div>
      <div class="card"><h4>Practice a market condition</h4><div class="chips">${REGIME_LIST.map(r => `<button data-r="${r.id}">${esc(r.name)}</button>`).join('')}</div></div>
      <div class="card"><h4>Or replay your current chart</h4><button class="btn" data-cur>Pick a start point on ${esc(this.app.activePane?.symbol || 'the chart')}</button></div>`;
    $('[data-blind]', b).onclick = () => this.blindReplay();
    $$('[data-f]', b).forEach(x => x.onclick = () => this.famous(FAMOUS.find(f => f.id === x.dataset.f)));
    $$('[data-r]', b).forEach(x => x.onclick = () => this.startRegime(x.dataset.r));
    $('[data-cur]', b).onclick = () => { this.close(); this.app.beginReplayPick(); };
  }
  startRegime(regime, label) {
    if (!this.app.store.allow('replay')) return;
    const sec = 300, start = [24, 58, 112, 187, 340][Math.floor(Math.random() * 5)] * (0.9 + Math.random() * 0.2);
    const bars = genScenario(regime, { n: 360, sec, start, seed: Math.floor(Math.random() * 1e9) });
    this.close();
    this.app.startScenario({ bars, tf: '5m', label: label || regimeName(regime), startIdx: 90, reveal: { title: regimeName(regime), story: 'Simulated scenario. Did you recognise the condition early? Check your journal for the trades you took.' } });
  }
  async famous(f, blind = false) {
    if (!this.app.store.allow('replay')) return;
    this.app.ui.toast(`Loading ${f.title}…`, 'info', 2000);
    const day = Math.floor(Date.parse(f.date + 'T00:00:00Z') / 1000);
    const isStock = !f.sym.includes('-');
    const start = day - (isStock ? 4 : 1) * 86400, end = day + 86400 + (isStock ? 0 : 0);
    let bars = await this.app.market.historyRange(f.sym, f.tf, start, end), real = !!bars;
    if (!bars) bars = genScenario(f.regime, { n: 360, sec: 300, start: f.sym === 'BTC-USD' ? 40000 : f.sym === 'ETH-USD' ? 1500 : 150, seed: day });
    let startIdx = real ? Math.max(30, bars.findIndex(b => b.time >= day + (isStock ? 13.5 * 3600 : 0)) - 1) : 90;
    if (startIdx < 30 || startIdx > bars.length - 20) startIdx = Math.min(90, bars.length - 30);
    this.close();
    this.app.startScenario({ bars, tf: f.tf, label: blind ? 'MYSTERY' : `${f.sym} · ${f.date}`, blind, startIdx, reveal: { title: `${f.title} — ${f.sym}, ${f.date}`, story: f.story + (real ? '' : ' (Simulated version — connect live data for the real bars.)') } });
  }
  blindReplay() {
    if (Math.random() < 0.5) return this.famous(FAMOUS[Math.floor(Math.random() * FAMOUS.length)], true);
    const r = REGIME_LIST[Math.floor(Math.random() * REGIME_LIST.length)];
    const bars = genScenario(r.id, { n: 360, sec: 300, start: 20 + Math.random() * 300, seed: Math.floor(Math.random() * 1e9) });
    this.close();
    this.app.startScenario({ bars, tf: '5m', label: 'MYSTERY', blind: true, startIdx: 90, reveal: { title: `Simulated: ${r.name}`, story: 'How early did you read the condition? Check the trades you took against it.' } });
  }

  // ---------- coach ----------
  r_coach(b) {
    const a = this.acct, m = this.app.coach.mastery(a), e = this.app.coach.edge(a);
    const flagged = a.trades.filter(t => t.flags?.length).slice(0, 12);
    const table = (rows) => rows.length ? `<table><thead><tr><th></th><th>Trades</th><th>Win %</th><th>${T('expectancy', 'Expectancy')}</th><th>Avg R</th><th>Net</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.k)}</td><td>${r.n}</td><td>${r.win.toFixed(0)}%</td><td class="${cls(r.exp)}">${money(r.exp, true)}</td><td>${r.avgR != null ? r.avgR.toFixed(2) + 'R' : '—'}</td><td class="${cls(r.net)}">${money(r.net, true)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Not enough data yet.</p>';
    b.innerHTML = `<h2>Coach <small class="muted">${esc(a.name)}</small></h2>
      <div class="ac-2col"><div class="card"><h4>${T('mastery-score')} — ${m.score} · ${m.level}</h4>${m.parts.map(p => `<div class="mpart"><span>${p.k}</span><div class="bar"><i style="width:${p.v}%"></i></div><b>${Math.round(p.v)}</b><small>${esc(p.hint)}</small></div>`).join('') || '<p class="muted">Close trades to get graded.</p>'}
        <p class="muted">Mastery grades process over ${m.n} recent trades. It measures skill in the simulator, not a signal to trade real money.</p></div>
      <div class="card"><h4>${T('edge', 'Your edge')}</h4>${e.best ? `<p><b class="up">Best:</b> <b>${esc(e.best.g)} → ${esc(e.best.k)}</b> — ${money(e.best.exp, true)}/trade over ${e.best.n} trades</p>` : '<p class="muted">Needs at least 5 trades in a category.</p>'}
        ${e.leak && e.leak !== e.best ? `<p><b class="down">Leak:</b> <b>${esc(e.leak.g)} → ${esc(e.leak.k)}</b> — ${money(e.leak.exp, true)}/trade over ${e.leak.n} trades</p>` : ''}
        <h4>Mistakes caught</h4>${Object.keys(e.flagCount).length ? Object.entries(e.flagCount).sort((x, y) => y[1] - x[1]).map(([id, n]) => `<div class="mistake"><b>${n}×</b> <span>${esc(FLAGS[id].label)}</span> ${T(FLAGS[id].term, 'ⓘ')}<small>${esc(FLAGS[id].tip)}</small></div>`).join('') : '<p class="up">No mistakes flagged yet. Keep it that way.</p>'}</div></div>
      <div class="card"><h4>Edge report</h4><div class="chips" id="eg">${Object.keys(e.groups).map((g, i) => `<button data-g="${esc(g)}" class="${i === 0 ? 'on' : ''}">${esc(g)}</button>`).join('')}</div><div id="egt">${table(Object.values(e.groups)[0])}</div></div>
      ${flagged.length ? `<div class="card"><h4>Recent flagged trades</h4><table><thead><tr><th>Trade</th><th>R</th><th>P&L</th><th>What happened</th></tr></thead><tbody>${flagged.map(t => `<tr><td>${t.symbol} ${t.side}</td><td>${t.R != null ? t.R.toFixed(2) : '—'}</td><td class="${cls(t.pnl)}">${money(t.pnl, true)}</td><td>${t.flags.map(f => `<span class="flag">${esc(f.label)}</span>`).join('')}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
    $$('#eg button', b).forEach(x => x.onclick = () => { $$('#eg button', b).forEach(y => y.classList.toggle('on', y === x)); $('#egt', b).innerHTML = table(e.groups[x.dataset.g]); });
  }

  // ---------- challenges ----------
  r_challenges(b) {
    if (!this.app.store.isPro) { b.innerHTML = this.app.store.upsellHTML('challenges'); this.app.store.bindUpsell(b); return; }
    const accts = this.app.state.accounts.filter(a => a.challenge);
    const prog = (a) => {
      const c = a.challenge, def = CHALLENGES[c.type], eng = a === this.app.engine.a ? this.app.engine : null;
      const eq = eng ? eng.equity() : (a.equityCurve.at(-1)?.v ?? def.balance), pnl = eq - def.balance;
      const floor = def.trailing ? Math.min(c.peak - def.balance * def.maxDD / 100, def.balance) : def.balance * (1 - def.maxDD / 100);
      const target = def.target ? def.balance * (1 + def.target / 100) : null;
      return `<div class="card chal ${c.status}"><h4>${esc(def.name)} <span class="st-${c.status}">${c.status}</span></h4>
        ${target ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, pnl / (target - def.balance) * 100))}%"></i></div><p>Profit ${money(pnl, true)} of ${money(target - def.balance)} target</p>` : `<p>Sessions ${c.sessionsDone || 0}/${def.sessions}${def.greenNeeded ? ` · green ${c.green ?? Object.values(c.days).filter(v => v > 0).length}` : ''}</p>`}
        <p class="muted">Equity ${money(eq)} · ${T(def.trailing ? 'trailing-drawdown' : 'max-drawdown', 'Floor')} ${money(floor)} · Days traded ${c.tradingDays || 0}${def.minDays ? `/${def.minDays}` : ''}</p>
        ${c.reason ? `<p class="down">${esc(c.reason)}</p>` : ''}${a.id !== this.app.account.id ? `<button class="btn sm" data-sw="${a.id}">Switch to this account</button>` : '<span class="tag">active account</span>'}</div>`;
    };
    b.innerHTML = `<h2>Challenges</h2><p class="muted">Prop-firm style evaluations. Each runs in its own account, and the rules are enforced automatically. Break one and the account is done, just like the real thing.</p>
      ${accts.length ? `<h4>Your challenges</h4><div class="ac-grid">${accts.map(prog).join('')}</div>` : ''}
      <h4>Start a new challenge</h4><div class="ac-grid">${Object.entries(CHALLENGES).map(([k, d]) => `<div class="card"><h4>${esc(d.name)}</h4><ul>${d.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ul><button class="btn primary-s" data-start="${k}">Start</button></div>`).join('')}</div>`;
    $$('[data-start]', b).forEach(x => x.onclick = async () => { if (await this.app.ui.ask(`Start "${CHALLENGES[x.dataset.start].name}"? A new account is created and becomes active.`, { ok: 'Start challenge' })) { this.app.rules.startChallenge(x.dataset.start); this.rerender(); } });
    $$('[data-sw]', b).forEach(x => x.onclick = () => { this.app.switchAccount(x.dataset.sw); this.rerender(); });
  }

  // ---------- community ----------
  async api(params, body) {
    const r = await fetch('/api/trade?s=community' + (body ? '' : '&' + new URLSearchParams(params)), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...params, ...body }) } : undefined);
    if (r.status === 503 || r.status === 404 && !params.code) throw new Error('offline');
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'error'); return j;
  }
  r_community(b) {
    const L = this.L, name = this.app.state.prefs.name || '', wk = isoWeek();
    b.innerHTML = `<h2>Community</h2>
      <div class="card"><div class="form"><label>Your display name<input id="cName" value="${esc(name)}" maxlength="20" placeholder="Don"></label><label>Group code<input id="cGroup" value="${esc(L.group || 'DARE')}" maxlength="24" placeholder="FOUNDERS"></label></div>
        <p class="muted">Share the group code with your crew (e.g. FOUNDERS) — everyone with it shares a leaderboard and review feed.</p></div>
      <div class="ac-2col"><div class="card"><h4>Weekly Cup · ${wk}</h4><p class="muted">Everyone starts the week with $25,000 in a fresh Cup account. Best return by Sunday wins. Mastery score shows next to every name.</p>
        <div class="qbtns"><button class="btn sm" data-join>Join this week’s Cup</button><button class="btn sm primary-s" data-post>Post my Cup score</button></div><div id="cBoard"><div class="empty">Loading…</div></div></div>
      <div class="card"><h4>Mentor mode</h4><p class="muted">Create a code that lets a mentor view your stats, trades and journal (read-only) and leave notes. Codes last 30 days.</p>
        <div class="qbtns"><button class="btn sm primary-s" data-mcreate>Create mentor code</button></div><div id="mOut"></div>
        <div class="numrow"><input id="mCode" placeholder="Enter a code to review someone" maxlength="6"><button class="btn sm" data-mopen>Open</button></div></div></div>
      <div class="card"><h4>All-time leaderboard</h4><p class="muted">Total return on your main paper account.</p><div class="qbtns"><button class="btn sm" data-submitlb>Post my score</button></div><div id="lb"><div class="empty">Loading…</div></div></div>
      <div class="card"><h4>Trade review feed</h4><p class="muted">Share trades from Portfolio → Journal (open a trade → Share for review). Your crew can comment.</p><div id="cFeed"><div class="empty">Loading…</div></div></div>`;
    const prefs = this.app.state.prefs;
    $('#cName', b).onchange = e => { prefs.name = e.target.value.trim(); this.app.save(); };
    $('#cGroup', b).onchange = e => { L.group = e.target.value.trim().toUpperCase() || 'DARE'; this.app.save(); this.rerender(); };
    const g = L.group || 'DARE';
    const offline = el => { el.innerHTML = '<div class="empty">Community features run on the deployed site with Upstash Redis connected (Settings → Market data).</div>'; };
    const board = async (post) => {
      const el = $('#cBoard', b); if (!el) return;
      try {
        const j = await this.api({ a: 'board', group: g, week: wk }, post);
        el.innerHTML = j.rows.length ? `<table><thead><tr><th>#</th><th>Trader</th><th>Return</th><th>Trades</th><th>Mastery</th></tr></thead><tbody>${j.rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td class="${cls(r.returnPct)}"><b>${r.returnPct >= 0 ? '+' : ''}${r.returnPct.toFixed(2)}%</b></td><td>${r.trades}</td><td>${r.mastery}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No scores yet this week.</div>';
      } catch { offline(el); }
    };
    const feed = async () => {
      const el = $('#cFeed', b); if (!el) return;
      try {
        const j = await this.api({ a: 'feed', group: g });
        el.innerHTML = j.items.length ? j.items.map(i => `<div class="post"><div class="ph"><b>${esc(i.name)}</b><span>${esc(i.symbol)} ${esc(i.side)}</span><span class="${cls(i.pnl)}">${i.R != null ? (i.R >= 0 ? '+' : '') + i.R + 'R' : money(i.pnl, true)}</span><small>${new Date(i.t).toLocaleString()}</small></div>
          <p>${i.setup ? `<span class="chip">${esc(i.setup)}</span>` : ''}${i.mood ? `<span class="chip">${esc(i.mood)}</span>` : ''}${(i.flags || []).map(f => `<span class="flag">${esc(f)}</span>`).join('')}</p>
          ${i.notes ? `<p>${esc(i.notes)}</p>` : ''}${i.question ? `<p><b>Question:</b> ${esc(i.question)}</p>` : ''}
          <button class="btn sm" data-cm="${esc(i.id)}">${icon('message', 13)} ${i.comments} comment${i.comments === 1 ? '' : 's'}</button><div class="cms" id="cm-${esc(i.id)}"></div></div>`).join('') : '<div class="empty">No reviews shared yet.</div>';
        $$('[data-cm]', el).forEach(x => x.onclick = () => this.comments(x.dataset.cm, $(`#cm-${CSS.escape(x.dataset.cm)}`, el)));
      } catch { offline(el); }
    };
    board(); feed(); this.app.ui.loadLeaders();
    $('[data-submitlb]', b).onclick = () => {
      if (!prefs.name) return this.app.ui.toast('Set a display name first', 'warn');
      const acct = this.app.state.accounts[0], s = stats(acct), eng = acct === this.app.engine.a ? this.app.engine : null, eq = eng ? eng.equity() : (acct.equityCurve.at(-1)?.v ?? acct.settings.startingBalance);
      this.app.ui.loadLeaders({ id: acct.id, name: prefs.name, returnPct: (eq - acct.settings.startingBalance) / acct.settings.startingBalance * 100, trades: s.trades, winRate: s.winRate });
    };
    $('[data-join]', b).onclick = () => {
      const nm = `Weekly Cup ${wk}`;
      const ex = this.app.state.accounts.find(a => a.name === nm);
      if (ex) { this.app.switchAccount(ex.id); this.app.ui.toast('Switched to your Cup account', 'info'); }
      else { this.app.createAccount(nm, 25000); this.app.ui.toast(`Joined ${nm} — $25,000, standard rules. Good luck!`, 'info'); }
      this.rerender();
    };
    $('[data-post]', b).onclick = () => {
      const a = this.app.state.accounts.find(x => x.name === `Weekly Cup ${wk}`);
      if (!a) return this.app.ui.toast('Join this week’s Cup first', 'warn');
      if (!prefs.name) return this.app.ui.toast('Set a display name first', 'warn');
      const eng = a === this.app.engine.a ? this.app.engine : null, eq = eng ? eng.equity() : (a.equityCurve.at(-1)?.v ?? 25000), s = stats(a);
      board({ id: a.id, name: prefs.name, returnPct: (eq - 25000) / 250, trades: s.trades, winRate: s.winRate, mastery: this.app.coach.mastery(a).score });
    };
    $('[data-mcreate]', b).onclick = async () => {
      if (!prefs.name) return this.app.ui.toast('Set a display name first', 'warn');
      try { const j = await this.api({ a: 'mentor' }, { snapshot: this.snapshot() }); $('#mOut', b).innerHTML = `<p class="mcode">Code: <b>${esc(j.code)}</b></p><p class="muted">Send this code to your mentor. They open Academy → Community → enter code.</p>`; L.mentorCodes = [...(L.mentorCodes || []), j.code].slice(-5); this.app.save(); }
      catch { offline($('#mOut', b)); }
    };
    $('[data-mopen]', b).onclick = () => this.mentorView($('#mCode', b).value.trim().toUpperCase());
    if (L.mentorCodes?.length) $('#mOut', b).innerHTML = `<p class="muted">Your codes: ${L.mentorCodes.map(c => `<button class="linkish" data-myc="${esc(c)}">${esc(c)}</button>`).join(' ')} (tap to read mentor notes)</p>`;
    $$('[data-myc]', b).forEach(x => x.onclick = () => this.mentorView(x.dataset.myc));
  }
  async comments(id, el) {
    const render = (items) => {
      el.innerHTML = `${items.map(c => `<div class="cmt"><b>${esc(c.name)}</b> ${esc(c.text)}</div>`).join('')}<div class="numrow"><input placeholder="Add a comment" maxlength="600"><button class="btn sm">Post</button></div>`;
      const inp = $('input', el);
      $('button', el).onclick = async () => {
        if (!this.app.state.prefs.name) return this.app.ui.toast('Set a display name first', 'warn');
        if (!inp.value.trim()) return;
        try { const j = await this.api({ a: 'comments', id }, { name: this.app.state.prefs.name, text: inp.value.trim() }); render(j.items); } catch { this.app.ui.toast('Could not post comment', 'warn'); }
      };
    };
    try { render((await this.api({ a: 'comments', id })).items); } catch { el.innerHTML = '<p class="muted">Comments unavailable.</p>'; }
  }
  snapshot() {
    const a = this.acct, s = stats(a), m = this.app.coach.mastery(a), e = this.app.coach.edge(a);
    return { name: this.app.state.prefs.name, account: a.name, created: Date.now(), start: a.settings.startingBalance, equity: this.app.engine.equity(), stats: { trades: s.trades, winRate: s.winRate, net: s.net, profitFactor: s.profitFactor === Infinity ? 99 : s.profitFactor, expectancy: s.expectancy, maxDD: s.maxDrawdownPct }, mastery: { score: m.score, level: m.level }, flags: e.flagCount,
      trades: a.trades.slice(0, 100).map(t => { const j = a.journal[t.id] || {}; return { symbol: t.symbol, side: t.side, qty: t.qty, entry: t.entry, exit: t.exit, pnl: +t.pnl.toFixed(2), R: t.R != null ? +t.R.toFixed(2) : null, flags: (t.flags || []).map(f => f.label), setup: j.setup || '', mood: j.mood || '', notes: (j.notes || '').slice(0, 300), closedAt: t.closedAt }; }) };
  }
  async mentorView(code) {
    if (!/^[A-Z0-9]{6}$/.test(code)) return this.app.ui.toast('Codes are 6 letters/numbers', 'warn');
    const b = $('#acBody');
    try {
      const j = await this.api({ a: 'mentor', code });
      const s = j.snapshot;
      const render = (notes) => {
        b.innerHTML = `<button class="back" data-back>← Community</button><h2>Mentor review · ${esc(s.name)} <small class="muted">${esc(s.account)}</small></h2>
          <div class="sgrid">${[['Trades', s.stats.trades], ['Win rate', s.stats.winRate.toFixed(1) + '%'], ['Net P&L', money(s.stats.net, true)], ['Profit factor', (+s.stats.profitFactor).toFixed(2)], ['Expectancy', money(s.stats.expectancy, true)], ['Max drawdown', s.stats.maxDD.toFixed(1) + '%'], ['Mastery', `${s.mastery.score} · ${s.mastery.level}`]].map(([k, v]) => `<div class="sbox"><small>${k}</small><b>${esc(v)}</b></div>`).join('')}</div>
          <div class="card"><h4>Mistake counts</h4>${Object.entries(s.flags || {}).map(([k, n]) => `<span class="flag">${n}× ${esc(FLAGS[k]?.label || k)}</span>`).join(' ') || '<span class="up">None</span>'}</div>
          <div class="card"><h4>Notes</h4>${notes.map(n => `<div class="cmt"><b>${esc(n.name)}</b> ${esc(n.text)} <small class="muted">${new Date(n.t).toLocaleDateString()}</small></div>`).join('') || '<p class="muted">No notes yet.</p>'}
            <div class="numrow"><input id="mNote" placeholder="Leave a coaching note" maxlength="1000"><button class="btn sm" id="mPost">Post</button></div></div>
          <div class="card"><h4>Trades</h4><table><thead><tr><th>Date</th><th>Trade</th><th>R</th><th>P&L</th><th>Setup / mood</th><th>Flags</th><th>Notes</th></tr></thead><tbody>${s.trades.map(t => `<tr><td>${new Date(t.closedAt).toLocaleDateString()}</td><td>${esc(t.symbol)} ${esc(t.side)}</td><td>${t.R ?? '—'}</td><td class="${cls(t.pnl)}">${money(t.pnl, true)}</td><td>${esc(t.setup)} ${esc(t.mood)}</td><td>${t.flags.map(f => `<span class="flag">${esc(f)}</span>`).join('')}</td><td class="notes">${esc(t.notes)}</td></tr>`).join('')}</tbody></table></div>`;
        $('[data-back]', b).onclick = () => this.open('community');
        $('#mPost', b).onclick = async () => { const v = $('#mNote', b).value.trim(); if (!v) return; try { const r = await this.api({ a: 'mentor', code }, { name: this.app.state.prefs.name || 'Mentor', text: v }); render(r.notes); } catch { this.app.ui.toast('Could not post note', 'warn'); } };
      };
      render(j.notes);
    } catch (e) { this.app.ui.toast(e.message === 'offline' ? 'Community runs on the deployed site' : 'Code not found or expired', 'warn'); }
  }

  // ---------- Classroom (students & coaches) ----------
  get sid() { return (this.L.sid ||= Array.from(crypto.getRandomValues(new Uint8Array(20)), b => 'abcdefghijkmnopqrstuvwxyz23456789'[b % 33]).join('')); }
  async capi(payload, method = 'POST') {
    const r = method === 'GET' ? await fetch('/api/trade?s=class&' + new URLSearchParams(payload)) : await fetch('/api/trade?s=class', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 503 || (r.status === 404 && !j.error)) throw new Error('Classrooms run on the deployed site');
    if (!r.ok) throw new Error(j.error || 'Request failed');
    return j;
  }
  summary() {
    const a = this.app.state.accounts[0], s = stats(a), m = this.app.coach.mastery(a), e = this.app.coach.edge(a);
    const days = [...new Set(a.trades.map(t => dayKey(t.closedAt)))].slice(0, 10);
    const lessons = MODULES.flatMap(x => x.lessons);
    const eq = a === this.app.engine.a ? this.app.engine.equity() : (a.equityCurve.at(-1)?.v ?? a.settings.startingBalance);
    return {
      name: this.app.state.prefs.name || 'Student', account: a.name, at: Date.now(), start: a.settings.startingBalance, equity: eq,
      stats: { trades: s.trades, winRate: s.winRate, net: s.net, pf: s.profitFactor === Infinity ? 99 : s.profitFactor, exp: s.expectancy, dd: s.maxDrawdownPct, avgWin: s.avgWin, avgLoss: s.avgLoss },
      mastery: { score: m.score, level: m.level, parts: m.parts.map(p => ({ k: p.k, v: Math.round(p.v) })) },
      flags: e.flagCount, best: e.best && { g: e.best.g, k: e.best.k, exp: e.best.exp, n: e.best.n }, leak: e.leak && { g: e.leak.g, k: e.leak.k, exp: e.leak.exp, n: e.leak.n },
      days: days.map(d => { const r = this.app.coach.reportCard(a, d); return { d, grade: r.grade, trades: r.trades, net: r.net, flags: r.flags }; }),
      trades: a.trades.slice(0, 25).map(t => { const j = a.journal[t.id] || {}; return { sym: t.symbol, side: t.side, R: t.R != null ? +t.R.toFixed(2) : null, pnl: +t.pnl.toFixed(2), flags: (t.flags || []).map(f => f.label), setup: j.setup || t.plan?.setup || '', notes: (j.notes || '').slice(0, 200), at: t.closedAt }; }),
      learning: { lessons: lessons.filter(l => this.L.done[l.id]).length, of: lessons.length, xp: this.L.xp, drills: this.L.drillBest },
      challenge: a.challenge ? { name: CHALLENGES[a.challenge.type].name, status: a.challenge.status } : (this.app.state.accounts.find(x => x.challenge)?.challenge ? { name: CHALLENGES[this.app.state.accounts.find(x => x.challenge).challenge.type].name, status: this.app.state.accounts.find(x => x.challenge).challenge.status } : null),
    };
  }
  reportSoon() { clearTimeout(this._rep); this._rep = setTimeout(() => this.reportAll(), 15000); }
  async reportAll() {
    const cls = this.L.classes || []; if (!cls.length) return;
    const summary = this.summary();
    for (const c of cls) { try { await this.capi({ op: 'report', code: c.code, sid: this.sid, summary }); c.lastReport = Date.now(); } catch {} }
    this.app.save();
  }
  r_classroom(b) {
    const L = this.L, cls = (L.classes ||= []), coaching = (L.coaching ||= []), name = this.app.state.prefs.name;
    b.innerHTML = `<h2>Classroom</h2><p class="muted">For tutoring and coaching. Students join a class with a code and share their progress; the coach sees everyone in one dashboard and leaves notes. Paper trading only.</p>
      <div class="card"><div class="form"><label>Your display name<input id="crName" value="${esc(name || '')}" maxlength="24" placeholder="First name"></label></div></div>
      <div class="ac-2col"><div class="card"><h4>I’m a student</h4>
        ${cls.length ? cls.map(c => `<div class="clsrow"><div><b>${esc(c.name)}</b><small>Coach ${esc(c.coachName)} · code ${esc(c.code)}${c.lastReport ? ` · progress shared ${new Date(c.lastReport).toLocaleString()}` : ''}</small></div><button class="btn sm" data-leave="${esc(c.code)}">Leave</button><div class="cnotes" id="cn-${esc(c.code)}"><small class="muted">Loading coach notes…</small></div></div>`).join('') : '<p class="muted">Not in a class yet.</p>'}
        <div class="numrow"><input id="crJoin" placeholder="Class code (6 characters)" maxlength="6"><button class="btn sm primary-s" data-join>Join</button></div>
        ${cls.length ? '<button class="btn sm" data-share>Share my progress now</button>' : ''}
        <p class="muted small">Your coach sees your Mastery Score, stats, coaching flags, report cards, last 25 trades and journal notes from your main account. Nothing else.</p></div>
      <div class="card"><h4>I’m a coach</h4>
        ${coaching.length ? coaching.map(c => `<div class="clsrow"><div><b>${esc(c.name)}</b><small>Students join with code <b class="jcode">${esc(c.code)}</b></small></div><button class="btn sm primary-s" data-open="${esc(c.code)}">Open dashboard</button></div>`).join('') : '<p class="muted">No classes yet.</p>'}
        <div class="numrow"><input id="crNew" placeholder="New class name, e.g. Founders Trading Lab" maxlength="40"><button class="btn sm" data-create>Create class</button></div>
        <p class="muted small">Your coach key is stored on this device (and synced if sync is on). Without it the dashboard can’t be opened.</p></div></div>`;
    const needName = () => { const n = $('#crName', b).value.trim(); if (!n) { this.app.ui.toast('Add your display name first', 'warn'); return null; } this.app.state.prefs.name = n; this.app.save(); return n; };
    $('#crName', b).onchange = () => needName();
    $('[data-join]', b).onclick = async () => {
      const n = needName(); if (!n) return; const code = $('#crJoin', b).value.trim().toUpperCase();
      try { const r = await this.capi({ op: 'join', code, sid: this.sid, name: n }); if (!cls.some(c => c.code === code)) cls.push({ code, name: r.name, coachName: r.coachName }); this.app.save(); await this.reportAll(); this.app.ui.toast(`Joined ${r.name}`, 'info'); this.rerender(); }
      catch (e) { this.app.ui.toast(e.message, 'warn'); }
    };
    $$('[data-leave]', b).forEach(x => x.onclick = async () => { if (!(await this.app.ui.ask('Leave this class? Your coach will no longer see your progress.', { ok: 'Leave', danger: true }))) return; try { await this.capi({ op: 'leave', code: x.dataset.leave, sid: this.sid }); } catch {} L.classes = cls.filter(c => c.code !== x.dataset.leave); this.app.save(); this.rerender(); });
    $('[data-share]', b)?.addEventListener('click', async () => { await this.reportAll(); this.app.ui.toast('Progress shared with your coach', 'info'); this.rerender(); });
    $('[data-create]', b).onclick = async () => {
      const n = needName(); if (!n) return; const cn = $('#crNew', b).value.trim(); if (!cn) return this.app.ui.toast('Name the class', 'warn');
      try { const r = await this.capi({ op: 'create', name: cn, coachName: n, license: this.app.store.code }); coaching.push({ code: r.code, coachKey: r.coachKey, name: r.name }); this.app.save(); this.app.ui.toast(`Class created. Students join with code ${r.code}`, 'info', 8000); this.rerender(); }
      catch (e) { this.app.ui.toast(e.message, 'warn'); }
    };
    $$('[data-open]', b).forEach(x => x.onclick = () => this.dashboard(coaching.find(c => c.code === x.dataset.open)));
    for (const c of cls) this.capi({ op: 'mynotes', code: c.code, sid: this.sid }, 'GET').then(r => { const el = $(`#cn-${CSS.escape(c.code)}`, b); if (el) el.innerHTML = r.notes.length ? r.notes.slice().reverse().map(n => `<div class="cmt"><b>${esc(n.name)}</b> ${esc(n.text)} <small class="muted">${new Date(n.t).toLocaleDateString()}</small></div>`).join('') : '<small class="muted">No coach notes yet.</small>'; }).catch(e => { const el = $(`#cn-${CSS.escape(c.code)}`, b); if (el) el.innerHTML = `<small class="muted">${esc(e.message)}</small>`; });
  }
  async dashboard(c) {
    const b = $('#acBody'); this.arg = c.code;
    b.innerHTML = '<div class="empty">Loading class…</div>';
    let d; try { d = await this.capi({ op: 'view', code: c.code, coachKey: c.coachKey }, 'GET'); } catch (e) { b.innerHTML = `<button class="back" data-back>← Classroom</button><div class="empty">${esc(e.message)}</div>`; $('[data-back]', b).onclick = () => this.open('classroom'); return; }
    const ago = t => { if (!t) return '—'; const h = (Date.now() - t) / 36e5; return h < 1 ? 'within the hour' : h < 24 ? `${Math.round(h)}h ago` : `${Math.round(h / 24)}d ago`; };
    const top = f => { const e = Object.entries(f || {}).sort((x, y) => y[1] - x[1])[0]; return e ? `${FLAGS[e[0]]?.label || e[0]} ×${e[1]}` : '—'; };
    const rows = d.students.sort((x, y) => (y.summary?.mastery?.score || 0) - (x.summary?.mastery?.score || 0));
    const seats = d.seats || 5;
    b.innerHTML = `<button class="back" data-back>← Classroom</button><h2>${esc(d.name)} <small class="muted">${rows.length} of ${seats} student seats · join code <b class="jcode">${esc(c.code)}</b></small></h2>
      <div class="seatbar">${rows.length >= seats - 1 || seats <= 5 ? `<span class="muted">${seats <= 5 ? 'Free classes hold up to 5 students.' : 'Almost full.'}</span>` : ''}<button class="btn sm" data-seats>${this.app.store.ents.coach?.active ? 'Change seats' : 'Add student seats'}</button>${this.app.store.ents.coach?.active ? '<button class="btn sm" data-linkplan>Apply my coach plan to this class</button>' : ''}</div>
      ${rows.length ? `<div class="card scroll"><table class="roster"><thead><tr><th>Student</th><th>${T('mastery-score', 'Mastery')}</th><th>Trades</th><th>Win %</th><th>Return</th><th>${T('expectancy', 'Exp.')}</th><th>Top mistake</th><th>Last day</th><th>Lessons</th><th>Updated</th></tr></thead><tbody>${rows.map(s => { const x = s.summary; return x ? `<tr class="click" data-sid="${esc(s.sid)}"><td><b>${esc(s.name)}</b>${s.notes ? ` <small class="muted">${s.notes} note${s.notes === 1 ? '' : 's'}</small>` : ''}</td><td><b>${x.mastery.score}</b> <small>${esc(x.mastery.level)}</small></td><td>${x.stats.trades}</td><td>${x.stats.winRate.toFixed(0)}%</td><td class="${cls(x.equity - x.start)}">${((x.equity - x.start) / x.start * 100).toFixed(2)}%</td><td class="${cls(x.stats.exp)}">${money(x.stats.exp, true)}</td><td>${esc(top(x.flags))}</td><td>${x.days[0] ? `<b class="grade g-${x.days[0].grade[0]}">${x.days[0].grade}</b>` : '—'}</td><td>${x.learning.lessons}/${x.learning.of}</td><td>${ago(x.at)}</td></tr>` : `<tr><td><b>${esc(s.name)}</b></td><td colspan="9" class="muted">Joined ${ago(s.joined)} — no progress shared yet</td></tr>`; }).join('')}</tbody></table></div>`
        : `<div class="card center"><p>No students yet.</p><p>Share the join code <b class="jcode">${esc(c.code)}</b> — students enter it in Academy → Classroom.</p></div>`}`;
    $('[data-back]', b).onclick = () => this.open('classroom');
    const st = this.app.store;
    $('[data-seats]', b).onclick = async () => {
      if (st.ents.coach?.active && st.ents.coach.source === 'subscription') {
        const n = await this.app.ui.ask(`Change student seats\n\nYou have ${st.ents.coach.seats}. Each seat is $5 per month; changes are prorated on your next bill.`, { input: true, value: String(st.ents.coach.seats), ok: 'Update seats' });
        if (!n) return;
        try { const r = await st.api({ op: 'seats', code: st.code, seats: Math.floor(+n) }, 'POST'); st.P.ents = r.ents; this.app.save(); this.app.ui.toast(`Coach plan now covers ${r.ents.coach.seats} students`, 'info'); this.dashboard(c); } catch (e) { this.app.ui.toast(e.message, 'warn'); }
        return;
      }
      const n = await this.app.ui.ask(`Coach plan\n\n$5 per student per month. How many students will you teach? (You can change this anytime.)`, { input: true, value: '10', ok: 'Continue to checkout' });
      if (n) st.checkout('trade-coach', { seats: Math.max(1, Math.min(500, Math.floor(+n) || 10)) });
    };
    const lp = $('[data-linkplan]', b); if (lp) lp.onclick = async () => { try { const r = await this.capi({ op: 'link', code: c.code, coachKey: c.coachKey, license: st.code }); this.app.ui.toast(`This class now holds ${r.seats} students`, 'info'); this.dashboard(c); } catch (e) { this.app.ui.toast(e.message, 'warn'); } };
    $$('[data-sid]', b).forEach(r => r.onclick = () => this.student(c, d.students.find(s => s.sid === r.dataset.sid)));
  }
  async student(c, s) {
    const x = s.summary, b = $('#acBody');
    const box = (k, v, cl = '') => `<div class="sbox"><small>${k}</small><b class="${cl}">${v}</b></div>`;
    const render = (notes) => {
      b.innerHTML = `<button class="back" data-back>← Class dashboard</button><h2>${esc(s.name)} <small class="muted">${esc(x.account)} · updated ${new Date(x.at).toLocaleString()}</small></h2>
        <div class="sgrid">${box('Mastery', `${x.mastery.score} · ${esc(x.mastery.level)}`)}${box('Return', ((x.equity - x.start) / x.start * 100).toFixed(2) + '%', cls(x.equity - x.start))}${box('Trades', x.stats.trades)}${box('Win rate', x.stats.winRate.toFixed(1) + '%')}${box('Profit factor', (+x.stats.pf).toFixed(2))}${box('Expectancy', money(x.stats.exp, true), cls(x.stats.exp))}${box('Max drawdown', x.stats.dd.toFixed(1) + '%')}${box('Lessons', `${x.learning.lessons}/${x.learning.of}`)}</div>
        <div class="ac-2col"><div class="card"><h4>Mastery breakdown</h4>${x.mastery.parts.map(p => `<div class="mpart"><span>${esc(p.k)}</span><div class="bar"><i style="width:${p.v}%"></i></div><b>${p.v}</b></div>`).join('')}
          ${x.best ? `<p><b class="up">Best:</b> ${esc(x.best.g)} → ${esc(x.best.k)} (${money(x.best.exp, true)}/trade, ${x.best.n})</p>` : ''}${x.leak && x.leak.k !== x.best?.k ? `<p><b class="down">Leak:</b> ${esc(x.leak.g)} → ${esc(x.leak.k)} (${money(x.leak.exp, true)}/trade, ${x.leak.n})</p>` : ''}
          ${x.challenge ? `<p>Challenge: <b>${esc(x.challenge.name)}</b> — <span class="st-${x.challenge.status}">${x.challenge.status}</span></p>` : ''}</div>
        <div class="card"><h4>Mistakes</h4>${Object.entries(x.flags || {}).sort((p, q) => q[1] - p[1]).map(([k, n]) => `<div class="mistake"><b>${n}×</b> ${esc(FLAGS[k]?.label || k)} ${FLAGS[k] ? T(FLAGS[k].term, 'ⓘ') : ''}</div>`).join('') || '<p class="up">No flags.</p>'}
          <h4>Recent days</h4>${x.days.map(dd => `<div class="pday"><b class="grade g-${dd.grade[0]}">${dd.grade}</b><span>${esc(dd.d)}</span><span class="${cls(dd.net)}">${money(dd.net, true)}</span><small>${dd.trades} trades · ${dd.flags} flags</small></div>`).join('') || '<p class="muted">No trading days yet.</p>'}</div></div>
        <div class="card"><h4>Coach notes to ${esc(s.name)}</h4>${notes.map(n => `<div class="cmt"><b>${esc(n.name)}</b> ${esc(n.text)} <small class="muted">${new Date(n.t).toLocaleDateString()}</small></div>`).join('') || '<p class="muted">No notes yet. They show up in the student’s Classroom tab.</p>'}
          <div class="numrow"><input id="cnText" placeholder="e.g. Great patience on the VWAP reclaims. Cut size in half after two losses." maxlength="1000"><button class="btn sm primary-s" id="cnGo">Send note</button></div></div>
        <div class="card scroll"><h4>Last ${x.trades.length} trades</h4><table><thead><tr><th>Date</th><th>Trade</th><th>R</th><th>P&L</th><th>Setup</th><th>Flags</th><th>Notes</th></tr></thead><tbody>${x.trades.map(t => `<tr><td>${new Date(t.at).toLocaleDateString()}</td><td>${esc(t.sym)} ${esc(t.side)}</td><td>${t.R ?? '—'}</td><td class="${cls(t.pnl)}">${money(t.pnl, true)}</td><td>${esc(t.setup)}</td><td>${t.flags.map(f => `<span class="flag">${esc(f)}</span>`).join('') || '<span class="up">clean</span>'}</td><td class="notes">${esc(t.notes)}</td></tr>`).join('')}</tbody></table></div>
        <button class="btn sm danger" data-remove>Remove ${esc(s.name)} from class</button>`;
      $('[data-back]', b).onclick = () => this.dashboard(c);
      $('#cnGo', b).onclick = async () => { const t = $('#cnText', b).value.trim(); if (!t) return; try { const r = await this.capi({ op: 'note', code: c.code, coachKey: c.coachKey, sid: s.sid, text: t }); render(r.notes); } catch (e) { this.app.ui.toast(e.message, 'warn'); } };
      $('[data-remove]', b).onclick = async () => { if (!(await this.app.ui.ask(`Remove ${s.name} from ${c.name}?`, { danger: true, ok: 'Remove' }))) return; await this.capi({ op: 'remove', code: c.code, coachKey: c.coachKey, sid: s.sid }); this.dashboard(c); };
    };
    try { render((await this.capi({ op: 'notes', code: c.code, coachKey: c.coachKey, sid: s.sid }, 'GET')).notes); } catch { render([]); }
  }

  async shareTrade(t, j) {
    const prefs = this.app.state.prefs;
    const q = await this.app.ui.ask('Optional: what do you want feedback on?', { input: true, ok: 'Share' });
    if (q === null) return;
    if (!prefs.name) { const n = await this.app.ui.ask('Display name for the community', { input: true }); if (!n) return; prefs.name = n.trim(); this.app.save(); }
    try {
      await this.api({ a: 'feed', group: this.L.group || 'DARE' }, { name: prefs.name, review: { symbol: t.symbol, side: t.side, R: t.R, pnl: t.pnl, setup: j.setup, mood: j.mood, notes: j.notes, flags: (t.flags || []).map(f => f.label), entry: t.entry, exit: t.exit, question: q } });
      this.app.ui.toast('Shared to your group’s review feed', 'info');
    } catch { this.app.ui.toast('Sharing needs the deployed site with the community backend', 'warn'); }
  }
}
