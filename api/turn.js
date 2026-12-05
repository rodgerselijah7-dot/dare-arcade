// Take-your-turn matches (play by text) for DARE Chess, DARE Connect, DARE Dice and Spades, plus friends and head-to-head records.
//
// A match works like a live room (/api/room) whose players' states are kept for weeks instead of seconds, so each
// player can make a move and leave; the other opens the link (or the "your turn" alert) whenever they're ready.
//
// POST { op:"create", game, peer, nick, invite?, open? }       -> { id, meta }   (invite = a friend's peer: alerts them;
//                                                                  open = no seat taken: the first to open the link sits first)
// POST { op:"sync", id, peer, nick, presence, turn, over, winner, moved }
//        stores this player's state; joins an open seat if there is one; turn = peer whose move it is,
//        over/winner = the game's result (winner = a peer or "draw"); moved = this sync carries a new move
//                                                                -> { now, peers:[{ peer, presence, t }], meta }
// POST { op:"hide", id, peer }                                  -> takes a finished match off this player's list
// GET  ?peer=P                                                  -> { matches:[meta...] }   (the lobby's Your games tray)
// GET  ?friends=P                                               -> { friends:[{ peer, nick, last, rec:{ game:{w,l,d} } }] }
// GET  ?id=ID                                                   -> { meta }                (link previews)
//
// Redis: arc:tm:<id> match JSON; arc:tp:<id> hash peer -> { t, p }; arc:tl:<peer> sorted set of match ids by last update;
//        arc:fr:<peer> hash friend peer -> { n, t }; arc:rec:<peer> hash "<friend>:<game>" -> { w, l, d };
//        arc:pushpeer:<peer> set of this player's alert subscriptions (see /api/lfg). Everything lives 45 days past its last use.
const crypto = require("crypto");
const { hasRedis, redis, readJson, clientIp, rateLimit } = require("./_lib");
const { sendPush } = require("./_push");

