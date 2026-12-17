// Live preview pictures (1200×630 PNG) for shared links, so a text message shows the actual match.
//   /api/card?m=<match id>&k=<moves>          a take-your-turn match: the board as it stands (Chess, Connect, Dice, Spades)
//   /api/card?g=<game>&b=<score>&n=Nick&l=pts  "Beat my score"
//   /api/card?g=<game>&j=<CODE>&n=Nick         a live challenge
// Drawn with Node's built-ins only: sprites and font bitmaps come from _card.bin (made once from the arcade's own fonts),
// composited into a pixel buffer and written out as a PNG.
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const { hasRedis, redis } = require("./_lib");
const GAMES = require("./_games");

const W = 1200, H = 630;
let A = null;
function assets() {
  if (A) return A;
  const raw = zlib.gunzipSync(fs.readFileSync(path.join(__dirname, "_card.bin")));
  const n = raw.readUInt32LE(0), idx = JSON.parse(raw.subarray(4, 4 + n).toString()), base = 4 + n;
  A = {};
  for (const k in idx) { const a = idx[k]; A[k] = { w: a.w, h: a.h, ch: a.ch, d: raw.subarray(base + a.o, base + a.o + a.w * a.h * a.ch) }; }
  return A;
}

/* ---------- drawing ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function canvas(tint) {
  const px = Buffer.alloc(W * H * 3), [tr, tg, tb] = tint;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - 300) / 700, dy = (y - 315) / 520, g = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
    const v = 1 - x / W * .35, i = (y * W + x) * 3;
    px[i] = Math.min(255, 9 * v + tr * g * .42); px[i + 1] = Math.min(255, 8 * v + tg * g * .42); px[i + 2] = Math.min(255, 11 * v + tb * g * .42);
  }
  const c = { px, rect(x0, y0, w, h, col, a = 1) {
    const [r, g, b] = col;
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) { const i = (y * W + x) * 3; px[i] += (r - px[i]) * a; px[i + 1] += (g - px[i + 1]) * a; px[i + 2] += (b - px[i + 2]) * a; }
  }, circle(cx, cy, r, col, a = 1) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.sqrt((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2), k = Math.max(0, Math.min(1, r + .5 - d)) * a; if (!k) continue;
      const i = (y * W + x) * 3; px[i] += (col[0] - px[i]) * k; px[i + 1] += (col[1] - px[i + 1]) * k; px[i + 2] += (col[2] - px[i + 2]) * k;
    }
  }, sprite(name, x0, y0, opts = {}) {
    const s = assets()[name]; if (!s) return 0; const col = opts.color, al = opts.alpha == null ? 1 : opts.alpha;
    for (let y = 0; y < s.h; y++) { const Y = y0 + y; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < s.w; x++) { const X = x0 + x; if (X < 0 || X >= W) continue;
        const j = (y * s.w + x) * s.ch, i = (Y * W + X) * 3;
        if (s.ch === 1) { const a = s.d[j] / 255 * al; if (!a) continue; px[i] += (col[0] - px[i]) * a; px[i + 1] += (col[1] - px[i + 1]) * a; px[i + 2] += (col[2] - px[i + 2]) * a; }
        else { const a = s.d[j + 3] / 255 * al; if (!a) continue; px[i] += (s.d[j] - px[i]) * a; px[i + 1] += (s.d[j + 1] - px[i + 1]) * a; px[i + 2] += (s.d[j + 2] - px[i + 2]) * a; }
      } }
    return s.w;
  } };
  // gold hairline frame
  const gold = [232, 196, 106];
  c.rect(18, 18, W - 36, 1, gold, .3); c.rect(18, H - 19, W - 36, 1, gold, .3); c.rect(18, 18, 1, H - 36, gold, .3); c.rect(W - 19, 18, 1, H - 36, gold, .3);
  return c;
}
const SIZES = [150, 96, 76, 56, 34];
function measure(str, size) { const a = assets(); let w = 0; for (const ch of str) { const g = a[`f${size}:${ch}`] || a[`f${size}: `]; w += g.w + Math.round(size * .02); } return w; }
// Draws one line of text; steps down a font size until it fits maxW. Returns the size used.
function text(c, str, x, y, size, col, maxW, spacing = 0) {
  str = clean(str);
  let i = SIZES.indexOf(size);
  const wide = (t, k) => measure(t, SIZES[k]) + spacing * t.length > maxW;
  while (maxW && i < SIZES.length - 1 && wide(str, i)) i++;
  // still too wide at the smallest size: cut it at a word and end with "..." so nothing runs off the card
  if (maxW && wide(str, i)) { c.trimmed = true; let t = str; while (t.length > 1 && wide(t + "...", i)) t = t.slice(0, -1); str = (t.replace(/\s+\S*$/, "") || t).trim() + "..."; }
  const s = SIZES[i], a = assets();
  for (const ch of str) { const g = a[`f${s}:${ch}`] || a[`f${s}: `]; c.sprite(`f${s}:${ch}`, x, y, { color: col }); x += g.w + Math.round(s * .02) + spacing; }
  return s;
}
const CREAM = [246, 239, 224], GOLD = [232, 196, 106], MUTED = [190, 178, 154];
// Words on the card, reduced to the letters the card font has (accents dropped, so José prints as JOSE)
const clean = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 .,!?'\-:$%&#+/()’–·]/g, "").replace(/\s+/g, " ").trim();
function wrap(str, size, mw) {   // greedy word wrap: lines that each fit mw at this size
  const out = []; let line = "";
  for (const w of clean(str).split(" ")) { const t = line ? line + " " + w : w; if (!line || measure(t, size) <= mw) line = t; else { out.push(line); line = w; } }
  if (line) out.push(line);
  return out;
}
// The right half of every card: eyebrow, title (wrapped, as big as fits), up to two detail lines, and the Tap to Play pill.
// Everything sits between y=190 and the pill at y=500, so nothing overlaps or runs off the card.
function rightSide(c, game, title, sub, extra) {
  const x = 620, mw = 540, top = 192, bottom = 484;
  c.rect(x, 150, 10, 10, GOLD); text(c, "DARE ARCADE", x + 24, 138, 34, GOLD, 0, 6);
  const parts = title.filter(Boolean);
  let sz = 56, lines = null, details = [sub, extra].filter(Boolean);
  for (const s of [96, 76, 56]) {
    const L = parts.flatMap(p => wrap(p, s, mw));
    if (L.some(l => measure(l, s) > mw)) continue;   // one word wider than the card at this size
    if (L.length * s + 12 + details.length * 46 <= bottom - top) { sz = s; lines = L; break; }
  }
  if (!lines) {   // very long names: smallest title size, at most four lines, one detail line
    lines = parts.flatMap(p => wrap(p, 56, mw)); details = details.slice(0, 1);
    if (lines.length > 4) { lines = lines.slice(0, 4); lines[3] += " ..."; c.trimmed = true; }
  }
  let y = top;
  for (const l of lines) { text(c, l, x, y, sz, CREAM, mw); y += sz; }
  y += 12;
  for (const d of details) { if (y + 34 > bottom) break; text(c, d, x, y, 34, MUTED, mw); y += 46; }
  // pill
  const label = "TAP TO PLAY", pw = measure(label, 34) + 60 + 3 * label.length;
  c.rect(x, 500, pw, 60, [214, 170, 84]); c.rect(x, 500, pw, 30, [242, 210, 126], .5);
  text(c, label, x + 30, 511, 34, [26, 18, 6], 0, 3);
  text(c, GAMES[game] ? GAMES[game].n : "", x + pw + 24, 511, 34, [150, 140, 122], W - 50 - (x + pw + 24));
}
function iconLeft(c, game) {
  c.sprite("i:" + game, 120, 150);
}

/* ---------- game boards ---------- */
function chessBoard(c, mv) {
  const B = {}; const files = "abcdefgh";
  "rnbqkbnr".split("").forEach((t, i) => { B[files[i] + "1"] = "w" + t; B[files[i] + "8"] = "b" + t; B[files[i] + "2"] = "wp"; B[files[i] + "7"] = "bp"; });
  let last = null;
  for (const m of String(mv || "").split(" ").filter(Boolean)) {
    const f = m.slice(0, 2), t = m.slice(2, 4), pr = m[4], p = B[f]; if (!p) break;
    if (p[1] === "k" && Math.abs(files.indexOf(f[0]) - files.indexOf(t[0])) === 2) { const r = f[1], kside = t[0] === "g"; B[(kside ? "f" : "d") + r] = B[(kside ? "h" : "a") + r]; delete B[(kside ? "h" : "a") + r]; }
    if (p[1] === "p" && f[0] !== t[0] && !B[t]) delete B[t[0] + f[1]];   // en passant
    delete B[f]; B[t] = pr ? p[0] + pr : p; last = [f, t];
  }
  const S = 60, x0 = 60, y0 = 75;
  c.rect(x0 - 12, y0 - 12, S * 8 + 24, S * 8 + 24, [60, 20, 26]);
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const sq = files[f] + (8 - r), light = (r + f) % 2 === 0;
    c.rect(x0 + f * S, y0 + r * S, S, S, light ? [236, 222, 196] : [122, 32, 44]);
    if (last && last.includes(sq)) c.rect(x0 + f * S, y0 + r * S, S, S, [232, 196, 106], .5);
    if (B[sq]) c.sprite("cp" + B[sq], x0 + f * S, y0 + r * S);
  }
  return String(mv || "").split(" ").filter(Boolean).length;
}
function connectBoard(c, hist) {
  const ROWS = 6, COLS = 7, b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  let p = 1, n = 0;
  for (let i = 0; i + 1 < hist.length; i += 2) {
    const col = +hist[i], L = hist[i + 1]; if (!(col >= 0 && col < COLS)) break;
    let r = ROWS - 1; while (r >= 0 && b[r][col]) r--; if (r < 0) break;
    b[r][col] = { p, L }; p = 3 - p; n++;
  }
  const S = 68, x0 = 66, y0 = 110;
  c.rect(x0 - 14, y0 - 14, S * COLS + 28, S * ROWS + 28, [24, 34, 74]);
  for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) {
    const x = x0 + k * S + 5, y = y0 + r * S + 5, ch = b[r][k];
    if (ch) c.sprite("cc" + (ch.p === 1 ? "g" : "c") + ch.L, x, y); else c.circle(x + 29, y + 29, 25, [8, 10, 24], .92);
  }
  return n;
}
function diceState(log, bi) {
  const S = { shooter: 1, point: 0, stack: { 1: bi, 2: bi }, ask: 0, bet: 0, phase: "bet", dice: null, pending: null, caught: false, catches: 0 };
  const fader = () => 3 - S.shooter;
  const resolve = (win) => { const w = win ? S.shooter : fader(); S.stack[w] += 2 * S.bet; S.bet = 0; S.ask = 0; S.point = 0; S.phase = "bet"; if (!win && S.lastKind === "out") S.shooter = 3 - S.shooter; };
  const settle = (a, b) => { const s = a + b;
    if (!S.point) { if (s === 7 || s === 11) resolve(true); else if (s === 2 || s === 3 || s === 12) resolve(false); else S.point = s; }
    else if (s === S.point) resolve(true); else if (s === 7) { S.lastKind = "out"; resolve(false); S.lastKind = ""; } };
  for (const t of log) {
    const k = t[0], v = parseInt(t.slice(1), 10) || 0;
    if (k === "a") S.ask = Math.max(1, Math.min(v, S.stack[S.shooter]));
    else if (k === "c") { const b = Math.max(1, Math.min(v, S.ask, S.stack[fader()])); S.bet = b; S.stack[S.shooter] -= b; S.stack[fader()] -= b; S.phase = "roll"; S.caught = false; S.catches = 0; }
    else if (k === "r") { S.dice = [+t[1], +t[2]]; if (!S.caught) { S.phase = "air"; S.pending = S.dice; } else settle(+t[1], +t[2]); }
    else if (k === "l" && S.pending) { const [a, b] = S.pending; S.pending = null; S.phase = "roll"; settle(a, b); }
    else if (k === "x") { S.pending = null; S.phase = "roll"; S.catches++; S.caught = S.catches >= 3; }
  }
  return S;
}

