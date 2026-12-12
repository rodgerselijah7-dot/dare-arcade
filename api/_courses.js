// DARE Trade paid courses. Lesson text, quizzes and practice assignments live on the server so only buyers receive them.
// Lesson 1 of each course is a free preview. Assignments are graded in the app from the student's own practice trades.
//
// Assignment types (checked in the app against activity after the student taps "Start"):
//   orders   { market, limit }           filled orders of each type
//   drill    { drill, min }              a drill score of at least `min` out of 10
//   trades   { n, stop, maxRisk, clean, journal, setup, target }   closed live-practice trades meeting every condition
//   replay   { n }                       closed trades in bar replay
//   plan     { }                         a written session plan with a max-trades and loss limit
//   watchlist { n }                      n new symbols added to the watchlist
//
// Prices are in US dollars. Change them here; checkout reads the same numbers.

export const COURSES = [
  {
    id: 'course-foundations', name: 'Day Trading Foundations', price: 49, level: 'Beginner',
    tagline: 'How trades really work, how to read a chart, and how to plan and review every trade.',
    cheatsheet: ["Bid = highest buyer · Ask = lowest seller · Spread = ask − bid", "Market order: fills now, pays the spread · Limit order: your price or better, may not fill", "Candle = open, high, low, close · Long wick = rejection", "Decide direction on a higher timeframe, time entries on a lower one", "Every trade: entry, stop, target written before you enter", "R = profit ÷ (entry − stop) × shares · −1R is a full stop-out", "Stops get tighter, never wider", "Trade liquid names in liquid hours; avoid wide spreads", "Watchlist: 3–10 liquid names with a catalyst and high relative volume", "Journal every trade: setup, plan followed?, mindset, one lesson"],
    outcomes: ['Place market and limit orders with confidence', 'Read candlesticks, timeframes and volume', 'Plan every trade with an entry, stop and target', 'Review your trades like a professional'],
    lessons: [
      {
        id: 'f1', title: 'How a trade really works', free: true, minutes: 8,
        body: [
          'Every market is a crowd of buyers and sellers. Buyers post the highest price they will pay — the **bid**. Sellers post the lowest price they will accept — the **ask**. The gap between them is the **spread**, and it is the first cost of every trade.',
          'A **market order** says "fill me now at the best price available." You buy at the ask or sell at the bid, so you pay the spread, and in a fast or thin market you can get a worse price than you saw — that is **slippage**.',
          'A **limit order** says "fill me only at this price or better." You control the price, but you give up certainty: if the market never trades at your price, you never get filled, and you may only get part of your order filled if there are not enough shares at your level.',
          'Neither is better. Market orders are for when getting in or out matters more than a few cents. Limit orders are for when price matters more than speed. Good traders choose on purpose, every time.',
          'DARE Trade fills your orders the way a real exchange would: market orders cross the spread and walk the order book, and limit orders wait in line at their price. What you practice here is what you will feel in a real account.',
        ],
        quiz: [
          { q: 'You want to buy right now and the bid is $50.00, the ask is $50.05. A market buy will most likely fill near…', a: ['$50.00', '$50.05', '$50.025', 'Whatever price you type'], c: 1, why: 'A market buy takes the best available sell price — the ask.' },
          { q: 'What is the main risk of a limit order?', a: ['Paying the spread', 'Slippage', 'Not getting filled at all', 'Higher commission'], c: 2, why: 'A limit controls price, but the market may never trade at your price.' },
          { q: 'The spread is…', a: ['The daily price range', 'The gap between the bid and the ask', 'Your commission', 'The difference between open and close'], c: 1, why: 'The spread is the cost of crossing from buyers to sellers.' },
        ],
        task: { type: 'orders', market: 1, limit: 1, text: 'Get one market order and one limit order filled. Watch the difference between the price you saw and the price you got.' },
      },
      {
        id: 'f2', title: 'Reading a candlestick chart', minutes: 9,
        body: [
          'Each candle shows four prices for one period of time: the **open**, **high**, **low** and **close** (OHLC). The thick body runs from open to close; the thin wicks show how far price stretched beyond them.',
          'A green (up) candle closed higher than it opened. A red (down) candle closed lower. Long wicks mean price was pushed somewhere and rejected. A big body with small wicks means one side was in control the whole period.',
          'The **timeframe** sets how much time each candle covers. Higher timeframes (1 hour, daily) show the bigger trend and the important levels. Lower timeframes (1 to 5 minutes) show the detail you use to time an entry. A common habit: decide direction on a higher timeframe and execute on a lower one.',
          '**Volume** shows how much traded in each candle. A move on rising volume has more participation behind it than the same move on light volume. Breakouts with no volume often fail.',
          'Do not try to memorize dozens of candle patterns. Learn to read what each candle says about who won that period, and whether that agrees with the bigger picture.',
        ],
        quiz: [
          { q: 'A candle with a long upper wick and a small body near its low suggests…', a: ['Buyers were in control all period', 'Price was pushed up and rejected', 'Nothing happened', 'Volume was high'], c: 1, why: 'The long upper wick shows buyers pushed higher but sellers drove it back down.' },
          { q: 'A common approach to timeframes is…', a: ['Only ever use the 1-minute chart', 'Direction on a higher timeframe, entries on a lower one', 'Pick a random timeframe each day', 'Use the daily chart for entries'], c: 1, why: 'Higher timeframes give context; lower ones give precise timing.' },
          { q: 'A breakout on very low volume is…', a: ['More reliable', 'Less reliable', 'Guaranteed to continue', 'Irrelevant'], c: 1, why: 'Low participation means less conviction behind the move.' },
        ],
        task: { type: 'drill', drill: 'candles', min: 7, text: 'Score 7 or more out of 10 on the Candlesticks drill.' },
      },
      {
        id: 'f3', title: 'Plan the trade: entry, stop and target', minutes: 10,
        body: [
          'Before you enter, write down three prices: where you get in (**entry**), where you are wrong and get out (**stop loss**), and where you take profit (**target**). If you cannot name your stop, you do not have a trade yet.',
          'The distance from entry to stop is your **risk per share**. Everything is measured in units of that risk, called **R**. A trade that makes twice what you risked is +2R; a full stop-out is −1R.',
          'Thinking in R makes trades comparable. A $200 win on a $400 risk (+0.5R) is worse than a $150 win on a $50 risk (+3R), even though the dollars look better.',
          'Put the stop where your idea is proven wrong — just beyond a level, not at a random dollar amount. Then size the position so that stop costs an amount you accept (the next course covers sizing in depth).',
          'In DARE Trade, turn on **Protect this trade** (or Bracket in Pro mode) to attach a stop and target the moment you enter. The coach records your R on every trade.',
        ],
        quiz: [
          { q: 'You buy at $20, stop at $19, and sell at $23. What R did you make?', a: ['+1R', '+2R', '+3R', '+23R'], c: 2, why: 'Risk was $1 per share; you made $3 per share, so +3R.' },
          { q: 'Where should a stop loss usually go?', a: ['A round number of dollars', 'Where your trade idea is proven wrong', 'Wherever feels comfortable', 'Never use one'], c: 1, why: 'The stop marks the point your idea failed.' },
          { q: 'Why measure trades in R?', a: ['It sounds professional', 'It makes trades of different sizes comparable', 'Brokers require it', 'It increases profit'], c: 1, why: 'R normalizes results by the risk you took.' },
        ],
        task: { type: 'trades', n: 3, stop: true, text: 'Close 3 practice trades that each had a stop loss in place.' },
      },
      {
        id: 'f4', title: 'Review like a professional', minutes: 8,
        body: [
          'Your results over 10 trades are mostly luck. Your results over 100 trades are mostly skill — but only if you learn from each one. That is what a **journal** is for.',
          'For every closed trade, record: the setup, whether you followed your plan, your mindset, and one thing to repeat or change. Rate the execution, not the outcome. A losing trade that followed the plan is a good trade.',
          'Once a week, look for patterns. Which setups make money? What time of day are you sharpest? Do you break rules after a loss? The Performance tab and the coach surface these patterns for you.',
          'Process beats P&L. Traders who grade their execution improve steadily; traders who only look at the money repeat the same mistakes with more emotion.',
          'Make the review a habit: same time, same questions, every session.',
        ],
        quiz: [
          { q: 'A trade followed your plan exactly but hit its stop. How should you grade it?', a: ['Bad trade', 'Good execution', 'Delete it from the journal', 'Double size next time'], c: 1, why: 'Grade the process. Losses are part of any edge.' },
          { q: 'Why is a 10-trade sample unreliable?', a: ['Too few trades to separate skill from luck', 'Brokers reset stats', 'Ten is an unlucky number', 'It is reliable'], c: 0, why: 'Small samples are dominated by randomness.' },
          { q: 'Which belongs in a trade journal?', a: ['Only the profit', 'Setup, plan followed, mindset, lesson', 'Nothing — memory is enough', 'Other people\'s trades'], c: 1, why: 'The context is what you learn from.' },
        ],
        task: { type: 'trades', n: 5, journal: true, text: 'Close 5 practice trades and write a journal note on each one (Portfolio → History → Journal).' },
      },
      {"id": "f5", "title": "Stops, trailing stops and brackets", "minutes": 10, "body": ["A **stop order** sits dormant until price reaches your trigger, then becomes a market order. Traders use it to exit a losing trade automatically, or to enter a breakout only once price proves itself.", "A **stop-limit** order also waits for a trigger, but becomes a limit order instead of a market order. You control the worst price you will accept — at the risk of not getting filled at all if price gaps through your limit. For protective stops, most traders prefer plain stops: getting out matters more than the exact price.", "A **trailing stop** follows price by a set distance or percentage. If you buy at $50 with a $1 trail and price climbs to $54, your stop rises to $53. It never moves backward. Trailing stops let winners run while locking in part of the gain.", "A **bracket order** attaches a stop loss and a profit target to your entry at the same time. When one exits, the other is cancelled automatically (one-cancels-other). This is the simplest way to make sure every trade has a defined risk and a defined goal before emotions get involved.", "Worked example: you buy 100 shares of a $25 stock with a bracket — stop $24.50, target $26.00. Risk is $50, potential reward $100 (2R). Price hits $26.00, the target fills, and the stop is cancelled for you. If instead price drops to $24.50, the stop fills and the target disappears. Either way, you made the decision before the trade, not during it.", "Common mistake: moving a stop further away because price is getting close. That turns a planned small loss into an unplanned large one. Stops get tighter, never wider."], "quiz": [{"q": "A trailing stop with a $2 trail on a long trade bought at $40. Price rises to $46, then falls. Where does the stop sit?", "a": ["$38", "$40", "$44", "$46"], "c": 2, "why": "It trails the highest price by $2: $46 − $2 = $44."}, {"q": "In a bracket order, when the target fills, the stop is…", "a": ["Still working", "Cancelled automatically", "Converted to a market order", "Moved to breakeven"], "c": 1, "why": "Brackets are one-cancels-other."}, {"q": "The main risk of a stop-limit as a protective stop is…", "a": ["Paying too much commission", "Not getting filled if price gaps past the limit", "It triggers too early", "It cannot be cancelled"], "c": 1, "why": "After triggering it only fills at the limit or better."}], "task": {"type": "drill", "drill": "orders", "min": 7, "text": "Score 7 or more out of 10 on the Order types drill."}},
      {"id": "f6", "title": "Market hours, sessions and liquidity", "minutes": 9, "body": ["US stocks trade regular hours from 9:30 AM to 4:00 PM Eastern, with extended sessions before (pre-market) and after (after-hours). Crypto trades around the clock, every day.", "**Liquidity** is how easily you can trade without moving the price. Liquid stocks have tight spreads and deep order books. Illiquid ones have wide spreads, and a modest order can push price against you.", "Liquidity changes through the day. The **open** (first 30–60 minutes) is the most active and volatile: big moves, big opportunities, big mistakes. **Midday** is usually quieter with choppier price action. The **close** brings volume back as funds rebalance.", "Extended hours are thin. Spreads widen, moves can be erratic, and many order types are not allowed. Beginners are usually better off watching pre-market for information and trading once the regular session opens.", "Worked example: a stock quoted $10.00 × $10.02 at 10:00 AM might be $9.95 × $10.10 at 7:30 AM pre-market. A market buy in pre-market costs you eight cents more per share before the trade has even started.", "Practical habit: trade your best setups in the most liquid hours for your market, and size down or sit out when spreads are wide."], "quiz": [{"q": "Regular US stock market hours (Eastern) are…", "a": ["8:00 AM – 5:00 PM", "9:30 AM – 4:00 PM", "24 hours", "10:00 AM – 3:00 PM"], "c": 1, "why": "Pre-market and after-hours are extended sessions outside this window."}, {"q": "Compared with regular hours, pre-market spreads are usually…", "a": ["Tighter", "Wider", "The same", "Zero"], "c": 1, "why": "Fewer participants means less liquidity."}, {"q": "Which part of the day is typically the most volatile?", "a": ["The open", "Midday", "Weekends", "After the close"], "c": 0, "why": "Overnight news and order imbalances get resolved at the open."}], "task": {"type": "drill", "drill": "terms", "min": 7, "text": "Score 7 or more out of 10 on the Vocabulary drill."}},
      {"id": "f7", "title": "Choosing what to trade", "minutes": 10, "body": ["You cannot watch everything. Professional day traders build a short **watchlist** each morning — often three to ten names — and ignore the rest.", "Good day-trading candidates share a few traits: enough **liquidity** (high average volume, tight spreads), a **catalyst** (earnings, news, a sector move), and **relative volume** — trading noticeably more than usual today, which means attention is on it.", "Price matters less than people think. A $5 stock is not \"cheaper\" than a $500 stock; you simply buy more shares. What matters is how far it moves relative to your stop and whether you can get in and out cleanly.", "Avoid thin, unknown names with wide spreads, no matter how exciting the move looks. They are the easiest place to get trapped.", "Worked example: at 9:15 AM you scan for stocks up or down more than 3% pre-market on news, with over 1 million shares average daily volume. You pick the four cleanest charts, mark yesterday's high and low and the pre-market levels, and plan only those.", "Keep a separate list of the instruments you trade every day (for example SPY, QQQ, BTC-USD). Learning how a few markets behave beats scattering attention across dozens."], "quiz": [{"q": "Relative volume tells you…", "a": ["The share price", "How active a stock is today compared with normal", "The dividend", "The spread"], "c": 1, "why": "High relative volume means unusual interest."}, {"q": "A $5 stock is better for beginners because it is cheaper.", "a": ["True", "False"], "c": 1, "why": "Share price doesn't determine risk — position size and stop distance do."}, {"q": "A typical day-trading watchlist is…", "a": ["Every stock in the S&P 500", "A short list of liquid names with a reason to move", "Random tickers", "Only penny stocks"], "c": 1, "why": "Focus beats breadth."}], "task": {"type": "watchlist", "n": 3, "text": "Add 3 new symbols to your watchlist that you would actually trade, and note why in your session plan."}},
      {"id": "f8", "title": "Capstone: your first trading week", "minutes": 8, "capstone": true, "body": ["This capstone puts the whole course together. You will trade like a disciplined beginner for a week of practice sessions.", "Before each session: build a short watchlist, mark key levels, and write a one-line plan. Use market or limit orders on purpose, and attach a stop (and ideally a target) to every trade.", "During the session: size small, take only trades that match your plan, and stop if you break a rule twice.", "After each session: journal every closed trade — the setup, whether you followed the plan, and one lesson. Grade execution, not profit.", "At the end of the week, open the Performance tab and the coach report. Write down your best setup, your most common mistake, and one rule you will add next week.", "Completing the capstone unlocks your certificate. More importantly, it gives you a repeatable routine you can keep using."], "quiz": [{"q": "During the capstone, every trade should have…", "a": ["A stop loss", "A tip from someone", "Maximum size", "No plan"], "c": 0, "why": "Defined risk is non-negotiable."}, {"q": "What should you grade in your journal?", "a": ["Only profit", "Execution against your plan", "The weather", "Other traders"], "c": 1, "why": "Process drives long-term results."}, {"q": "If you break a rule twice in a session you should…", "a": ["Trade bigger", "Stop for the session", "Ignore it", "Switch markets"], "c": 1, "why": "Repeated rule breaks signal tilt."}], "task": {"type": "trades", "n": 8, "stop": true, "journal": true, "text": "Close 8 practice trades, each with a stop loss and a journal note."}},
    ],
  },
  {
    id: 'course-risk', name: 'Risk Management Mastery', price: 49, level: 'Beginner to intermediate',
    tagline: 'Size every position correctly, understand expectancy, and protect your account from bad days.',
    cheatsheet: ["Shares = (equity × risk %) ÷ (entry − stop)", "Risk 1% or less per trade", "Loss of L% needs L ÷ (100 − L) gain to recover (50% loss → 100% gain)", "Expectancy = (win% × avg win) − (loss% × avg loss)", "Break-even win rate = 1 ÷ (1 + R)", "Stop at structure, at least ~1 ATR away; size down if wide", "Cap total open risk (e.g. 3%) and correlated exposure", "Daily loss limit, max trades and cool-down rules — set before the session", "Cut size in half after a set drawdown; restore after partial recovery", "Change rules between sessions, never mid-trade"],
    outcomes: ['Size positions from your stop and risk %', 'Use reward-to-risk and expectancy to judge a strategy', 'Set daily loss limits and stick to them', 'Avoid the habits that blow up accounts'],
    lessons: [
      {
        id: 'r1', title: 'Why risk comes first', free: true, minutes: 8,
        body: [
          'Losses compound against you. Lose 10% and you need 11% to get back. Lose 50% and you need 100%. The deeper the hole, the harder the climb — which is why protecting capital matters more than chasing gains.',
          'Most traders who fail do not fail because their entries were bad. They fail because one or two oversized losses wiped out weeks of progress.',
          'A common rule is to risk **1% or less** of your account on any single trade. At 1% risk, ten losses in a row — which happens to every trader eventually — costs about 10% of the account. At 10% risk, the same streak can end your trading.',
          '**Risk of ruin** is the chance a strategy loses enough to make recovery impossible. It rises sharply with position size. The Calculators section in the Academy lets you simulate it.',
          'Your first job is to survive long enough for your skill to show up.',
        ],
        quiz: [
          { q: 'After a 50% loss, what gain do you need to get back to even?', a: ['50%', '75%', '100%', '200%'], c: 2, why: 'Half the money has to double to recover.' },
          { q: 'At 1% risk per trade, ten straight losses cost roughly…', a: ['1%', '10%', '50%', 'Everything'], c: 1, why: 'Ten losses of 1% is about 10% (slightly less, since each is 1% of a smaller balance).' },
          { q: 'Most blown-up accounts are caused by…', a: ['Bad charts', 'A few oversized losses', 'Commissions', 'Using limit orders'], c: 1, why: 'Size, not entries, is what destroys accounts.' },
        ],
        task: { type: 'drill', drill: 'sizing', min: 7, text: 'Score 7 or more out of 10 on the Position sizing drill.' },
      },
      {
        id: 'r2', title: 'Position sizing step by step', minutes: 10,
        body: [
          'Position size comes from three numbers: your account equity, the percent you will risk, and the distance to your stop.',
          '**Shares = (equity × risk %) ÷ (entry − stop).** With $25,000, 1% risk, a $50 entry and a $49 stop: $250 ÷ $1 = 250 shares. If the stop is $48.50 instead, it is $250 ÷ $1.50 = 166 shares.',
          'Notice the stop decides the size, not the other way around. A wider stop means fewer shares; a tighter stop means more. Never move your stop to fit a size you wanted.',
          'Check that the position also fits your buying power. If the formula says more shares than you can afford, take what you can afford — you will simply risk less than 1%.',
          'On the ticket, turn on Protect this trade, set your stop, choose your risk %, and tap **Size it**. DARE Trade does the math and the coach flags any trade that risked more than your limit.',
        ],
        quiz: [
          { q: 'Equity $10,000, risk 1%, entry $40, stop $38. How many shares?', a: ['25', '50', '100', '250'], c: 1, why: '$100 risk ÷ $2 per share = 50 shares.' },
          { q: 'If your stop gets wider, your position size should…', a: ['Increase', 'Decrease', 'Stay the same', 'Double'], c: 1, why: 'Same dollar risk spread over more distance means fewer shares.' },
          { q: 'What decides the size?', a: ['How confident you feel', 'The stop distance and your risk %', 'Your last trade', 'The stock price only'], c: 1, why: 'Size follows from risk and stop.' },
        ],
        task: { type: 'trades', n: 5, stop: true, maxRisk: 1, text: 'Close 5 practice trades that each risked 1% of your account or less (use Size it on the ticket).' },
      },
      {
        id: 'r3', title: 'Reward-to-risk and expectancy', minutes: 10,
        body: [
          '**Reward-to-risk** compares your target distance to your stop distance. A $3 target with a $1 stop is 3:1.',
          'Win rate alone means nothing. A strategy that wins 70% of the time but loses 3R on each loss and makes 1R on each win loses money. A strategy that wins 35% of the time at 3:1 makes money.',
          '**Expectancy** combines them: (win rate × average win) − (loss rate × average loss). In R terms, a 40% win rate at 2.5R average wins and −1R average losses has an expectancy of 0.4 × 2.5 − 0.6 × 1 = +0.4R per trade.',
          'The **breakeven win rate** for a given reward-to-risk is 1 ÷ (1 + R). At 2:1 you need to win just over 33% of the time to break even; at 1:1 you need 50%.',
          'Use the Performance tab to see your real expectancy. If it is negative, change the strategy before increasing size.',
        ],
        quiz: [
          { q: 'Win rate 40%, average win +2R, average loss −1R. Expectancy?', a: ['−0.2R', '+0.2R', '+0.4R', '+0.8R'], c: 1, why: '0.4 × 2 − 0.6 × 1 = 0.8 − 0.6 = +0.2R.' },
          { q: 'Breakeven win rate at 3:1 reward-to-risk is about…', a: ['25%', '33%', '50%', '75%'], c: 0, why: '1 ÷ (1 + 3) = 25%.' },
          { q: 'A high win rate guarantees profit.', a: ['True', 'False'], c: 1, why: 'Large losses can outweigh many small wins.' },
        ],
        task: { type: 'drill', drill: 'rr', min: 7, text: 'Score 7 or more out of 10 on the R-multiples drill.' },
      },
      {
        id: 'r4', title: 'Daily limits, tilt and discipline', minutes: 9,
        body: [
          '**Tilt** is trading on emotion after a loss — revenge trades, bigger size, skipped rules. It turns a small red day into a disaster.',
          'Set rules before the session, when you are calm: a **maximum number of trades**, a **daily loss limit** (for example 3R or 2% of the account), and a stop-trading rule after a set number of losses in a row.',
          'Write a short **session plan**: market bias, the setups you will trade, your limits, and the levels you care about. A plan turns trading from reacting into executing.',
          'When you hit a limit, stop. The market will be there tomorrow; your account might not be if you keep going.',
          'DARE Trade enforces your limits in Settings → Rules & discipline (Pro mode) and the coach flags trades taken after a limit was hit.',
        ],
        quiz: [
          { q: 'The best time to set your daily loss limit is…', a: ['After your first loss', 'Before the session starts', 'When you are winning', 'Never'], c: 1, why: 'Rules made calmly beat decisions made under stress.' },
          { q: 'Revenge trading means…', a: ['Trading a planned setup', 'Trading to win back a loss quickly', 'Shorting a stock', 'Using a stop'], c: 1, why: 'It is an emotional reaction, not a plan.' },
          { q: 'You hit your daily loss limit. You should…', a: ['Double size to recover', 'Stop for the day', 'Switch to crypto', 'Remove the limit'], c: 1, why: 'Limits only work if you honor them.' },
        ],
        task: { type: 'plan', text: 'Write a session plan in the Academy (Session plan) that includes a max number of trades and a daily loss limit, then close 3 trades without any coach flags.', also: { type: 'trades', n: 3, clean: true } },
      },
      {"id": "r5", "title": "Where to put your stop", "minutes": 10, "body": ["A stop belongs where your idea is wrong, not where your loss \"feels\" acceptable. Two common methods: **structure stops** and **volatility stops**.", "A **structure stop** goes just beyond a level that should hold if you are right — below the last higher low in an uptrend, or above resistance on a short.", "A **volatility stop** uses how much the instrument normally moves. **ATR** (average true range) measures the typical range of a bar. A stop of 1 to 2 ATR from entry gives normal noise room to breathe.", "Stops that are too tight get hit by random noise; stops that are too wide make your position tiny or your risk huge. Combine both: place the stop at structure, then check it is at least about one ATR away.", "Worked example: a stock in an uptrend pulls back to $48.20 (the prior higher low) and the 5-minute ATR is $0.30. A stop at $48.05 — just under the low — is about half an ATR below. That is tight; moving it to $47.90 (one ATR under the low) gives room, and you size down so the dollar risk stays the same.", "Avoid obvious round numbers for stops when you can; many stops cluster there and price often wicks through them."], "quiz": [{"q": "ATR measures…", "a": ["Average daily volume", "The typical range of a bar", "Average trading return", "Account total risk"], "c": 1, "why": "Average true range is a volatility measure."}, {"q": "If you widen your stop, to keep dollar risk the same you should…", "a": ["Increase size", "Reduce size", "Keep the same size", "Add a target"], "c": 1, "why": "Risk = size × stop distance."}, {"q": "A structure stop on a long trade in an uptrend usually goes…", "a": ["Above the last high", "Just below the last higher low", "At a random price", "At entry"], "c": 1, "why": "If that low breaks, the uptrend idea is wrong."}], "task": {"type": "trades", "n": 5, "stop": true, "maxRisk": 1, "text": "Close 5 practice trades with a stop placed at structure, each risking 1% or less."}},
      {"id": "r6", "title": "Total exposure and correlation", "minutes": 9, "body": ["Risk is not just per trade. Five open positions at 1% each is 5% at risk if they all hit their stops — and they often move together.", "**Correlation** is how closely two instruments move together. Long positions in NVDA, AMD and QQQ are largely the same bet: a strong tech day helps all three and a weak one hurts all three.", "Set a **maximum open risk** — for example 3% across all positions — and a limit on how many correlated positions you hold at once.", "Crypto pairs are highly correlated with each other, and often with tech stocks during risk-off moves.", "Worked example: you are long NVDA risking 1% and want to buy AMD risking 1%. Since they are highly correlated, treat the combined position as roughly a 2% tech bet. If your limit for one theme is 1.5%, size the AMD trade at 0.5% risk or skip it.", "Diversifying across unrelated setups, not just more tickers, is what actually spreads risk."], "quiz": [{"q": "Three long positions in highly correlated tech stocks behave like…", "a": ["Three independent bets", "Largely one bigger bet", "A hedge", "No risk"], "c": 1, "why": "They tend to win and lose together."}, {"q": "Five positions each risking 1% means a worst case of about…", "a": ["1%", "5%", "10%", "0%"], "c": 1, "why": "If every stop hits, the losses add up."}, {"q": "A sensible rule is…", "a": ["No limit on open risk", "A maximum total open risk", "Always hold 10 positions", "Only trade one stock forever"], "c": 1, "why": "Cap the damage of a bad market day."}], "task": {"type": "trades", "n": 3, "clean": true, "text": "Close 3 practice trades with no coach flags (no oversized risk, no missing stops)."}},
      {"id": "r7", "title": "Drawdowns, streaks and recovery", "minutes": 9, "body": ["A **drawdown** is the drop from your account's peak to its lowest point before a new high. Every strategy has them; the question is how deep and how you respond.", "Losing streaks are normal. With a 50% win rate, a run of five losses in a row is likely somewhere in a few hundred trades. With a 40% win rate, longer streaks are common.", "Plan your response in advance: for example, cut position size in half after a 5% drawdown, and return to full size only after recovering half of it. This slows losses when you are out of sync with the market.", "Use the **break-even win rate** to stay calm: at 2:1 reward-to-risk you only need to win about 33% of trades to break even, so a few losses in a row does not mean the strategy is broken.", "Worked example: a $25,000 account peaks at $26,000 and drops to $24,700 — a $1,300 or 5% drawdown. Per the rule, risk per trade drops from 1% to 0.5% until the account is back above $25,350.", "Review drawdowns with your journal. Were they caused by the market, or by rule breaks? Only one of those requires changing the strategy."], "quiz": [{"q": "An account peaks at $20,000 and falls to $18,000. The drawdown is…", "a": ["5%", "10%", "20%", "$20,000"], "c": 1, "why": "$2,000 ÷ $20,000 = 10%."}, {"q": "Break-even win rate at 2:1 reward-to-risk is about…", "a": ["20%", "33%", "50%", "67%"], "c": 1, "why": "1 ÷ (1 + 2) ≈ 33%."}, {"q": "A sensible response to a drawdown is…", "a": ["Double size to recover faster", "Reduce size until recovery", "Stop journaling", "Remove stops"], "c": 1, "why": "Smaller size limits further damage."}], "task": {"type": "drill", "drill": "breakeven", "min": 7, "text": "Score 7 or more out of 10 on the Break-even math drill."}},
      {"id": "r8", "title": "Capstone: your personal risk plan", "minutes": 8, "capstone": true, "body": ["Write your risk plan in one place and follow it for ten trades. A written plan is the difference between having rules and having intentions.", "Your plan should state: risk per trade (for example 1% or less), maximum open risk, daily loss limit, maximum trades per day, how you place stops, and what you do after a drawdown.", "Put the daily limits into your session plan so the coach can hold you to them.", "Then trade: every position sized from its stop, every trade within your limits.", "Afterwards, review: did any trade break the plan? Which rule was hardest to follow? Adjust the plan, not the rules mid-trade.", "Completing the capstone unlocks your certificate."], "quiz": [{"q": "When is the right time to change your risk rules?", "a": ["In the middle of a losing trade", "During a scheduled review", "After every loss", "Never write them down"], "c": 1, "why": "Change rules calmly, between sessions."}, {"q": "A complete risk plan includes…", "a": ["Only a profit target", "Risk per trade, open risk, daily limit and stop method", "Nothing written", "Your favorite stock"], "c": 1, "why": "Each rule covers a different way to lose too much."}, {"q": "Position size should come from…", "a": ["The stop distance and risk %", "A hunch", "Last trade's result", "The share price"], "c": 0, "why": "That is what keeps every loss predictable."}], "task": {"type": "trades", "n": 10, "stop": true, "maxRisk": 1, "clean": true, "text": "Close 10 practice trades that each risked 1% or less with a stop, and no coach flags."}},
    ],
  },
  {
    id: 'course-price', name: 'Reading Price Action', price: 49, level: 'Intermediate',
    tagline: 'Trend, structure, key levels and volume — build an A+ setup checklist you can trust.',
    cheatsheet: ["Uptrend: higher highs + higher lows · Downtrend: lower highs + lower lows", "Trend ends when structure breaks", "Key levels: prior day high/low, pre-market high/low, open, round numbers", "Broken resistance often becomes support (and vice versa)", "Volume confirms; low-volume breakouts fail more often", "Above VWAP = buyers in control today; below = sellers", "Breakout: clear level + rising volume · Failed breakout: back inside fast", "Healthy pullback: shallow, lighter volume, holds the prior higher low", "Higher timeframe = trend & levels; trading timeframe = setup; 1-min = timing", "A+ checklist: trend, level, volume, stop at structure, 2R+ target, within limits"],
    outcomes: ['Identify trends, ranges and market structure', 'Mark support and resistance that matter', 'Use volume and VWAP as confirmation', 'Build and follow your own setup checklist'],
    lessons: [
      {
        id: 'p1', title: 'Trend, range and structure', free: true, minutes: 9,
        body: [
          'An **uptrend** makes higher highs and higher lows. A **downtrend** makes lower highs and lower lows. A **range** bounces between a ceiling and a floor without making progress.',
          'This pattern of swings is called **market structure**. A trend stays intact until structure breaks — for example, an uptrend that makes a lower low.',
          'Trade with the structure. In an uptrend, look for buys after pullbacks to a higher low. In a range, buy near the floor and sell near the ceiling, or wait for a clean break.',
          'Most losing trades come from fighting the trend: shorting strength because it "looks too high," or buying weakness because it "looks cheap."',
          'Practice labelling swings on any chart: H, L, HH, HL, LH, LL. Within a week you will see structure instantly.',
        ],
        quiz: [
          { q: 'Higher highs and higher lows describe…', a: ['A downtrend', 'An uptrend', 'A range', 'A halt'], c: 1, why: 'Rising swings on both ends define an uptrend.' },
          { q: 'An uptrend is broken when price makes…', a: ['A higher high', 'A lower low', 'A green candle', 'High volume'], c: 1, why: 'A lower low breaks the sequence of higher lows.' },
          { q: 'In an uptrend, a with-trend entry is usually…', a: ['Shorting the highs', 'Buying a pullback to a higher low', 'Buying after a lower low', 'Random'], c: 1, why: 'Pullbacks in a trend offer better reward-to-risk.' },
        ],
        task: { type: 'drill', drill: 'patterns', min: 7, text: 'Score 7 or more out of 10 on the Chart patterns drill.' },
      },
      {
        id: 'p2', title: 'Support, resistance and key levels', minutes: 10,
        body: [
          '**Support** is a price where buyers have stepped in before. **Resistance** is where sellers have. They are zones, not exact lines.',
          'The levels that matter most: the prior day\'s high and low, the pre-market high and low, the day\'s open, round numbers, and obvious swing points on higher timeframes.',
          'When resistance breaks cleanly, it often becomes support on a retest (and the reverse). That retest is a classic entry with a tight, logical stop just beyond the level.',
          'Levels give you three things: where to enter, where to place your stop, and where to take profit. A trade between levels with no reference point is a guess.',
          'Use Bar replay to rewind charts and practice trading levels without seeing what comes next.',
        ],
        quiz: [
          { q: 'Broken resistance often…', a: ['Disappears forever', 'Acts as support on a retest', 'Becomes a trendline', 'Means a halt'], c: 1, why: 'Role reversal is one of the most reliable behaviors of levels.' },
          { q: 'Which is usually a key intraday level?', a: ['Yesterday\'s high', 'A random price', 'Your entry from last week', 'The 50th candle'], c: 0, why: 'Prior-day high and low are watched by many traders.' },
          { q: 'Support and resistance are best treated as…', a: ['Exact prices', 'Zones', 'Guarantees', 'Irrelevant'], c: 1, why: 'Price reacts around levels, not to the penny.' },
        ],
        task: { type: 'replay', n: 3, text: 'In Bar replay, close 3 trades that enter at a support or resistance level.' },
      },
      {
        id: 'p3', title: 'Volume and VWAP', minutes: 9,
        body: [
          'Volume confirms. A breakout on heavy volume shows real demand; a breakout on light volume is easier to reverse.',
          '**VWAP** (volume-weighted average price) is the average price paid today, weighted by volume. Many institutions benchmark their fills to it, so it acts like a moving level of fair value.',
          'Above VWAP, buyers are in control for the day; below it, sellers are. A common setup is a pullback to VWAP in a trending stock, with a stop just beyond it.',
          'Watch for **volume climaxes** — a huge spike after a long move often marks exhaustion rather than continuation.',
          'Tag every trade with its setup in the journal. After 20 trades you will know which setups actually work for you.',
        ],
        quiz: [
          { q: 'VWAP is…', a: ['Yesterday\'s close', 'The volume-weighted average price for the day', 'A moving average of highs', 'The bid price'], c: 1, why: 'It weights each price by how much traded there.' },
          { q: 'A stock holding above VWAP suggests…', a: ['Sellers in control', 'Buyers in control for the day', 'A halt is coming', 'Nothing'], c: 1, why: 'Most of today\'s buyers are in profit.' },
          { q: 'A giant volume spike after a long run often signals…', a: ['Guaranteed continuation', 'Possible exhaustion', 'A dividend', 'Low interest'], c: 1, why: 'Climactic volume can mark the end of a move.' },
        ],
        task: { type: 'trades', n: 3, setup: true, text: 'Close 3 practice trades and tag each with its setup in the journal.' },
      },
      {
        id: 'p4', title: 'Your A+ setup checklist', minutes: 10,
        body: [
          'An A+ setup is one where everything lines up: the higher-timeframe trend, a clear level, confirming volume, a logical stop and at least 2:1 reward-to-risk.',
          'Write your checklist down. For example: (1) trend agrees on the 15-minute chart, (2) price is at a key level or VWAP, (3) volume confirms, (4) stop beyond the level, (5) target at least 2R away, (6) within my daily limits.',
          'Only take trades that pass every item. Fewer, better trades almost always beat more, average trades.',
          'Review your checklist trades separately in the journal. Over time, remove the rules that do not matter and tighten the ones that do.',
          'DARE Trade\'s pre-trade checklist asks you to state your setup and plan before entering. Use it every time.',
        ],
        quiz: [
          { q: 'An A+ setup needs…', a: ['A feeling', 'Every checklist item to line up', 'High volatility only', 'A tip from someone'], c: 1, why: 'Quality comes from confluence.' },
          { q: 'Minimum reward-to-risk in the sample checklist is…', a: ['0.5R', '1R', '2R', '10R'], c: 2, why: 'At 2:1 you can be wrong more often than right and still profit.' },
          { q: 'Fewer, better trades usually…', a: ['Beat many average trades', 'Make no difference', 'Lose more', 'Are impossible'], c: 0, why: 'Selectivity raises expectancy and lowers costs.' },
        ],
        task: { type: 'trades', n: 5, stop: true, target: true, clean: true, text: 'Close 5 practice trades with both a stop and a target, and no coach flags.' },
      },
      {"id": "p5", "title": "Breakouts and failed breakouts", "minutes": 10, "body": ["A **breakout** is price moving decisively through a level that has capped it, ideally on rising volume. A **failed breakout** (or fakeout) pushes through the level, then reverses back inside.", "Breakouts work best when the level is obvious, price has been coiling (tightening ranges) beneath it, and the broader market agrees with the direction.", "Two common entries: buy the break as it happens (faster, more failures) or wait for a **retest** of the broken level as support (slower, better stop placement, sometimes you miss it).", "Failed breakouts are a setup too. When a breakout above resistance quickly falls back below it, trapped buyers become sellers — which can fuel a fast move the other way.", "Worked example: a stock tests $30.00 three times in the morning. At 11:10 it breaks to $30.25 on double the average volume. You buy the retest at $30.05 with a stop at $29.80 (back inside the range) and a target at $30.55 — 2R. If price instead closes back below $29.90 within a few bars, the breakout has failed; you are stopped out small.", "Practise both in bar replay, where you cannot see the next candle."], "quiz": [{"q": "Which makes a breakout more reliable?", "a": ["Low volume", "A clear level and rising volume", "Breaking during lunch with no catalyst", "No prior tests of the level"], "c": 1, "why": "Participation and an obvious level matter."}, {"q": "A failed breakout often leads to…", "a": ["Nothing", "A sharp move the opposite way", "A trading halt", "Higher dividends"], "c": 1, "why": "Trapped traders exit together."}, {"q": "Buying the retest instead of the initial break usually gives…", "a": ["A tighter, more logical stop", "Guaranteed profit", "No risk", "A worse stop"], "c": 0, "why": "The stop can sit just back inside the old range."}], "task": {"type": "replay", "n": 3, "text": "In Bar replay, close 3 trades on breakouts or failed breakouts."}},
      {"id": "p6", "title": "Pullbacks and trend continuation", "minutes": 10, "body": ["In a healthy trend, price moves in steps: a push, a pause or **pullback**, then another push. Pullback entries let you join the trend at a better price with a nearby stop.", "Common pullback areas: a short moving average (like the 9 or 21 EMA on intraday charts), VWAP, or a broken level that has become support.", "A **bull flag** is a sharp move up followed by a small, orderly drift down on lighter volume. The entry is the break of the flag's upper edge, with a stop below the flag's low.", "The best pullbacks are shallow and quiet. A deep, heavy-volume pullback that breaks the prior higher low is no longer a pullback — it may be a reversal.", "Worked example: a stock runs from $12.00 to $13.00 in 20 minutes, then drifts to $12.70 on light volume while holding the 9 EMA. You buy $12.78 as it reclaims the prior bar's high, stop $12.58 under the flag low, target the $13.00 high and beyond: risk $0.20, first target +1.1R, extended target $13.20 for +2.1R.", "Tag these trades as \"Pullback\" in your journal to measure how well they work for you."], "quiz": [{"q": "A healthy pullback in an uptrend is usually…", "a": ["Deep and on heavy volume", "Shallow and on lighter volume", "Below the prior higher low", "Absent"], "c": 1, "why": "Light volume suggests profit-taking, not reversal."}, {"q": "A bull flag entry is typically…", "a": ["Shorting the flag", "Buying the break of the flag's upper edge", "Buying the flag's low with no stop", "Waiting for the close"], "c": 1, "why": "The break signals the trend is resuming."}, {"q": "If a pullback breaks the prior higher low, it…", "a": ["Is a stronger pullback", "May be a reversal", "Means buy more", "Is irrelevant"], "c": 1, "why": "The uptrend structure is broken."}], "task": {"type": "trades", "n": 3, "setup": true, "stop": true, "text": "Close 3 pullback trades with a stop, each tagged with its setup in the journal."}},
      {"id": "p7", "title": "Multiple timeframes", "minutes": 9, "body": ["Each timeframe tells a different part of the story. A pattern that looks bullish on the 1-minute chart may be running straight into resistance on the daily chart.", "A simple framework: **higher timeframe** (daily or 1-hour) for trend and major levels; **trading timeframe** (5- or 15-minute) for the setup; **entry timeframe** (1-minute) for precise timing.", "Trade in the direction the higher timeframe supports, and treat its levels as the most important ones on your chart.", "When timeframes disagree, size down or wait. The best trades usually have all three pointing the same way.", "Worked example: the daily chart of SPY is in an uptrend and just reclaimed a key level; the 15-minute shows a higher low forming at VWAP; the 1-minute prints a strong green candle off that low. Three timeframes agree — that is an A+ long. If the daily were sitting right under major resistance, the same 1-minute signal would deserve a smaller size or a pass.", "Use a two-chart layout (Pro) to watch your higher timeframe and your trading timeframe side by side."], "quiz": [{"q": "Which timeframe usually defines the main trend and key levels?", "a": ["The 1-minute", "The higher timeframe (1-hour or daily)", "The tick chart", "None"], "c": 1, "why": "Higher timeframes carry more weight."}, {"q": "When timeframes disagree you should…", "a": ["Trade bigger", "Size down or wait", "Ignore the higher timeframe", "Trade every signal"], "c": 1, "why": "Disagreement means lower probability."}, {"q": "The entry timeframe is used for…", "a": ["Deciding trend", "Precise timing", "Fundamentals", "Nothing"], "c": 1, "why": "It refines the entry within the bigger plan."}], "task": {"type": "drill", "drill": "patterns", "min": 8, "text": "Score 8 or more out of 10 on the Chart patterns drill."}},
      {"id": "p8", "title": "Capstone: trade your checklist", "minutes": 8, "capstone": true, "body": ["Take the A+ checklist from lesson 4 and trade it for ten setups. Nothing else counts.", "Before each trade, confirm every checklist item out loud or in the pre-trade checklist. If one fails, pass.", "Every trade needs a stop at structure and a target at least 2R away. Tag the setup in your journal.", "After ten trades, compare: what was your win rate, average R and expectancy on checklist trades? How did that compare with trades you took before the course?", "Refine the checklist: keep the items that separated winners from losers, drop the ones that did not matter.", "Completing the capstone unlocks your certificate."], "quiz": [{"q": "During the capstone, if one checklist item fails you should…", "a": ["Take the trade anyway", "Pass on the trade", "Double size", "Remove the item"], "c": 1, "why": "The checklist only works if it filters."}, {"q": "Each capstone trade needs…", "a": ["A stop and a 2R+ target", "No stop", "Maximum size", "A news headline"], "c": 0, "why": "Defined risk and favourable reward-to-risk."}, {"q": "After the capstone you should…", "a": ["Never change the checklist", "Refine it based on your results", "Throw it away", "Copy someone else's"], "c": 1, "why": "Your data tells you what works for you."}], "task": {"type": "trades", "n": 10, "stop": true, "target": true, "setup": true, "clean": true, "text": "Close 10 checklist trades, each with a stop, a target, a setup tag and no coach flags."}},
    ],
  },
];

export const BUNDLE = { id: 'course-bundle', name: 'All three courses', price: 119, courses: COURSES.map(c => c.id) };
export const PRO = { id: 'trade-pro', name: 'DARE Trade Pro', price: 12, interval: 'month', perks: ['Replay Lab with famous market days and practice regimes', 'Prop-firm style challenges', 'Two- and four-chart layouts', 'Multiple practice accounts'] };
export const COACH = { id: 'trade-coach', name: 'Coach plan', price: 5, interval: 'month', perSeat: true, freeSeats: 5, perks: ['More than 5 students in a class', 'Coach dashboard with every student\'s progress', 'Private notes to each student'] };

export const courseById = id => COURSES.find(c => c.id === id);
// public outline: everything except paid lesson text, quizzes and tasks
export const outline = () => COURSES.map(c => ({ id: c.id, name: c.name, price: c.price, level: c.level, tagline: c.tagline, outcomes: c.outcomes,
  lessons: c.lessons.map(l => ({ id: l.id, title: l.title, free: !!l.free, minutes: l.minutes, capstone: !!l.capstone })) }));
