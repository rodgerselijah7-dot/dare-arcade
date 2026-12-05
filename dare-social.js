/* DARE Social — sharing, challenges and friends for every game in the DARE Arcade.
 *
 *   DARESocial.shareGame()                       share the game this page is (preview card + link)
 *   DARESocial.challengeLive(code)               "Challenge a friend": share a link that drops them straight into live match <code>
 *   DARESocial.score(value, { label, better, good })
 *                                                call once when a run ends. Offers "Beat my score"; when this page was opened from
 *                                                someone's score link, says whether you beat it. better: "high" (default) or "low"
 *   DARESocial.win()                             call when the player wins a match (counts as a good game for the Home Screen tip)
 *   DARESocial.turn                              take-your-turn matches: create(game), sync(body), get(id), mine(), hide(id), friends()
 *   DARESocial.inviteTurn(game, id)              share a take-your-turn match
 *   DARESocial.nudge()                           show the Add to Home Screen tip if it's due (once per 14 days, never in the app)
 *
 * Links have the form /s/<game>/<kind>/<value>?n=<nick> (see /api/share), which gives text messages a rich preview card.
 */
(() => {
  if (window.DARESocial) return;
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const ss = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }, del(k) { try { sessionStorage.removeItem(k); } catch (e) {} } };
  const ONLINE = /^https?:$/.test(location.protocol);
  const ORIGIN = ONLINE ? location.origin : "https://darearcade.vercel.app";
  const GAME = (location.pathname.split("/")[1] || "").toLowerCase();
  const peer = (() => { let p = ls.get("dare-peer"); if (!/^[a-z0-9]{12}$/.test(p || "")) { p = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join(""); ls.set("dare-peer", p); } return p; })();
  const nick = () => { const n = (window.DAREPlay && DAREPlay.nick && DAREPlay.nick()) || ls.get("dare-nick") || ""; return /^player$/i.test(n) ? "" : n; };
  const fmt = n => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NAMES = { chess: "DARE Chess", connect: "DARE Connect", dice: "DARE Dice", spades: "Spades" };
  const gameName = () => (document.querySelector('meta[property="og:title"]') || {}).content?.replace(/\s+—\s+DARE Arcade$/, "") || NAMES[GAME] || document.title.replace(/\s+—.*$/, "");

  /* ---------- styles ---------- */
  const css = `
.dso{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:flex-end;justify-content:center;background:rgba(4,3,6,.55);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;transition:opacity .22s;font:16px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-tap-highlight-color:transparent}
.dso.in{opacity:1}
.dso .sh{width:min(440px,100%);margin:0 10px calc(10px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#1b1712,#0f0d0b);color:#efe6d2;border:1px solid rgba(232,196,106,.3);border-radius:22px;padding:22px 20px 18px;box-shadow:0 -10px 60px rgba(0,0,0,.6);transform:translateY(30px);transition:transform .26s cubic-bezier(.2,.9,.3,1.2)}
.dso.in .sh{transform:none}
.dso h3{margin:0 0 4px;font:600 21px/1.2 inherit;color:#fff7e6;letter-spacing:.01em}
.dso p{margin:0 0 14px;color:#bfb29a;font-size:15px}
.dso .ey{font-size:11px;letter-spacing:.28em;color:#e8c46a;font-weight:700;margin-bottom:8px;text-transform:uppercase}
.dso .row{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}
.dso button,.dst button{font:600 15px/1 inherit;border:0;border-radius:13px;padding:14px 10px;cursor:pointer;color:#efe6d2;background:#2a241c;touch-action:manipulation}
.dso button.go,.dst button.go{background:linear-gradient(180deg,#f2d27e,#c99a3c);color:#1a1206}
.dso button.full{width:100%;margin-top:8px}
.dso button.x{background:none;color:#8f846f;width:100%;margin-top:4px;padding:10px}
.dso input{width:100%;box-sizing:border-box;font:16px inherit;background:#0b0a08;color:#efe6d2;border:1px solid #3a3226;border-radius:11px;padding:11px 12px;margin:0 0 10px}
.dso .lk{font:13px ui-monospace,Menlo,monospace;color:#d9c79a;background:#0b0a08;border:1px dashed #3a3226;border-radius:10px;padding:9px 10px;word-break:break-all;margin:0 0 10px;user-select:all;-webkit-user-select:all}
.dso .steps{margin:4px 0 12px;padding:0;list-style:none;counter-reset:s}
.dso .steps li{counter-increment:s;display:flex;gap:10px;align-items:center;padding:7px 0;color:#d8ccb4;font-size:15px}
.dso .steps li:before{content:counter(s);flex:0 0 24px;height:24px;border-radius:50%;background:#2a241c;color:#e8c46a;font-weight:700;font-size:13px;display:grid;place-items:center}
.dso .steps svg{vertical-align:-4px}
.dst{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translate(-50%,140%);z-index:2147483500;width:min(420px,calc(100% - 20px));display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,#1d1913,#110f0c);color:#efe6d2;border:1px solid rgba(232,196,106,.35);border-radius:18px;padding:12px 12px 12px 16px;box-shadow:0 12px 40px rgba(0,0,0,.55);font:15px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;transition:transform .35s cubic-bezier(.2,.9,.3,1.15)}
.dst.in{transform:translate(-50%,0)}
.dst .t{flex:1;min-width:0}.dst b{display:block;color:#fff7e6;font-size:15px}.dst span{color:#bfb29a;font-size:13px}
.dst button{padding:11px 14px;white-space:nowrap}
.dst .c{background:none;color:#8f846f;padding:8px;font-size:18px}
.dbt{position:fixed;top:calc(62px + env(safe-area-inset-top));left:50%;transform:translate(-50%,-160%);z-index:2147483400;display:flex;align-items:center;gap:9px;background:rgba(18,15,11,.92);color:#efe6d2;border:1px solid rgba(232,196,106,.45);border-radius:999px;padding:8px 10px 8px 14px;font:600 14px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5);transition:transform .4s cubic-bezier(.2,.9,.3,1.15),opacity .3s;pointer-events:auto;max-width:calc(100% - 20px)}
.dbt.in{transform:translate(-50%,0)}
.dbt i{width:9px;height:9px;border-radius:50%;background:#e8c46a;box-shadow:0 0 10px #e8c46a;flex:0 0 auto}
.dbt em{font-style:normal;color:#e8c46a}
.dbt button{background:none;border:0;color:#8f846f;font-size:16px;padding:0 4px;cursor:pointer}
.dbt.min{opacity:.82}`;
  const st = document.createElement("style"); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  /* ---------- share sheet ---------- */
  function sheet(html, onMount) {
    const o = document.createElement("div"); o.className = "dso"; o.setAttribute("role", "dialog");
    o.innerHTML = `<div class="sh">${html}</div>`;
    const close = () => { o.classList.remove("in"); setTimeout(() => o.remove(), 240); document.removeEventListener("keydown", key); };
    const key = e => { if (e.key === "Escape") close(); };
    o.addEventListener("click", e => { if (e.target === o || e.target.closest("[data-x]")) close(); });
    ["pointerdown", "touchstart", "keydown", "mousedown"].forEach(t => o.addEventListener(t, e => e.stopPropagation()));
    document.addEventListener("keydown", key);
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add("in"));
    if (onMount) onMount(o, close);
    return close;
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    try { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } catch (e) { return false; }
  }
  // Opens the phone's share sheet (Messages, WhatsApp, Instagram…); on computers, a sheet with Copy, Text and WhatsApp.
  async function share({ title, text, url }) {
    const msg = text ? `${text} ${url}` : url;
    if (navigator.share && (navigator.maxTouchPoints > 0 || /Android|iP(hone|ad|od)/.test(navigator.userAgent))) {
      try { await navigator.share({ title, text, url }); return "shared"; } catch (e) { if (e && e.name === "AbortError") return "cancelled"; }
    }
    return new Promise(res => sheet(`<div class="ey">Share</div><h3>${esc(title || "Send this link")}</h3><p>${esc(text || "")}</p><div class="lk">${esc(url)}</div>
      <div class="row"><button class="go" data-a="copy">Copy link</button><button data-a="sms">Text</button><button data-a="wa">WhatsApp</button></div><button class="x" data-x>Done</button>`,
      (o, close) => o.addEventListener("click", async e => {
        const a = e.target.closest("[data-a]"); if (!a) return;
        if (a.dataset.a === "copy") { const ok = await copy(msg); a.textContent = ok ? "Copied" : "Hold to copy"; setTimeout(() => (a.textContent = "Copy link"), 1800); res("copied"); }
        if (a.dataset.a === "sms") { location.href = "sms:?&body=" + encodeURIComponent(msg); res("sms"); }
        if (a.dataset.a === "wa") { window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener"); res("wa"); }
      })));
  }
  const link = (game, kind, value, q) => {
    const p = new URLSearchParams(); const n = nick(); if (n) p.set("n", n);
    for (const k in q || {}) if (q[k] != null && q[k] !== "") p.set(k, q[k]);
    const qs = p.toString();
    return `${ORIGIN}/s/${game}${kind ? `/${kind}/${encodeURIComponent(value)}` : ""}${qs ? "?" + qs : ""}`;
  };

  const shareGame = (game = GAME) => share({ title: gameName(), text: `Play ${gameName()} with me in the DARE Arcade.`, url: link(game) });
  const challengeLive = (code, game = GAME) => share({ title: `Play ${gameName()} with me`, text: `I'm in a ${gameName()} match. Tap to join me:`, url: link(game, "j", String(code).toUpperCase()) });
  // k = how many moves the match has: a new link per move, so the chat shows a fresh picture of the board each time
  const inviteTurn = (game, id, k, text) => share({ title: `${NAMES[game] || gameName()} match`, text: text || `Your move in ${NAMES[game] || gameName()}. Play whenever you're ready:`, url: link(game, "m", id, { k: k || 0 }) });
  // After your move: offer to text it, so each move lands in the chat like a game bubble
  let sentOnce = false;
  function offerSend(meta) {
    if (!meta || document.querySelector(".dso")) return;
    const g = NAMES[meta.game] || gameName(), others = meta.players.filter(p => p.peer !== peer), who = others.map(p => p.nick).join(" & ");
    let head, sub, msg;
    if (meta.over) { const won = meta.winner === peer || (meta.winTeam && meta.winTeam.includes(peer)); head = won ? "You won!" : meta.winner === "draw" ? "It's a draw" : "Game over"; sub = `Let ${who || "them"} know.`; msg = won ? `GG. I won our ${g} match. Rematch?` : `Our ${g} match is over. Rematch?`; }
    else if (!others.length) { if (sentOnce) return; head = "Your move is in"; sub = "Text the link so a friend can play."; msg = `I made my move in ${g}. Your turn:`; }
    else { head = "Your move is in"; sub = `Text ${who} so they know it's their turn.`; msg = `I made my move in ${g}. Your turn:`; }
    sentOnce = true;
    toast(`<div class="t"><b>${esc(head)}</b><span>${esc(sub)}</span></div><button class="go">Text it</button>`, 15000,
      (t, hide) => t.querySelector(".go").onclick = () => { hide(); inviteTurn(meta.game, meta.id, meta.moves, msg); });
  }

  // Puts a "Challenge a friend" button next to a game's "Copy code" button: same look, shown and hidden with it.
  function attach(btn, getCode, opts) {
    if (!btn || btn.dataset.dsAttached) return null;
    btn.dataset.dsAttached = "1"; opts = opts || {};
    const b = document.createElement("button"); b.type = "button"; b.className = btn.className + " ds-chal"; b.id = (btn.id || "ds") + "Chal";
    b.textContent = opts.label || "Challenge a friend";
    b.style.cssText = "background:linear-gradient(180deg,#f2d27e,#c99a3c);color:#1a1206;border-color:transparent;" + (opts.style || "");
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); const c = String(getCode() || "").trim().toUpperCase(); if (/^[A-HJ-NP-Z2-9]{4}$/.test(c)) challengeLive(c, opts.game || GAME); };
    btn.insertAdjacentElement(opts.before ? "beforebegin" : "afterend", b);
    if (opts.gap !== false) b.style.marginLeft = b.style.marginLeft || "8px";
    const syncHidden = () => { b.hidden = btn.hidden || btn.style.display === "none"; };
    new MutationObserver(syncHidden).observe(btn, { attributes: true, attributeFilter: ["hidden", "style", "class"] }); syncHidden();
    return b;
  }

  // For games that draw the room code with templates: adds a "Challenge a friend" button under every element matching
  // `selector` whose code (its text, or getCode(el)) is a valid room code, and keeps it current as the page re-renders.
  function watch(selector, getCode, opts) {
    opts = opts || {};
    const VALID = /^[A-HJ-NP-Z2-9]{4}$/;
    const read = el => String((getCode ? getCode(el) : el.textContent) || "").trim().toUpperCase().replace(/^ROOM CODE\s+/, "");
    let q = 0;
    const pass = () => {
      q = 0;
      document.querySelectorAll(selector).forEach(el => {
        const code = read(el);
        let b = el.nextElementSibling && el.nextElementSibling.classList.contains("ds-chal") ? el.nextElementSibling : null;
        if (!b) {
          b = document.createElement("button"); b.type = "button"; b.className = "ds-chal";
          b.textContent = opts.label || "Challenge a friend";
          b.style.cssText = "display:block;margin:10px auto 4px;font:600 15px/1 system-ui,-apple-system,sans-serif;border:0;border-radius:12px;padding:12px 18px;cursor:pointer;background:linear-gradient(180deg,#f2d27e,#c99a3c);color:#1a1206;touch-action:manipulation;" + (opts.style || "");
          b.onclick = e => { e.preventDefault(); e.stopPropagation(); const c = read(el); if (VALID.test(c)) challengeLive(c, opts.game || GAME); };
          ["pointerdown", "touchstart", "mousedown"].forEach(k => b.addEventListener(k, e => e.stopPropagation()));
          el.insertAdjacentElement("afterend", b);
        }
        const hide = !VALID.test(code) || (opts.when && !opts.when(el));
        if (b.hidden !== hide) b.hidden = hide;
      });
    };
    const kick = () => { if (!q) q = requestAnimationFrame(pass); };
    const start = () => { new MutationObserver(kick).observe(document.body, { childList: true, subtree: true, characterData: true }); kick(); };
    document.body ? start() : document.addEventListener("DOMContentLoaded", start);
  }

  /* ---------- toast ---------- */
  let toastEl = null, toastTimer = 0;
  function toast(html, ms, onMount) {
    if (toastEl) toastEl.remove();
    const t = document.createElement("div"); t.className = "dst"; t.innerHTML = html + `<button class="c" aria-label="Close">✕</button>`;
    ["pointerdown", "touchstart", "mousedown"].forEach(k => t.addEventListener(k, e => e.stopPropagation()));
    t.querySelector(".c").onclick = () => hide();
    const hide = () => { t.classList.remove("in"); setTimeout(() => t.remove(), 400); if (toastEl === t) toastEl = null; };
    document.body.appendChild(t); toastEl = t; requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("in")));
    clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(hide, ms);
    if (onMount) onMount(t, hide);
    return hide;
  }

  /* ---------- Beat my score ---------- */
  const q = new URLSearchParams(location.search);
  let target = null;
  if (q.has("beat") && /^-?\d{1,9}(\.\d{1,2})?$/.test(q.get("beat"))) {
    target = { v: +q.get("beat"), from: (q.get("from") || "").slice(0, 14), lbl: (q.get("lbl") || "").slice(0, 16) };
    ss.set("dare-beat-" + GAME, JSON.stringify(target));
    try { const u = new URL(location.href); ["beat", "from", "lbl"].forEach(k => u.searchParams.delete(k)); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {}
  } else { try { target = JSON.parse(ss.get("dare-beat-" + GAME) || "null"); } catch (e) {} }
  const show = (v, lbl) => lbl === "time" ? fmt(v) + "s" : fmt(v) + (lbl ? " " + lbl : "");
  let banner = null;
  function paintBanner() {
    if (!target || banner) return;
    banner = document.createElement("div"); banner.className = "dbt";
    banner.innerHTML = `<i></i><span>Beat ${esc(target.from || "your friend")}'s <em>${esc(show(target.v, target.lbl))}</em></span><button aria-label="Dismiss">✕</button>`;
    ["pointerdown", "touchstart", "mousedown"].forEach(k => banner.addEventListener(k, e => e.stopPropagation()));
    banner.querySelector("button").onclick = () => { ss.del("dare-beat-" + GAME); target = null; banner.classList.remove("in"); setTimeout(() => banner && banner.remove(), 400); };
    document.body.appendChild(banner); setTimeout(() => banner && banner.classList.add("in"), 900);
    setTimeout(() => banner && banner.classList.add("min"), 9000);
  }
  if (target) (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", paintBanner) : paintBanner());

  let lastScoreAt = 0;
  function score(value, opts) {
    opts = opts || {};
    const v = +value; if (!isFinite(v) || Date.now() - lastScoreAt < 1500) return; lastScoreAt = Date.now();
    const lower = opts.better === "low", lbl = opts.label || "";
    if (!lower && v <= 0) return;
    const key = "dare-soc-best-" + GAME, prev = ls.get(key), pb = prev == null || (lower ? v < +prev : v > +prev);
    if (pb) ls.set(key, String(v));
    const send = () => share({ title: `Beat my ${gameName()} score`, text: `I got ${show(v, lbl)} in ${gameName()}. Think you can beat it?`, url: link(GAME, "b", v, { l: lbl }) });
    if (target) {
      const won = lower ? v < target.v : v > target.v, tie = v === target.v;
      const who = esc(target.from || "your friend");
      toast(`<div class="t"><b>${won ? `You beat ${who}!` : tie ? `Tied with ${who}` : `${esc(show(Math.abs(target.v - v), lbl))} short of ${who}`}</b><span>${won ? `${esc(show(v, lbl))} vs ${esc(show(target.v, lbl))}. Send it back.` : "Run it back, or send them your score."}</span></div><button class="go">${won ? "Send it back" : "Send score"}</button>`, 14000,
        (t, hide) => t.querySelector(".go").onclick = () => { hide(); send(); });
      if (won) { ss.del("dare-beat-" + GAME); target = null; if (banner) { banner.remove(); banner = null; } }
    } else {
      toast(`<div class="t"><b>${pb && prev != null ? "New best: " : ""}${esc(show(v, lbl))}</b><span>Dare a friend to beat it.</span></div><button class="go">Beat my score</button>`, 9000,
        (t, hide) => t.querySelector(".go").onclick = () => { hide(); send(); });
    }
    if (opts.good || pb) good();
  }

  /* ---------- Add to Home Screen ---------- */
  let installEvt = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; dispatchEvent(new Event("dare-installable")); });
  addEventListener("appinstalled", () => { installEvt = null; dispatchEvent(new Event("dare-installable")); });
  const canInstall = () => !!installEvt;
  async function install() { if (!installEvt) return false; try { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; dispatchEvent(new Event("dare-installable")); return r && r.outcome === "accepted"; } catch (e) { return false; } }
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const mobile = () => isIOS() || /Android/.test(navigator.userAgent);
  let goods = 0;
  function good() { goods++; if (goods === 1) setTimeout(() => nudge(), 10500); }
  function win() { good(); }
  function nudge(force) {
    if (!ONLINE || standalone() || (!mobile() && !installEvt && !force)) return false;
    const last = +ls.get("dare-a2hs") || 0;
    if (!force && Date.now() - last < 14 * 864e5) return false;
    if (document.querySelector(".dso")) return false;
    ls.set("dare-a2hs", String(Date.now()));
    const shareIco = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e8c46a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`;
    const body = installEvt ? `<button class="go full" data-a="install">Add to Home Screen</button>`
      : isIOS() ? `<ol class="steps"><li><span>Tap ${shareIco} <b>Share</b> in Safari's toolbar</span></li><li><span>Choose <b>Add to Home Screen</b></span></li><li><span>Tap <b>Add</b></span></li></ol>`
      : `<ol class="steps"><li><span>Open your browser's <b>⋮</b> menu</span></li><li><span>Choose <b>Add to Home screen</b> or <b>Install app</b></span></li></ol>`;
    sheet(`<div class="ey">Nice game</div><h3>Keep the arcade on your Home Screen</h3><p>One tap to play, full screen, and turn alerts on so you know when it's your move.</p>${body}<button class="x" data-x>Not now</button>`,
      (o, close) => { const b = o.querySelector('[data-a="install"]'); if (b) b.onclick = async () => { await install(); close(); }; });
    return true;
  }

  /* ---------- take-your-turn matches & friends (/api/turn) ---------- */
  async function api(body, method) {
    const r = await fetch("/api/turn" + (method === "GET" ? body : ""), method === "GET" ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const err = new Error(j.error || "Couldn't reach the match server."); err.status = r.status; err.data = j; throw err; }
    return j;
  }
  const turn = {
    create: (game, invite) => api({ op: "create", game, peer, nick: nick(), invite: invite || undefined }),
    sync: b => api(Object.assign({ op: "sync", peer, nick: nick() }, b)),
    hide: id => api({ op: "hide", id, peer }),
    get: id => api("?id=" + encodeURIComponent(id), "GET"),
    mine: () => api("?peer=" + peer, "GET"),
    friends: () => api("?friends=" + peer, "GET"),
    // "Your turn" alerts for take-your-turn matches use the arcade's match alerts with the "turns" topic.
    async alerts() { if (window.DAREPlay && DAREPlay.alerts) return DAREPlay.alerts.enable(["turns"]); throw new Error("Alerts aren't available on this page."); }
  };

  // A take-your-turn match that speaks the live-room protocol, so a game's room code can use it in place of /api/room:
  //   const tm = DARESocial.turnRoom(id, () => ({ turn:"me"|"opp"|peer|"", over, winner:"me"|"opp"|"draw"|peer, winTeam:[peers], key }))
  //   await tm.post({ presence })  ->  { now, peers:[{ peer, presence }], meta }
  // `key` is anything that changes when a move is made (the move list); a change marks the sync as a move, which alerts the next player.
  function turnRoom(id, status) {
    const tm = { id, meta: null, lastKey: null, lastTurn: null, lastOver: false,
      opp() { const o = this.meta && this.meta.players.find(p => p.peer !== peer); return o ? o.peer : ""; },
      myTurnSeen: false,
      async post(body) {
        if (body && body.leave) return { now: Date.now(), peers: [] };
        const s = status() || {}, map = v => v === "me" ? peer : v === "opp" ? this.opp() : (v || "");
        const key = s.key == null ? "" : String(s.key);
        const req = { id, presence: (body && body.presence) || {} };
        if (key !== "" && this.lastKey !== null && key !== this.lastKey) req.moved = true;   // key "" = the game isn't set up yet
        const t = map(s.turn); if (t !== this.lastTurn || req.moved) req.turn = t;
        if (s.over && !this.lastOver) { req.over = true; req.winner = s.winner === "draw" ? "draw" : map(s.winner); if (s.winTeam) req.winTeam = s.winTeam.map(map); }
        let d;
        try { d = await turn.sync(req); }
        catch (e) { if (e.status === 409 && e.data && e.data.peers) { this.meta = e.data.meta; e.full = true; } throw e; }
        this.meta = d.meta; if (key !== "") this.lastKey = key; this.lastTurn = t;
        // the turn just passed from you to someone else (or you finished the game): offer to text it
        if (t === peer) this.myTurnSeen = true;
        else if (this.myTurnSeen && (req.over || (req.moved && (t || this.meta.players.length < 2)))) { this.myTurnSeen = false; setTimeout(() => offerSend(this.meta), 900); }
        if (req.over) this.lastOver = true;
        if (this.meta && this.meta.over) this.lastOver = true;
        return d;
      }
    };
    return tm;
  }
  const turnParam = () => { const m = /[?&]turn=([A-HJ-NP-Z2-9]{6})\b/i.exec(location.search); return m ? m[1].toUpperCase() : ""; };
  // ?newturn=1[&vs=<friend>] from the lobby: start a take-your-turn match as soon as the game loads
  const newTurnParam = () => { const q = new URLSearchParams(location.search); if (!q.has("newturn")) return null; const vs = q.get("vs") || ""; return { vs: /^[a-z0-9]{8,24}$/.test(vs) ? vs : "" }; };
  const clearNewTurn = () => { try { const u = new URL(location.href); u.searchParams.delete("newturn"); u.searchParams.delete("vs"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {} };
  const clearTurnParam = () => { try { const u = new URL(location.href); u.searchParams.delete("turn"); history.replaceState(history.state, "", u.pathname + u.search + u.hash); } catch (e) {} };

  window.DARESocial = { canInstall, install, standalone, isIOS, turnRoom, turnParam, clearTurnParam, newTurnParam, clearNewTurn, peer, nick, link, share, shareGame, challengeLive, attach, watch, inviteTurn, score, win, good, nudge, turn, toast, sheet, game: GAME, ORIGIN };
})();
