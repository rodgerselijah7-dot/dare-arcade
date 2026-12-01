/* DARE Arcade — Christmas enter page.
   A snowy Christmas night: northern lights over snowy mountains and pine forests, a little village with warm windows,
   chimney smoke and roof lights, a big decorated tree with twinkling lights and a glowing star, a snowman and presents,
   falling snow in layers, snow-laden branches framing the scene, and Santa's sleigh crossing the moon now and then.
   Hooks: window.DARETG.burst(el) for the Enter tap (same as the other seasons), sound on #hwSound. */
(function () {
  const gate = document.getElementById("gate"), host = gate && gate.querySelector(".tg");
  if (!host) return;
  const cv = document.createElement("canvas");
  cv.className = "tg-cv"; cv.setAttribute("aria-hidden", "true");
  host.appendChild(cv);
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LIGHTS = ["#ff4a4a", "#ffd34d", "#4ddc7a", "#5ab4ff", "#ff8ad8", "#fff4d0"];

  let W = 0, H = 0, D = 1, QMAX = 2, pendingQ = 0, L = {};
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let sd = 1225;
  const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const layer = () => { const c = mk(W * D, H * D), g = c.getContext("2d"); g.scale(D, D); return [c, g]; };

  // a snowy pine: overlapping tiers, each with a scalloped cap of snow on its shoulders
  function pine(g, x, base, h, w, col, snowCol, snowAmt = 1) {
    const tiers = h > 60 ? 5 : h > 24 ? 4 : 3, trunkH = h * .07, body = h - trunkH;
    g.fillStyle = "#4a2e1c"; g.fillRect(x - w * .045, base - trunkH - 2, w * .09, trunkH + 3);
    const step = body / (tiers + .6), tierH = step * 1.6;
    for (let i = 0; i < tiers; i++) {
      const yb = base - trunkH - i * step, yt = i === tiers - 1 ? base - h : yb - tierH, hw = w / 2 * (1 - i / (tiers + .4));
      g.fillStyle = col; g.beginPath(); g.moveTo(x, yt);
      const n = 6; g.lineTo(x + hw, yb);
      for (let k = 1; k <= n; k++) { const u = k / n; g.lineTo(x + hw - 2 * hw * u, yb - (k % 2 ? (yb - yt) * .1 : 0)); }
      g.closePath(); g.fill();
      if (snowAmt > 0) {
        const c = .42 * snowAmt, cy = yt + (yb - yt) * c, cw = hw * c;
        g.fillStyle = snowCol; g.beginPath(); g.moveTo(x, yt - .5); g.lineTo(x + cw * 1.04, cy);
        const sc2 = 4; for (let k = 1; k <= sc2; k++) { const x0 = x + cw - 2 * cw * (k - 1) / sc2, x1 = x + cw - 2 * cw * k / sc2; g.quadraticCurveTo((x0 + x1) / 2, cy + (yb - yt) * .07 * (k % 2 ? 1 : .5), x1, cy); }
        g.closePath(); g.fill();
      }
    }
  }

  /* ---------- per-size layers ---------- */
  function build(keep) {
    W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight;
    D = Math.min(QMAX, window.devicePixelRatio || 1);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    sd = 1225;
    const wide = W > 700, yH = Math.round(H * (wide ? .72 : .74)), sc = clamp(Math.min(W / 1100, H / 760), .45, 1.25);
    L = { yH, wide, sc };

    /* sky (night): deep blue, a teal glow on the horizon, stars, and the moon */
    const [bg, b] = layer();
    const g = b.createLinearGradient(0, 0, 0, yH); g.addColorStop(0, "#020616"); g.addColorStop(.5, "#081a3a"); g.addColorStop(.85, "#123a5c"); g.addColorStop(1, "#2a5a78");
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    for (let i = 0, n = Math.round(W * yH / 1600); i < n; i++) { const y = Math.pow(rnd(), 1.4) * yH * .9; b.globalAlpha = (1 - y / yH) * (.3 + rnd() * .6);
      b.fillStyle = rnd() < .2 ? "#dfe8ff" : "#fff"; b.beginPath(); b.arc(rnd() * W, y, .4 + rnd() * .8, 0, 7); b.fill(); }
    b.globalAlpha = 1;
    const MR = clamp(W * .05, 24, 56), moon = { x: wide ? W * .8 : W * .76, y: wide ? H * .17 : H * .15, R: MR };
    const mg = b.createRadialGradient(moon.x, moon.y, MR * .9, moon.x, moon.y, MR * 6); mg.addColorStop(0, "rgba(220,235,255,.35)"); mg.addColorStop(.3, "rgba(170,200,255,.1)"); mg.addColorStop(1, "rgba(150,180,255,0)");
    b.fillStyle = mg; b.fillRect(0, 0, W, H);
    const md = b.createRadialGradient(moon.x - MR * .3, moon.y - MR * .3, MR * .1, moon.x, moon.y, MR); md.addColorStop(0, "#fffef6"); md.addColorStop(.75, "#eef0ea"); md.addColorStop(1, "#cfd6dc");
    b.fillStyle = md; b.beginPath(); b.arc(moon.x, moon.y, MR, 0, 7); b.fill();
    b.save(); b.beginPath(); b.arc(moon.x, moon.y, MR, 0, 7); b.clip();
    for (const [x, y, r] of [[-.3, -.2, .3], [.2, -.35, .2], [.3, .15, .32], [-.1, .3, .22], [-.45, .25, .14]]) { b.fillStyle = "rgba(140,150,170,.18)"; b.beginPath(); b.arc(moon.x + x * MR, moon.y + y * MR, r * MR, 0, 7); b.fill(); }
    b.restore();
    L.moon = moon; L.bg = bg;
    /* day sky: deep winter blue overhead, pale at the horizon, a low sun and soft clouds */
    const [ds, d] = layer();
    const dg = d.createLinearGradient(0, 0, 0, yH); dg.addColorStop(0, "#1a5fae"); dg.addColorStop(.45, "#3f8bd2"); dg.addColorStop(.8, "#9fcbee"); dg.addColorStop(1, "#f3ecdf");
    d.fillStyle = dg; d.fillRect(0, 0, W, H);
    const SR = MR * .8, sun = wide ? { x: W * .9, y: yH * .42 } : { x: W * .2, y: H * .2 };
    const sh2 = d.createRadialGradient(sun.x, sun.y, SR * .5, sun.x, sun.y, SR * 9); sh2.addColorStop(0, "rgba(255,250,225,.75)"); sh2.addColorStop(.2, "rgba(255,240,200,.25)"); sh2.addColorStop(1, "rgba(255,240,200,0)");
    d.fillStyle = sh2; d.fillRect(0, 0, W, H);
    d.fillStyle = "#fffdf2"; d.beginPath(); d.arc(sun.x, sun.y, SR, 0, 7); d.fill();
    for (let i = 0; i < (wide ? 9 : 5); i++) { const cx2 = rnd() * W, cy2 = yH * (.12 + rnd() * .5), cw2 = (90 + rnd() * 160) * (wide ? 1 : .7);
      for (let k = 0; k < 7; k++) { const px2 = cx2 + (rnd() - .5) * cw2, py2 = cy2 + (rnd() - .5) * cw2 * .15, rr = cw2 * (.15 + rnd() * .18);
        const cg = d.createRadialGradient(px2, py2, 0, px2, py2, rr); cg.addColorStop(0, "rgba(255,255,255,.5)"); cg.addColorStop(1, "rgba(255,255,255,0)"); d.fillStyle = cg; d.fillRect(px2 - rr, py2 - rr, rr * 2, rr * 2); } }
    L.dsky = ds;
    /* dusk: a pink-and-gold winter sunset glow on the horizon, shown while day turns to night */
    const [dk, k2] = layer();
    const kg = k2.createLinearGradient(0, yH * .2, 0, yH + 10); kg.addColorStop(0, "rgba(120,80,160,0)"); kg.addColorStop(.55, "rgba(230,120,150,.45)"); kg.addColorStop(.85, "rgba(255,170,110,.65)"); kg.addColorStop(1, "rgba(255,210,150,.75)");
    k2.fillStyle = kg; k2.fillRect(0, 0, W, yH + 10); L.dusk = dk;

    /* northern lights: two soft curtains, drawn moving each frame */
    L.aur = [0, 1].map(k => {
      const aw = W * 1.6, ah = yH * .55, [c] = [mk(aw * D, ah * D)], a = c.getContext("2d"); a.scale(D, D);
      for (let i = 0; i < 140; i++) {
        const u = i / 140, x = u * aw, wave = Math.sin(u * 9 + k * 2) * ah * .12 + Math.sin(u * 23 + k) * ah * .04, top = ah * (.12 + .2 * (.5 + .5 * Math.sin(u * 5 + k * 3))) + wave;
        const lg = a.createLinearGradient(0, top, 0, ah); const hue = k ? "120,255,200" : "80,240,170";
        lg.addColorStop(0, `rgba(${hue},0)`); lg.addColorStop(.15, `rgba(${hue},${.06 + .025 * Math.sin(u * 7)})`); lg.addColorStop(.55, `rgba(${k ? "90,180,255" : hue},.035)`); lg.addColorStop(1, "rgba(80,160,255,0)");
        a.fillStyle = lg; a.fillRect(x - aw / 140, top, aw / 140 * 3, ah - top);
      }
      return { c, w: aw, h: ah, y: yH * (k ? .1 : .04), sp: k ? 5 : 8, a: k ? .75 : .9 };
    });

    /* the land, painted twice: moonlit for night and sunlit for day (same shapes, same dice) */
    const NIGHTP = { r1t: "#9db8d4", r1b: "#1c3858", r2t: "#7f9cbc", r2b: "#16304c", farPine: "#13283e", farSnow: "rgba(170,200,230,.7)", fog: "120,170,210", fogA: .18,
      g0: "#c9dcef", g1: "#a9c2dc", g2: "#7f9cbc", midPine: "#143426", midSnow: "#e6f0fa", log: "#3a2522", roof: "#2a1a18", win: "#ffcf6e", tree: "#0e3824", treeSnow: "#eef6fc", treeGlow: .35 };
    const DAYP = { r1t: "#ffffff", r1b: "#86acd2", r2t: "#f6f9fd", r2b: "#7499c0", farPine: "#2f5b4c", farSnow: "#ffffff", fog: "255,255,255", fogA: .45,
      g0: "#ffffff", g1: "#f2f7fc", g2: "#cfdfee", midPine: "#1f5538", midSnow: "#ffffff", log: "#7a4a34", roof: "#5a3326", win: "#ffe3a0", tree: "#1a5a36", treeSnow: "#ffffff", treeGlow: .12 };
    const land = P => { sd = 4242; const out = {};
      /* far: snowy mountains and the far forest */
      const [far, f] = layer();
      const ridge = (y0, amp, top, bot) => {
        const lg = f.createLinearGradient(0, y0 - amp * 1.5, 0, y0 + H * .05); lg.addColorStop(0, top); lg.addColorStop(1, bot);
        f.fillStyle = lg; f.beginPath(); f.moveTo(0, H);
        for (let x = 0; x <= W + 20; x += 14) { const y = y0 - amp * (.45 + .55 * Math.abs(Math.sin(x * .0042 + y0 * .01))) - amp * .25 * Math.sin(x * .021 + y0); f.lineTo(x, y); }
        f.lineTo(W, H); f.closePath(); f.fill();
      };
      ridge(yH - H * .1, H * .12, P.r1t, P.r1b);
      ridge(yH - H * .05, H * .07, P.r2t, P.r2b);
      for (let x = -10; x < W + 10; x += 6 + rnd() * 10) { const h = (10 + rnd() * 18) * sc * 1.4; pine(f, x, yH - H * .025 + rnd() * 4, h, h * .5, P.farPine, P.farSnow, .7); }
      const fg2 = f.createLinearGradient(0, yH - H * .1, 0, yH); fg2.addColorStop(0, `rgba(${P.fog},0)`); fg2.addColorStop(1, `rgba(${P.fog},${P.fogA})`);
      f.fillStyle = fg2; f.fillRect(0, yH - H * .1, W, H * .1);
      out.far = far;
  
      /* mid: the snowy ground, the village, the mid forest */
      const [mid, m] = layer();
      const gg = m.createLinearGradient(0, yH - 20, 0, H); gg.addColorStop(0, P.g0); gg.addColorStop(.3, P.g1); gg.addColorStop(1, P.g2);
      m.fillStyle = gg; m.beginPath(); m.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 20) m.lineTo(x, yH - 6 - 10 * Math.sin(x * .005) - 6 * Math.sin(x * .013 + 1));
      m.lineTo(W, H); m.closePath(); m.fill();
      // soft drift shading and sparkle
      for (let i = 0; i < 6; i++) { const x = rnd() * W, y = yH + rnd() * (H - yH) * .6, rr = 80 + rnd() * 200; const sg = m.createRadialGradient(x, y, 0, x, y, rr); sg.addColorStop(0, "rgba(255,255,255,.25)"); sg.addColorStop(1, "rgba(255,255,255,0)"); m.fillStyle = sg; m.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
      L.glints = []; for (let i = 0, n = Math.round(W * (H - yH) / 2600); i < n; i++) L.glints.push({ x: rnd() * W, y: yH + 6 + rnd() * (H - yH), p: rnd() * 6.3, f: .5 + rnd() * 1.5 });
      // mid forest clumps at the edges
      for (let x = -20; x < W + 20; x += 14 + rnd() * 26) { if (Math.abs(x - W / 2) < W * (wide ? .26 : .2)) continue; const h = (34 + rnd() * 40) * sc * 1.3; pine(m, x, yH + 2 + rnd() * 6, h, h * .52, P.midPine, P.midSnow, .8); }
      // the village
      L.wins = []; L.smoke = []; L.roofL = [];
      const houses = wide
        ? [[.3, 1], [.38, .8], [.62, .9], [.7, 1.15], [.78, .75]]
        : [[.08, .85], [.56, .8], [.68, 1], [.86, .9]];
      for (const [hxF, k] of houses) {
        const hw = 64 * sc * k * (wide ? 1 : 1.3), hh = hw * .62, hx = W * hxF, hb = yH + 6;
        m.fillStyle = P.log; m.fillRect(hx - hw / 2, hb - hh, hw, hh);
        // logs
        m.strokeStyle = "rgba(0,0,0,.22)"; m.lineWidth = 1; for (let y = hb - hh + 4; y < hb; y += 4) { m.beginPath(); m.moveTo(hx - hw / 2, y); m.lineTo(hx + hw / 2, y); m.stroke(); }
        // chimney
        const cx = hx + hw * .22, cTop = hb - hh - hw * .5; m.fillStyle = "#4a2c26"; m.fillRect(cx, cTop, hw * .1, hw * .4); m.fillStyle = "#eef5fc"; m.fillRect(cx - 1, cTop - 3, hw * .1 + 2, 4);
        L.smoke.push({ x: cx + hw * .05, y: cTop - 2, s: sc * k, t: rnd() * 5 });
        // roof with thick snow
        m.fillStyle = P.roof; m.beginPath(); m.moveTo(hx - hw * .62, hb - hh); m.lineTo(hx, hb - hh - hw * .46); m.lineTo(hx + hw * .62, hb - hh); m.closePath(); m.fill();
        m.fillStyle = "#f4f8fc"; m.beginPath(); m.moveTo(hx - hw * .66, hb - hh + 2); m.lineTo(hx, hb - hh - hw * .5); m.lineTo(hx + hw * .66, hb - hh + 2);
        m.quadraticCurveTo(hx + hw * .4, hb - hh - 6, hx + hw * .2, hb - hh - hw * .12); m.lineTo(hx, hb - hh - hw * .3); m.lineTo(hx - hw * .25, hb - hh - hw * .1); m.quadraticCurveTo(hx - hw * .45, hb - hh - 4, hx - hw * .66, hb - hh + 2); m.closePath(); m.fill();
        // icicles
        m.fillStyle = "rgba(220,240,255,.85)"; for (let x = hx - hw * .6; x < hx + hw * .6; x += 4 + rnd() * 5) { const len = 2 + rnd() * 6 * k; m.beginPath(); m.moveTo(x, hb - hh + 1); m.lineTo(x + 1.6, hb - hh + 1); m.lineTo(x + .8, hb - hh + 1 + len); m.fill(); }
        // windows and door
        const ww = hw * .16, wh = hh * .34;
        for (const wx of [hx - hw * .3, hx + hw * .14]) { m.fillStyle = P.win; m.fillRect(wx, hb - hh * .68, ww, wh); m.fillStyle = P.log; m.fillRect(wx + ww / 2 - .6, hb - hh * .68, 1.2, wh); m.fillRect(wx, hb - hh * .68 + wh / 2 - .6, ww, 1.2);
          m.fillStyle = "#f4f8fc"; m.fillRect(wx - 1, hb - hh * .68 + wh, ww + 2, 2.4); L.wins.push({ x: wx + ww / 2, y: hb - hh * .68 + wh / 2, w: ww }); }
        m.fillStyle = "#5a1a1a"; m.fillRect(hx - hw * .06, hb - hh * .55, hw * .14, hh * .55);
        m.fillStyle = "#2f6b3a"; m.beginPath(); m.arc(hx + hw * .01, hb - hh * .42, hw * .05, 0, 7); m.fill(); m.fillStyle = "#c0262e"; m.fillRect(hx - hw * .005, hb - hh * .38, hw * .03, hw * .02);   // wreath
        // string lights along the roof
        for (let u = 0; u <= 1.0001; u += .1) { const lx = hx - hw * .64 + hw * 1.28 * u, ly = hb - hh + 1 + Math.sin(u * Math.PI * 4) * 1.5 + 3 - (u < .5 ? 0 : 0); L.roofL.push({ x: lx, y: ly, c: LIGHTS[Math.floor(rnd() * 5)], p: rnd() * 6.3 }); }
        // snow banked at the walls
        m.fillStyle = "#e9f2fa"; m.beginPath(); m.ellipse(hx, hb + 1, hw * .62, 5 * sc + 3, 0, Math.PI, 0); m.fill();
      }
      out.mid = mid;
  
      /* near: the big tree, the snowman, presents, framing branches */
      const [near, n] = layer();
      const tx = wide ? W * .15 : W * .12, th = (wide ? H * .52 : H * .27), tb = yH + (H - yH) * (wide ? .45 : .6);
      // glow of the lights on the snow
      const tg = n.createRadialGradient(tx, tb, 0, tx, tb, th * .7); tg.addColorStop(0, `rgba(255,210,140,${P.treeGlow})`); tg.addColorStop(1, "rgba(255,210,140,0)"); n.fillStyle = tg; n.fillRect(tx - th, tb - th, th * 2, th * 2);
      pine(n, tx, tb, th, th * .62, P.tree, P.treeSnow, .55);
      // garland
      n.strokeStyle = "rgba(255,214,110,.85)"; n.lineWidth = 1.6 * sc + .6;
      for (let i = 1; i <= 4; i++) { const yy = tb - th * (1 - i / 5.2), hwid = th * .31 * (i / 5.2) * 1.05; n.beginPath(); n.moveTo(tx - hwid, yy - th * .03); n.quadraticCurveTo(tx, yy + th * .05, tx + hwid, yy - th * .07); n.stroke(); }
      // ornaments
      L.tl = [];
      for (let i = 0; i < 70; i++) {
        const v = .12 + rnd() * .82, yy = tb - th * (1 - v) - th * .02, half = th * .3 * v * .95, xx = tx + (rnd() * 2 - 1) * half;
        if (i < 16) { const col = ["#c3202a", "#e0a82a", "#d8dde4", "#2a5fb8"][i % 4], r = (2.2 + rnd() * 2) * sc + 1.2;
          const og = n.createRadialGradient(xx - r * .35, yy - r * .35, r * .1, xx, yy, r); og.addColorStop(0, "#fff"); og.addColorStop(.25, col); og.addColorStop(1, "rgba(0,0,0,.6)");
          n.fillStyle = og; n.beginPath(); n.arc(xx, yy, r, 0, 7); n.fill(); }
        else L.tl.push({ x: xx, y: yy, c: LIGHTS[Math.floor(rnd() * LIGHTS.length)], p: rnd() * 6.3, f: .6 + rnd() * 1.6 });
      }
      L.star = { x: tx, y: tb - th - 2, r: (9 + 5 * sc) * (wide ? 1 : .9) };
      // presents under the tree
      for (const [ox, w0, h0, col, rib] of [[-.3, .2, .14, "#c3202a", "#ffd34d"], [-.1, .16, .11, "#1f7a46", "#f2f2f2"], [.13, .22, .16, "#2a5fb8", "#ffd34d"], [.33, .13, .09, "#e8b830", "#c3202a"]]) {
        const pw = th * w0 * .55, ph = th * h0 * .55, bx = tx + th * ox * .9 - pw / 2, by = tb + 3 - ph;
        n.fillStyle = col; n.fillRect(bx, by, pw, ph);
        n.fillStyle = "rgba(0,0,0,.2)"; n.fillRect(bx + pw * .62, by, pw * .38, ph);
        n.fillStyle = "rgba(255,255,255,.18)"; n.fillRect(bx, by, pw, ph * .16);
        n.fillStyle = rib; n.fillRect(bx + pw * .44, by, pw * .12, ph); n.fillRect(bx, by + ph * .42, pw, ph * .12);
        n.beginPath(); n.ellipse(bx + pw * .38, by - 2, pw * .13, pw * .07, -.5, 0, 7); n.fill();
        n.beginPath(); n.ellipse(bx + pw * .62, by - 2, pw * .13, pw * .07, .5, 0, 7); n.fill();
        n.fillStyle = "rgba(240,246,252,.9)"; n.fillRect(bx - 1, by - 1, pw + 2, 2);
      }
      // the snowman
      const sx = wide ? W * .86 : W * .84, sb = yH + (H - yH) * (wide ? .38 : .3), ss = (wide ? 46 : 34) * sc * 1.2 + 10;
      const ball = (y, r) => { const bg2 = n.createRadialGradient(sx - r * .35, y - r * .4, r * .1, sx, y, r); bg2.addColorStop(0, "#ffffff"); bg2.addColorStop(.7, "#dfeaf5"); bg2.addColorStop(1, "#9fb6cf"); n.fillStyle = bg2; n.beginPath(); n.arc(sx, y, r, 0, 7); n.fill(); };
      n.fillStyle = "rgba(60,90,130,.25)"; n.beginPath(); n.ellipse(sx, sb + 2, ss * .7, ss * .14, 0, 0, 7); n.fill();
      ball(sb - ss * .45, ss * .5); ball(sb - ss * 1.15, ss * .36); ball(sb - ss * 1.66, ss * .26);
      n.fillStyle = "#111"; for (const k of [-.3, 0, .3]) { n.beginPath(); n.arc(sx, sb - ss * 1.15 + k * ss * .5, ss * .035, 0, 7); n.fill(); }
      n.beginPath(); n.arc(sx - ss * .09, sb - ss * 1.72, ss * .03, 0, 7); n.arc(sx + ss * .09, sb - ss * 1.72, ss * .03, 0, 7); n.fill();
      n.fillStyle = "#f07a1a"; n.beginPath(); n.moveTo(sx, sb - ss * 1.66); n.lineTo(sx - ss * .28, sb - ss * 1.62); n.lineTo(sx, sb - ss * 1.6); n.fill();
      n.fillStyle = "#111"; n.fillRect(sx - ss * .2, sb - ss * 1.9, ss * .4, ss * .05); n.fillRect(sx - ss * .13, sb - ss * 2.16, ss * .26, ss * .28);
      n.fillStyle = "#c3202a"; n.fillRect(sx - ss * .13, sb - ss * 1.95, ss * .26, ss * .05);
      n.fillRect(sx - ss * .26, sb - ss * 1.45, ss * .52, ss * .09); n.fillRect(sx + ss * .1, sb - ss * 1.45, ss * .09, ss * .32);
      n.strokeStyle = "#3a2418"; n.lineWidth = 2; n.beginPath(); n.moveTo(sx - ss * .3, sb - ss * 1.2); n.lineTo(sx - ss * .75, sb - ss * 1.48); n.moveTo(sx - ss * .6, sb - ss * 1.4); n.lineTo(sx - ss * .68, sb - ss * 1.56);
      n.moveTo(sx + ss * .3, sb - ss * 1.2); n.lineTo(sx + ss * .74, sb - ss * 1.0); n.stroke();
      // a strand of Christmas lights swagged across the top
      L.strand = [];
      const swags = wide ? [[-10, W * .34], [W * .34, W * .66], [W * .66, W + 10]] : [[-10, W * .5], [W * .5, W + 10]];
      for (const [x0, x1] of swags) {
        const dip = H * (wide ? .07 : .045), y0 = wide ? 6 : 4, n2 = Math.max(6, Math.round((x1 - x0) / (wide ? 34 : 26)));
        const pts = []; for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push([x0 + (x1 - x0) * u, y0 + Math.sin(u * Math.PI) * dip]); }
        const bulbs = []; for (let k = 1; k < n2; k++) { const u = k / n2; bulbs.push({ u, c: LIGHTS[(k + L.strand.length) % 5], p: rnd() * 6.3 }); }
        L.strand.push({ x0, x1, y0, dip, bulbs, ph: rnd() * 6.3 });
      }
      out.near = near;
      return out; };
    const LN = land(NIGHTP), LD = land(DAYP);
    L.far = LN.far; L.mid = LN.mid; L.near = LN.near; L.farD = LD.far; L.midD = LD.mid; L.nearD = LD.near;

    // sprites: soft flake, warm glow, star
    const fl = mk(32, 32), fg = fl.getContext("2d"), fr = fg.createRadialGradient(16, 16, 0, 16, 16, 16); fr.addColorStop(0, "rgba(255,255,255,1)"); fr.addColorStop(.45, "rgba(240,248,255,.6)"); fr.addColorStop(1, "rgba(230,240,255,0)");
    fg.fillStyle = fr; fg.fillRect(0, 0, 32, 32); L.flake = fl;
    const gl = mk(64, 64), gx = gl.getContext("2d"), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,220,150,1)"); gr.addColorStop(.3, "rgba(255,190,100,.45)"); gr.addColorStop(1, "rgba(255,170,80,0)");
    gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64); L.glow = gl;

    // vignette with frost at the edges, and a little shade behind the title
    const [vg, v] = layer();
    const vr = v.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .32, W / 2, H * .5, Math.hypot(W, H) * .62); vr.addColorStop(0, "rgba(4,10,24,0)"); vr.addColorStop(1, "rgba(4,10,24,.7)");
    v.fillStyle = vr; v.fillRect(0, 0, W, H);
    const fr2 = v.createRadialGradient(W / 2, H / 2, Math.hypot(W, H) * .42, W / 2, H / 2, Math.hypot(W, H) * .58); fr2.addColorStop(0, "rgba(220,235,255,0)"); fr2.addColorStop(1, "rgba(220,235,255,.16)");
    v.fillStyle = fr2; v.fillRect(0, 0, W, H);
    const sh = v.createLinearGradient(0, H * .2, 0, H * .62); sh.addColorStop(0, "rgba(2,8,20,0)"); sh.addColorStop(.5, "rgba(2,8,20,.32)"); sh.addColorStop(1, "rgba(2,8,20,0)");
    v.fillStyle = sh; v.fillRect(0, 0, W, H);
    L.vig = vg;
    const [vd, v2] = layer();
    const vr2 = v2.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .35, W / 2, H * .5, Math.hypot(W, H) * .65); vr2.addColorStop(0, "rgba(10,40,80,0)"); vr2.addColorStop(1, "rgba(10,40,80,.3)");
    v2.fillStyle = vr2; v2.fillRect(0, 0, W, H);
    const sh3 = v2.createLinearGradient(0, H * .16, 0, H * .74); sh3.addColorStop(0, "rgba(8,36,80,0)"); sh3.addColorStop(.45, "rgba(8,36,80,.32)"); sh3.addColorStop(1, "rgba(8,36,80,0)");
    v2.fillStyle = sh3; v2.fillRect(0, 0, W, H);
    L.vigD = vd;

    if (keep && snow.length) return;
    snow = [];
    const nS = Math.min(420, Math.round(W * H / 2600));
    for (let i = 0; i < nS; i++) snow.push(newFlake(true));
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let snow = [], puffs = [], bits = [];
  /* day and night follow the visitor's own clock: 0 = sunny snowy day, 1 = Christmas night.
     It fades over about 90 minutes at dusk (from 5 pm) and at dawn (from 6:45 am). Preview with ?tod=day|dusk|night or ?hour=17.5 */
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const TODQ = (location.search.match(/[?&]tod=(night|day|dusk|dawn)\b/) || [])[1], HOURQ = parseFloat((location.search.match(/[?&]hour=([\d.]+)/) || [])[1]);
  function nightAt() {
    if (TODQ === "night") return 1; if (TODQ === "day") return 0; if (TODQ) return .5;
    const d = new Date(), h = isFinite(HOURQ) ? HOURQ % 24 : d.getHours() + d.getMinutes() / 60;
    return h < 12 ? 1 - ss(6.75, 8.25, h) : ss(17, 18.5, h);
  }
  let NT = nightAt(), nCheck = 0;
  const markNight = () => document.documentElement.classList.toggle("xm-night", NT > .5);
  markNight();
  function newFlake(anywhere) {
    const z = Math.random(), depth = z < .55 ? 0 : z < .9 ? 1 : 2;   // far, mid, close
    return { x: Math.random() * (W + 40) - 20, y: anywhere ? Math.random() * H : -10 - Math.random() * 40, z: depth,
      r: depth === 0 ? .6 + Math.random() * .8 : depth === 1 ? 1.3 + Math.random() * 1.5 : 3 + Math.random() * 5,
      vy: depth === 0 ? 14 + Math.random() * 10 : depth === 1 ? 30 + Math.random() * 20 : 60 + Math.random() * 40,
      sw: Math.random() * 6.3, swf: .4 + Math.random() * 1, swa: depth === 2 ? 24 : 10, a: depth === 2 ? .55 : .6 + Math.random() * .4 };
  }
  function drawSnow(depth, dt, wind) {
    for (const f of snow) {
      if (f.z !== depth) continue;
      if (!reduce) { f.y += f.vy * dt; f.sw += f.swf * dt; f.x += (wind * (1 + f.z) + Math.cos(f.sw) * f.swa * .3) * dt; if (f.y > H + 10) Object.assign(f, newFlake(false)); if (f.x > W + 30) f.x = -20; if (f.x < -30) f.x = W + 20; }
      const x = f.x + Math.sin(f.sw) * f.swa * .3;
      if (depth === 0) { ctx.globalAlpha = f.a * .8; ctx.fillStyle = "#e8f2ff"; ctx.fillRect(x, f.y, f.r * 1.4, f.r * 1.4); }
      else { ctx.globalAlpha = f.a; ctx.drawImage(L.flake, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4); }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Santa's sleigh: crosses the sky now and then ---------- */
  let sleigh = null, nextSleigh = 7;
  function drawSleigh(s, t) {
    const k = s.k, dir = s.dir, x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 - Math.sin(k * Math.PI) * s.arc, sz = s.sz;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(-.06);
    ctx.fillStyle = "rgba(10,16,34,.92)"; ctx.strokeStyle = "rgba(10,16,34,.92)"; ctx.lineWidth = 1.2;
    // sleigh and Santa
    ctx.beginPath(); ctx.moveTo(-sz * 1.6, -sz * .2); ctx.lineTo(-sz * .2, -sz * .2); ctx.quadraticCurveTo(0, -sz * .9, -sz * .4, -sz * .9); ctx.lineTo(-sz * 1.5, -sz * .7); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-sz * 1.8, 0); ctx.lineTo(-sz * .1, 0); ctx.quadraticCurveTo(sz * .3, 0, sz * .25, -sz * .3); ctx.stroke();
    ctx.beginPath(); ctx.arc(-sz * 1.0, -sz * 1.05, sz * .32, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-sz * 1.2, -sz * 1.3); ctx.lineTo(-sz * .9, -sz * 1.75); ctx.lineTo(-sz * .78, -sz * 1.25); ctx.fill();
    ctx.beginPath(); ctx.arc(-sz * 1.45, -sz * .95, sz * .3, 0, 7); ctx.fill();   // the sack
    // reins and reindeer
    ctx.beginPath(); ctx.moveTo(-sz * .5, -sz * .6); ctx.lineTo(sz * 3.6, -sz * .5); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const rx = sz * (1 + i * .9), bob = Math.sin(t * 10 + i) * sz * .1, ry = -sz * .45 + bob, leg = Math.sin(t * 14 + i * 1.3) * sz * .25;
      ctx.beginPath(); ctx.ellipse(rx, ry, sz * .38, sz * .14, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx + sz * .3, ry - sz * .05); ctx.lineTo(rx + sz * .5, ry - sz * .38); ctx.lineTo(rx + sz * .62, ry - sz * .36); ctx.lineTo(rx + sz * .4, ry); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx + sz * .5, ry - sz * .38); ctx.lineTo(rx + sz * .45, ry - sz * .6); ctx.moveTo(rx + sz * .5, ry - sz * .45); ctx.lineTo(rx + sz * .62, ry - sz * .62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(rx - sz * .25, ry + sz * .08); ctx.lineTo(rx - sz * .3 - leg, ry + sz * .42); ctx.moveTo(rx + sz * .2, ry + sz * .08); ctx.lineTo(rx + sz * .26 + leg, ry + sz * .42); ctx.stroke();
      if (i === 3) { ctx.fillStyle = "#ff3a3a"; ctx.beginPath(); ctx.arc(rx + sz * .64, ry - sz * .36, sz * .07, 0, 7); ctx.fill(); ctx.fillStyle = "rgba(10,16,34,.92)"; }
    }
    ctx.restore();
    // a trail of sparkles
    if (!reduce && Math.random() < .8) s.trail.push({ x: x - dir * s.sz * 1.7, y: y + 2, life: 0 });
  }

  /* ---------- frame ---------- */
  let last = 0, raf = 0, born = 0, perf = [], perfOn = true, shown = false;
  function frame(now) {
    if (pendingQ) { QMAX = pendingQ; pendingQ = 0; build(true); }   // rebuild and repaint in the same frame
    if (!born) born = now;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const t = now / 1000, intro = Math.min(1, (now - born) / 1400), { yH } = L;
    const px = parseFloat(gate.style.getPropertyValue("--px")) || 0, py = parseFloat(gate.style.getPropertyValue("--py")) || 0;
    const wind = 6 + Math.sin(t * .2) * 8;
    if (now - nCheck > 1000) { nCheck = now; const n2 = nightAt(); if ((n2 > .5) !== (NT > .5)) { NT = n2; markNight(); } NT = n2; }
    const N = NT, DY = 1 - N, DUSK = 4 * N * DY;
    const lay = (d, n, x, y, w, h) => { if (DY > 0) ctx.drawImage(d, x, y, w, h); if (N > 0) { ctx.globalAlpha = N; ctx.drawImage(n, x, y, w, h); ctx.globalAlpha = 1; } };
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    if (DY > 0) ctx.drawImage(L.dsky, 0, 0, W, H);
    if (N > 0) { ctx.globalAlpha = N; ctx.drawImage(L.bg, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (DUSK > .01) { ctx.globalAlpha = DUSK * .9; ctx.drawImage(L.dusk, 0, 0, W, H); ctx.globalAlpha = 1; }

    // northern lights drifting
    ctx.globalCompositeOperation = "lighter";
    for (const a of L.aur) { const off = reduce ? 0 : (t * a.sp) % (a.w - W);
      ctx.globalAlpha = a.a * intro * N * (.75 + .25 * Math.sin(t * .3 + a.sp)); ctx.drawImage(a.c, -off - px * 3, a.y, a.w, a.h); }
    ctx.globalAlpha = 1;
    // Santa's sleigh across the moon
    if (!reduce && !sleigh && t > nextSleigh && intro >= 1) { const dir = Math.random() < .5 ? 1 : -1, sz = clamp(W / 70, 6, 13);
      sleigh = { k: 0, dir, x0: dir > 0 ? -W * .1 : W * 1.1, x1: dir > 0 ? W * 1.1 : -W * .1, y0: L.moon.y + L.moon.R * .4, arc: L.moon.R * 1.2, sz, dur: 9 + Math.random() * 3, trail: [] };
      if (SND.on) SND.jingle(1.6); }
    if (sleigh) {
      sleigh.k += dt / sleigh.dur;
      for (let i = sleigh.trail.length - 1; i >= 0; i--) { const p = sleigh.trail[i]; p.life += dt; p.y += 8 * dt; if (p.life > 1.2) { sleigh.trail.splice(i, 1); continue; }
        ctx.globalAlpha = (1 - p.life / 1.2) * .9; ctx.drawImage(L.glow, p.x - 5, p.y - 5, 10, 10); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (sleigh.k >= 1 && !sleigh.trail.length) { sleigh = null; nextSleigh = t + 26 + Math.random() * 18; }
      else if (sleigh.k < 1) drawSleigh(sleigh, t);
    }
    ctx.globalCompositeOperation = "source-over";

    drawSnow(0, dt, wind);
    lay(L.farD, L.far, -14 - px * 3, -py * 1.5, W + 28, H);
    lay(L.midD, L.mid, -14 - px * 6, -py * 3, W + 28, H);
    // chimney smoke
    if (!reduce && Math.random() < dt * 10) for (const c of L.smoke) puffs.push({ x: c.x, y: c.y, r: 3 * c.s + 2, life: 0, vx: 4 + Math.random() * 6, s: c.s });
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life += dt; if (p.life > 4) { puffs.splice(i, 1); continue; }
      p.x += (p.vx + wind * .6) * dt; p.y -= 12 * p.s * dt; p.r += 4 * p.s * dt;
      ctx.fillStyle = `rgba(200,212,230,${.22 * (1 - p.life / 4)})`; ctx.beginPath(); ctx.arc(p.x - px * 6, p.y - py * 3, p.r, 0, 7); ctx.fill(); }
    // warm windows and twinkling roof lights
    ctx.globalCompositeOperation = "lighter";
    for (const w of L.wins) { const fl = .85 + .15 * Math.sin(t * 3 + w.x); ctx.globalAlpha = .7 * fl * (.2 + .8 * N); const s = w.w * 5; ctx.drawImage(L.glow, w.x - s / 2 - px * 6, w.y - s / 2 - py * 3, s, s); }
    for (const l of L.roofL) { const on = .55 + .45 * Math.sin(t * 2.2 + l.p); ctx.globalAlpha = on; ctx.fillStyle = l.c; ctx.beginPath(); ctx.arc(l.x - px * 6, l.y - py * 3, 1.4, 0, 7); ctx.fill();
      ctx.globalAlpha = on * .5 * (.35 + .65 * N); ctx.drawImage(L.glow, l.x - 5 - px * 6, l.y - 5 - py * 3, 10, 10); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    // snow glints
    ctx.fillStyle = "#fff";
    for (const g of L.glints) { const a = Math.sin(t * g.f + g.p); if (a > .85) { ctx.globalAlpha = (a - .85) / .15; ctx.fillRect(g.x - px * 8 - 1.5, g.y - py * 4, 3, .8); ctx.fillRect(g.x - px * 8 - .4, g.y - py * 4 - 1.1, .8, 3); } }
    ctx.globalAlpha = 1;
    drawSnow(1, dt, wind);

    // the tree, snowman and branches
    lay(L.nearD, L.near, -14 - px * 10, -py * 5, W + 28, H);
    ctx.globalCompositeOperation = "lighter";
    for (const l of L.tl) { const on = .5 + .5 * Math.sin(t * l.f + l.p), x = l.x - px * 10, y = l.y - py * 5;
      ctx.globalAlpha = .4 + on * .6; ctx.fillStyle = l.c; ctx.beginPath(); ctx.arc(x, y, 1.6 * L.sc + .8, 0, 7); ctx.fill();
      ctx.globalAlpha = on * .55 * (.35 + .65 * N); ctx.drawImage(L.glow, x - 7, y - 7, 14, 14); }
    // the star on top
    const st = L.star, sx = st.x - px * 10, sy = st.y - py * 5, pulse = .85 + .15 * Math.sin(t * 2);
    ctx.globalAlpha = pulse * intro * (.45 + .55 * N); ctx.drawImage(L.glow, sx - st.r * 4, sy - st.r * 4, st.r * 8, st.r * 8);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(reduce ? 0 : t * .3); ctx.globalAlpha = .5 * pulse;
    ctx.fillStyle = "rgba(255,236,170,.8)"; ctx.fillRect(-st.r * 3, -.6, st.r * 6, 1.2); ctx.fillRect(-.6, -st.r * 3, 1.2, st.r * 6); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#ffe07a"; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? st.r * .42 : st.r; ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#fff6c8"; ctx.lineWidth = 1; ctx.stroke();

    // the strand of lights, swaying a little
    for (const sw of L.strand) {
      const sway = reduce ? 0 : Math.sin(t * .9 + sw.ph) * 2.2, yAt = u => sw.y0 + Math.sin(u * Math.PI) * (sw.dip + sway), xAt = u => sw.x0 + (sw.x1 - sw.x0) * u;
      ctx.strokeStyle = "#0b1a10"; ctx.lineWidth = 1.4; ctx.beginPath(); for (let k = 0; k <= 24; k++) { const u = k / 24; k ? ctx.lineTo(xAt(u), yAt(u)) : ctx.moveTo(xAt(u), yAt(u)); } ctx.stroke();
      for (const bl of sw.bulbs) { const x = xAt(bl.u), y = yAt(bl.u) + 2, on = .65 + .35 * Math.sin(t * 1.6 + bl.p);
        ctx.fillStyle = "#1e2a1e"; ctx.fillRect(x - 1.6, y - 1, 3.2, 3);
        ctx.save(); ctx.translate(x, y + 5); ctx.rotate(Math.sin(bl.u * 20) * .25);
        ctx.fillStyle = bl.c; ctx.globalAlpha = .55 + on * .45; ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 4.4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.ellipse(-.8, -1.4, .8, 1.4, 0, 0, 7); ctx.fill(); ctx.restore();
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = on * .7 * (.4 + .6 * N); ctx.drawImage(L.glow, x - 12, y - 7, 24, 24); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
    }
    drawSnow(2, dt, wind);
    // the Enter burst: ribbons and sparkles
    for (let i = bits.length - 1; i >= 0; i--) { const c = bits[i]; c.life += dt; if (c.life > c.max) { bits.splice(i, 1); continue; }
      c.vy += 380 * dt; c.vx *= .985; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.spin * dt; c.flip += c.ff * dt;
      const fl = Math.cos(c.flip); ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.scale(1, Math.max(.1, Math.abs(fl)));
      ctx.globalAlpha = Math.min(1, (c.max - c.life) / .4); ctx.fillStyle = fl > 0 ? c.c : c.c2;
      if (c.flake) { ctx.drawImage(L.flake, -c.w, -c.w, c.w * 2, c.w * 2); } else ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore(); }
    ctx.globalAlpha = 1;
    lay(L.vigD, L.vig, 0, 0, W, H);

    if (!shown) { shown = true; cv.classList.add("on"); }
    if (perfOn && now - born > 250) { perf.push(dt * 1000); if (perf.length >= 24) { perfOn = false; const med = perf.sort((a, b) => a - b)[12];
      if (med > 22 && D > 1) pendingQ = med > 30 ? 1 : Math.max(1, D - .5); } }
    if (!reduce || bits.length) raf = requestAnimationFrame(frame);
  }
  function start() { build(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  let rt = 0; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (gate.isConnected) { build(true); if (reduce) raf = requestAnimationFrame(frame); } }, 150); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else if (gate.isConnected) { last = 0; raf = requestAnimationFrame(frame); } });

  function burst(x, y) {
    const cols = [["#d8202c", "#7a0c12"], ["#1f8a4a", "#0c3a20"], ["#ffd34d", "#a8740c"], ["#f4f4f4", "#9aa4b0"]];
    for (let i = 0; i < 80; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 240 + Math.random() * 420, c = cols[i % 4], flake = Math.random() < .3;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.2 + Math.random() * .9, rot: Math.random() * 6.3, spin: (Math.random() - .5) * 14,
        flip: Math.random() * 6.3, ff: 5 + Math.random() * 9, w: flake ? 3 + Math.random() * 3 : 6 + Math.random() * 5, h: 3 + Math.random() * 3, c: c[0], c2: c[1], flake }); }
    for (const f of snow) if (f.z === 2) f.vy *= 1.6;
    if (SND.on) SND.jingle(.9);
  }

  /* ---------- sound: soft wind, a music-box melody now and then, sleigh bells (synthesized, off until turned on) ---------- */
  const SND = { on: false, ac: null, wind: null,
    ctx() { if (!this.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; this.ac = new A(); } if (this.ac.state === "suspended") this.ac.resume(); return this.ac; },
    noise(sec) { const ac = this.ac, b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.5; } return b; },
    start() { const ac = this.ctx(); if (!ac) return; this.on = true;
      if (!this.wind) { const s = ac.createBufferSource(); s.buffer = this.noise(6); s.loop = true; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 500; bp.Q.value = .5;
        const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 250; lfo.connect(lg).connect(bp.frequency); lfo.start();
        const g = ac.createGain(); g.gain.value = 0; s.connect(bp).connect(g).connect(ac.destination); s.start(); this.wind = g;
        this.mt = setInterval(() => { if (this.on) this.musicbox(); }, 16000); setTimeout(() => this.on && this.musicbox(), 1500); }
      this.wind.gain.setTargetAtTime(.09, ac.currentTime, 1.2); },
    stop() { this.on = false; if (this.wind) this.wind.gain.setTargetAtTime(0, this.ac.currentTime, .3); },
    tine(at, f, v) { const ac = this.ac, t = ac.currentTime + at; [1, 3.0, 5.2].forEach((m, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v / (1 + i * 2.5), t + .004); g.gain.exponentialRampToValueAtTime(.0006, t + 1.6 / (1 + i)); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.7); }); },
    // a few bars of a gentle original music-box tune
    musicbox() { const N = { G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784 };
      const tune = [["E5", 0], ["D5", .38], ["C5", .76], ["D5", 1.14], ["E5", 1.52], ["G5", 1.9], ["E5", 2.66], ["D5", 3.04], ["C5", 3.42], ["A4", 3.8], ["B4", 4.18], ["C5", 4.56], ["G4", 5.3]];
      for (const [n, at] of tune) this.tine(at, N[n], .05); },
    jingle(sec) { const ac = this.ac; if (!ac) return; const t0 = ac.currentTime;
      for (let i = 0, n = Math.round(sec * 14); i < n; i++) { const t = t0 + i / 14 + Math.random() * .02;
        [2900, 4100, 5600].forEach(f => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "square"; o.frequency.value = f * (1 + (Math.random() - .5) * .04);
          const bp = ac.createBiquadFilter(); bp.type = "highpass"; bp.frequency.value = 2400; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.012, t + .002); g.gain.exponentialRampToValueAtTime(.0004, t + .14);
          o.connect(bp).connect(g).connect(ac.destination); o.start(t); o.stop(t + .16); }); } }
  };

  start();
  document.documentElement.classList.add("tg-painted");

  /* ---------- hooks for the page ---------- */
  const SKEY = "dare-xmas-sound";
  const btn = document.getElementById("hwSound");
  const paintBtn = () => { if (btn) { btn.setAttribute("aria-pressed", SND.on); btn.setAttribute("aria-label", SND.on ? "Sound on. Tap to mute." : "Turn on sound"); } };
  function setSound(on) { on ? SND.start() : SND.stop(); try { localStorage.setItem(SKEY, on ? "1" : "0"); } catch (e) {} paintBtn(); }
  if (btn) btn.addEventListener("click", e => { e.stopPropagation(); setSound(!SND.on); });
  let wanted = false; try { wanted = localStorage.getItem(SKEY) === "1"; } catch (e) {}
  if (wanted) { const first = () => { removeEventListener("pointerdown", first, true); if (gate.isConnected) setSound(true); }; addEventListener("pointerdown", first, true); }
  paintBtn();
  window.DARETG = {
    burst(el) { const r = el.getBoundingClientRect(), g = gate.getBoundingClientRect(); burst(r.left + r.width / 2 - g.left, r.top + r.height / 2 - g.top); if (reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } },
    sleigh() { nextSleigh = 0; }
  };
})();