/* ---------- PNG ---------- */
let CRC = null;
function crc32(buf) { if (!CRC) { CRC = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; } }
  let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }
function png(px) {
  const row = W * 3, raw = Buffer.alloc((row + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (row + 1)] = 1; for (let x = 0; x < row; x++) raw[y * (row + 1) + 1 + x] = (px[y * row + x] - (x >= 3 ? px[y * row + x - 3] : 0)) & 255; }   // Sub filter
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 7 })), chunk("IEND", Buffer.alloc(0))]);
}

const TINT = { chess: "#7a2030", connect: "#2a3c8a", dice: "#2f6a3a", spades: "#6a5420" };
const cleanNick = s => String(s || "").replace(/[^\p{L}\p{N} ._'-]/gu, "").trim().slice(0, 14);
const fmt = n => Number(n).toLocaleString("en-US");

async function matchCard(id) {
  if (!hasRedis()) return null;
  let m = null; try { m = JSON.parse(await redis("GET", "arc:tm:" + id)); } catch {} if (!m || !GAMES[m.game]) return null;
  const flat = (await redis("HGETALL", "arc:tp:" + id)) || [], pres = {};
  for (let i = 0; i < flat.length; i += 2) { try { pres[flat[i]] = JSON.parse(flat[i + 1]).p || {}; } catch {} }
  const nick = p => { const x = m.players.find(q => q.peer === p); return x && x.nick && x.nick !== "A player" ? x.nick : ""; };
  const host = m.players[0] ? m.players[0].peer : "";
  const c = canvas(hex(TINT[m.game] || "#444444"));
  let detail = "";
  if (m.game === "chess") {
    const mv = Object.values(pres).map(p => String(p.mv || "")).sort((a, b) => b.length - a.length)[0] || "";
    const n = chessBoard(c, mv); detail = n ? `MOVE ${Math.ceil(n / 2)} · ${nick(host) || "HOST"} PLAYS WHITE` : `${nick(host) || "HOST"} PLAYS WHITE`;
  } else if (m.game === "connect") {
    const mv = Object.values(pres).map(p => String(p.mv || "")).sort((a, b) => b.length - a.length)[0] || "";
    const n = connectBoard(c, mv); detail = `${n} CHIP${n === 1 ? "" : "S"} DOWN · SPELL DARE TO WIN`;
  } else if (m.game === "dice") {
    const ps = Object.values(pres), mv = ps.map(p => String(p.mv || "")).sort((a, b) => b.length - a.length)[0] || "";
    const bi = (pres[host] && pres[host].bi) || 1000, S = diceState(mv ? mv.split(".") : [], bi), d = S.dice || [6, 5];
    c.sprite("d" + d[0], 90, 170); c.sprite("d" + d[1], 290, 230);
    const other = m.players[1] ? m.players[1].peer : "";
    text(c, `${nick(host) || "HOST"} $${fmt(S.stack[1])}`, 90, 440, 56, CREAM, 480);
    text(c, `${other ? nick(other) : "OPEN SEAT"} $${fmt(S.stack[2])}`, 90, 500, 56, CREAM, 480);
    detail = S.point ? `POINT IS ${S.point}` : S.bet ? `$${fmt(S.bet * 2)} IN THE POT` : "STREET CRAPS";
  } else if (m.game === "spades") {
    let st = null, sq = -1; for (const p of Object.values(pres)) if (p.st && (p.sq | 0) > sq) { st = p.st; sq = p.sq | 0; }
    c.sprite("spade", 150, 70);
    if (st && st.seats) {
      const tn = T => st.seats.filter((s, i) => i % 2 === T).map(s => s.bot ? "BOT" : s.n).join(" & ");
      text(c, `${st.scores[0]} – ${st.scores[1]}`, 110, 340, 150, CREAM, 460);
      text(c, tn(0), 110, 500, 34, MUTED, 460); text(c, "VS " + tn(1), 110, 540, 34, MUTED, 460);
      detail = `HAND ${st.hand} · PLAYING TO ${st.target}`;
    }
  }
  let title;
  const last = nick(m.lastMover);
  if (m.over) title = m.winner === "draw" ? ["IT’S A DRAW"] : m.winTeam && m.winTeam.length > 1 ? [m.winTeam.map(nick).filter(Boolean).join(" & ") || "THEY", "WON"] : [`${nick(m.winner) || "THEY"} WON`, "REMATCH?"];
  else if (!m.moves) title = [`${nick(host) || "A FRIEND"} STARTED`, "A MATCH"];
  else if (m.players.length < 2) title = [`${last || "A FRIEND"} MOVED`, "YOU’RE UP"];
  else { const t = nick(m.turn); title = [`${last || "YOUR FRIEND"} MOVED`, t ? `${t}’S TURN` : "YOUR TURN"]; }
  rightSide(c, m.game, title, detail, m.over ? "" : "PLAY WHENEVER YOU’RE READY");
  return c;
}

module.exports = async (req, res) => {
  const q = new URL(req.url, "http://x").searchParams;
  let c = null, cache = "public, max-age=3600, s-maxage=31536000, immutable";
  try {
    if (/^[A-HJ-NP-Z2-9]{6}$/i.test(q.get("m") || "")) { c = await matchCard(q.get("m").toUpperCase()); cache = "public, max-age=300, s-maxage=86400"; }
    else {
      const g = String(q.get("g") || "");
      if (GAMES[g]) {
        const n = cleanNick(q.get("n")) || "A FRIEND";
        c = canvas([150, 110, 60]); iconLeft(c, g);
        if (/^-?\d{1,9}(\.\d{1,2})?$/.test(q.get("b") || "")) {
          const l = String(q.get("l") || "").replace(/[^\p{L}\p{N} %.:'-]/gu, "").slice(0, 16), v = q.get("b");
          rightSide(c, g, [`${n} SCORED`, l === "time" ? v + "S" : fmt(v) + (l ? " " + l : "")], "CAN YOU BEAT IT?", "");
        } else if (/^[A-HJ-NP-Z2-9]{4}$/i.test(q.get("j") || "")) {
          rightSide(c, g, [`${n}`, "CHALLENGED YOU"], `MATCH ${q.get("j").toUpperCase()} IS OPEN`, "TAP TO JOIN NOW");
        } else rightSide(c, g, [GAMES[g].n], "FREE IN THE DARE ARCADE", "");
      }
    }
  } catch (e) { c = null; }
  if (!c) { res.statusCode = 302; res.setHeader("Location", "/icons/og.png"); return res.end(); }
  res.setHeader("Content-Type", "image/png");
  if (c.trimmed) res.setHeader("X-Card-Fit", "trimmed");
  res.setHeader("Cache-Control", cache);
  res.end(png(c.px));
};
