/* DARE Arcade — New Year's enter page.
   Midnight over downtown Fort Worth from the Trinity: fireworks bloom over the skyline and mirror in the river, champagne bubbles rise,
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
    const wide = W > 700, yH = Math.round(H * (H > W * 1.15 ? .87 : .83));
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

    // skyline: downtown Fort Worth from Trinity Park, looking east past the West 7th bridge. The courthouse on its bluff
    // (north, on the left), the real towers at their real heights and in their real order, low filler between them,
    // the West 7th arches in front, and a low Historic Southside row on the south (right) edge.
    const sk = mk(W * D, H * D), s = sk.getContext("2d"); s.scale(D, D);
    const FRONT = "#05040c", BACK = "#0d0b1c";
    L.wins = []; L.front = []; L.back = [];
    const portrait = H > W * 1.15, u = Math.min(yH - H * (portrait ? .42 : .3), wide ? (portrait ? W * .6 : 1e9) : W * 1.1) / 567, WS = wide ? 1.45 : 1.5, X = f => W * f, ww = (f, min) => Math.max(min, W * f);
    const winGrid = (x0, x1, top, bot, o) => {
      for (let wy = top + (o.pad || 5); wy < bot - 4; wy += o.gy) for (let wx = x0 + 3; wx < x1 - o.cw - 2; wx += o.gx) {
        if (rnd() > o.p) continue;
        const warm = o.cool ? `rgba(${190 + rnd() * 40 | 0},${215 + rnd() * 30 | 0},255,` : `rgba(255,${200 + rnd() * 40 | 0},${120 + rnd() * 70 | 0},`;
        s.fillStyle = warm + (o.a * (.45 + rnd() * .55)) + ")"; s.fillRect(wx, wy, o.cw, o.ch);
        if (o.blink && rnd() < .05) L.wins.push({ x: wx, y: wy, w: o.cw, h: o.ch, p: rnd() * 6.3, f: .3 + rnd() * .8 });
      }
    };
    // draw one landmark: silhouette, a glass tint, windows clipped inside it, a faint lit edge, rim light, beacons
    const tower = (path, bx, bw, top, o) => {
      s.beginPath(); path(); s.fillStyle = FRONT; s.fill();
      s.save(); s.clip();
      if (o.glass) { const g = s.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, o.glass[0]); g.addColorStop(.55, o.glass[1]); g.addColorStop(1, o.glass[2] || o.glass[0]); s.fillStyle = g; s.fillRect(bx - 2, top - 2, bw + 4, yH - top + 4); }
      if (o.bands) { s.fillStyle = o.bands; for (let y = top + 3; y < yH; y += o.bandGap || 6) s.fillRect(bx, y, bw, 1); }
      winGrid(bx, bx + bw, top, yH, o.win);
      s.restore();
      s.lineWidth = 1; s.strokeStyle = o.edge || "rgba(255,215,150,.16)"; s.stroke();
      L.front.push([bx, top, bw, yH - top]);
      (o.beacons || []).forEach(([x, y]) => L.wins.push({ x: x - 1.5, y: y - 3, w: 3, h: 3, p: rnd() * 6.3, f: 1.4 + rnd(), red: true }));
    };

    const podium = (px, pw, ph, col) => {
      const g = s.createLinearGradient(0, yH - ph, 0, yH); g.addColorStop(0, col); g.addColorStop(1, "#0a0806");
      s.fillStyle = g; s.fillRect(px, yH - ph, pw, ph + 2); s.fillStyle = "rgba(255,225,180,.28)"; s.fillRect(px, yH - ph, pw, 1);
      for (let ry = yH - ph + 4; ry < yH - 4; ry += 7) for (let wx = px + 3; wx < px + pw - 6; wx += 7) if (rnd() < .55) { s.fillStyle = `rgba(255,${206 + rnd() * 30 | 0},150,${.45 + rnd() * .4})`; s.fillRect(wx, ry, 4, 3); }
      L.front.push([px, yH - ph, pw, ph]);
    };
    // back filler: a low, dim city behind the landmarks
    for (let x = -10; x < W + 10;) { const bw = (wide ? 30 : 20) + rnd() * (wide ? 60 : 36), bh = (90 + rnd() * 230) * u, top = yH - bh;
      s.fillStyle = BACK; s.fillRect(x, top, bw, bh + 2); L.back.push([x, top, bw, bh]);
      for (let wy = top + 5; wy < yH - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 5) if (rnd() < .07) { s.fillStyle = `rgba(255,214,150,${.18 + rnd() * .2})`; s.fillRect(wx, wy, 2, 3); }
      x += bw + rnd() * 6; }

    // the towers, heights in feet to scale, in their real left-to-right order as seen from Trinity Park looking east
    // past the West 7th bridge (north on the left): Wells Fargo, Bank of America, The Tower, Frost, 777 Main, Burnett, Omni.
    // Drawn back to front by distance, so the nearer towers overlap the farther ones.
    const T = wide ? [
      { k: "main777", f: .548, w: .046, ft: 525 }, { k: "omni", f: .86, w: .05, ft: 447 }, { k: "cc", f: .285, w: .05, ft: 477, ears: 1 },
      { k: "cc", f: .335, w: .055, ft: 547, ears: -1 }, { k: "tower", f: .455, w: .052, ft: 488 }, { k: "burnett", f: .725, w: .058, ft: 567 }, { k: "frost", f: .5, w: .04, ft: 368 }
    ] : [
      { k: "main777", f: .66, w: .1, ft: 525 }, { k: "cc", f: .38, w: .1, ft: 477, ears: 1 }, { k: "cc", f: .5, w: .11, ft: 547, ears: -1 }, { k: "burnett", f: .85, w: .13, ft: 567 }
    ];
    // low front filler between the towers so the base reads as a dense downtown
    for (let x = X(-.02); x < X(1.02);) { const bw = (wide ? 26 : 18) + rnd() * (wide ? 46 : 30), bh = (40 + rnd() * 110) * u, top = yH - bh;
      s.fillStyle = FRONT; s.fillRect(x, top, bw, bh + 2);
      for (let wy = top + 4; wy < yH - 3; wy += 6) for (let wx = x + 3; wx < x + bw - 4; wx += 5) if (rnd() < .2) { s.fillStyle = `rgba(255,${205 + rnd() * 30 | 0},140,${.35 + rnd() * .4})`; s.fillRect(wx, wy, 2, 3); }
      x += bw; }
    T.forEach(t => {
      const bw = ww(t.w * WS, 30), h = t.ft * u, x = X(t.f) - bw / 2, top = yH - h;
      if (t.k === "burnett") {
        // Burnett Plaza, the tallest: a dark Brutalist slab; on its west face (the side this view looks at) a cluster
        // of exposed elevator shafts, each stopping at a different height
        tower(() => { s.rect(x, top, bw, h + 2); }, x, bw, top,
          { glass: ["rgba(40,40,52,.5)", "rgba(14,14,22,.2)", "rgba(46,46,60,.45)"], bands: "rgba(200,200,220,.05)", bandGap: 5,
            win: { gx: 4, gy: 5, cw: 2, ch: 2, p: .12, a: .7, blink: true }, beacons: [[x + 3, top], [x + bw - 3, top]] });
        const sh = [[-.2, .62], [-.08, .78], [.04, .7], [.16, .55]];   // [offset from the left edge (x bw), height (x h)]
        sh.forEach(([o, hh], i) => { const sx = x + bw * o, sw = bw * .14, st = yH - h * hh;
          const g = s.createLinearGradient(sx, 0, sx + sw, 0); g.addColorStop(0, "#1c1b26"); g.addColorStop(.5, "#2a2936"); g.addColorStop(1, "#121118");
          s.fillStyle = g; s.fillRect(sx, st, sw, yH - st + 2); s.fillStyle = "rgba(255,225,190,.3)"; s.fillRect(sx, st, sw, 1);
          s.fillStyle = "rgba(0,0,0,.35)"; for (let y = st + 8; y < yH; y += 14) s.fillRect(sx, y, sw, 1);
          L.front.push([sx, st, sw, yH - st]); });
      } else if (t.k === "cc") {
        // City Center (Paul Rudolph): reflective gray glass on a pinwheel plan; at the top the projecting "ears"
        // step around the shaft with chamfered corners and cut balconies
        const d = t.ears, ear = bw * .26, c = bw * .16;
        const path = () => { const L0 = x, R0 = x + bw;
          s.moveTo(L0, yH);
          if (d > 0) { s.lineTo(L0, top + h * .16); s.lineTo(L0 - ear, top + h * .16); s.lineTo(L0 - ear, top + h * .07 + c); s.lineTo(L0 - ear + c, top + h * .07); s.lineTo(L0, top + h * .07); }
          else { s.lineTo(L0, top + h * .09); }
          s.lineTo(L0, top + c); s.lineTo(L0 + c, top); s.lineTo(R0 - bw * .45, top); s.lineTo(R0 - bw * .45, top + h * .03); s.lineTo(R0 - c, top + h * .03); s.lineTo(R0, top + h * .03 + c);
          if (d < 0) { s.lineTo(R0, top + h * .08); s.lineTo(R0 + ear - c, top + h * .08); s.lineTo(R0 + ear, top + h * .08 + c); s.lineTo(R0 + ear, top + h * .18); s.lineTo(R0, top + h * .18); }
          s.lineTo(R0, yH); s.closePath(); };
        tower(path, x - ear, bw + ear * 2, top,
          { glass: ["rgba(120,124,140,.32)", "rgba(30,32,44,.12)", "rgba(150,154,170,.3)"], bands: "rgba(210,215,235,.07)", bandGap: 4, edge: "rgba(220,225,240,.18)",
            win: { gx: 4, gy: 4, cw: 2, ch: 2, p: .07, a: .6, cool: true, blink: true }, beacons: [[x + bw * .3, top]] });
        // the cut balconies: dark notches in the upper floors
        s.fillStyle = "rgba(0,0,4,.7)"; for (let i = 0; i < 3; i++) s.fillRect(x + bw * (d > 0 ? .62 : .12), top + h * (.05 + i * .035), bw * .26, 2);
      } else if (t.k === "main777") {
        // 777 Main: a flat-topped glass office tower (its top isn't documented as anything more)
        tower(() => { s.rect(x, top, bw, h + 2); }, x, bw, top,
          { glass: ["rgba(70,84,110,.3)", "rgba(16,20,36,.1)", "rgba(90,104,130,.3)"], bands: "rgba(170,190,230,.07)", bandGap: 5,
            win: { gx: 4, gy: 5, cw: 2, ch: 2, p: .12, a: .7, cool: true, blink: true }, beacons: [[x + bw / 2, top]] });
        s.fillStyle = FRONT; s.fillRect(x + bw * .2, top - h * .02, bw * .6, h * .02 + 1);
      } else if (t.k === "tower") {
        // The Tower: an octagonal tower in green-tinted glass, its columns and floor-edge beams exposed like a basket,
        // on a five-story limestone base. Three faces show: the front one, and an angled face on each side.
        const sideW = bw * .22, baseH = Math.max(10, 5 * 13 * u);
        tower(() => { s.rect(x, top, bw, h + 2); }, x, bw, top,
          { glass: ["rgba(40,90,80,.42)", "rgba(60,120,105,.22)", "rgba(30,70,64,.42)"], win: { gx: 5, gy: 6, cw: 2.5, ch: 3, p: .3, a: .85, blink: true }, edge: "rgba(170,240,215,.18)", beacons: [[x + bw / 2, top]] });
        s.fillStyle = "rgba(0,0,0,.28)"; s.fillRect(x, top, sideW, h); s.fillRect(x + bw - sideW, top, sideW, h);
        s.fillStyle = "rgba(200,240,225,.12)"; for (let y = top + 6; y < yH - baseH; y += 6) s.fillRect(x, y, bw, 1);
        for (const cx2 of [x + sideW, x + bw / 2, x + bw - sideW]) s.fillRect(cx2, top, 1, h - baseH);
        podium(x - bw * .18, bw * 1.36, baseH, "#2a241b");
      } else if (t.k === "omni") {
        // the Omni: blue-gray glass with an elegantly curved face, on a masonry base
        tower(() => { s.moveTo(x, yH); s.lineTo(x, top); s.lineTo(x + bw * .5, top); s.quadraticCurveTo(x + bw * 1.06, top + h * .08, x + bw, top + h * .42); s.lineTo(x + bw, yH); s.closePath(); }, x, bw, top,
          { glass: ["rgba(80,110,140,.36)", "rgba(20,30,46,.12)", "rgba(100,140,170,.34)"], bands: "rgba(170,210,240,.07)", bandGap: 5,
            win: { gx: 5, gy: 6, cw: 2.5, ch: 3, p: .26, a: .8, blink: true } });
        podium(x - bw * .2, bw * 1.4, Math.max(8, 4 * 13 * u), "#1c1915");
      } else if (t.k === "frost") {
        // Frost Tower: a quiet contemporary tower in bluish glass with metal panels and louvers
        tower(() => { s.rect(x, top, bw, h + 2); }, x, bw, top,
          { glass: ["rgba(70,110,170,.36)", "rgba(16,26,52,.12)", "rgba(100,140,200,.32)"], bands: "rgba(170,200,250,.08)", bandGap: 4,
            win: { gx: 4, gy: 5, cw: 2, ch: 2, p: .1, a: .6, cool: true } });
        s.fillStyle = "rgba(190,200,215,.22)"; for (const fy of [.02, .5]) s.fillRect(x, top + h * fy, bw, 3);
        s.fillStyle = "rgba(0,0,0,.25)"; s.fillRect(x + bw * .78, top, bw * .22, h);
      }
    });

    // the Tarrant County Courthouse on its bluff above the river: pink granite, floodlit, with its clock tower
    {
      const cx = X(wide && !portrait ? .16 : .15), cw = Math.min(W * (wide && !portrait ? .22 : .3), 420), cu = Math.min(u * 1.6, cw / (194 * 1.25)), bx = cx - cw / 2;   // the real building is wider than its tower is tall
      const bluffH = yH * (wide ? .045 : .04), base = yH - bluffH, bodyH = 62 * cu, top = base - bodyH;
      // floodlight glow
      const fl = b.createRadialGradient(cx, base - bodyH * .6, 4, cx, base - bodyH * .6, cw * .9);
      fl.addColorStop(0, "rgba(255,150,140,.2)"); fl.addColorStop(1, "rgba(255,150,140,0)"); b.fillStyle = fl; b.beginPath(); b.arc(cx, base - bodyH * .6, cw * .9, 0, 6.3); b.fill();
      // the bluff, with trees along its edge
      s.fillStyle = "#030208"; s.beginPath(); s.moveTo(bx - cw * .5, yH + 1); s.quadraticCurveTo(bx - cw * .2, base, bx + cw * .05, base); s.lineTo(bx + cw * .95, base);
      s.quadraticCurveTo(bx + cw * 1.2, base, bx + cw * 1.55, yH + 1); s.closePath(); s.fill();
      for (let tx = bx - cw * .35; tx < bx + cw * 1.4; tx += 7 + rnd() * 6) { const ty = tx < bx + cw * .05 ? base + (yH - base) * Math.pow((bx + cw * .05 - tx) / (cw * .4), 1.6) : tx > bx + cw * .95 ? base + (yH - base) * Math.pow((tx - bx - cw * .95) / (cw * .6), 1.6) : base;
        s.beginPath(); s.arc(tx, Math.min(yH, ty) - 2, 4 + rnd() * 4, 0, 6.3); s.fill(); }
      const granite = s.createLinearGradient(0, top - 40 * cu, 0, base); granite.addColorStop(0, "#8a4e58"); granite.addColorStop(.6, "#5a2e3a"); granite.addColorStop(1, "#2a1420");
      s.fillStyle = granite;
      // main block, end pavilions with pediments, centre pavilion
      s.fillRect(bx, top, cw, bodyH);
      const pav = (px, pw, extra) => { s.fillRect(px, top - extra, pw, bodyH + extra); s.beginPath(); s.moveTo(px - 1, top - extra); s.lineTo(px + pw / 2, top - extra - pw * .22); s.lineTo(px + pw + 1, top - extra); s.closePath(); s.fill(); };
      pav(bx, cw * .13, 8 * cu); pav(bx + cw * .87, cw * .13, 8 * cu); pav(cx - cw * .11, cw * .22, 12 * cu);
      // arched windows, lit warm
      for (let r = 0; r < 3; r++) for (let wx = bx + cw * .03; wx < bx + cw * .97; wx += cw / 26) { s.fillStyle = `rgba(255,${210 + rnd() * 30 | 0},150,${.5 + rnd() * .4})`;
        const wy = top + bodyH * (.18 + r * .28), wh = bodyH * .14, wwid = cw / 26 * .42; s.fillRect(wx, wy + wwid / 2, wwid, wh - wwid / 2); s.beginPath(); s.arc(wx + wwid / 2, wy + wwid / 2, wwid / 2, Math.PI, 0); s.fill(); }
      // the clock tower: drum, clock faces, copper dome, lantern
      const tw = cw * .12, tTop = base - 194 * cu, dH = (194 - 62) * cu;
      s.fillStyle = granite; s.fillRect(cx - tw / 2, top - 12 * cu - dH * .4, tw, dH * .4 + 2);
      const dome = s.createLinearGradient(cx - tw, 0, cx + tw, 0); dome.addColorStop(0, "#4a3a28"); dome.addColorStop(.45, "#c8a060"); dome.addColorStop(1, "#3a2a1a");
      const dTop = top - 12 * cu - dH * .4;
      s.fillStyle = granite; s.fillRect(cx - tw * .62, dTop - tw * .9, tw * 1.24, tw * .9);    // clock stage
      s.fillStyle = dome; s.beginPath(); s.moveTo(cx - tw * .7, dTop - tw * .9); s.quadraticCurveTo(cx - tw * .7, dTop - tw * 2.1, cx, tTop + tw * .55);
      s.quadraticCurveTo(cx + tw * .7, dTop - tw * 2.1, cx + tw * .7, dTop - tw * .9); s.closePath(); s.fill();
      s.fillRect(cx - tw * .12, tTop + tw * .1, tw * .24, tw * .5); s.beginPath(); s.moveTo(cx - tw * .16, tTop + tw * .12); s.lineTo(cx, tTop - tw * .1); s.lineTo(cx + tw * .16, tTop + tw * .12); s.fill();
      // the clock face, glowing
      const cy2 = dTop - tw * .45, cr = tw * .32, cg = s.createRadialGradient(cx, cy2, 0, cx, cy2, cr * 2.4);
      cg.addColorStop(0, "rgba(255,240,205,.95)"); cg.addColorStop(.42, "rgba(255,226,170,.9)"); cg.addColorStop(.45, "rgba(255,200,130,.35)"); cg.addColorStop(1, "rgba(255,200,130,0)");
      s.fillStyle = cg; s.beginPath(); s.arc(cx, cy2, cr * 2.4, 0, 6.3); s.fill();
      s.strokeStyle = "rgba(60,30,20,.85)"; s.lineWidth = Math.max(1, cr * .14); s.beginPath(); s.moveTo(cx, cy2); s.lineTo(cx, cy2 - cr * .75); s.moveTo(cx, cy2); s.lineTo(cx + cr * .5, cy2 + cr * .1); s.stroke();
      s.fillStyle = "rgba(255,210,180,.35)"; s.fillRect(bx, top, cw, 1);
      L.front.push([bx, top, cw, bodyH * .6], [cx - tw / 2, dTop - tw * .9, tw, dH * .4]);
      L.court = { x: cx, y: tTop };
    }

    // a low Historic Southside row on the right edge: brick storefronts, a neon strip, café lights
    if (wide) {
      let x = X(.915);
      while (x < W + 10) { const bw = 26 + rnd() * 34, bh = (34 + rnd() * 40) * u, top = yH - bh;
        s.fillStyle = FRONT; s.fillRect(x, top, bw, bh + 2); s.fillRect(x - 1, top - 2, bw + 2, 2);
        for (let wx = x + 4; wx < x + bw - 6; wx += 9) { s.fillStyle = `rgba(255,${190 + rnd() * 40 | 0},120,${.5 + rnd() * .4})`; s.fillRect(wx, top + bh * .45, 5, bh * .3); }
        if (rnd() < .45) L.wins.push({ x: x + bw * .2, y: top + 4, w: bw * .6, h: 2, p: rnd() * 6.3, f: .5 + rnd(), neon: true });
        x += bw + 2; }
      for (let x2 = X(.915); x2 < W; x2 += 9) L.wins.push({ x: x2, y: yH - 70 * u + Math.sin(x2 * .09) * 3, w: 2, h: 2, p: x2, f: .6, cafe: true });
    }

    // the West 7th tied arches, in front of downtown, strung with lights; trail lights along the riverbank
    L.blights = [];
    const deck = yH - 2, b0 = X(wide ? .27 : .3), b1 = X(wide ? .8 : 1.03), nA = Math.max(2, Math.round((b1 - b0) / (wide ? 190 : 110))), aw = (b1 - b0) / nA, ah = aw * .22;
    L.bridge = [b0, b1];
    s.fillStyle = "#020107"; s.fillRect(b0, deck - 3, b1 - b0, 5);
    s.strokeStyle = "#020107";
    for (let i = 0; i < nA; i++) { const ax = b0 + i * aw;
      s.lineWidth = wide ? 3 : 2.2; s.beginPath(); s.moveTo(ax, deck - 2); s.quadraticCurveTo(ax + aw / 2, deck - ah * 2, ax + aw, deck - 2); s.stroke();
      s.lineWidth = 1; for (let k = 1; k < 8; k++) { const q = k / 8, hx = ax + aw * q, hy = deck - 2 - ah * 4 * q * (1 - q); s.beginPath(); s.moveTo(hx, hy); s.lineTo(hx, deck - 2); s.stroke(); }
      for (let k = 0; k <= 14; k++) { const q = k / 14; L.blights.push({ x: ax + aw * q, y: deck - 2 - ah * 4 * q * (1 - q) - 1, p: k * .7 + i }); } }
    for (let x = b0 + 4; x < b1; x += wide ? 16 : 12) L.blights.push({ x, y: deck - 3, p: x * .05, low: true });
    for (let x = 4; x < W; x += wide ? 22 : 16) if (x < b0 - 6 || x > b1 + 6) L.blights.push({ x, y: yH - 1, p: x * .07, trail: true });
    L.sky = sk;

    // rim light: the faces of the towers that catch each burst's flash
    const rim = mk(W * D, H * D), rc = rim.getContext("2d"); rc.scale(D, D);
    const lit = (list, a) => list.forEach(([x, top, bw, bh]) => { const g2 = rc.createLinearGradient(0, top, 0, top + bh * .7);
      g2.addColorStop(0, `rgba(255,236,210,${a})`); g2.addColorStop(1, "rgba(255,236,210,0)"); rc.fillStyle = g2; rc.fillRect(x, top, bw, bh * .7);
      rc.fillStyle = `rgba(255,246,230,${a * 1.6})`; rc.fillRect(x, top, bw, 1.2); });
    lit(L.back, .18); lit(L.front, .3);
    rc.globalCompositeOperation = "destination-in"; rc.setTransform(1, 0, 0, 1, 0, 0); rc.drawImage(sk, 0, 0);
    L.rim = rim;

    // the river: dark water under the skyline (the live sky is mirrored into it each frame)
    const wt = mk(W * D, H * D), w = wt.getContext("2d"); w.scale(D, D);
    const wg = w.createLinearGradient(0, yH, 0, H); wg.addColorStop(0, "rgba(10,18,48,.42)"); wg.addColorStop(.4, "rgba(5,9,28,.7)"); wg.addColorStop(1, "rgba(1,2,10,.92)");
    w.fillStyle = wg; w.fillRect(0, yH, W, H - yH);
    // the Trinity's current: ripples that drift downstream (left to right), longer and faster the nearer they are
    L.ripples = [];
    for (let i = 0, n = wide ? 260 : 140; i < n; i++) { const k = Math.pow(rnd(), .8), y = yH + 3 + k * (H - yH - 3);
      L.ripples.push({ x: rnd() * W, y, k, len: (10 + rnd() * 46) * (.35 + k * 1.7), sp: (16 + rnd() * 22) * (.35 + k * 1.3), a: .14 + rnd() * .26, p: rnd() * 6.3, blue: rnd() < .55 }); }
    const hl = w.createLinearGradient(0, 0, W, 0); hl.addColorStop(0, "rgba(255,200,140,0)"); hl.addColorStop(.5, "rgba(255,200,140,.4)"); hl.addColorStop(1, "rgba(255,200,140,0)");
    w.fillStyle = hl; w.fillRect(0, yH, W, 1);
    L.water = wt;
    L.refl = mk(W * .5, Math.min(H - yH, yH) * .5);

    // soft glow sprite
    const gs = mk(64, 64), gg = gs.getContext("2d"), rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(.25, "rgba(255,255,255,.55)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    gg.fillStyle = rg; gg.fillRect(0, 0, 64, 64); L.glow = gs;
    // tinted glow sprites per palette colour (cheap to draw thousands of times)
    { const c = mk(32, 32), x = c.getContext("2d"), q = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, "rgba(235,248,255,1)"); q.addColorStop(.2, "rgba(70,160,255,.95)"); q.addColorStop(.55, "rgba(30,110,255,.3)"); q.addColorStop(1, "rgba(20,90,255,0)"); x.fillStyle = q; x.fillRect(0, 0, 32, 32); L.blue = c; }
    L.tint = PAL.map(([r, g2, b2]) => { const c = mk(32, 32), x = c.getContext("2d"), q = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(.18, `rgba(${r},${g2},${b2},.95)`); q.addColorStop(.5, `rgba(${r},${g2},${b2},.28)`); q.addColorStop(1, `rgba(${r},${g2},${b2},0)`);
      x.fillStyle = q; x.fillRect(0, 0, 32, 32); return c; });
    // a champagne bubble
    const bb = mk(32, 32), bx = bb.getContext("2d");
    bx.strokeStyle = "rgba(255,236,190,.7)"; bx.lineWidth = 1.4; bx.beginPath(); bx.arc(16, 16, 13, 0, 6.3); bx.stroke();
    bx.fillStyle = "rgba(255,236,190,.12)"; bx.fill(); bx.fillStyle = "rgba(255,255,255,.85)"; bx.beginPath(); bx.arc(11, 11, 3, 0, 6.3); bx.fill();
    L.bubble = bb;
    const sm = mk(64, 64), smx = sm.getContext("2d"), sg = smx.createRadialGradient(32, 32, 0, 32, 32, 32);
    sg.addColorStop(0, "rgba(200,196,220,.55)"); sg.addColorStop(.5, "rgba(170,160,200,.22)"); sg.addColorStop(1, "rgba(150,140,190,0)");
    smx.fillStyle = sg; smx.fillRect(0, 0, 64, 64); L.smoke = sm;
    // the year, written in sparks: sample a rendered "2027" into points
    const yr = String(+document.documentElement.dataset.nyYear || 2027), tc = mk(240, 90), tx2 = tc.getContext("2d");
    let fam = "sans-serif"; try { fam = getComputedStyle(document.querySelector(".g-title")).fontFamily || fam; } catch (e) {}
    tx2.fillStyle = "#fff"; tx2.textAlign = "center"; tx2.textBaseline = "middle"; tx2.font = `80px ${fam}`; tx2.fillText(yr, 120, 47);
    const td = tx2.getImageData(0, 0, 240, 90).data, pts = [], step = 4;
    for (let y = 0; y < 90; y += step) for (let x = 0; x < 240; x += step) if (td[(y * 240 + x) * 4 + 3] > 140) pts.push([x - 120, y - 45]);
    L.yearPts = pts;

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
    const x0 = tx + (Math.random() - .5) * 40;
    rockets.push({ x: x0, y: L.yH + 4, tx, ty, t: 0, T, c: Math.floor(Math.random() * PAL.length), kind: kind || pickKind(), trail: [] });
    blooms.push({ x: x0, y: L.yH + 2, c: 5, life: 0, max: .45, r: L.wide ? 34 : 24 });   // the launch flare off the riverbank
  }
  function pickKind() { const r = Math.random(); return r < .3 ? "peony" : r < .48 ? "willow" : r < .62 ? "ring" : r < .74 ? "crackle" : r < .87 ? "crossette" : "palm"; }
  let blooms = [], smoke = [], shooting = null, nextShoot = 6, nextYear = 7;
  function yearShow() {   // the new year, spelled out across the sky in gold
    const pts = L.yearPts; if (!pts || !pts.length || sparks.length > MAXSP()) return;
    const span = Math.min(W * (L.wide ? .44 : .66), 420), sc = span / 200, cx = W / 2, cy = L.yH * (L.wide ? .17 : .18);
    const ox = cx, oy = cy + 30, drag = 3.2;
    for (const [px0, py0] of pts) {
      const tx = cx + px0 * sc + (Math.random() - .5) * 1.5, ty = cy + py0 * sc + (Math.random() - .5) * 1.5;
      sparks.push({ x: ox, y: oy, vx: (tx - ox) * drag, vy: (ty - oy) * drag, life: 0, max: 3.4 + Math.random() * .6, c: Math.random() < .2 ? 1 : 0, drag, g: 9,
        s: (L.wide ? 2.4 : 1.9), tw: Math.random() * 6.3, hold: true });
    }
    blooms.push({ x: ox, y: oy, c: 0, life: 0, max: 1.1, r: span * .9 });
    flash = Math.min(1, flash + .8); flashC = PAL[0];
    if (SND.on) { SND.boom(.5, true); }
  }
  function explode(r) {
    if (sparks.length > MAXSP()) return;
    const scale = L.wide ? 1 : .72, c = r.c, c2 = Math.random() < .35 ? Math.floor(Math.random() * PAL.length) : c;
    const n = r.kind === "ring" ? 64 : r.kind === "palm" ? 26 : r.kind === "willow" ? 90 : r.kind === "crossette" ? 40 : 110;
    const base = (r.kind === "willow" ? 150 : r.kind === "palm" ? 240 : 210) * scale * (.8 + Math.random() * .45);
    const tilt = Math.random() * 6.3, squash = .55 + Math.random() * .4;
    blooms.push({ x: r.x, y: r.y, c, life: 0, max: .9, r: base * 1.1 });
    if (smoke.length < 26) for (let i = 0; i < 3; i++) smoke.push({ x: r.x + (Math.random() - .5) * base * .5, y: r.y + (Math.random() - .5) * base * .4, r: base * (.5 + Math.random() * .5), life: 0, max: 7 + Math.random() * 4, vx: 4 + Math.random() * 6 });
    for (let i = 0; i < n; i++) {
      let a = i / n * 6.3 + Math.random() * .06, v = base * (r.kind === "ring" ? 1 : .35 + Math.random() * .7);
      let vx = Math.cos(a) * v, vy = Math.sin(a) * v;
      if (r.kind === "ring") { const rx = vx, ry = vy * squash; vx = rx * Math.cos(tilt) - ry * Math.sin(tilt); vy = rx * Math.sin(tilt) + ry * Math.cos(tilt); }
      sparks.push({ x: r.x, y: r.y, vx, vy, life: 0, max: (r.kind === "willow" ? 2.6 : r.kind === "palm" ? 1.9 : 1.45) * (.75 + Math.random() * .5),
        c: i % 3 === 0 ? c2 : c, drag: r.kind === "willow" ? 1.7 : 1.15, g: r.kind === "willow" ? 70 : 95, s: (r.kind === "palm" ? 3.4 : 2.4) * scale + Math.random(),
        crackle: r.kind === "crackle", tw: Math.random() * 6.3, trail: r.kind === "palm" || r.kind === "willow", split: r.kind === "crossette" && i % 4 === 0 });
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
  let opened = false, still = false, last = 0, raf = 0, born = 0, perf = [], perfOn = true, shown = false, nextLaunch = .5, flash = 0, flashC = PAL[0], volley = 0;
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

    // an opening volley, the year in sparks now and then, and a shooting star
    if (!reduce && !opened && now - born > 500) { opened = true; for (let i = 0; i < 5; i++) setTimeout(() => gate.isConnected && launch(W * (.14 + i * .18), L.yH * (.14 + (i % 2) * .14), ["peony", "ring", "willow", "ring", "peony"][i]), i * 170); nextLaunch = t + 2.2; }
    if (!reduce && (now - born) / 1000 > nextYear) { nextYear = (now - born) / 1000 + (FINALE ? 15 : 22); yearShow(); nextLaunch = Math.max(nextLaunch, t + 2.4); }
    if (!reduce && (now - born) / 1000 > nextShoot && !shooting) { nextShoot = (now - born) / 1000 + 8 + Math.random() * 8;
      shooting = { x: W * (.1 + Math.random() * .5), y: yH * (.05 + Math.random() * .2), vx: 520 + Math.random() * 300, vy: 120 + Math.random() * 90, life: 0 }; }
    if (shooting) { shooting.life += dt; shooting.x += shooting.vx * dt; shooting.y += shooting.vy * dt; const k = shooting.life / .9;
      if (k >= 1) shooting = null; else { const a = Math.sin(k * Math.PI), g3 = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - shooting.vx * .16, shooting.y - shooting.vy * .16);
        g3.addColorStop(0, `rgba(255,250,235,${a})`); g3.addColorStop(1, "rgba(255,250,235,0)"); ctx.strokeStyle = g3; ctx.lineWidth = 1.4; ctx.beginPath();
        ctx.moveTo(shooting.x, shooting.y); ctx.lineTo(shooting.x - shooting.vx * .16, shooting.y - shooting.vy * .16); ctx.stroke(); } }
    // drifting smoke from earlier bursts, lit up by each new flash
    for (let i = smoke.length - 1; i >= 0; i--) { const m = smoke[i]; m.life += dt; if (m.life > m.max) { smoke.splice(i, 1); continue; }
      m.x += m.vx * dt; m.y += 2 * dt; m.r += 3 * dt; const k = m.life / m.max, a = Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (1 - k);
      ctx.globalAlpha = a * (.07 + flash * .22); ctx.drawImage(L.smoke, m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); }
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
    // the glow each burst throws into the air around it
    for (let i = blooms.length - 1; i >= 0; i--) { const b2 = blooms[i]; b2.life += dt; const k = b2.life / b2.max; if (k >= 1) { blooms.splice(i, 1); continue; }
      ctx.globalAlpha = .55 * (1 - k) * (1 - k); const r2 = b2.r * (.7 + k * .5); ctx.drawImage(L.tint[b2.c], b2.x - r2, b2.y - r2, r2 * 2, r2 * 2); }
    ctx.globalAlpha = 1;
    // rockets rising, with a fizzing trail
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.t += dt; const k = Math.min(1, r.t / r.T), e = 1 - Math.pow(1 - k, 2.2);
      const y0 = yH + 4, x = r.x + (r.tx - r.x) * e, y = y0 + (r.ty - y0) * e;
      r.trail.push([x, y]); if (r.trail.length > 10) r.trail.shift();
      for (let j = 0; j < r.trail.length; j++) { const [tx, ty] = r.trail[j], a = j / r.trail.length; ctx.globalAlpha = a * .7; ctx.drawImage(L.tint[5], tx - 3, ty - 3, 6, 6); }
      ctx.globalAlpha = 1; ctx.drawImage(L.glow, x - 4, y - 4, 8, 8);
      if (Math.random() < .7 && sparks.length < MAXSP()) sparks.push({ x, y, vx: (Math.random() - .5) * 30, vy: 20 + Math.random() * 30, life: 0, max: .4 + Math.random() * .4, c: 5, drag: 2, g: 60, s: .9, tw: Math.random() * 6.3, ember: true });
      if (k >= 1) { rockets.splice(i, 1); explode({ x, y, c: r.c, kind: r.kind }); }
    }
    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]; if (!reduce) p.life += dt;
      if (p.life > p.max) { sparks.splice(i, 1); continue; }
      if (!reduce) { const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      if (p.split && p.life > p.max * .42) {   // crossette: each star cracks into four
        sparks.splice(i, 1); const sv = 70 * (L.wide ? 1 : .75), a0 = Math.random() * 6.3;
        for (let q = 0; q < 4; q++) { const aa = a0 + q * Math.PI / 2; sparks.push({ x: p.x, y: p.y, vx: Math.cos(aa) * sv + p.vx * .3, vy: Math.sin(aa) * sv + p.vy * .3, life: 0, max: .8 + Math.random() * .3, c: p.c, drag: 1.4, g: 80, s: p.s * .9, tw: 0, trail: true }); }
        continue;
      }
      const k = 1 - p.life / p.max;
      let a = Math.min(1, k * 1.6);
      if (p.hold) a = Math.min(1, k * 2.2) * (k < .35 ? (.55 + .45 * Math.sin(t * 18 + p.tw)) : 1);
      if (p.crackle && k < .55) a *= Math.sin(t * 40 + p.tw) > 0 ? 1 : .1;
      else if (k < .3) a *= .6 + .4 * Math.sin(t * 22 + p.tw);
      const sz = p.s * (.85 + k * 1.25);
      // a short streak behind fast stars, then the star itself with a white-hot core while it's young
      const sp2 = Math.abs(p.vx) + Math.abs(p.vy);
      if ((p.trail || sp2 > 60) && !p.ember) { const n2 = p.trail ? 3 : 2;
        for (let q = 1; q <= n2; q++) { ctx.globalAlpha = a * (.42 - q * .11); const f = q * (p.trail ? .035 : .022), s2 = sz * (1 - q * .18);
          ctx.drawImage(L.tint[p.c], p.x - p.vx * f - s2, p.y - p.vy * f - s2, s2 * 2, s2 * 2); } }
      ctx.globalAlpha = a; ctx.drawImage(L.tint[p.c], p.x - sz, p.y - sz, sz * 2, sz * 2);
      if (k > .86 && !p.ember && !p.hold) { ctx.globalAlpha = a * (k - .86) * 4; ctx.drawImage(L.glow, p.x - sz * .45, p.y - sz * .45, sz * .9, sz * .9); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";

    // skyline, with windows and red beacons blinking
    ctx.drawImage(L.sky, -px * 4, -py * 2, W, H);
    ctx.globalCompositeOperation = "lighter";
    if (flash > .02) { ctx.globalAlpha = Math.min(1, flash * .9); ctx.drawImage(L.rim, -px * 4, -py * 2, W, H); ctx.globalAlpha = 1; }
    for (const b3 of L.blights) { const z = b3.trail ? 4 : b3.low ? 7 : 8;
      const a = b3.trail ? .35 + .15 * Math.sin(t * 1.3 + b3.p) : b3.low ? .75 + .2 * Math.sin(t * 1.1 + b3.p) : .7 + .3 * Math.sin(t * 2.2 + b3.p);
      ctx.globalAlpha = a; ctx.drawImage(b3.trail ? L.tint[4] : L.blue, b3.x - z / 2 - px * 4, b3.y - z / 2 - py * 2, z, z); }
    ctx.globalAlpha = 1;
    for (const w of L.wins) { const a = .5 + .5 * Math.sin(t * w.f + w.p); ctx.fillStyle = w.red ? `rgba(255,60,60,${a > .7 ? .95 : .15})` : w.neon ? `rgba(255,70,110,${.55 + a * .4})` : w.cafe ? `rgba(255,224,160,${.45 + a * .35})` : `rgba(255,210,140,${a * .6})`; ctx.fillRect(w.x - px * 4, w.y - py * 2, w.w, w.h); }
    ctx.globalCompositeOperation = "source-over";

    // the river mirrors the sky (fireworks included), then darkens with depth
    // drawn in thin bands, each nudged sideways so the reflection shimmers like moving water
    // (one half-size copy of the sky per frame; the bands are cut from that copy, never from the live canvas)
    const depth = Math.min(H - yH, yH), band = 3, rs = .5, rc2 = L.refl.getContext("2d");
    rc2.globalCompositeOperation = "copy"; rc2.drawImage(cv, 0, (yH - depth) * D, W * D, depth * D, 0, 0, L.refl.width, L.refl.height);
    for (let y = 0; y < depth; y += band) { const src = depth - y - band; if (src < 0) break;
      const fall = 1 - y / depth, off = reduce ? 0 : Math.sin(t * 2.2 - y * .16) * (1.5 + y * .09) + Math.sin(t * 1.1 + y * .05) * 2.5;
      ctx.globalAlpha = .42 * fall * fall + .05; ctx.drawImage(L.refl, 0, src * rs, W * rs, band * rs, off, yH + y, W, band); }
    ctx.globalAlpha = 1;
    ctx.drawImage(L.water, 0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const bb0 = L.bridge;
    if (bb0) { ctx.save(); ctx.beginPath(); ctx.rect(0, yH, W, H - yH); ctx.clip(); ctx.globalAlpha = .32 + .06 * Math.sin(t * .8);   // a soft oval of blue light on the water
      ctx.drawImage(L.blue, bb0[0] - 60, yH - (H - yH) * .55, bb0[1] - bb0[0] + 120, (H - yH) * 1.5); ctx.restore(); ctx.globalAlpha = 1; }
    for (const r of L.ripples) {
      if (!reduce) { r.x += r.sp * dt; if (r.x > W + r.len) r.x = -r.len - Math.random() * 40; }
      const sw = .55 + .45 * Math.sin(t * (1.4 + r.k) + r.p), a = r.a * sw * (1 + flash * 1.5), yy = r.y + Math.sin(t * 1.8 + r.x * .02 + r.p) * (.6 + r.k * 1.6);
      ctx.fillStyle = r.blue ? `rgba(110,170,255,${a})` : `rgba(255,226,180,${a * .8})`; ctx.fillRect(r.x, yy, r.len, 1 + r.k * 1.2);
      ctx.fillStyle = `rgba(60,110,220,${a * .35})`; ctx.fillRect(r.x + r.len * .15, yy + 2 + r.k * 2, r.len * .7, 1);
      if (sw > .93) { ctx.globalAlpha = (sw - .93) * 12 * r.a * 2; ctx.drawImage(L.glow, r.x + r.len * .5 - 3, yy - 3, 6, 6); ctx.globalAlpha = 1; }
    }
    // each arch light drops a broken, wavering blue streak down the water
    for (let i = 0; i < L.blights.length; i += 2) { const b3 = L.blights[i]; if (b3.trail) continue;
      for (let d = 0; d < 9; d++) { const yy = yH + 3 + d * (H - yH) * .075; if (yy > H) break;
        const off = reduce ? 0 : Math.sin(t * 3.2 + d * .9 + b3.p) * (1 + d * .55);
        ctx.globalAlpha = (b3.low ? .22 : .32) * (1 - d / 9) * (.6 + .4 * Math.sin(t * 5 + d + b3.p)); ctx.drawImage(L.blue, b3.x + off - 3 - px * 4, yy, 6, 4 + d * .6); } }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";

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