const GAMES = { chess: { name: "DARE Chess", seats: 2 }, connect: { name: "DARE Connect", seats: 2 }, dice: { name: "DARE Dice", seats: 2 }, spades: { name: "Spades", seats: 4 } };
const ID = /^[A-HJ-NP-Z2-9]{6}$/, PEER = /^[a-z0-9]{8,24}$/;
const TTL = 45 * 86400, MAX_PRESENCE = 24000;
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newId = () => Array.from(crypto.randomBytes(6), b => ABC[b % ABC.length]).join("");
const cleanNick = s => String(s || "").replace(/[^\p{L}\p{N} ._'-]/gu, "").trim().slice(0, 14) || "A player";

async function getMeta(id) { const v = await redis("GET", "arc:tm:" + id); try { return v ? JSON.parse(v) : null; } catch { return null; } }
async function putMeta(m) { await redis("SET", "arc:tm:" + m.id, JSON.stringify(m), "EX", TTL); }
const touchList = (peer, id, t) => Promise.all([redis("ZADD", "arc:tl:" + peer, t, id), redis("EXPIRE", "arc:tl:" + peer, TTL)]);

async function befriend(a, b, nickB) {
  await redis("HSET", "arc:fr:" + a, b, JSON.stringify({ n: nickB, t: Date.now() }));
  await redis("EXPIRE", "arc:fr:" + a, TTL);
}
async function record(m) {   // once a match ends: each player's record against each other player
  for (const a of m.players) for (const b of m.players) {
    if (a.peer === b.peer) continue;
    const f = b.peer + ":" + m.game, cur = await redis("HGET", "arc:rec:" + a.peer, f);
    let r = { w: 0, l: 0, d: 0 }; try { if (cur) r = Object.assign(r, JSON.parse(cur)); } catch {}
    const team = m.winTeam && m.winTeam.length ? m.winTeam : m.winner && m.winner !== "draw" ? [m.winner] : null;
    if (!team) r.d++;
    else if (team.includes(a.peer) === team.includes(b.peer)) continue;   // partners in Spades: no head-to-head result
    else if (team.includes(a.peer)) r.w++; else r.l++;
    await redis("HSET", "arc:rec:" + a.peer, f, JSON.stringify(r));
    await redis("EXPIRE", "arc:rec:" + a.peer, TTL);
    await befriend(a.peer, b.peer, b.nick);
  }
}
async function pushPeer(peer, msg) {   // every phone this player turned alerts on from
  const ids = (await redis("SMEMBERS", "arc:pushpeer:" + peer)) || [];
  let sent = 0;
  for (const id of ids.slice(0, 6)) {
    try {
      const v = await redis("HGET", "arc:push", id);
      if (!v) { await redis("SREM", "arc:pushpeer:" + peer, id); continue; }
      const { sub } = JSON.parse(v);
      const st = await sendPush(sub, msg);
      if (st === 404 || st === 410) { await redis("HDEL", "arc:push", id); await redis("SREM", "arc:pushpeer:" + peer, id); }
      else if (st >= 200 && st < 300) sent++;
    } catch {}
  }
  return sent;
}
const pub = m => m && ({ id: m.id, game: m.game, name: GAMES[m.game].name, players: m.players.map(p => ({ peer: p.peer, nick: p.nick })), seats: GAMES[m.game].seats,
  turn: m.turn || "", over: !!m.over, winner: m.winner || "", winTeam: m.winTeam || null, created: m.created, updated: m.updated, lastMover: m.lastMover || "", moves: m.moves || 0, invited: m.invited || "" });

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!hasRedis()) return res.status(503).json({ error: "Turn matches aren't available right now." });
  const ip = clientIp(req);
  try {
    if (req.method === "GET") {
      if (!(await rateLimit(`turn-get:${ip}`, 240, 60)).ok) return res.status(429).json({ error: "Too many requests." });
      const q = new URL(req.url, "http://x").searchParams;
      if (q.has("id")) { const id = String(q.get("id")).toUpperCase(); if (!ID.test(id)) return res.status(400).json({ error: "Bad match." }); const m = await getMeta(id); return m ? res.status(200).json({ meta: pub(m) }) : res.status(404).json({ error: "That match has ended or doesn't exist." }); }
      if (q.has("friends")) {
        const peer = String(q.get("friends")); if (!PEER.test(peer)) return res.status(400).json({ error: "Bad player." });
        const fr = (await redis("HGETALL", "arc:fr:" + peer)) || [], rec = (await redis("HGETALL", "arc:rec:" + peer)) || [];
        const map = {};
        for (let i = 0; i < fr.length; i += 2) { try { const v = JSON.parse(fr[i + 1]); map[fr[i]] = { peer: fr[i], nick: v.n, last: v.t, rec: {} }; } catch {} }
        for (let i = 0; i < rec.length; i += 2) { const [f, g] = rec[i].split(":"); if (!map[f]) continue; try { map[f].rec[g] = JSON.parse(rec[i + 1]); } catch {} }
        return res.status(200).json({ friends: Object.values(map).sort((a, b) => b.last - a.last).slice(0, 60) });
      }
      const peer = String(q.get("peer") || ""); if (!PEER.test(peer)) return res.status(400).json({ error: "Bad player." });
      const ids = (await redis("ZRANGE", "arc:tl:" + peer, 0, 29, "REV")) || [];
      const metas = ids.length ? await redis("MGET", ...ids.map(i => "arc:tm:" + i)) : [];
      const out = [], gone = [];
      metas.forEach((v, i) => { let m = null; try { m = v && JSON.parse(v); } catch {} if (m) out.push(pub(m)); else gone.push(ids[i]); });
      if (gone.length) redis("ZREM", "arc:tl:" + peer, ...gone).catch(() => {});
      return res.status(200).json({ matches: out });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const b = await readJson(req), op = String(b.op || ""), peer = String(b.peer || "");
    if (!PEER.test(peer)) return res.status(400).json({ error: "Reload the page and try again." });

    if (op === "create") {
      const game = String(b.game || ""); if (!GAMES[game]) return res.status(400).json({ error: "Unknown game." });
      if (!(await rateLimit(`turn-new:${ip}`, 30, 3600)).ok) return res.status(429).json({ error: "You've started a lot of matches. Try again later." });
      let id = newId(); for (let i = 0; i < 4 && (await redis("EXISTS", "arc:tm:" + id)); i++) id = newId();
      // open: no seat is taken yet, and whoever opens the link first sits first (the iMessage app sends these)
      const open = b.open === true, now = Date.now();
      const m = { id, game, players: open ? [] : [{ peer, nick: cleanNick(b.nick) }], created: now, updated: now, turn: open ? "" : peer, over: false, winner: "", lastMover: "", moves: 0 };
      await putMeta(m); if (!open) await touchList(peer, id, now);
      const vs = String(b.invite || "");   // a friend from your list: the match shows up in their tray and they get an alert
      if (PEER.test(vs) && vs !== peer && (await redis("HEXISTS", "arc:fr:" + peer, vs))) {
        m.invited = vs; await putMeta(m); await touchList(vs, id, now);
        pushPeer(vs, { title: GAMES[game].name, body: `${m.players[0].nick} started a ${GAMES[game].name} match with you.`, url: `/${game}/?turn=${id}`, tag: `turn-${id}` }).catch(() => {});
      }
      return res.status(200).json({ id, meta: pub(m) });
    }

    const id = String(b.id || "").toUpperCase(); if (!ID.test(id)) return res.status(400).json({ error: "Bad match." });
    if (op === "hide") { await redis("ZREM", "arc:tl:" + peer, id); return res.status(200).json({ ok: true }); }
    if (op !== "sync") return res.status(400).json({ error: "Unknown request." });

    const w = Math.floor(Date.now() / 60000);
    const rl = await rateLimit(`turn-sync:${peer}:${w}`, 400, 70); if (!rl.ok) return res.status(429).json({ error: "Too many requests. Wait a moment." });
    const m = await getMeta(id); if (!m) return res.status(404).json({ error: "That match has ended or doesn't exist." });
    const now = Date.now(), nick = cleanNick(b.nick);
    let me = m.players.find(p => p.peer === peer), changed = false;
    if (!me) {   // a new player takes an open seat
      if (m.over || m.players.length >= GAMES[m.game].seats) {
        const flat = (await redis("HGETALL", "arc:tp:" + id)) || [], peers = [];
        for (let i = 0; i < flat.length; i += 2) { try { const v = JSON.parse(flat[i + 1]); peers.push({ peer: flat[i], presence: v.p || {}, t: v.t }); } catch {} }
        return res.status(409).json({ error: m.over ? "That match is over." : "That match is full.", meta: pub(m), peers });
      }
      me = { peer, nick }; m.players.push(me); changed = true;
      for (const o of m.players) if (o.peer !== peer) { await befriend(peer, o.peer, o.nick); await befriend(o.peer, peer, nick); }
      if (m.players.length >= 2 && m.turn && m.turn !== peer) pushPeer(m.turn, { title: GAMES[m.game].name, body: `${nick} joined your match. Your move.`, url: `/${m.game}/?turn=${id}`, tag: `turn-${id}` }).catch(() => {});
    } else if (nick && nick !== me.nick) { me.nick = nick; changed = true; }

    const presence = b.presence && typeof b.presence === "object" && !Array.isArray(b.presence) ? b.presence : {};
    const pjson = JSON.stringify({ t: now, p: presence });
    if (Buffer.byteLength(pjson) > MAX_PRESENCE) return res.status(413).json({ error: "Match state too large." });
    await redis("HSET", "arc:tp:" + id, peer, pjson); await redis("EXPIRE", "arc:tp:" + id, TTL);

    const turn = typeof b.turn === "string" && (b.turn === "" || m.players.some(p => p.peer === b.turn) || b.turn === "*") ? b.turn : null;
    if (b.moved) { m.moves = (m.moves || 0) + 1; m.lastMover = peer; m.updated = now; changed = true; }
    if (turn !== null && turn !== m.turn && !m.over) { m.turn = turn; changed = true; }
    if (b.over && !m.over) {
      m.over = true; m.turn = ""; m.updated = now;
      const wn = String(b.winner || ""); m.winner = wn === "draw" || m.players.some(p => p.peer === wn) ? wn : "";
      if (Array.isArray(b.winTeam)) m.winTeam = b.winTeam.filter(p => m.players.some(x => x.peer === p)).slice(0, 4);
      changed = true;
      await record(m);
      for (const o of m.players) if (o.peer !== peer) pushPeer(o.peer, { title: GAMES[m.game].name, body: m.winner === "draw" ? `Your match with ${nick} ended in a draw.` : m.winner === o.peer ? `You won your match against ${nick}!` : `${nick} won your match. Rematch?`, url: `/${m.game}/?turn=${id}`, tag: `turn-${id}` }).catch(() => {});
    }
    if (changed) { await putMeta(m); for (const p of m.players) await touchList(p.peer, id, m.updated); }
    else await redis("EXPIRE", "arc:tm:" + id, TTL);
    // tell the next player it's their move
    if (b.moved && !m.over && m.turn && m.turn !== peer) {
      const thr = await redis("SET", `arc:turnthr:${m.turn}:${id}`, "1", "EX", 25, "NX");
      if (thr) pushPeer(m.turn, { title: GAMES[m.game].name, body: `${nick} made a move. Your turn.`, url: `/${m.game}/?turn=${id}`, tag: `turn-${id}` }).catch(() => {});
    }

    const flat = (await redis("HGETALL", "arc:tp:" + id)) || [], peers = [];
    for (let i = 0; i < flat.length; i += 2) { try { const v = JSON.parse(flat[i + 1]); peers.push({ peer: flat[i], presence: v.p || {}, t: v.t }); } catch {} }
    return res.status(200).json({ now, peers, meta: pub(m) });
  } catch (e) {
    return res.status(502).json({ error: "Couldn't reach the match server. Try again." });
  }
};
