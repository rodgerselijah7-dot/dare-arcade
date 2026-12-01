/* DARE Arcade — Christmas enter page.
   A snowy Christmas village that follows the visitor's clock: a sunny snowy day, a pink winter sunset, and a starry
   Christmas night with the northern lights. Everything is painted once in daylight; the night is the same painting in
   moonlight, with windows, lamps and lights glowing on top.
   Hooks: window.DARETG.burst(el) for the Enter tap, DARETG.sleigh() to send Santa now, sound on #hwSound. */
(function () {
  const gate = document.getElementById("gate"), host = gate && gate.querySelector(".tg");
  if (!host) return;
  const cv = document.createElement("canvas");
  cv.className = "tg-cv"; cv.setAttribute("aria-hidden", "true");
  host.appendChild(cv);
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const LIGHTS = ["#ff3b3b", "#ffc93a", "#2fd46a", "#3aa0ff", "#ff6ad0"];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  let W = 0, H = 0, D = 1, QMAX = 2, pendingQ = 0, L = {};
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let sd = 1225;
  const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
  const layer = () => { const c = mk(W * D, H * D), g = c.getContext("2d"); g.scale(D, D); return [c, g]; };

  // smooth value noise with octaves, for rock, moon and aurora textures
  function makeNoise(seed) {
    const p = new Uint8Array(512), v = new Float32Array(256); let s = seed >>> 0;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 256; i++) { p[i] = i; v[i] = r(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 256; i++) p[i + 256] = p[i];
    const f = t => t * t * (3 - 2 * t);
    const n = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), xi = X & 255, yi = Y & 255, u = f(x - X), w = f(y - Y);
      const a = v[p[xi + p[yi]]], b = v[p[xi + 1 + p[yi]]], c = v[p[xi + p[yi + 1]]], d = v[p[xi + 1 + p[yi + 1]]];
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; };
    return (x, y, oct = 4) => { let t = 0, a = .5, fr = 1, nm = 0; for (let o = 0; o < oct; o++) { t += a * n(x * fr, y * fr); nm += a; a *= .5; fr *= 2.03; } return t / nm; };
  }
  const NZ = makeNoise(2025);

  // the moonlit copy of a painted layer: drain some colour, multiply by cool blue, keep the layer's own shape
  function nightCopy(src, col, desat) {
    const c = mk(src.width, src.height), g = c.getContext("2d");
    g.drawImage(src, 0, 0);
    if (desat) { g.globalCompositeOperation = "saturation"; g.globalAlpha = desat; g.fillStyle = "#808080"; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; }
    g.globalCompositeOperation = "multiply"; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "destination-in"; g.drawImage(src, 0, 0); return c;
  }

  /* ---------- painters ---------- */
  // a detailed pine: drooping branch tiers shaded light-to-dark, each carrying a rounded cap of snow
  function pine(g, x, base, h, w, C, snowAmt = 1, detail = 1) {
    const trunkH = h * .07, Hf = h - trunkH, tiers = clamp(Math.round(h / 16), 3, 8);
    g.fillStyle = C.trunk; g.fillRect(x - w * .04, base - trunkH - 3, w * .08, trunkH + 4);
    for (let i = 0; i < tiers; i++) {
      const u = i / tiers, yb = base - trunkH - Hf * u * .86, yt = i === tiers - 1 ? base - h : yb - Hf * (1.85 / tiers);
      const hw = w / 2 * Math.pow(1 - u, .92) + w * .03, th = yb - yt;
      const gr = g.createLinearGradient(x - hw, 0, x + hw, 0); gr.addColorStop(0, C.dark); gr.addColorStop(.55, C.mid); gr.addColorStop(1, C.light);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, yt);
      g.quadraticCurveTo(x + hw * .45, yt + th * .55, x + hw, yb);
      const nf = clamp(Math.round(hw / 5), 3, 9);
      for (let k = 1; k <= nf; k++) { const x0 = x + hw - 2 * hw * (k - 1) / nf, x1 = x + hw - 2 * hw * k / nf;
        g.quadraticCurveTo((x0 + x1) / 2, yb + th * .1, x1, yb - (k < nf ? th * .06 : 0)); }
      g.quadraticCurveTo(x - hw * .45, yt + th * .55, x, yt); g.fill();
      if (detail && h > 70) {   // needle texture
        g.strokeStyle = C.dark; g.globalAlpha = .35; g.lineWidth = .8;
        for (let k = 0; k < hw * .8; k++) { const a = rnd(), xx = x + (rnd() * 2 - 1) * hw * .85 * (.3 + a * .7), yy = yt + th * (.35 + a * .6);
          g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + (xx < x ? -3 : 3), yy + 3); g.stroke(); }
        g.globalAlpha = 1;
      }
      if (snowAmt > 0) {
        const c = .5 * snowAmt, cy = yt + th * c, cw = hw * c;
        const sg = g.createLinearGradient(0, yt, 0, cy + th * .1); sg.addColorStop(0, C.snow); sg.addColorStop(1, C.snowShade);
        g.fillStyle = sg; g.beginPath(); g.moveTo(x, yt - .5);
        g.quadraticCurveTo(x + cw * .5, yt + th * c * .5, x + cw * 1.05, cy);
        const nb = clamp(Math.round(cw / 4), 2, 7);
        for (let k = 1; k <= nb; k++) { const x0 = x + cw - 2 * cw * (k - 1) / nb, x1 = x + cw - 2 * cw * k / nb;
          g.quadraticCurveTo((x0 + x1) / 2, cy + th * (.1 + .05 * Math.sin(k * 2.1 + i)), x1, cy - th * .02 * (k % 2)); }
        g.quadraticCurveTo(x - cw * .5, yt + th * c * .5, x, yt - .5); g.fill();
      }
    }
  }
  // a simple far pine (lots of them, kept cheap)
  function farPine(g, x, base, h, col, snow) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + h * .26, base); g.lineTo(x - h * .26, base); g.closePath(); g.fill();
    g.fillStyle = snow; for (let k = 0; k < 3; k++) { const y = base - h * (.85 - k * .27), w2 = h * .26 * (.15 + k * .27);
      g.beginPath(); g.moveTo(x, y - h * .08); g.lineTo(x + w2, y + h * .04); g.lineTo(x - w2, y + h * .04); g.closePath(); g.fill(); }
  }
  // soft cumulus: blue-grey undersides first, sunlit tops over them
  function cloud(g, x, y, w, lit, shade, a) {
    const puffs = []; for (let i = 0; i < 11; i++) { const u = i / 10, r = w * (.12 + .14 * Math.sin(u * Math.PI)) * (.8 + rnd() * .4); puffs.push([x - w / 2 + w * u, y - r * .35 * Math.sin(u * Math.PI) + (rnd() - .5) * w * .04, r]); }
    for (const [px, py, r] of puffs) { const gg = g.createRadialGradient(px, py + r * .35, 0, px, py + r * .35, r); gg.addColorStop(0, `rgba(${shade},${a * .9})`); gg.addColorStop(1, `rgba(${shade},0)`); g.fillStyle = gg; g.fillRect(px - r, py - r * .65, r * 2, r * 2); }
    for (const [px, py, r] of puffs) { const gg = g.createRadialGradient(px - r * .15, py - r * .2, 0, px, py, r * .9); gg.addColorStop(0, `rgba(${lit},${a})`); gg.addColorStop(.6, `rgba(${lit},${a * .55})`); gg.addColorStop(1, `rgba(${lit},0)`); g.fillStyle = gg; g.fillRect(px - r, py - r, r * 2, r * 2); }
  }
  // ice-crystal frost creeping in from a corner
  function frost(g, x, y, ang, len, depth) {
    if (depth < 0 || len < 3) return;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    for (let k = 1; k <= 3; k++) { const t = k / 4, bx = x + (x2 - x) * t, by = y + (y2 - y) * t;
      frost(g, bx, by, ang + 1.05, len * .34 * (1 - t * .4), depth - 1); frost(g, bx, by, ang - 1.05, len * .34 * (1 - t * .4), depth - 1); }
    frost(g, x2, y2, ang + (rnd() - .5) * .5, len * .55, depth - 1);
  }

  /* ---------- per-size layers ---------- */
  function build(keep) {
    W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight;
    D = Math.min(QMAX, window.devicePixelRatio || 1);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    sd = 1225;
    const wide = W > 700, yH = Math.round(H * (wide ? .72 : .74)), sc = clamp(Math.min(W / 1100, H / 760), .45, 1.25);
    L = { yH, wide, sc, emitPts: [] };
    const MR = clamp(W * .05, 24, 56);
    const moon = { x: wide ? W * .8 : W * .76, y: wide ? H * .17 : H * .15, R: MR };
    const sun = wide ? { x: W * .9, y: yH * .42, R: MR * .8 } : { x: W * .2, y: H * .2, R: MR * .8 };
    L.moon = moon; L.sun = sun;

    /* day sky: deep winter blue overhead, pale gold at the horizon, sun with bloom, sunlit clouds */
    const [ds, d] = layer();
    const dg = d.createLinearGradient(0, 0, 0, yH); dg.addColorStop(0, "#14549f"); dg.addColorStop(.42, "#3a86cf"); dg.addColorStop(.78, "#9fcaec"); dg.addColorStop(.94, "#e9eef0"); dg.addColorStop(1, "#f7ead6");
    d.fillStyle = dg; d.fillRect(0, 0, W, H);
    const bl = d.createRadialGradient(sun.x, sun.y, sun.R * .4, sun.x, sun.y, Math.max(W, H) * .55);
    bl.addColorStop(0, "rgba(255,252,236,1)"); bl.addColorStop(.05, "rgba(255,244,210,.55)"); bl.addColorStop(.25, "rgba(255,236,200,.1)"); bl.addColorStop(1, "rgba(255,236,200,0)");
    d.fillStyle = bl; d.fillRect(0, 0, W, H);
    d.save(); d.translate(sun.x, sun.y); d.globalCompositeOperation = "lighter";
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + rnd() * .2, len = sun.R * (4 + rnd() * 6);
      const rg = d.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len); rg.addColorStop(0, "rgba(255,247,222,.08)"); rg.addColorStop(1, "rgba(255,245,215,0)");
      d.fillStyle = rg; d.beginPath(); d.moveTo(0, 0); d.lineTo(Math.cos(a - .05) * len, Math.sin(a - .05) * len); d.lineTo(Math.cos(a + .05) * len, Math.sin(a + .05) * len); d.closePath(); d.fill(); }
    d.restore();
    const sd2 = d.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, sun.R); sd2.addColorStop(0, "#ffffff"); sd2.addColorStop(.85, "#ffffff"); sd2.addColorStop(1, "rgba(255,250,232,.95)");
    d.fillStyle = sd2; d.beginPath(); d.arc(sun.x, sun.y, sun.R, 0, 7); d.fill();
    const clouds = []; for (let tries = 0; clouds.length < (wide ? 6 : 4) && tries < 80; tries++) {
      const c = [rnd() * W, yH * (.08 + rnd() * .5), (wide ? 170 : 110) + rnd() * (wide ? 190 : 110)];
      if (Math.hypot(c[0] - sun.x, c[1] - sun.y) < c[2] * .7 + sun.R * 3) continue;            // keep the sun clear
      if (Math.abs(c[0] - W / 2) < W * (wide ? .24 : .5) - c[2] * .2 && c[1] > H * .17) continue;  // and the title
      clouds.push(c); }
    for (const [x, y, w] of clouds) cloud(d, x, y, w, "255,255,255", "176,198,226", .85);
    const hz = d.createLinearGradient(0, yH - H * .12, 0, yH); hz.addColorStop(0, "rgba(255,255,255,0)"); hz.addColorStop(1, "rgba(255,250,240,.55)");
    d.fillStyle = hz; d.fillRect(0, yH - H * .12, W, H * .12);
    L.dsky = ds;
    const sgw = mk(128, 128), sgx = sgw.getContext("2d"), sgr = sgx.createRadialGradient(64, 64, 0, 64, 64, 64);
    sgr.addColorStop(0, "rgba(255,255,250,1)"); sgr.addColorStop(.3, "rgba(255,252,235,.9)"); sgr.addColorStop(.36, "rgba(255,246,215,.35)"); sgr.addColorStop(1, "rgba(255,240,200,0)");
    sgx.fillStyle = sgr; sgx.fillRect(0, 0, 128, 128); L.sunGlow = sgw;

    /* night sky: deep blue, the Milky Way, coloured stars, moonlit cloud edges and a textured full moon */
    const [ns, b] = layer();
    const ng = b.createLinearGradient(0, 0, 0, yH); ng.addColorStop(0, "#01040f"); ng.addColorStop(.45, "#06163a"); ng.addColorStop(.82, "#10355a"); ng.addColorStop(1, "#24557a");
    b.fillStyle = ng; b.fillRect(0, 0, W, H);
    b.save(); b.translate(W * .1, yH * .9); b.rotate(-.75);
    const mwLen = Math.hypot(W, H);
    for (let i = 0; i < 90; i++) { const u = rnd(), x = u * mwLen, y = (rnd() - .5) * 60, rr = 40 + rnd() * 80; const a = .05 * NZ(u * 6, i * .3, 3) * Math.sin(u * Math.PI);
      const mg = b.createRadialGradient(x, y, 0, x, y, rr); mg.addColorStop(0, `rgba(170,190,255,${a})`); mg.addColorStop(1, "rgba(170,190,255,0)"); b.fillStyle = mg; b.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0, n = Math.round(mwLen * 1.5); i < n; i++) { b.globalAlpha = .12 + rnd() * .4; b.fillStyle = "#fff"; b.fillRect(rnd() * mwLen, (rnd() + rnd() + rnd() - 1.5) * 45, .7, .7); }
    b.restore(); b.globalAlpha = 1;
    for (let i = 0, n = Math.round(W * yH / 1300); i < n; i++) { const y = Math.pow(rnd(), 1.3) * yH * .92, big = rnd() < .05;
      b.globalAlpha = (1 - y / yH * .8) * (.3 + rnd() * .7); b.fillStyle = ["#ffffff", "#dce6ff", "#fff1dc", "#cfe0ff", "#ffe4e4"][Math.floor(rnd() * 5)];
      const x = rnd() * W, r = big ? 1.1 + rnd() * .6 : .35 + rnd() * .7; b.beginPath(); b.arc(x, y, r, 0, 7); b.fill();
      if (big) { b.globalAlpha *= .5; b.fillRect(x - r * 4, y - .25, r * 8, .5); b.fillRect(x - .25, y - r * 4, .5, r * 8); } }
    b.globalAlpha = 1;
    for (const [x, y, w] of clouds) cloud(b, x, y, w, "120,140,190", "20,32,70", .28);
    const mh = b.createRadialGradient(moon.x, moon.y, MR * .9, moon.x, moon.y, MR * 7); mh.addColorStop(0, "rgba(215,230,255,.38)"); mh.addColorStop(.25, "rgba(160,190,255,.1)"); mh.addColorStop(1, "rgba(150,180,255,0)");
    b.fillStyle = mh; b.fillRect(0, 0, W, H);
    // the moon, textured pixel by pixel: grey seas, craters, darker towards the rim
    const MS = Math.ceil(MR * 2 * D), mc = mk(MS, MS), mx = mc.getContext("2d"), im = mx.createImageData(MS, MS);
    for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) {
      const u = (i + .5) / MS * 2 - 1, v = (j + .5) / MS * 2 - 1, r2 = u * u + v * v; if (r2 > 1) continue;
      const nz = NZ(u * 2.2 + 7, v * 2.2 + 3, 5), sea = ss(.5, .7, nz), crater = NZ(u * 9, v * 9, 2), limb = Math.pow(1 - r2, .22);
      const k = (1 - sea * .17 - ss(.68, .8, crater) * .06 + (1 - ss(.15, .25, crater)) * .04) * (.74 + .26 * limb);
      const o = (j * MS + i) * 4; im.data[o] = 248 * k; im.data[o + 1] = 246 * k; im.data[o + 2] = 240 * k; im.data[o + 3] = 255 * clamp((1 - Math.sqrt(r2)) * MS * .5, 0, 1);
    }
    mx.putImageData(im, 0, 0);
    L.moonImg = mc;
    L.nsky = ns;

    /* dusk: a pink-and-gold winter sunset along the horizon */
    const [dk, k2] = layer();
    const kg = k2.createLinearGradient(0, yH * .15, 0, yH + 10); kg.addColorStop(0, "rgba(90,60,150,0)"); kg.addColorStop(.5, "rgba(214,110,160,.42)"); kg.addColorStop(.82, "rgba(255,160,120,.62)"); kg.addColorStop(1, "rgba(255,206,150,.78)");
    k2.fillStyle = kg; k2.fillRect(0, 0, W, yH + 10); L.dusk = dk;

    /* northern lights: curtains of vertical rays, green at the base fading to violet */
    L.aur = [0, 1].map(k => {
      const aw = W * 1.6, ah = yH * .62, c = mk(aw * D, ah * D), a = c.getContext("2d"); a.scale(D, D);
      a.globalCompositeOperation = "lighter";
      for (let x = 0; x < aw; x += 2) {
        const u = x / aw, base = ah * (.62 + .14 * Math.sin(u * 7 + k * 2) + .06 * Math.sin(u * 19 + k)), n = NZ(u * 14 + k * 9, k * 3, 3);
        const rayH = ah * (.25 + .55 * n), al = .05 + .16 * ss(.35, .75, NZ(u * 30 + k * 5, 1.5, 2));
        const lg = a.createLinearGradient(0, base - rayH, 0, base + 6);
        lg.addColorStop(0, "rgba(170,90,255,0)"); lg.addColorStop(.45, `rgba(120,140,255,${al * .35})`); lg.addColorStop(.85, `rgba(70,255,170,${al})`); lg.addColorStop(1, "rgba(80,255,180,0)");
        a.fillStyle = lg; a.fillRect(x, base - rayH, 2.4, rayH + 6);
      }
      return { c, w: aw, h: ah, y: yH * (k ? .06 : 0), sp: k ? 5 : 8, a: k ? .8 : 1 };
    });

    /* far: snowy mountains, lit on the side facing the light, rock showing on the steep faces; the far forest */
    const [far, f] = layer();
    const ridge = (y0, amp, seed, top, bot, shadeA) => {
      const pts = []; for (let x = -20; x <= W + 24; x += 3) { const n = NZ(x / (W * .28) + seed, seed, 4), r = 1 - Math.abs(2 * n - 1); pts.push([x, y0 - amp * (.2 + .8 * Math.pow(r, 1.6))]); }
      const lg = f.createLinearGradient(0, y0 - amp, 0, y0 + H * .05); lg.addColorStop(0, top); lg.addColorStop(1, bot);
      f.fillStyle = lg; f.beginPath(); f.moveTo(-20, H); pts.forEach(([x, y]) => f.lineTo(x, y)); f.lineTo(W + 24, H); f.closePath(); f.fill();
      const sl = pts.map((p, i) => { let s2 = 0, c = 0; for (let k = -3; k <= 3; k++) { const a = pts[i + k], b2 = pts[i + k + 1]; if (a && b2) { s2 += (b2[1] - a[1]) / 3; c++; } } return c ? s2 / c : 0; });
      const dep = amp * .9, Q = 4, shc = mk(Math.ceil(W / Q) + 8, Math.ceil(H / Q)), sx2 = shc.getContext("2d"); sx2.scale(1 / Q, 1 / Q);
      for (let i = 0; i < pts.length - 1; i++) {   // faces turned away from the light (light from the right) fall into soft blue shadow
        const [x, y] = pts[i], sh = clamp(-sl[i] * 1.3, 0, 1);
        if (sh > .02) { const sg = sx2.createLinearGradient(0, y, 0, y + dep); sg.addColorStop(0, `rgba(70,100,160,${shadeA * sh})`); sg.addColorStop(1, "rgba(70,100,160,0)"); sx2.fillStyle = sg; sx2.fillRect(x, y + 2, 3.4, dep); }
      }
      // drawn at quarter size and scaled up, so the shading melts smoothly across the slopes; kept inside the mountain
      const tmp = mk(W * D, H * D), tg2 = tmp.getContext("2d"); tg2.scale(D, D); tg2.imageSmoothingQuality = "high"; tg2.drawImage(shc, 0, 0, shc.width * Q, shc.height * Q);
      tg2.globalCompositeOperation = "destination-in"; tg2.beginPath(); tg2.moveTo(-20, H); pts.forEach(([x, y]) => tg2.lineTo(x, y)); tg2.lineTo(W + 24, H); tg2.closePath(); tg2.fill();
      f.save(); f.setTransform(1, 0, 0, 1, 0, 0); f.drawImage(tmp, 0, 0); f.restore();
      f.strokeStyle = "rgba(80,92,115,.22)"; f.lineWidth = 1;   // a little exposed rock on the steepest faces
      for (let i = 0; i < pts.length - 1; i += 2) if (Math.abs(sl[i]) > 1.1 && rnd() < .3) { const [x, y] = pts[i]; f.beginPath(); f.moveTo(x, y + 5); f.quadraticCurveTo(x + 2, y + amp * .12, x + (rnd() - .5) * 6, y + amp * (.15 + rnd() * .15)); f.stroke(); }
    };
    ridge(yH - H * .085, H * .16, 3.1, "#ffffff", "#9fb9d6", .55);
    const haze = f.createLinearGradient(0, yH - H * .2, 0, yH); haze.addColorStop(0, "rgba(230,240,250,0)"); haze.addColorStop(1, "rgba(230,240,250,.55)"); f.fillStyle = haze; f.fillRect(0, yH - H * .2, W, H * .2);
    ridge(yH - H * .04, H * .085, 7.7, "#f6f9fd", "#86a6c8", .45);
    for (let x = -10; x < W + 10; x += 4 + rnd() * 7) { const h = (9 + rnd() * 16) * sc * 1.5; farPine(f, x, yH - H * .012 + rnd() * 5, h, "#3e6a5e", "rgba(255,255,255,.9)"); }
    const fh = f.createLinearGradient(0, yH - H * .06, 0, yH + 4); fh.addColorStop(0, "rgba(235,243,250,0)"); fh.addColorStop(1, "rgba(235,243,250,.45)"); f.fillStyle = fh; f.fillRect(0, yH - H * .06, W, H * .06 + 4);
    L.far = far;

    /* mid: snowfield with drifts, the village, lamps, fence and forest clumps */
    const [mid, m] = layer();
    const gg = m.createLinearGradient(0, yH - 20, 0, H); gg.addColorStop(0, "#ffffff"); gg.addColorStop(.35, "#f1f6fb"); gg.addColorStop(1, "#d3e1ee");
    m.fillStyle = gg; m.beginPath(); m.moveTo(-20, H); for (let x = -20; x <= W + 24; x += 16) m.lineTo(x, yH - 6 - 9 * Math.sin(x * .005) - 5 * Math.sin(x * .013 + 1)); m.lineTo(W + 24, H); m.closePath(); m.fill();
    for (let i = 0; i < 14; i++) {   // drifts: bright crests with soft blue shadow on the far side
      const x = rnd() * W, y = yH + 8 + rnd() * (H - yH) * .85, rw = (90 + rnd() * 220) * sc + 30, rh = rw * (.08 + rnd() * .06);
      const dg2 = m.createLinearGradient(0, y - rh, 0, y + rh); dg2.addColorStop(0, "rgba(255,255,255,.9)"); dg2.addColorStop(.55, "rgba(236,243,250,.5)"); dg2.addColorStop(1, "rgba(150,180,215,.32)");
      m.fillStyle = dg2; m.beginPath(); m.ellipse(x, y, rw, rh, 0, Math.PI, 0); m.fill();
      m.fillStyle = "rgba(150,180,215,.18)"; m.beginPath(); m.ellipse(x - rw * .2, y + 1, rw * .8, rh * .35, 0, 0, Math.PI); m.fill();
    }
    L.glints = []; for (let i = 0, n = Math.round(W * (H - yH) / 2200); i < n; i++) L.glints.push({ x: rnd() * W, y: yH + 6 + rnd() * (H - yH), p: rnd() * 6.3, f: .5 + rnd() * 1.5 });
    const PC = { trunk: "#5a3a26", dark: "#123b28", mid: "#1f5a3a", light: "#3b7a4c", snow: "#ffffff", snowShade: "#d2e0ee" };
    for (let x = -20; x < W + 20; x += 18 + rnd() * 28) { if (Math.abs(x - W / 2) < W * (wide ? .27 : .22)) continue; const h = (36 + rnd() * 44) * sc * 1.35; pine(m, x, yH + 4 + rnd() * 6, h, h * .5, PC, .9, 0); }
    // fence along the field edges
    const fy = yH + (H - yH) * (wide ? .14 : .1);
    for (const [x0, x1] of wide ? [[W * .3, W * .43], [W * .57, W * .78]] : [[W * .55, W * .98]]) {
      m.fillStyle = "#6b4a32"; for (let x = x0; x <= x1; x += 22 * sc + 8) { m.fillRect(x, fy - 16 * sc - 4, 3 * sc + 1.5, 16 * sc + 6); m.fillStyle = "#fff"; m.fillRect(x - 1, fy - 16 * sc - 6, 3 * sc + 3.5, 3); m.fillStyle = "#6b4a32"; }
      m.fillRect(x0, fy - 12 * sc - 2, x1 - x0, 2 * sc + 1); m.fillRect(x0, fy - 5 * sc - 1, x1 - x0, 2 * sc + 1);
      m.fillStyle = "#fff"; m.fillRect(x0, fy - 12 * sc - 3.5, x1 - x0, 1.8); m.fillRect(x0, fy - 5 * sc - 2.5, x1 - x0, 1.8);
    }
    // the village: log cabins with stone chimneys, snow-laden roofs, warm windows with curtains, wreaths and porch lights
    L.wins = []; L.smoke = []; L.roofL = [];
    const houses = wide ? [[.31, 1], [.39, .78], [.62, .9], [.7, 1.15], [.785, .76]] : [[.08, .85], [.56, .8], [.68, 1], [.86, .9]];
    for (const [hxF, k] of houses) {
      const hw = 64 * sc * k * (wide ? 1 : 1.3), hh = hw * .62, hx = W * hxF, hb = yH + 6;
      // logs, each rounded, with the log ends showing at the corners
      const nl = Math.max(5, Math.round(hh / 4.2)), lh = hh / nl;
      for (let i = 0; i < nl; i++) { const y = hb - hh + i * lh, lgr = m.createLinearGradient(0, y, 0, y + lh); const tone = i % 2 ? [122, 78, 52] : [110, 70, 46];
        lgr.addColorStop(0, `rgb(${tone[0] + 30},${tone[1] + 22},${tone[2] + 16})`); lgr.addColorStop(.5, `rgb(${tone})`); lgr.addColorStop(1, `rgb(${tone[0] - 40},${tone[1] - 30},${tone[2] - 22})`);
        m.fillStyle = lgr; m.fillRect(hx - hw / 2, y, hw, lh + .3);
        for (const ex of [hx - hw / 2 - lh * .3, hx + hw / 2 + lh * .3]) { m.fillStyle = "#c79a68"; m.beginPath(); m.arc(ex, y + lh / 2, lh * .48, 0, 7); m.fill(); m.strokeStyle = "rgba(90,55,30,.6)"; m.lineWidth = .6; m.beginPath(); m.arc(ex, y + lh / 2, lh * .25, 0, 7); m.stroke(); } }
      // stone chimney
      const cw = hw * .12, cx = hx + hw * .2, cTop = hb - hh - hw * .52;
      m.fillStyle = "#7d7f86"; m.fillRect(cx, cTop, cw, hw * .44);
      for (let y = cTop; y < cTop + hw * .44; y += 3.4) for (let x = cx + ((y - cTop) / 3.4 % 2) * 2; x < cx + cw; x += 4.4) { m.fillStyle = rnd() < .5 ? "#93959b" : "#6c6e75"; m.fillRect(x, y, 3.6, 2.6); }
      m.fillStyle = "#fbfdff"; m.beginPath(); m.ellipse(cx + cw / 2, cTop, cw * .7, 3.2, 0, Math.PI, 0); m.fill();
      L.smoke.push({ x: cx + cw / 2, y: cTop - 3, s: sc * k, t: rnd() * 5 });
      // roof (dark under-eave) under a thick blanket of snow, icicles along the edge
      m.fillStyle = "#3b2418"; m.beginPath(); m.moveTo(hx - hw * .64, hb - hh + 2); m.lineTo(hx, hb - hh - hw * .46); m.lineTo(hx + hw * .64, hb - hh + 2); m.closePath(); m.fill();
      const rs = m.createLinearGradient(0, hb - hh - hw * .5, 0, hb - hh + 4); rs.addColorStop(0, "#ffffff"); rs.addColorStop(.75, "#f2f7fc"); rs.addColorStop(1, "#c9d9ea");
      m.fillStyle = rs; m.beginPath(); m.moveTo(hx - hw * .7, hb - hh + 3); m.quadraticCurveTo(hx - hw * .5, hb - hh - hw * .1, hx - hw * .05, hb - hh - hw * .53);
      m.quadraticCurveTo(hx, hb - hh - hw * .56, hx + hw * .05, hb - hh - hw * .53); m.quadraticCurveTo(hx + hw * .5, hb - hh - hw * .1, hx + hw * .7, hb - hh + 3);
      for (let x = hx + hw * .7; x > hx - hw * .7; x -= hw * .14) m.quadraticCurveTo(x - hw * .07, hb - hh + 7, x - hw * .14, hb - hh + 3);
      m.closePath(); m.fill();
      for (let x = hx - hw * .62; x < hx + hw * .62; x += 3 + rnd() * 4) { const len = 2 + rnd() * 7 * k; const ig = m.createLinearGradient(0, hb - hh + 4, 0, hb - hh + 4 + len); ig.addColorStop(0, "rgba(235,246,255,.95)"); ig.addColorStop(1, "rgba(200,225,250,.4)");
        m.fillStyle = ig; m.beginPath(); m.moveTo(x, hb - hh + 4); m.lineTo(x + 1.8, hb - hh + 4); m.lineTo(x + .9, hb - hh + 4 + len); m.fill(); }
      // windows: trim, warm interior, red curtains, mullions, snowy sill
      const ww = hw * .17, wh = hh * .36;
      for (const wx of [hx - hw * .33, hx + hw * .16]) {
        const wy = hb - hh * .72;
        m.fillStyle = "#efe6d6"; m.fillRect(wx - 1.6, wy - 1.6, ww + 3.2, wh + 3.2);
        const wg = m.createRadialGradient(wx + ww / 2, wy + wh * .55, 0, wx + ww / 2, wy + wh / 2, ww); wg.addColorStop(0, "#fff1b8"); wg.addColorStop(.6, "#ffc965"); wg.addColorStop(1, "#e08a2e");
        m.fillStyle = wg; m.fillRect(wx, wy, ww, wh);
        m.fillStyle = "#b51e26"; m.beginPath(); m.moveTo(wx, wy); m.lineTo(wx + ww * .28, wy); m.quadraticCurveTo(wx + ww * .1, wy + wh * .5, wx + ww * .22, wy + wh); m.lineTo(wx, wy + wh); m.fill();
        m.beginPath(); m.moveTo(wx + ww, wy); m.lineTo(wx + ww * .72, wy); m.quadraticCurveTo(wx + ww * .9, wy + wh * .5, wx + ww * .78, wy + wh); m.lineTo(wx + ww, wy + wh); m.fill();
        m.fillStyle = "#4a2c1c"; m.fillRect(wx + ww / 2 - .7, wy, 1.4, wh); m.fillRect(wx, wy + wh / 2 - .7, ww, 1.4);
        m.fillStyle = "#ffffff"; m.beginPath(); m.ellipse(wx + ww / 2, wy + wh + 2.4, ww * .62, 2.4, 0, Math.PI, 0); m.fill();
        L.wins.push({ x: wx + ww / 2, y: wy + wh / 2, w: ww, h: wh, x0: wx, y0: wy });
      }
      // door with panels, a wreath with a red bow, and a porch lantern
      const dw = hw * .15, dh = hh * .56, dx = hx - dw / 2 + hw * .01, dy = hb - dh;
      m.fillStyle = "#6e1c1c"; m.fillRect(dx, dy, dw, dh); m.strokeStyle = "rgba(0,0,0,.3)"; m.lineWidth = .8; m.strokeRect(dx + dw * .18, dy + dh * .1, dw * .64, dh * .35); m.strokeRect(dx + dw * .18, dy + dh * .52, dw * .64, dh * .38);
      m.fillStyle = "#e0b04a"; m.beginPath(); m.arc(dx + dw * .82, dy + dh * .55, .9, 0, 7); m.fill();
      const wr = dw * .32; m.strokeStyle = "#1f5a32"; m.lineWidth = wr * .5; m.beginPath(); m.arc(dx + dw / 2, dy + dh * .3, wr * .7, 0, 7); m.stroke();
      m.fillStyle = "#d22a33"; m.beginPath(); m.ellipse(dx + dw / 2 - wr * .3, dy + dh * .3 + wr * .7, wr * .3, wr * .18, -.4, 0, 7); m.ellipse(dx + dw / 2 + wr * .3, dy + dh * .3 + wr * .7, wr * .3, wr * .18, .4, 0, 7); m.fill();
      m.fillStyle = "#2a2a2a"; m.fillRect(dx + dw + 2, dy + dh * .18, 3, 4.5);
      m.fillStyle = "#ffd98a"; m.fillRect(dx + dw + 2.5, dy + dh * .18 + 1, 2, 2.6);
      L.emitPts.push({ x: dx + dw + 3.5, y: dy + dh * .18 + 2.3, r: 22 * sc + 10, a: .9 });
      // roof lights
      for (let u = 0; u <= 1.0001; u += .08) { const lx = hx - hw * .66 + hw * 1.32 * u, ly = hb - hh + 5 + Math.sin(u * Math.PI * 5) * 1.6; L.roofL.push({ x: lx, y: ly, c: LIGHTS[Math.floor(rnd() * 5)], p: rnd() * 6.3 }); }
      m.fillStyle = "#ffffff"; m.beginPath(); m.ellipse(hx, hb + 1, hw * .66, 5 * sc + 3, 0, Math.PI, 0); m.fill();
    }
    // Victorian street lamps
    L.lamps = [];
    for (const lxF of wide ? [.25, .755] : [.95]) {
      const lx = W * lxF, lb = yH + (H - yH) * (wide ? .26 : .2), lh = (wide ? 70 : 56) * sc + 20;
      m.fillStyle = "#1d2228"; m.fillRect(lx - 1.6, lb - lh, 3.2, lh); m.fillRect(lx - 4, lb - 4, 8, 4);
      m.beginPath(); m.moveTo(lx - 6, lb - lh); m.lineTo(lx + 6, lb - lh); m.lineTo(lx + 4, lb - lh - 12); m.lineTo(lx - 4, lb - lh - 12); m.closePath(); m.fill();
      m.fillStyle = "#ffe9b0"; m.fillRect(lx - 3.2, lb - lh - 10.5, 6.4, 9);
      m.fillStyle = "#1d2228"; m.beginPath(); m.moveTo(lx - 7, lb - lh - 12); m.lineTo(lx, lb - lh - 18); m.lineTo(lx + 7, lb - lh - 12); m.fill(); m.fillRect(lx - .8, lb - lh - 21, 1.6, 3);
      m.fillStyle = "#fff"; m.beginPath(); m.ellipse(lx, lb - lh - 17, 6, 2, 0, Math.PI, 0); m.fill();
      m.fillStyle = "#1f5a32"; m.beginPath(); m.ellipse(lx, lb - lh * .55, 5.5, 2.4, 0, 0, 7); m.fill(); m.fillStyle = "#d22a33"; m.fillRect(lx - 1.4, lb - lh * .55 - 1, 2.8, 4);   // garland and bow
      L.lamps.push({ x: lx, y: lb - lh - 6 }); L.emitPts.push({ x: lx, y: lb - lh - 6, r: 46 * sc + 24, a: 1 });
      const pool = m.createRadialGradient(lx, lb + 2, 0, lx, lb + 2, 40 * sc + 14); pool.addColorStop(0, "rgba(255,230,170,.0)"); pool.addColorStop(1, "rgba(255,230,170,0)"); m.fillStyle = pool;
    }
    L.mid = mid;

    /* near: the big tree, presents, the snowman */
    const [near, n] = layer();
    const tx = wide ? W * .15 : W * .12, th = (wide ? H * .52 : H * .27), tb = yH + (H - yH) * (wide ? .45 : .6);
    const sh = n.createRadialGradient(tx, tb + 4, 0, tx, tb + 4, th * .45); sh.addColorStop(0, "rgba(100,130,175,.35)"); sh.addColorStop(1, "rgba(100,130,175,0)");
    n.fillStyle = sh; n.beginPath(); n.ellipse(tx, tb + 4, th * .45, th * .07, 0, 0, 7); n.fill();
    const TC = { trunk: "#4a2e1c", dark: "#0b3020", mid: "#16502f", light: "#2f7446", snow: "#ffffff", snowShade: "#d6e3f0" };
    pine(n, tx, tb, th, th * .64, TC, .45, 1);
    // gold bead garlands swagged across the tree
    for (let i = 1; i <= 5; i++) {
      const v = i / 6.2, yy = tb - th * (1 - v) * .96, hw = th * .32 * v * 1.02;
      for (let s = 0; s <= 1.0001; s += 1 / (hw * .45)) { const x = tx - hw + 2 * hw * s, y = yy + Math.sin(s * Math.PI) * th * .035 - (s - .5) * th * .03;
        const bg2 = n.createRadialGradient(x - .5, y - .5, 0, x, y, 1.6 * sc + .9); bg2.addColorStop(0, "#fff6c8"); bg2.addColorStop(.5, "#e8b440"); bg2.addColorStop(1, "#8a5a10");
        n.fillStyle = bg2; n.beginPath(); n.arc(x, y, 1.3 * sc + .8, 0, 7); n.fill(); }
    }
    // glossy ornaments with caps and highlights, and the twinkling lights (drawn live)
    L.tl = [];
    for (let i = 0; i < 90; i++) {
      const v = .1 + rnd() * .86, yy = tb - th * (1 - v) * .97 - th * .01, half = th * .31 * v * .92, xx = tx + (rnd() * 2 - 1) * half;
      if (i < 22) { const col = ["#c3202a", "#e2ad2c", "#d8dde4", "#2a5fb8", "#7a2a9a"][i % 5], r = (2.4 + rnd() * 2.2) * sc + 1.4;
        const og = n.createRadialGradient(xx - r * .35, yy - r * .4, r * .08, xx, yy, r); og.addColorStop(0, "#ffffff"); og.addColorStop(.2, col); og.addColorStop(.85, col); og.addColorStop(1, "rgba(0,0,0,.55)");
        n.fillStyle = og; n.beginPath(); n.arc(xx, yy, r, 0, 7); n.fill();
        n.fillStyle = "#c9a24a"; n.fillRect(xx - r * .25, yy - r - 1.4, r * .5, 1.8);
        n.fillStyle = "rgba(255,255,255,.55)"; n.beginPath(); n.ellipse(xx + r * .3, yy + r * .35, r * .14, r * .08, -.6, 0, 7); n.fill(); }
      else L.tl.push({ x: xx, y: yy, c: LIGHTS[Math.floor(rnd() * LIGHTS.length)], p: rnd() * 6.3, f: .6 + rnd() * 1.6 });
    }
    L.star = { x: tx, y: tb - th - 3, r: (10 + 6 * sc) * (wide ? 1 : .9) };
    // presents: front and side faces, lids, ribbons and looped bows
    for (const [ox, w0, h0, col, rib, pat] of [[-.33, .2, .14, "#c3202a", "#ffd34d", 1], [-.12, .15, .1, "#1f7a46", "#f4f4f4", 0], [.12, .22, .16, "#2a5fb8", "#ffd34d", 2], [.34, .13, .1, "#f0c040", "#c3202a", 0]]) {
      const pw = th * w0 * .55, ph = th * h0 * .55, sd3 = pw * .22, bx = tx + th * ox * .9 - pw / 2, by = tb + 4 - ph;
      n.fillStyle = col; n.fillRect(bx, by, pw, ph);
      n.fillStyle = "rgba(0,0,0,.28)"; n.beginPath(); n.moveTo(bx + pw, by); n.lineTo(bx + pw + sd3, by - sd3 * .5); n.lineTo(bx + pw + sd3, by + ph - sd3 * .5); n.lineTo(bx + pw, by + ph); n.fill();
      n.fillStyle = col; n.beginPath(); n.moveTo(bx + pw, by); n.lineTo(bx + pw + sd3, by - sd3 * .5); n.lineTo(bx + pw + sd3, by + ph - sd3 * .5); n.lineTo(bx + pw, by + ph); n.globalAlpha = .55; n.fill(); n.globalAlpha = 1;
      if (pat === 1) { n.fillStyle = "rgba(255,255,255,.35)"; for (let yy = by + 3; yy < by + ph; yy += 5) for (let xx = bx + 3 + (yy % 2); xx < bx + pw; xx += 5) n.fillRect(xx, yy, 1.4, 1.4); }
      if (pat === 2) { n.strokeStyle = "rgba(255,255,255,.22)"; n.lineWidth = 1.2; for (let xx = bx - ph; xx < bx + pw; xx += 5) { n.beginPath(); n.moveTo(Math.max(bx, xx), by + Math.max(0, bx - xx)); n.lineTo(Math.min(bx + pw, xx + ph), by + Math.min(ph, bx + pw - xx)); n.stroke(); } }
      const lid = ph * .2; n.fillStyle = col; n.fillRect(bx - 1.5, by - lid * .3, pw + 3, lid); n.fillStyle = "rgba(255,255,255,.2)"; n.fillRect(bx - 1.5, by - lid * .3, pw + 3, lid * .35);
      n.fillStyle = "rgba(0,0,0,.18)"; n.fillRect(bx - 1.5, by - lid * .3 + lid - 1, pw + 3, 1.2);
      n.fillStyle = rib; n.fillRect(bx + pw * .44, by - lid * .3, pw * .12, ph + lid * .3); n.fillRect(bx, by + ph * .45, pw, ph * .11);
      const bw = pw * .2; for (const s of [-1, 1]) { n.beginPath(); n.ellipse(bx + pw / 2 + s * bw * .75, by - lid * .3 - bw * .35, bw * .78, bw * .42, s * .5, 0, 7); n.fill();
        n.fillStyle = "rgba(0,0,0,.2)"; n.beginPath(); n.ellipse(bx + pw / 2 + s * bw * .75, by - lid * .3 - bw * .35, bw * .35, bw * .16, s * .5, 0, 7); n.fill(); n.fillStyle = rib; }
      n.beginPath(); n.arc(bx + pw / 2, by - lid * .3 - bw * .25, bw * .3, 0, 7); n.fill();
      n.fillStyle = "#ffffff"; n.beginPath(); n.ellipse(bx + pw / 2, by + ph + 1, pw * .62, 2.6, 0, 0, Math.PI); n.fill();
    }
    // the snowman: shaded snow, a striped scarf with fringe, top hat with holly, carrot nose, coal smile, twig arms
    const sx = wide ? W * .86 : W * .84, sb = yH + (H - yH) * (wide ? .38 : .3), S = (wide ? 46 : 34) * sc * 1.2 + 10;
    n.fillStyle = "rgba(90,125,175,.3)"; n.beginPath(); n.ellipse(sx - S * .15, sb + 2, S * .8, S * .15, 0, 0, 7); n.fill();
    const ball = (y, r) => { const g2 = n.createRadialGradient(sx + r * .35, y - r * .4, r * .1, sx, y, r * 1.02); g2.addColorStop(0, "#ffffff"); g2.addColorStop(.55, "#f1f6fb"); g2.addColorStop(.85, "#c9d8e8"); g2.addColorStop(1, "#a9bfd6");
      n.fillStyle = g2; n.beginPath(); n.arc(sx, y, r, 0, 7); n.fill(); n.fillStyle = "rgba(255,255,255,.5)"; for (let i = 0; i < r * .6; i++) { const a = rnd() * 6.3, d2 = rnd() * r * .9; n.fillRect(sx + Math.cos(a) * d2, y + Math.sin(a) * d2, .8, .8); } };
    ball(sb - S * .46, S * .5);
    n.fillStyle = "rgba(110,140,180,.35)"; n.beginPath(); n.ellipse(sx, sb - S * .9, S * .3, S * .07, 0, 0, 7); n.fill();
    ball(sb - S * 1.15, S * .36);
    n.fillStyle = "rgba(110,140,180,.35)"; n.beginPath(); n.ellipse(sx, sb - S * 1.44, S * .2, S * .05, 0, 0, 7); n.fill();
    ball(sb - S * 1.67, S * .26);
    // twig arms
    n.strokeStyle = "#4a2e1c"; n.lineCap = "round";
    const twig = (x0, y0, x1, y1) => { n.lineWidth = 2.2; n.beginPath(); n.moveTo(x0, y0); n.lineTo(x1, y1); n.stroke(); n.lineWidth = 1.3;
      for (const t of [.55, .8]) { const bx2 = x0 + (x1 - x0) * t, by2 = y0 + (y1 - y0) * t, a = Math.atan2(y1 - y0, x1 - x0); n.beginPath(); n.moveTo(bx2, by2); n.lineTo(bx2 + Math.cos(a - .7) * S * .14, by2 + Math.sin(a - .7) * S * .14); n.stroke(); } };
    twig(sx - S * .3, sb - S * 1.18, sx - S * .86, sb - S * 1.5); twig(sx + S * .3, sb - S * 1.18, sx + S * .84, sb - S * .98);
    n.fillStyle = "#1a1a1a"; for (const k of [-.24, 0, .24]) { n.beginPath(); n.arc(sx, sb - S * 1.15 + k * S * .55, S * .034, 0, 7); n.fill(); }
    for (const e of [-1, 1]) { n.beginPath(); n.arc(sx + e * S * .085, sb - S * 1.73, S * .028, 0, 7); n.fill(); }
    for (let i = 0; i < 5; i++) { const a = Math.PI * (.25 + i * .125); n.beginPath(); n.arc(sx + Math.cos(a) * S * .13, sb - S * 1.66 + Math.sin(a) * S * .1, S * .015, 0, 7); n.fill(); }
    const cg = n.createLinearGradient(0, sb - S * 1.7, 0, sb - S * 1.62); cg.addColorStop(0, "#ff9a3a"); cg.addColorStop(1, "#d8620e");
    n.fillStyle = cg; n.beginPath(); n.moveTo(sx + S * .02, sb - S * 1.7); n.lineTo(sx - S * .3, sb - S * 1.65); n.lineTo(sx + S * .02, sb - S * 1.62); n.closePath(); n.fill();
    n.strokeStyle = "rgba(120,50,0,.5)"; n.lineWidth = .6; for (const t of [.35, .6]) { n.beginPath(); n.moveTo(sx + S * .02 - S * .32 * t, sb - S * (1.7 - .025 * t)); n.lineTo(sx + S * .02 - S * .32 * t, sb - S * (1.62 + .025 * t)); n.stroke(); }
    // scarf
    n.fillStyle = "#c3202a"; n.beginPath(); n.ellipse(sx, sb - S * 1.43, S * .27, S * .065, 0, 0, 7); n.fill();
    n.fillStyle = "#f4f4f4"; for (const k of [-.15, .05]) n.fillRect(sx + k * S, sb - S * 1.49, S * .05, S * .12);
    n.fillStyle = "#b01a24"; n.beginPath(); n.moveTo(sx + S * .1, sb - S * 1.42); n.lineTo(sx + S * .22, sb - S * 1.42); n.lineTo(sx + S * .26, sb - S * 1.08); n.lineTo(sx + S * .14, sb - S * 1.1); n.closePath(); n.fill();
    n.fillStyle = "#f4f4f4"; n.fillRect(sx + S * .15, sb - S * 1.3, S * .1, S * .04); n.fillRect(sx + S * .16, sb - S * 1.2, S * .1, S * .04);
    n.strokeStyle = "#b01a24"; n.lineWidth = 1; for (let i = 0; i < 5; i++) { const fx = sx + S * (.14 + i * .028); n.beginPath(); n.moveTo(fx, sb - S * 1.1); n.lineTo(fx + .5, sb - S * 1.04); n.stroke(); }
    // top hat with a red band and holly
    const hg = n.createLinearGradient(sx - S * .14, 0, sx + S * .14, 0); hg.addColorStop(0, "#0a0a0a"); hg.addColorStop(.7, "#2e2e33"); hg.addColorStop(1, "#111");
    n.fillStyle = "#111"; n.beginPath(); n.ellipse(sx, sb - S * 1.9, S * .24, S * .05, -.08, 0, 7); n.fill();
    n.fillStyle = hg; n.fillRect(sx - S * .14, sb - S * 2.2, S * .28, S * .3); n.beginPath(); n.ellipse(sx, sb - S * 2.2, S * .14, S * .035, 0, 0, 7); n.fill();
    n.fillStyle = "#c3202a"; n.fillRect(sx - S * .14, sb - S * 1.98, S * .28, S * .05);
    n.fillStyle = "#1f6b3a"; for (const a of [-.5, .4]) { n.beginPath(); n.ellipse(sx + S * .08 + a * S * .05, sb - S * 1.97, S * .05, S * .02, a, 0, 7); n.fill(); }
    n.fillStyle = "#e21d2a"; for (const k of [0, 1]) { n.beginPath(); n.arc(sx + S * .07 + k * S * .03, sb - S * 1.96, S * .017, 0, 7); n.fill(); }
    L.near = near;

    /* glowing things that shine through the night: window interiors, lanterns, the lamp glass */
    const [em, e] = layer();
    for (const w of L.wins) { const wg = e.createRadialGradient(w.x, w.y, 0, w.x, w.y, w.w); wg.addColorStop(0, "#fff4c4"); wg.addColorStop(1, "#ffb24a"); e.fillStyle = wg; e.fillRect(w.x0 + w.w * .22, w.y0, w.w * .56, w.h); }
    for (const p of L.emitPts) { e.fillStyle = "#fff0c0"; e.beginPath(); e.arc(p.x, p.y, 2.6, 0, 7); e.fill(); }
    L.emit = em;

    /* moonlit versions of the land: same painting, cooler and darker */
    L.farN = nightCopy(far, "#5d70a6", .35); L.midN = nightCopy(mid, "#6475a8", .3); L.nearN = nightCopy(near, "#6a7aaa", .25);

    // sprites: snow crystal, soft bokeh flake, warm glow, cool glow
    const CR = 32, cry = mk(CR * 2, CR * 2), cx2 = cry.getContext("2d"); cx2.translate(CR, CR); cx2.strokeStyle = "rgba(255,255,255,.95)"; cx2.lineCap = "round";
    for (let i = 0; i < 6; i++) { cx2.save(); cx2.rotate(i * Math.PI / 3); cx2.lineWidth = 2.4; cx2.beginPath(); cx2.moveTo(0, 0); cx2.lineTo(0, -CR * .9); cx2.stroke(); cx2.lineWidth = 1.6;
      for (const t of [.38, .62]) { cx2.beginPath(); cx2.moveTo(0, -CR * .9 * t); cx2.lineTo(CR * .22, -CR * .9 * t - CR * .2); cx2.moveTo(0, -CR * .9 * t); cx2.lineTo(-CR * .22, -CR * .9 * t - CR * .2); cx2.stroke(); } cx2.restore(); }
    L.crystal = cry;
    const fl = mk(32, 32), fg = fl.getContext("2d"), fr = fg.createRadialGradient(16, 16, 0, 16, 16, 16); fr.addColorStop(0, "rgba(255,255,255,.95)"); fr.addColorStop(.5, "rgba(240,248,255,.5)"); fr.addColorStop(.85, "rgba(240,248,255,.25)"); fr.addColorStop(1, "rgba(230,240,255,0)");
    fg.fillStyle = fr; fg.fillRect(0, 0, 32, 32); L.flake = fl;
    const gl = mk(64, 64), gx = gl.getContext("2d"), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,226,160,1)"); gr.addColorStop(.25, "rgba(255,196,110,.5)"); gr.addColorStop(1, "rgba(255,170,80,0)");
    gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64); L.glow = gl;

    /* vignettes: night is deeper; both shade softly behind the title, with frost crystals in the corners */
    const vig = (edge, band) => { const [vg, v] = layer();
      const vr = v.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .32, W / 2, H * .5, Math.hypot(W, H) * .62); vr.addColorStop(0, "rgba(4,14,34,0)"); vr.addColorStop(1, `rgba(4,14,34,${edge})`);
      v.fillStyle = vr; v.fillRect(0, 0, W, H);
      const s2 = v.createLinearGradient(0, H * .16, 0, H * .72); s2.addColorStop(0, "rgba(6,30,70,0)"); s2.addColorStop(.45, `rgba(6,30,70,${band})`); s2.addColorStop(1, "rgba(6,30,70,0)");
      v.fillStyle = s2; v.fillRect(0, 0, W, H);
      v.strokeStyle = "rgba(235,245,255,.28)"; v.lineWidth = .9; v.lineCap = "round"; sd = 99;
      const fl2 = (wide ? 120 : 70) * Math.max(.7, sc);
      for (const [x, y, a0, kk] of [[0, H, -.8, 1], [W, H, -2.35, 1], [0, 0, .75, .5], [W, 0, 2.4, .5]]) for (let k = 0; k < 4; k++) frost(v, x, y, a0 + (k - 1.5) * .28, fl2 * kk * (.6 + rnd() * .5), 3);
      return vg; };
    L.vigD = vig(.28, .3); L.vigN = vig(.68, .32);

    // strand of C9 lights swagged across the top
    L.strand = [];
    const swags = wide ? [[-10, W * .34], [W * .34, W * .66], [W * .66, W + 10]] : [[-10, W * .5], [W * .5, W + 10]];
    for (const [x0, x1] of swags) {
      const dip = H * (wide ? .07 : .045), y0 = wide ? 6 : 4, n2 = Math.max(6, Math.round((x1 - x0) / (wide ? 34 : 26)));
      const bulbs = []; for (let k = 1; k < n2; k++) bulbs.push({ u: k / n2, c: LIGHTS[(k + L.strand.length * 2) % 5], p: rnd() * 6.3 });
      L.strand.push({ x0, x1, y0, dip, bulbs, ph: rnd() * 6.3 });
    }

    if (keep && snow.length) return;
    snow = [];
    const nS = Math.min(440, Math.round(W * H / 2500));
    for (let i = 0; i < nS; i++) snow.push(newFlake(true));
  }

  let snow = [], puffs = [], bits = [];
  /* day and night follow the visitor's own clock: 0 = sunny snowy day, 1 = Christmas night.
     It fades over about 90 minutes at dusk (from 5 pm) and at dawn (from 6:45 am). Preview with ?tod=day|dusk|night or ?hour=17.5 */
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
    const z = Math.random(), depth = z < .5 ? 0 : z < .88 ? 1 : 2;   // far dust, crystals, close bokeh
    return { x: Math.random() * (W + 40) - 20, y: anywhere ? Math.random() * H : -10 - Math.random() * 40, z: depth,
      r: depth === 0 ? .6 + Math.random() * .8 : depth === 1 ? 2 + Math.random() * 2.4 : 4 + Math.random() * 6,
      vy: depth === 0 ? 14 + Math.random() * 10 : depth === 1 ? 28 + Math.random() * 18 : 60 + Math.random() * 40,
      sw: Math.random() * 6.3, swf: .4 + Math.random() * 1, swa: depth === 2 ? 26 : 12, rot: Math.random() * 6.3, spin: (Math.random() - .5) * 1.6,
      a: depth === 2 ? .5 : .65 + Math.random() * .35 };
  }
  function drawSnow(depth, dt, wind) {
    for (const f of snow) {
      if (f.z !== depth) continue;
      if (!reduce) { f.y += f.vy * dt; f.sw += f.swf * dt; f.rot += f.spin * dt; f.x += (wind * (1 + f.z) + Math.cos(f.sw) * f.swa * .3) * dt;
        if (f.y > H + 12) Object.assign(f, newFlake(false)); if (f.x > W + 30) f.x = -20; if (f.x < -30) f.x = W + 20; }
      const x = f.x + Math.sin(f.sw) * f.swa * .3;
      if (depth === 0) { ctx.globalAlpha = f.a * .85; ctx.fillStyle = "#eef5ff"; ctx.fillRect(x, f.y, f.r * 1.4, f.r * 1.4); }
      else if (depth === 1) { ctx.globalAlpha = f.a; ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.rot); ctx.drawImage(L.crystal, -f.r, -f.r, f.r * 2, f.r * 2); ctx.restore(); }
      else { ctx.globalAlpha = f.a; ctx.drawImage(L.flake, x - f.r * 2, f.y - f.r * 2, f.r * 4, f.r * 4); }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Santa's sleigh: crosses the sky now and then ---------- */
  let sleigh = null, nextSleigh = 7;
  function drawSleigh(s, t, ink) {
    const k = s.k, dir = s.dir, x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 - Math.sin(k * Math.PI) * s.arc, sz = s.sz;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(-.06);
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-sz * 1.7, -sz * .15); ctx.lineTo(-sz * .25, -sz * .15); ctx.quadraticCurveTo(sz * .05, -sz * .95, -sz * .45, -sz * .95); ctx.lineTo(-sz * 1.55, -sz * .75); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-sz * 2, sz * .05); ctx.lineTo(-sz * .1, sz * .05); ctx.quadraticCurveTo(sz * .4, sz * .05, sz * .3, -sz * .35); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-sz * 1.4, -sz * .15); ctx.lineTo(-sz * 1.4, sz * .05); ctx.moveTo(-sz * .6, -sz * .15); ctx.lineTo(-sz * .6, sz * .05); ctx.stroke();
    ctx.beginPath(); ctx.arc(-sz * 1.0, -sz * 1.08, sz * .33, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-sz * 1.25, -sz * 1.3); ctx.quadraticCurveTo(-sz * 1.1, -sz * 1.9, -sz * .7, -sz * 1.65); ctx.lineTo(-sz * .78, -sz * 1.28); ctx.fill();
    ctx.beginPath(); ctx.arc(-sz * .68, -sz * 1.66, sz * .1, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-sz * 1.5, -sz * .98, sz * .33, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-sz * .5, -sz * .62); ctx.lineTo(sz * 3.7, -sz * .52); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const rx = sz * (1 + i * .92), bob = Math.sin(t * 10 + i) * sz * .1, ry = -sz * .45 + bob, leg = Math.sin(t * 14 + i * 1.3) * sz * .28;
      ctx.beginPath(); ctx.ellipse(rx, ry, sz * .4, sz * .15, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(rx + sz * .3, ry - sz * .05); ctx.lineTo(rx + sz * .52, ry - sz * .4); ctx.lineTo(rx + sz * .66, ry - sz * .37); ctx.lineTo(rx + sz * .42, ry); ctx.fill();
      ctx.lineWidth = .9; ctx.beginPath(); ctx.moveTo(rx + sz * .5, ry - sz * .4); ctx.lineTo(rx + sz * .42, ry - sz * .7); ctx.moveTo(rx + sz * .46, ry - sz * .56); ctx.lineTo(rx + sz * .34, ry - sz * .64);
      ctx.moveTo(rx + sz * .56, ry - sz * .44); ctx.lineTo(rx + sz * .66, ry - sz * .7); ctx.moveTo(rx + sz * .6, ry - sz * .56); ctx.lineTo(rx + sz * .74, ry - sz * .6); ctx.stroke();
      ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(rx - sz * .25, ry + sz * .08); ctx.lineTo(rx - sz * .32 - leg, ry + sz * .44); ctx.moveTo(rx + sz * .2, ry + sz * .08); ctx.lineTo(rx + sz * .28 + leg, ry + sz * .44); ctx.stroke();
      if (i === 3) { ctx.fillStyle = "#ff3a3a"; ctx.beginPath(); ctx.arc(rx + sz * .68, ry - sz * .37, sz * .08, 0, 7); ctx.fill(); ctx.fillStyle = ink; }
    }
    ctx.restore();
    if (!reduce && Math.random() < .85) s.trail.push({ x: x - dir * s.sz * 1.9, y: y + 2, life: 0 });
  }

  /* ---------- frame ---------- */
  let last = 0, raf = 0, born = 0, perf = [], perfOn = true, shown = false;
  function frame(now) {
    if (!gate.isConnected) { cancelAnimationFrame(raf); return; }   // the enter page is gone: stop drawing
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
    if (N > 0) { ctx.globalAlpha = N; ctx.drawImage(L.nsky, 0, 0, W, H); ctx.globalAlpha = 1; }
    if (DUSK > .01) { ctx.globalAlpha = DUSK * .9; ctx.drawImage(L.dusk, 0, 0, W, H); ctx.globalAlpha = 1; }

    // northern lights drifting (night only)
    if (N > .02) {
      ctx.globalCompositeOperation = "lighter";
      for (const a of L.aur) { const off = reduce ? 0 : (t * a.sp) % (a.w - W);
        ctx.globalAlpha = a.a * intro * N * (.7 + .3 * Math.sin(t * .3 + a.sp)); ctx.drawImage(a.c, -off - px * 3, a.y, a.w, a.h); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }
    if (N > 0) { const mo = L.moon; ctx.globalAlpha = N; ctx.drawImage(L.moonImg, mo.x - mo.R, mo.y - mo.R, mo.R * 2, mo.R * 2); ctx.globalAlpha = 1; }
    // Santa's sleigh across the sky
    if (!reduce && !sleigh && t > nextSleigh && intro >= 1) { const dir = Math.random() < .5 ? 1 : -1, sz = clamp(W / 70, 6, 13), mo = N > .5 ? L.moon : L.sun;
      sleigh = { k: 0, dir, x0: dir > 0 ? -W * .1 : W * 1.1, x1: dir > 0 ? W * 1.1 : -W * .1, y0: (N > .5 ? L.moon.y + L.moon.R * .4 : H * .2), arc: L.moon.R * 1.2, sz, dur: 9 + Math.random() * 3, trail: [] };
      if (SND.on) SND.jingle(1.6); }
    if (sleigh) {
      sleigh.k += dt / sleigh.dur;
      ctx.globalCompositeOperation = "lighter";
      for (let i = sleigh.trail.length - 1; i >= 0; i--) { const p = sleigh.trail[i]; p.life += dt; p.y += 8 * dt; if (p.life > 1.2) { sleigh.trail.splice(i, 1); continue; }
        ctx.globalAlpha = (1 - p.life / 1.2) * .9; ctx.drawImage(L.glow, p.x - 5, p.y - 5, 10, 10); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (sleigh.k >= 1 && !sleigh.trail.length) { sleigh = null; nextSleigh = t + 26 + Math.random() * 18; }
      else if (sleigh.k < 1) drawSleigh(sleigh, t, N > .5 ? "rgba(8,14,32,.92)" : "rgba(20,36,70,.85)");
    }

    drawSnow(0, dt, wind);
    lay(L.far, L.farN, -14 - px * 3, -py * 1.5, W + 28, H);
    lay(L.mid, L.midN, -14 - px * 6, -py * 3, W + 28, H);
    const mxs = -14 - px * 6, mys = -py * 3, mk2 = (W + 28) / W, mX = x => mxs + x * mk2;
    // windows, lanterns and lamp glass shine more as night falls
    ctx.globalAlpha = .25 + .75 * N; ctx.drawImage(L.emit, mxs, mys, W + 28, H); ctx.globalAlpha = 1;
    // chimney smoke
    if (!reduce && Math.random() < dt * 10) for (const c of L.smoke) puffs.push({ x: c.x, y: c.y, r: 3 * c.s + 2, life: 0, vx: 4 + Math.random() * 6, s: c.s });
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life += dt; if (p.life > 4) { puffs.splice(i, 1); continue; }
      p.x += (p.vx + wind * .6) * dt; p.y -= 12 * p.s * dt; p.r += 4 * p.s * dt;
      const sg = ctx.createRadialGradient(mX(p.x), p.y + mys, 0, mX(p.x), p.y + mys, p.r); const c = N > .5 ? "190,200,225" : "236,240,246";
      sg.addColorStop(0, `rgba(${c},${.32 * (1 - p.life / 4)})`); sg.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(mX(p.x), p.y + mys, p.r, 0, 7); ctx.fill(); }
    // glows: windows, lamps, roof lights
    ctx.globalCompositeOperation = "lighter";
    for (const w of L.wins) { const fl = .85 + .15 * Math.sin(t * 3 + w.x); ctx.globalAlpha = .75 * fl * (.15 + .85 * N); const s2 = w.w * 5; ctx.drawImage(L.glow, mX(w.x) - s2 / 2, w.y + mys - s2 / 2, s2, s2); }
    for (const p of L.emitPts) { ctx.globalAlpha = p.a * (.12 + .88 * N) * (.92 + .08 * Math.sin(t * 4 + p.x)); ctx.drawImage(L.glow, mX(p.x) - p.r, p.y + mys - p.r, p.r * 2, p.r * 2); }
    for (const l of L.roofL) { const on = .55 + .45 * Math.sin(t * 2.2 + l.p); ctx.globalAlpha = on; ctx.fillStyle = l.c; ctx.beginPath(); ctx.arc(mX(l.x), l.y + mys, 1.4, 0, 7); ctx.fill();
      ctx.globalAlpha = on * .5 * (.3 + .7 * N); ctx.drawImage(L.glow, mX(l.x) - 6, l.y + mys - 6, 12, 12); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    // snow glints
    ctx.fillStyle = "#fff";
    for (const g of L.glints) { const a = Math.sin(t * g.f + g.p); if (a > .85) { ctx.globalAlpha = (a - .85) / .15 * (.6 + .4 * DY); const gx = mX(g.x) - px * 2, gy = g.y + mys; ctx.fillRect(gx - 1.8, gy - .4, 3.6, .8); ctx.fillRect(gx - .4, gy - 1.8, .8, 3.6); } }
    ctx.globalAlpha = 1;
    drawSnow(1, dt, wind);

    // the tree, presents and snowman
    const nxs = -14 - px * 10, nys = -py * 5, nX = x => nxs + x * mk2;
    lay(L.near, L.nearN, nxs, nys, W + 28, H);
    ctx.globalCompositeOperation = "lighter";
    for (const l of L.tl) { const on = .5 + .5 * Math.sin(t * l.f + l.p), x = nX(l.x), y = l.y + nys;
      ctx.globalAlpha = .45 + on * .55; ctx.fillStyle = l.c; ctx.beginPath(); ctx.arc(x, y, 1.6 * L.sc + .9, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.globalAlpha = on * .7; ctx.beginPath(); ctx.arc(x - .3, y - .3, .6, 0, 7); ctx.fill();
      ctx.globalAlpha = on * .55 * (.3 + .7 * N); ctx.drawImage(L.glow, x - 8, y - 8, 16, 16); }
    // the star: faceted gold, with a soft halo and slow glints
    const st = L.star, sx = nX(st.x), sy = st.y + nys, pulse = .85 + .15 * Math.sin(t * 2);
    ctx.globalAlpha = pulse * intro * (.45 + .55 * N); ctx.drawImage(L.glow, sx - st.r * 4, sy - st.r * 4, st.r * 8, st.r * 8);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(reduce ? 0 : t * .25); ctx.globalAlpha = .45 * pulse;
    ctx.fillStyle = "rgba(255,240,190,.85)"; ctx.fillRect(-st.r * 3.2, -.6, st.r * 6.4, 1.2); ctx.fillRect(-.6, -st.r * 3.2, 1.2, st.r * 6.4); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 10; i++) {
      const a0 = -Math.PI / 2 + i * Math.PI / 5, a1 = -Math.PI / 2 + (i + 1) * Math.PI / 5, r0 = i % 2 ? st.r * .42 : st.r, r1 = (i + 1) % 2 ? st.r * .42 : st.r;
      ctx.fillStyle = i % 2 ? "#c98c16" : "#ffe27a"; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a0) * r0, sy + Math.sin(a0) * r0); ctx.lineTo(sx + Math.cos(a1) * r1, sy + Math.sin(a1) * r1); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,240,.9)"; ctx.beginPath(); ctx.arc(sx, sy, st.r * .14, 0, 7); ctx.fill();

    // the strand of C9 lights, swaying a little
    for (const sw of L.strand) {
      const sway = reduce ? 0 : Math.sin(t * .9 + sw.ph) * 2.2, yAt = u => sw.y0 + Math.sin(u * Math.PI) * (sw.dip + sway), xAt = u => sw.x0 + (sw.x1 - sw.x0) * u;
      ctx.strokeStyle = "#0a1a10"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k <= 24; k++) { const u = k / 24; k ? ctx.lineTo(xAt(u), yAt(u)) : ctx.moveTo(xAt(u), yAt(u)); } ctx.stroke();
      for (const bl of sw.bulbs) {
        const x = xAt(bl.u), y = yAt(bl.u) + 1.5, on = .7 + .3 * Math.sin(t * 1.6 + bl.p), ang = Math.sin(bl.u * 20 + t * .9 + sw.ph) * .12;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.fillStyle = "#1c3a24"; ctx.fillRect(-2, -1, 4, 4.4);
        const bg3 = ctx.createRadialGradient(-.6, 7, .4, 0, 7, 5.4); bg3.addColorStop(0, "#fff8e8"); bg3.addColorStop(.35, bl.c); bg3.addColorStop(1, "rgba(0,0,0,.35)");
        ctx.globalAlpha = .65 + on * .35; ctx.fillStyle = bg3; ctx.beginPath(); ctx.moveTo(-2.2, 3); ctx.quadraticCurveTo(-3.6, 8, 0, 12.5); ctx.quadraticCurveTo(3.6, 8, 2.2, 3); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = .7; ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse(-1, 6.2, .55, 1.8, .2, 0, 7); ctx.fill();
        ctx.restore();
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = on * .75 * (.35 + .65 * N); ctx.drawImage(L.glow, x - 14, y - 4, 28, 28); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      }
    }
    drawSnow(2, dt, wind);
    // the Enter burst: ribbons, sparkles and snow
    for (let i = bits.length - 1; i >= 0; i--) { const c = bits[i]; c.life += dt; if (c.life > c.max) { bits.splice(i, 1); continue; }
      c.vy += 380 * dt; c.vx *= .985; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.spin * dt; c.flip += c.ff * dt;
      const fl = Math.cos(c.flip); ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.scale(1, c.flake ? 1 : Math.max(.1, Math.abs(fl)));
      ctx.globalAlpha = Math.min(1, (c.max - c.life) / .4);
      if (c.flake) ctx.drawImage(L.crystal, -c.w, -c.w, c.w * 2, c.w * 2); else { ctx.fillStyle = fl > 0 ? c.c : c.c2; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); }
      ctx.restore(); }
    ctx.globalAlpha = 1;
    lay(L.vigD, L.vigN, 0, 0, W, H);
    if (DY > 0) {   // the sun shines through the edge shading
      const su = L.sun; ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = DY * (.9 + .1 * Math.sin(t * .8));
      ctx.drawImage(L.sunGlow, su.x - su.R * 3, su.y - su.R * 3, su.R * 6, su.R * 6); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    }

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
    for (let i = 0; i < 84; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 240 + Math.random() * 420, c = cols[i % 4], flake = Math.random() < .3;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.2 + Math.random() * .9, rot: Math.random() * 6.3, spin: (Math.random() - .5) * 14,
        flip: Math.random() * 6.3, ff: 5 + Math.random() * 9, w: flake ? 4 + Math.random() * 4 : 6 + Math.random() * 5, h: 3 + Math.random() * 3, c: c[0], c2: c[1], flake }); }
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
  if (wanted) { const first = e => { removeEventListener("pointerdown", first, true); const tg = e && e.target;
      // not the Enter tap (that leaves the page) and not the sound button (it has its own toggle)
      if (gate.isConnected && !document.documentElement.classList.contains("igniting") && !(tg && tg.closest && tg.closest("#enterBtn, #hwSound"))) setSound(true); }; addEventListener("pointerdown", first, true); }
  paintBtn();

  // leaving the enter page: let the Enter chime ring out, then go quiet for good (the sound belongs to this page only)
  const hush = () => { if (SND.on) SND.stop(); SND.on = false; setTimeout(() => { try { if (SND.ac && SND.ac.state !== "closed") SND.ac.close(); } catch (e) {} }, 900); };
  new MutationObserver((_, ob) => { const c = document.documentElement.classList; if (c.contains("igniting") || c.contains("leaving") || !gate.isConnected) { ob.disconnect(); setTimeout(hush, SND.on ? 700 : 0); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  window.DARETG = {
    burst(el) { const r = el.getBoundingClientRect(), g = gate.getBoundingClientRect(); burst(r.left + r.width / 2 - g.left, r.top + r.height / 2 - g.top); if (reduce) { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } },
    sleigh() { nextSleigh = 0; }
  };
})();
