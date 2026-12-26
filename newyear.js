/* DARE Arcade — New Year's enter page.
   Midnight over the city: fireworks bloom over the skyline and mirror in the river, champagne bubbles rise,
   gold and silver confetti drifts down, and the sky glitters. On New Year's Day (html.ny-day) the show is a full finale.
   Hooks: window.DARETG.burst(el) for the Enter tap (same as the other seasonal scenes), sound on #hwSound. */
(function () {
  const gate = document.getElementById("gate"), host = gate && gate.querySelector(".tg");
  if (!host) return;
  const cv = document.createElement("canvas");
  cv.className = "tg-cv"; cv.setAttribute("aria-hidden", "true");
  host.appendChild(cv);
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINALE = document.documentElement.classList.contains("ny-day");
  // firework palettes: champagne gold, silver, DARE red, rose gold, ice blue
  const PAL = [[255, 214, 120], [255, 244, 214], [255, 70, 70], [255, 160, 130], [150, 210, 255], [255, 196, 70]];

  let W = 0, H = 0, D = 1, QMAX = 2, pendingQ = 0, L = {};
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let sd = 2027;
  const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);

  /* ---------- per-size layers ---------- */
  function build(keep) {
    W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight;
    D = Math.min(QMAX, window.devicePixelRatio || 1);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    sd = 2027;
    const wide = W > 700, yH = Math.round(H * (wide ? .76 : .79));
    L = { yH, wide };

    // sky: deep midnight blue easing to violet at the horizon, with stars
    const bg = mk(W * D, H * D), b = bg.getContext("2d"); b.scale(D, D);
    const g = b.createLinearGradient(0, 0, 0, yH);
    g.addColorStop(0, "#02030c"); g.addColorStop(.45, "#070a22"); g.addColorStop(.8, "#1a1238"); g.addColorStop(1, "#3a1f45");
    b.fillStyle = g; b.fillRect(0, 0, W, yH);
    const glow = b.createRadialGradient(W * .5, yH, 10, W * .5, yH, Math.max(W, H) * .6);
    glow.addColorStop(0, "rgba(255,170,110,.22)"); glow.addColorStop(.4, "rgba(170,90,140,.08)"); glow.addColorStop(1, "rgba(0,0,0,0)");
    b.fillStyle = glow; b.fillRect(0, 0, W, yH);
    for (let i = 0, n = Math.round(W * yH / 2600); i < n; i++) {
      const y = rnd() * yH * .8, s = rnd() < .08 ? 1.6 : rnd() < .3 ? 1.1 : .7;
      b.globalAlpha = (.2 + rnd() * .6) * (1 - y / yH * .7); b.fillStyle = rnd() < .15 ? "#ffe7c4" : "#ffffff";
      b.beginPath(); b.arc(rnd() * W, y, s / 2, 0, 6.3); b.fill();
    }
    b.globalAlpha = 1;
    L.bg = bg;
    L.stars = [];
    for (let i = 0, n = wide ? 26 : 14; i < n; i++) L.stars.push({ x: rnd() * W, y: rnd() * yH * .55, p: rnd() * 6.3, f: .6 + rnd() * 1.6, s: .8 + rnd() * 1.2 });

    // skyline: two depths of towers, a few landmark spires, lit windows
    const sk = mk(W * D, H * D), s = sk.getContext("2d"); s.scale(D, D);
    const rows = [{ h: .3, c: "#0d0b1c", win: .08, wa: .35 }, { h: .19, c: "#05040c", win: .16, wa: .8 }];
    L.wins = [];
    rows.forEach((r, ri) => {
      let x = -10;
      while (x < W + 10) {
        const bw = (wide ? 30 : 20) + rnd() * (wide ? 64 : 40);
        let bh = yH * r.h * (.35 + rnd() * .75);
        if (ri === 0 && rnd() < .08) bh *= 1.6;   // the odd tall tower
        const top = yH - bh;
        s.fillStyle = r.c; s.fillRect(x, top, bw, bh + 2);
        if (rnd() < .25) { // stepped crown and antenna
          s.fillRect(x + bw * .2, top - bh * .06, bw * .6, bh * .06);
          s.fillRect(x + bw * .38, top - bh * .13, bw * .24, bh * .07);
          if (rnd() < .6) { s.fillRect(x + bw * .49, top - bh * .3, 1.5, bh * .17); L.wins.push({ x: x + bw * .49 - 1, y: top - bh * .3 - 2, w: 3, h: 3, p: rnd() * 6.3, f: 1.5 + rnd(), red: true }); }
        }
        if (ri === 1) { s.fillStyle = "rgba(255,206,120,.28)"; s.fillRect(x, top, bw, 1); }
        const cw = 2 + ri * 1.5, ch = 3 + ri * 1.5, gx = 5 + ri * 2, gy = 7 + ri * 2;
        for (let wy = top + 6; wy < yH - 5; wy += gy) for (let wx = x + 4; wx < x + bw - cw - 2; wx += gx) {
          if (rnd() > r.win) continue;
          s.fillStyle = `rgba(255,${200 + rnd() * 40 | 0},${120 + rnd() * 70 | 0},${r.wa * (.45 + rnd() * .55)})`;
          s.fillRect(wx, wy, cw, ch);
          if (ri === 1 && rnd() < .05) L.wins.push({ x: wx, y: wy, w: cw, h: ch, p: rnd() * 6.3, f: .3 + rnd() * .8 });
        }
        x += bw + (rnd() < .3 ? rnd() * 8 : 0);
      }
    });
    L.sky = sk;

    // the river: dark water under the skyline (the live sky is mirrored into it each frame)
    const wt = mk(W * D, H * D), w = wt.getContext("2d"); w.scale(D, D);
    const wg = w.createLinearGradient(0, yH, 0, H); wg.addColorStop(0, "rgba(8,6,22,.55)"); wg.addColorStop(.35, "rgba(3,3,12,.82)"); wg.addColorStop(1, "rgba(0,0,4,.97)");
    w.fillStyle = wg; w.fillRect(0, yH, W, H - yH);
    // ripples
    for (let i = 0; i < 70; i++) { const y = yH + Math.pow(rnd(), 1.6) * (H - yH), len = 20 + rnd() * (wide ? 140 : 80);
      w.fillStyle = `rgba(255,220,170,${.03 + rnd() * .06})`; w.fillRect(rnd() * W - len / 2, y, len, 1); }
    const hl = w.createLinearGradient(0, 0, W, 0); hl.addColorStop(0, "rgba(255,200,140,0)"); hl.addColorStop(.5, "rgba(255,200,140,.4)"); hl.addColorStop(1, "rgba(255,200,140,0)");
    w.fillStyle = hl; w.fillRect(0, yH, W, 1);
    L.water = wt;

    // soft glow sprite
    const gs = mk(64, 64), gg = gs.getContext("2d"), rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(.25, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64); L.glow = gs;
    // tinted glow sprites per palette colour (cheap to draw thousands of times)
    L.tint = PAL.map(([r, g2, b2]) => { const c = mk(32, 32), x = c.getContext("2d"), q = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(.18, `rgba(${r},${g2},${b2},.95)`); q.addColorStop(.5, `rgba(${r},${g2},${b2},.28)`); q.addColorStop(1, `rgba(${r},${g2},${b2},0)`);
      x.fillStyle = q; x.fillRect(0, 0, 32, 32); return c; });
    // a champagne bubble
    const bb = mk(32, 32), bx = bb.getContext("2d");
    bx.strokeStyle = "rgba(255,236,190,.7)"; bx.lineWidth = 1.4; bx.beginPath(); bx.arc(16, 16, 13, 0, 6.3); bx.stroke();
    bx.fillStyle = "rgba(255,236,190,.12)"; bx.fill(); bx.fillStyle = "rgba(255,255,255,.85)"; bx.beginPath(); bx.arc(11, 11, 3, 0, 6.3); bx.fill();
    L.bubble = bb;

    // vignette + a little shade behind the title so it always reads
    const vg = mk(W * D, H * D), v = vg.getContext("2d"); v.scale(D, D);
    const vr = v.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .32, W / 2, H * .5, Math.hypot(W, H) * .62);
    vr.addColorStop(0, "rgba(0,0,0,0)"); vr.addColorStop(1, "rgba(0,0,6,.72)"); v.fillStyle = vr; v.fillRect(0, 0, W, H);
    const tx = v.createLinearGradient(0, H * .2, 0, H * .64); tx.addColorStop(0, "rgba(0,0,8,0)"); tx.addColorStop(.5, "rgba(0,0,8,.34)"); tx.addColorStop(1, "rgba(0,0,8,0)");
    v.fillStyle = tx; v.fillRect(0, 0, W, H);
    L.vig = vg;

    if (keep && conf.length) return;
    conf = []; bubbles = [];
    const nC = Math.min(110, Math.round(W * H / 11000));
    for (let i = 0; i < nC; i++) conf.push(newConf(true));
    for (let i = 0, nb = wide ? 36 : 22; i < nb; i++) bubbles.push(newBubble(true));
  }

  /* ---------- fireworks ---------- */
  let rockets = [], sparks = [], conf = [], bubbles = [], burstBits = [];
  const MAXSP = () => (L.wide ? 1600 : 900);
  function launch(x, targetY, kind) {
    const tx = x == null ? W * (.08 + Math.random() * .84) : x;
    const ty = targetY == null ? L.yH * (.12 + Math.random() * .38) : targetY;
    const T = .9 + Math.random() * .5;
    rockets.push({ x: tx + (Math.random() - .5) * 40, y: L.yH + 4, tx, ty, t: 0, T, c: Math.floor(Math.random() * PAL.length), kind: kind || pickKind(), trail: [] });
  }
  function pickKind() { const r = Math.random(); return r < .38 ? "peony" : r < .58 ? "willow" : r < .74 ? "ring" : r < .88 ? "crackle" : "palm"; }
  function explode(r) {
    if (sparks.length > MAXSP()) return;
    const scale = L.wide ? 1 : .72, c = r.c, c2 = Math.random() < .35 ? Math.floor(Math.random() * PAL.length) : c;
    const n = r.kind === "ring" ? 64 : r.kind === "palm" ? 26 : r.kind === "willow" ? 90 : 110;
    const base = (r.kind === "willow" ? 150 : r.kind === "palm" ? 240 : 210) * scale * (.8 + Math.random() * .45);
    const tilt = Math.random() * 6.3, squash = .55 + Math.random() * .4;
    for (let i = 0; i < n; i++) {
      let a = i / n * 6.3 + Math.random() * .06, v = base * (r.kind === "ring" ? 1 : .35 + Math.random() * .7);
      let vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      if (r.kind === "ring") { const rx = vx, ry = vy * squash; vx = rx * Math.cos(tilt) - ry * Math.sin(tilt); vy = rx * Math.sin(tilt) + ry * Math.cos(tilt); }
      sparks.push({ x: r.x, y: r.y, vx, vy, life: 0, max: (r.kind === "willow" ? 2.6 : r.kind === "palm" ? 1.9 : 1.45) * (.75 + Math.random() * .5),
        c: i % 3 === 0 ? c2 : c, drag: r.kind === "willow" ? 1.7 : 1.15, g: r.kind === "willow" ? 70 : 95, s: (r.kind === "palm" ? 3.4 : 2.4) * scale + Math.random(),
        crackle: r.kind === "crackle", tw: Math.random() * 6.3, trail: r.kind === "palm" || r.kind === "willow" });
    }
    flash = Math.min(1, flash + .55);
    flashC = PAL[c];
    if (SND.on) SND.boom(r.x / W, r.kind === "crackle");
  }

  function newConf(anywhere) {
    const gold = Math.random() < .55, silver = !gold && Math.random() < .7;
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -20 - Math.random() * 60, vy: 22 + Math.random() * 34, vx: (Math.random() - .5) * 12,
      sw: Math.random() * 6.3, swf: .6 + Math.random() * 1.4, rot: Math.random() * 6.3, spin: (Math.random() - .5) * 4, flip: Math.random() * 6.3, ff: 2 + Math.random() * 5,
      w: 4 + Math.random() * 5, h: 2.5 + Math.random() * 3.5, ribbon: Math.random() < .14,
      c: gold ? ["#ffe48a", "#9a6410"] : silver ? ["#ffffff", "#8a8f9c"] : ["#ff6a6a", "#7a0a14"] };
  }
  function drawConf(c, k = 1) {
    const fl = Math.cos(c.flip), lit = (fl + 1) / 2;
    ctx.save(); ctx.translate(c.x + Math.sin(c.sw) * 4, c.y); ctx.rotate(c.rot); ctx.scale(1, Math.max(.08, Math.abs(fl)));
    ctx.globalAlpha = k; ctx.fillStyle = lit > .5 ? c.c[0] : c.c[1];
    if (c.ribbon) ctx.fillRect(-c.w * 1.7, -.9, c.w * 3.4, 1.8);
    else { ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); if (lit > .82) { ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * .35); } }
    ctx.restore();
  }
  function newBubble(anywhere) {
    return { x: Math.random() * W, y: anywhere ? L.yH + Math.random() * (H - L.yH) + Math.random() * H * .3 : H + 10 + Math.random() * 40,
      r: 1.5 + Math.random() * (L.wide ? 5 : 3.5), vy: 18 + Math.random() * 36, w: Math.random() * 6.3, wf: 1 + Math.random() * 2, a: .25 + Math.random() * .45 };
  }

  /* ---------- frame ---------- */
  let still = false, last = 0, raf = 0, born = 0, perf = [], perfOn = true, shown = false, nextLaunch = .5, flash = 0, flashC = PAL[0], volley = 0;
  function frame(now) {
    if (!gate.isConnected) { cancelAnimationFrame(raf); return; }   // the enter page is gone: stop drawing
    if (pendingQ) { QMAX = pendingQ; pendingQ = 0; build(true); }
    if (!born) born = now;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const t = now / 1000, intro = Math.min(1, (now - born) / 1400);
    const { yH } = L;
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    const px = parseFloat(gate.style.getPropertyValue("--px")) || 0, py = parseFloat(gate.style.getPropertyValue("--py")) || 0;
    ctx.drawImage(L.bg, 0, 0, W, H);

    // the sky lights up a little with each burst
    flash = Math.max(0, flash - dt * 1.6);
    if (flash > .01) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = flash * .16; ctx.fillStyle = `rgb(${flashC[0]},${flashC[1]},${flashC[2]})`; ctx.fillRect(0, 0, W, yH); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }

    // twinkling stars
    for (const s of L.stars) { const a = .35 + .65 * Math.max(0, Math.sin(t * s.f + s.p)); ctx.globalAlpha = a * intro; ctx.fillStyle = "#fff";
      ctx.fillRect(s.x - s.s * 2, s.y - .3, s.s * 4, .6); ctx.fillRect(s.x - .3, s.y - s.s * 2, .6, s.s * 4); }
    ctx.globalAlpha = 1;

    // launches
    if (!reduce && t > nextLaunch && intro > .3) {
      const gap = FINALE ? .35 + Math.random() * .7 : .7 + Math.random() * 1.5;
      nextLaunch = t + gap;
      launch();
      if (Math.random() < (FINALE ? .45 : .2)) setTimeout(() => gate.isConnected && launch(), 120 + Math.random() * 260);
      if (++volley % (FINALE ? 9 : 14) === 0) for (let i = 0; i < (FINALE ? 6 : 4); i++) setTimeout(() => gate.isConnected && launch(W * (.15 + i * .7 / 5), null, i % 2 ? "ring" : "peony"), i * 140);
    }
    if (reduce && !sparks.length && !rockets.length && !still) {   // reduced motion: one still bloom
      still = true; for (let i = 0; i < 3; i++) { const r = { x: W * (.2 + i * .3), y: yH * (.22 + (i % 2) * .12), c: i, kind: "peony" }; explode(r); }
      for (const sp of sparks) { sp.life = sp.max * .35; sp.x += sp.vx * .35; sp.y += sp.vy * .35; }
    }

    ctx.globalCompositeOperation = "lighter";
    // rockets rising, with a fizzing trail
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.t += dt; const k = Math.min(1, r.t / r.T), e = 1 - Math.pow(1 - k, 2.2);
      const y0 = yH + 4, x = r.x + (r.tx - r.x) * e, y = y0 + (r.ty - y0) * e;
      r.trail.push([x, y]); if (r.trail.length > 10) r.trail.shift();
      for (let j = 0; j < r.trail.length; j++) { const [tx, ty] = r.trail[j], a = j / r.trail.length; ctx.globalAlpha = a * .7; ctx.drawImage(L.tint[5], tx - 3, ty - 3, 6, 6); }
      ctx.globalAlpha = 1; ctx.drawImage(L.glow, x - 4, y - 4, 8, 8);
      if (k >= 1) { rockets.splice(i, 1); explode({ x, y, c: r.c, kind: r.kind }); }
    }
    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; if (!reduce) p.life += dt;
      if (p.life > p.max) { sparks.splice(i, 1); continue; }
      if (!reduce) { const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      const k = 1 - p.life / p.max;
      let a = Math.min(1, k * 1.6);
      if (p.crackle && k < .55) a *= Math.sin(t * 40 + p.tw) > 0 ? 1 : .1;
      else if (k < .3) a *= .6 + .4 * Math.sin(t * 22 + p.tw);
      const sz = p.s * (.85 + k * 1.25);
      if (p.trail) { ctx.globalAlpha = a * .35; ctx.drawImage(L.tint[p.c], p.x - p.vx * .05 - sz / 2, p.y - p.vy * .05 - sz / 2, sz, sz); }
      ctx.globalAlpha = a; ctx.drawImage(L.tint[p.c], p.x - sz, p.y - sz, sz * 2, sz * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";

    // skyline, with windows and red beacons blinking
    ctx.drawImage(L.sky, -px * 4, -py * 2, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (const w of L.wins) { const a = .5 + .5 * Math.sin(t * w.f + w.p); ctx.fillStyle = w.red ? `rgba(255,60,60,${a > .7 ? .95 : .15})` : `rgba(255,210,140,${a * .6})`; ctx.fillRect(w.x - px * 4, w.y - py * 2, w.w, w.h); }
    ctx.globalCompositeOperation = "source-over";

    // the river mirrors the sky (fireworks included), then darkens with depth
    ctx.save(); ctx.globalAlpha = .34; ctx.setTransform(D, 0, 0, -D, 0, yH * 2 * D);
    ctx.drawImage(cv, 0, Math.max(0, (yH * 2 - H)) * D, W * D, (yH - Math.max(0, yH * 2 - H)) * D, 0, Math.max(0, yH * 2 - H), W, yH - Math.max(0, yH * 2 - H));
    ctx.restore(); ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.drawImage(L.water, 0, 0, W, H);

    // champagne bubbles rising
    for (const bl of bubbles) {
      if (!reduce) { bl.y -= bl.vy * dt; bl.w += bl.wf * dt; if (bl.y < -10) Object.assign(bl, newBubble(false)); }
      ctx.globalAlpha = bl.a * intro * Math.min(1, (H - bl.y) / (H * .25) + .2);
      ctx.drawImage(L.bubble, bl.x + Math.sin(bl.w) * 6 - bl.r, bl.y - bl.r, bl.r * 2, bl.r * 2);
    }
    ctx.globalAlpha = 1;
    // confetti
    for (const c of conf) {
      if (!reduce) { c.y += c.vy * dt; c.x += c.vx * dt; c.sw += c.swf * dt; c.rot += c.spin * dt; c.flip += c.ff * dt; if (c.y > H + 20) Object.assign(c, newConf(false)); }
      drawConf(c, Math.min(1, intro * 1.4) * .9);
    }
    // the Enter burst
    for (let i = burstBits.length - 1; i >= 0; i--) {
      const c = burstBits[i]; c.life += dt;
      if (c.life > c.max) { burstBits.splice(i, 1); continue; }
      c.vy += 420 * dt; c.vx *= .985; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.spin * dt; c.flip += c.ff * dt;
      drawConf(c, Math.min(1, (c.max - c.life) / .4));
    }
    ctx.drawImage(L.vig, 0, 0, W, H);

    if (!shown) { shown = true; cv.classList.add("on"); }
    if (perfOn && now - born > 250) { perf.push(dt * 1000); if (perf.length >= 24) { perfOn = false; const med = perf.sort((a, b) => a - b)[12];
      if (med > 22 && D > 1) pendingQ = med > 30 ? 1 : Math.max(1, D - .5); } }
    if (!reduce || burstBits.length || rockets.length) raf = requestAnimationFrame(frame);
  }
  function start() { build(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  let rt = 0; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (gate.isConnected) { build(true); if (reduce) raf = requestAnimationFrame(frame); } }, 150); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else if (gate.isConnected) { last = 0; raf = requestAnimationFrame(frame); } });

  function burst(x, y) {
    for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 260 + Math.random() * 420, c = newConf(false);
      Object.assign(c, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.2 + Math.random() * .9, spin: (Math.random() - .5) * 16, ff: 6 + Math.random() * 10, w: c.w * 1.2 }); burstBits.push(c); }
    // a ring of fireworks answers the tap
    explode({ x, y: Math.min(y, L.yH * .6), c: 0, kind: "peony" });
    for (let i = 0; i < 4; i++) launch(W * (.15 + i * .23), L.yH * (.15 + Math.random() * .2), i % 2 ? "ring" : "willow");
    if (SND.on) SND.pop();
  }

  /* ---------- sound: a warm night pad, distant fireworks, and a champagne pop on Enter (synthesized, off until turned on) ---------- */
  const SND = { on: false, ac: null, pad: null, noise: null,
    ctx() { if (!this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; this.ac = new A(); } if (this.ac.state === "suspended") this.ac.resume(); return this.ac; },
    start() { const ac = this.ctx(); if (!ac) return; this.on = true;
      if (!this.pad) {
        const g = ac.createGain(); g.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.connect(g).connect(ac.destination);
        [130.8, 196, 261.6, 329.6, 392].forEach((f, i) => { const o = ac.createOscillator(); o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = f; o.detune.value = (i - 2) * 5;
          const og = ac.createGain(); og.gain.value = i ? .045 : .07; o.connect(og).connect(lp); o.start(); });
        const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .08; lg.gain.value = 260; lfo.connect(lg).connect(lp.frequency); lfo.start();
        this.pad = g;
        const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b;
      }
      this.pad.gain.setTargetAtTime(.18, ac.currentTime, 1.6);
    },
    stop() { this.on = false; if (this.pad) this.pad.gain.setTargetAtTime(0, this.ac.currentTime, .3); },
    hit(at, dur, freq, q, vol, pan) { const ac = this.ac, t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = this.noise; f.type = "lowpass"; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
      let out = g; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
      s.connect(f).connect(g); out.connect(ac.destination); s.start(t, Math.random() * .5); s.stop(t + dur); },
    boom(x, crackle) { if (!this.ac || !this.noise) return; const pan = (x - .5) * 1.4, far = .35 + Math.random() * .35;
      this.hit(far, 1.4, 160, 1, .32, pan);            // the thump, arriving a beat after the flash
      this.hit(far, .5, 1800, .7, .06, pan);
      if (crackle) for (let i = 0; i < 14; i++) this.hit(far + .5 + i * .05 + Math.random() * .05, .05, 5000, 1, .05 * Math.random(), pan + (Math.random() - .5) * .4); },
    pop() { const ac = this.ac; if (!ac || !this.noise) return; const t = ac.currentTime;
      // the cork: a sharp low pop with a falling squeak, then fizz
      const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(140, t + .08);
      g.gain.setValueAtTime(.4, t); g.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .14);
      this.hit(0, .08, 1200, 1, .4, 0);
      const s = ac.createBufferSource(), hp = ac.createBiquadFilter(), fg = ac.createGain(); s.buffer = this.noise; hp.type = "highpass"; hp.frequency.value = 6000;
      fg.gain.setValueAtTime(0, t + .05); fg.gain.linearRampToValueAtTime(.05, t + .15); fg.gain.exponentialRampToValueAtTime(.0005, t + 1.6);
      s.connect(hp).connect(fg).connect(ac.destination); s.start(t + .05); s.stop(t + 1.7); }
  };

  start();
  document.documentElement.classList.add("tg-painted");

  /* ---------- hooks for the page ---------- */
  const SKEY = "dare-ny-sound";
  const btn = document.getElementById("hwSound");
  const paintBtn = () => { if (btn) { btn.setAttribute("aria-pressed", SND.on); btn.setAttribute("aria-label", SND.on ? "Sound on. Tap to mute." : "Turn on sound"); } };
  function setSound(on) { on ? SND.start() : SND.stop(); try { localStorage.setItem(SKEY, on ? "1" : "0"); } catch (e) {} paintBtn(); }
  if (btn) btn.addEventListener("click", e => { e.stopPropagation(); setSound(!SND.on); });
  let wanted = false; try { wanted = localStorage.getItem(SKEY) === "1"; } catch (e) {}
  if (wanted) { const first = e => { removeEventListener("pointerdown", first, true); const tg = e && e.target;
      if (gate.isConnected && !document.documentElement.classList.contains("igniting") && !(tg && tg.closest && tg.closest("#enterBtn, #hwSound"))) setSound(true); }; addEventListener("pointerdown", first, true); }
  paintBtn();

  // leaving the enter page: let the pop ring out, then go quiet for good (the sound belongs to this page only)
  const hush = () => { if (SND.on) SND.stop(); SND.on = false; setTimeout(() => { try { if (SND.ac && SND.ac.state !== "closed") SND.ac.close(); } catch (e) {} }, 900); };
  new MutationObserver((_, ob) => { const c = document.documentElement.classList; if (c.contains("igniting") || c.contains("leaving") || !gate.isConnected) { ob.disconnect(); setTimeout(hush, SND.on ? 700 : 0); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.DARETG = {
    burst(el) { const r = el.getBoundingClientRect(), g = gate.getBoundingClientRect(); burst(r.left + r.width / 2 - g.left, r.top + r.height / 2 - g.top); if (reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } }
  };
})();
