// Shared links with rich previews. Text messages, iMessage, WhatsApp, Instagram and the rest read the preview card from
// this page; a person who taps the link is sent straight on to the game.
//
//   /s/<game>                       the game
//   /s/<game>/j/<CODE>?n=Nick       a live match: "Nick challenged you", opens the game and joins the room
//   /s/<game>/m/<ID>?n=Nick         a take-your-turn match: opens the game on that match
//   /s/<game>/b/<score>?n=Nick&l=pts   "Beat my score": opens the game with Nick's score as the target
// (vercel.json rewrites /s/... to /api/share?g=&t=&v=)
const GAMES = require("./_games");

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cleanNick = s => String(s || "").replace(/[^\p{L}\p{N} ._'-]/gu, "").trim().slice(0, 14);
const fmt = n => Number(n).toLocaleString("en-US");

module.exports = (req, res) => {
  const q = new URL(req.url, "http://x").searchParams;
  const g = String(q.get("g") || "").toLowerCase(), t = String(q.get("t") || ""), v = String(q.get("v") || "");
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "darearcade.vercel.app").split(",")[0].trim();
  const origin = (/^(localhost|127\.)/.test(host) ? "http://" : "https://") + host;
  const game = GAMES[g];
  if (!game) { res.statusCode = 302; res.setHeader("Location", "/"); return res.end(); }

  const nick = cleanNick(q.get("n")), who = nick || "A friend";
  let to = `/${g}/`, title = `${game.n} — DARE Arcade`, desc = game.t;
  if (t === "j" && /^[A-HJ-NP-Z2-9]{4}$/.test(v.toUpperCase())) {
    to += `?join=${v.toUpperCase()}`;
    title = `${who} challenged you to ${game.n}`;
    desc = `Tap to join the match now. Match code ${v.toUpperCase()}. Free in the DARE Arcade, no app to download.`;
  } else if (t === "m" && /^[A-HJ-NP-Z2-9]{6}$/.test(v.toUpperCase())) {
    to += `?turn=${v.toUpperCase()}`;
    const k = parseInt(q.get("k") || "0", 10) || 0;
    title = k > 0 ? `${who} made a move in ${game.n}. Your turn.` : `${who} started a ${game.n} match with you`;
    desc = `Tap to see the board and take your turn whenever you're ready. Free in the DARE Arcade, no app to download.`;
  } else if (t === "b" && /^-?\d{1,9}(\.\d{1,2})?$/.test(v)) {
    const label = String(q.get("l") || "").replace(/[^\p{L}\p{N} %.:'-]/gu, "").slice(0, 16);
    const shown = label === "time" ? v + "s" : fmt(v) + (label ? " " + label : "");
    to += `?beat=${encodeURIComponent(v)}` + (nick ? `&from=${encodeURIComponent(nick)}` : "") + (label ? `&lbl=${encodeURIComponent(label)}` : "");
    title = `${who} scored ${shown} in ${game.n}. Can you beat it?`;
    desc = game.t;
  }
  // live picture for matches, challenges and scores; the game's card otherwise
  let img = `${origin}/og/${g}.jpg?v=1`;
  if (t === "m" && to.includes("?turn=")) img = `${origin}/api/card?m=${v.toUpperCase()}&k=${encodeURIComponent(String(q.get("k") || "0").slice(0, 8))}`;
  else if (t === "j" && to.includes("?join=")) img = `${origin}/api/card?g=${g}&j=${v.toUpperCase()}&n=${encodeURIComponent(nick)}`;
  else if (t === "b" && to.includes("?beat=")) img = `${origin}/api/card?g=${g}&b=${encodeURIComponent(v)}&n=${encodeURIComponent(nick)}&l=${encodeURIComponent(String(q.get("l") || "").slice(0, 16))}`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=86400");
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="DARE Arcade">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(game.n)} in the DARE Arcade">
<meta property="og:url" content="${esc(origin + to)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<link rel="apple-touch-icon" href="/${g}/apple-touch-icon.png">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<style>body{background:#08070a;color:#e9dfc8;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#e8c46a}</style>
</head><body><p>Opening <a href="${esc(to)}">${esc(game.n)}</a>…</p>
<script>location.replace(${JSON.stringify(to)})</script></body></html>`);
};
