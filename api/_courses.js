// DARE Trade paid courses. Lesson text, quizzes and practice assignments live on the server so only buyers receive them.
// Lesson 1 of each course is a free preview. Assignments are graded in the app from the student's own practice trades.
//
// Assignment types (checked in the app against activity after the student taps "Start"):
//   orders   { market, limit }           filled orders of each type
//   drill    { drill, min }              a drill score of at least `min` out of 10
//   trades   { n, stop, maxRisk, clean, journal, setup, target }   closed live-practice trades meeting every condition
//   replay   { n }                       closed trades in bar replay
//   plan     { }                         a written session plan with a max-trades and loss limit
//
// Prices are in US dollars. Change them here; checkout reads the same numbers.

export const COURSES = [
  {
    id: 'course-foundations', name: 'Day Trading Foundations', price: 49, level: 'Beginner',
    tagline: 'How trades really work, how to read a chart, and how to plan and review every trade.',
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
    ],
  },
  {
    id: 'course-risk', name: 'Risk Management Mastery', price: 49, level: 'Beginner to intermediate',
    tagline: 'Size every position correctly, understand expectancy, and protect your account from bad days.',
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
    ],
  },
  {
    id: 'course-price', name: 'Reading Price Action', price: 49, level: 'Intermediate',
    tagline: 'Trend, structure, key levels and volume — build an A+ setup checklist you can trust.',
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
    ],
  },
];

export const BUNDLE = { id: 'course-bundle', name: 'All three courses', price: 119, courses: COURSES.map(c => c.id) };
export const PRO = { id: 'trade-pro', name: 'DARE Trade Pro', price: 12, interval: 'month', perks: ['Replay Lab with famous market days and practice regimes', 'Prop-firm style challenges', 'Two- and four-chart layouts', 'Multiple practice accounts'] };
export const COACH = { id: 'trade-coach', name: 'Coach plan', price: 5, interval: 'month', perSeat: true, freeSeats: 5, perks: ['More than 5 students in a class', 'Coach dashboard with every student\'s progress', 'Private notes to each student'] };

export const courseById = id => COURSES.find(c => c.id === id);
// public outline: everything except paid lesson text, quizzes and tasks
export const outline = () => COURSES.map(c => ({ id: c.id, name: c.name, price: c.price, level: c.level, tagline: c.tagline, outcomes: c.outcomes,
  lessons: c.lessons.map(l => ({ id: l.id, title: l.title, free: !!l.free, minutes: l.minutes })) }));
