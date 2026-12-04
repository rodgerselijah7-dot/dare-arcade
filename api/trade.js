// DARE Trade backend — one serverless function, routed by ?s= (keeps the host project's function count low).
//   s=stocks      Alpaca market data proxy        (ALPACA_KEY_ID, ALPACA_SECRET_KEY)
//   s=leaderboard all-time leaderboard           (Upstash Redis)
//   s=community   weekly cup, reviews, mentors    (Upstash Redis)
import stocks from './_stocks.js';
import leaderboard from './_leaderboard.js';
import community from './_community.js';
const routes = { stocks, leaderboard, community };
export default function handler(req, res) {
  const r = routes[(req.query && req.query.s) || ''];
  if (!r) return res.status(404).json({ error: 'unknown service' });
  return r(req, res);
}
