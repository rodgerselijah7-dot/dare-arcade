# DARE Arcade

Browser games by Dontae Amare. Static site — no build step.

```
/                      Arcade lobby (index.html)
/the-last-don/         The Last Don (single-file game + icons + manifest)
/crowd-run/            CROWD RUN (single-file game + icons + manifest)
/cosmic-encounter/     COSMIC ENCOUNTER (single-file game + icons + manifest)
/rebel-elimination/    REBEL ELIMINATION (single-file game + icons + manifest)
/ori/                  ORI (single-file game + icons + manifest)
/break-the-block/      Break the Block (single-file game + icons + manifest)
/buckets/              DARE Buckets (single-file game + icons + manifest)
/chess/                DARE Chess (single-file 3D game + icons + manifest; loads three.js r128 from cdnjs)
/connect/              DARE Connect (single-file game + icons + manifest)
/dice/                 DARE Dice (single-file 3D dice game + icons + manifest; loads three.js r128 from cdnjs)
/2048/                 DARE 2048 (single-file sliding number puzzle + icons + manifest)
/1010/                 DARE 1010 (single-file 10x10 block puzzle + icons + manifest)
/bubble/               DARE Bubble Blaster (single-file canvas bubble shooter + icons + manifest)
/dirt-line/            Dirt Line (single-file 3D BMX racer + icons + manifest; loads three.js r128 from cdnjs)
/grand-prix/           DARE Grand Prix (single-file pseudo-3D racer + icons + manifest)
/crate-digger/         Crate Digger (music trivia: index.html + questions.js + icons + manifest)
/game-day/             Game Day (NBA + NFL trivia: index.html + questions.js + icons + manifest)
/slang-search/          Slang Search (daily slang word search: index.html + words.js + icons + manifest)
/divine-axioms/        Divine Axioms (game of the book Divine Axioms & Maxims: single-file word puzzle with the cover photos inlined + icons + manifest)
/dead-rise/            Dead Rise (single-file 3D zombie FPS + icons + manifest; loads three.js r128 from cdnjs)
/square-up/            Square Up (single-file top-down canvas zombie wave shooter + icons + manifest)
/live-fire-range/      Live Fire Range (3D shooting range: index.html + assets/ photo textures and HDRI skies + icons + manifest; loads three.js r160 from jsDelivr)
/pool/                 DARE Pool (single-file canvas 8-ball / 9-ball + icons + manifest)
/crown-rush/           Crown Rush (single-file canvas racer + icons + manifest)
/rumble-karts/         Rumble Karts (single-file 3D kart racer + icons + manifest; loads three.js r128 from cdnjs)
/rare-rumble/          Rare Rumble (single-file canvas platform fighter + icons + manifest)
/jenga/                Jenga (single-file 3D block tower + icons + manifest; loads three.js r128 and cannon.js 0.6.2 from cdnjs)
/truth-or-dare/        Truth or Dare (single-file card game + icons + manifest; pass-the-phone and online rooms)
/spades/               Spades (single-file partnership card game + icons + manifest; vs computer, coached tutorial, online rooms)
/lunker-lake/          Lunker Lake (single-file canvas fishing game + icons + manifest)
/southside-acres/      Southside Acres (single-file 3D farming game with three.js bundled inline + icons + manifest; saves on the device)
/api/acres.js          Southside Acres live neighborhood (farms, friend codes, gifts, market, help, chat, likes) and closed-game farm alerts (Upstash Redis + Web Push; vercel.json cron sends due alerts every 5 minutes)
/open-season/          Open Season (3D Texas hunting game: index.html + os-assets/ models as base64 .txt, ground textures, ambient audio and three.js loaders + icons + manifest; loads three.js r128 from cdnjs)
/frostbound/           Frostbound (single-file canvas tower climber + icons + manifest)
/long-shot/            Long Shot (canvas + WebGL archery duels: index.html + css/ + js/ + icons + manifest; online duels over /api/room)
/api/comp.js           Comp codes: free access codes made from /admin (needs ARCADE_ADMIN_KEY)
/api/room.js           Live match rooms for DARE Buckets, DARE Chess, DARE Connect, DARE Dice, DARE Pool, Crate Digger, Game Day, Slang Search, Crown Rush, Rumble Karts, Rare Rumble, Square Up, Dead Rise, Truth or Dare, Spades and Frostbound online play (Upstash Redis)
/api/clans.js          Crown Rush clans (Upstash Redis)
/api/scores.js         Live Fire Range, Dirt Line, Frostbound and Slang Search leaderboards (Upstash Redis)
/icons/                Arcade icons
```

## Deploy (Vercel)
1. Push this folder to a new GitHub repo (e.g. `dare-arcade`).
2. Vercel → Add New → Project → import the repo. Framework preset: **Other**. No build command, output directory: root.
3. Project → Settings → Domains → add a subdomain (e.g. `games.darewear.store`).

Every push to `main` redeploys automatically.

## Adding a game
1. Make a folder: `/crowd-run/index.html` (plus its icons/manifest if wanted).
2. In the lobby `index.html`, turn its "Coming to the arcade" row into a link and change the status to "Play".
3. Commit and push.

## The Last Don settings
- Lives: 3, one regenerates every 5 minutes. To let players retry without waiting, set `LIVES_ENFORCED=false` in `the-last-don/index.html`.
- Timed levels: 90 seconds (`TIMED_SECONDS`).
- Saves (progress, stars, high score) live in each player's browser via localStorage.

## DARE Buckets
- Modes: Solo, Vs CPU (Rookie, Pro or Legend), 2 Player (one phone) and Online (two phones with a 4-character match code).
- Solo: 60 seconds, swish for +3 and +2 seconds, streak multipliers (x2 from 3 straight, x3 from 6), and gold money balls (about 1 in 8) that count double.
- Vs CPU: Rookie, Pro and Legend differ in accuracy and release speed. Wins against each are counted on the phone.
- Look: the court is a projected 3D floor seen through a camera aimed at the rim (it drifts slowly on the title screen); perspective wood, tile, neon grid, asphalt, marble and ice floors with full court markings and a DARE floor logo, a wider backdrop that pans with the camera, a backboard with visible thickness, a diamond-mesh net, spotlight beams with dust, light streaks on glossy floors, camera flashes in the crowd, a scrolling LED ribbon board, rim sparks, swish shockwave rings, confetti, and slow motion on buzzer beaters (not online). Effects scale down with the adaptive quality setting.
- Saved on the phone: best score (`dare-buckets-best`), the CPU level, wins per level, and career totals (games, makes, FG%, best streak) shown on the title screen.

## DARE Buckets online play
- Modes: Solo, Vs CPU, 2 Player (one phone) and Online (two phones with a 4-character match code).
- Online matches run through `/api/room`, using the same Upstash Redis database as checkout (keys start with `arc:room:` and expire after 10 minutes).
- Each phone polls about 6 times a second during a match and about once a second in the lobby, so a full match costs roughly 3,000 Redis commands.
- The same `buckets/index.html` also works as a Claude artifact; there it uses Claude's live rooms instead of `/api/room`.

## DARE Chess online play
- Modes: Tutorial, Vs Computer (Novice, Club, Master) and Online (two phones with a 4-character match code).
- Online matches use the same `/api/room` as DARE Buckets (rooms are named `ch-<code>`, so they never collide with Buckets rooms).
- Each phone sends the full move list of the current game with every poll, so a dropped request never loses a move. It polls about every 0.7s while waiting on the opponent, 1.5s on its own turn, and 1s in the lobby, roughly 2,000 to 3,000 Redis commands for a 20-minute game.
- The host picks colors; colors swap on every rematch. A player who stays disconnected for 45 seconds loses the game.

## DARE Connect online play
- Modes: Vs CPU, 2 Player (one phone) and Online (two phones with a 4-character match code).
- Online matches use the same `/api/room` (rooms are named `dc-<code>`, so they never collide with Buckets or Chess rooms).
- Each phone sends the full move list of the current game with every poll ("3D4A2R…"), so a dropped request never loses a move. It polls about every 0.7s while waiting on the opponent, 1.5s on its own turn, and 1s in the lobby.
- Gold always moves first. The host is gold in the first game and colors swap on every rematch. Leaving mid-game counts as a loss, and a player who stays disconnected for 45 seconds loses the game.
- The same `connect/index.html` also works as a Claude artifact, with Vs CPU and 2 Player only.

## DARE Dice (street craps)
- Two 3D dice (three.js r128, red and gold) thrown off a brick wall onto night pavement. Play cash only; each player starts with $1,000.
- The shooter calls a bet with cash buttons ($5, $20, $100, All in) or types any amount (tap the amount). The fader fades all of it or covers part; the bet is whatever the fader covers. Both stacks go on the ground as the pot.
- Come-out: 7 or 11 wins, 2, 3 or 12 is craps and loses (the shooter keeps the dice). Anything else is the point: hit it again to win, a 7 first is a seven-out, the shooter loses and the dice pass. Whoever breaks the other player wins.
- Catching: up to 3 times per bet, the fader can catch the dice while they fly (Catch button, or tap the dice). A caught roll doesn't count and the shooter throws again. Online, a roll stays "in the air" (`r<dice>`) until the fader's phone sends `l` (let it land) or `x` (caught), so only one player ever acts at a time. Slim catches about one roll in five when he can.
- Rolling: hold the Roll button to shake the dice, let go to throw. On phones, shaking the phone throws them too (device motion; iPhones ask for motion access the first time a player taps Play, a bill or Roll). Players can turn it off with the Shake button.
- Solo: play Slim, who calls his own shots when he has the dice and sometimes only covers part of a big bet. The game is saved on the phone (Resume).
- Online: rooms are named `dd-<code>` on `/api/room`. Every move is a token in the acting player's presence: `a<amount>` (call), `c<amount>` (fade/cover), `r<die1><die2>` (roll). Only one player can act at a time, so the lists never fork, and each phone replays the other's new tokens. The host gets the dice first; first dice swap on every rematch. The host sets the buy-in in the lobby ($100, $500, $1K, $5K or any amount from $10 to $1,000,000); it rides in the host's presence as `bi`, and the guest's lobby shows it before the match starts.

## DARE 2048
- Classic 4x4 sliding merge puzzle. Each tile value is a rank: 2 Spark, 4 Dream, 8 Plan, 16 Grind, 32 Hustle, 64 Focus, 128 Rise, 256 Boss, 512 Mogul, 1024 Legend, 2048 Crown, and Rare beyond.
- Swipe, arrow keys or WASD. Three undos per game. The game in progress, best score and sound setting are saved on the phone (localStorage keys `d2048-*`). Reaching 2048 offers Keep going or New game.

## DARE 1010
- 10x10 block puzzle. Three blocks at a time (19 shapes: dots, lines of 2 to 5, 2x2 and 3x3 squares, small and big L's); drag them onto the board. Full rows and columns clear. The game ends when none of the remaining blocks fit.
- Scoring: 1 point per square placed, plus 10, 30, 60, 100... for clearing 1, 2, 3, 4... lines at once, multiplied by the clear streak (up to x5) when you clear on back-to-back moves.
- Home screen (best, total lines, games, Continue / New game) and a separate game screen. Game, best and stats are saved on the phone (localStorage keys `d1010-*`).

## DARE Grand Prix
- Pole Position style pseudo-3D racer drawn on a 2D canvas (segment road with curves and hills, sprites scaled by depth, parallax backgrounds). No libraries.
- Three tracks: Downtown Nights, Sunset Coast, Red Rock Canyon (each a list of road sections in `TRACKS`; rivals get a little faster on the later tracks).
- Qualifying: one timed lap with slower traffic. The lap time sets your grid spot against seven rival times (based on the track's flat-out lap time); running out of time starts you last.
- Race: three laps against seven rivals with a countdown clock; each completed lap adds time. Gas is automatic; steer and brake (buttons, tilt or arrow keys / A D, Down or Space to brake). Hitting a roadside sign or post at speed crashes the car; bumping a rival slows you.
- Records per track (best lap, best race time, best finish, wins) saved on the phone (localStorage keys `dgp-*`).
- Look: sprites drawn at 2x, rolling tyre frames, brake-light glow, tyre smoke / off-road dust, crash fireball and flash, speed lines, kerbs + shoulders + edge lines, lamp light pools at night, grandstands and pit garages on the start straight, horizon haze, LO/HI gear and rev meter, a lap progress rail with every car, and a light scanline overlay.

## Pricing
- Free play window: `FREE_UNTIL` in `dare-unlock.js` opens every paid game fully until that moment (Halloween 2026: until midnight Central, `2026-11-01T05:00:00Z`). While it's open, `DARE.owned()` is true for every game, the lobby shows a red banner and "Full game free until midnight tonight", paid games show a one-time toast, and the shop still sells (it checks `DARE.bought()`, real purchases only). Pages repaint by themselves when the window closes. Set it to a past date or 0 to turn it off.
- Prices live in `games.json`; checkout charges from it and the shop and pass savings are computed from it.
- Paid (free tryout, then unlock): The Last Don $4.99, Rebel Elimination $3.99, Dead Rise $3.99, Cosmic Encounter $2.99, ORI $2.99, Break the Block $2.99, DARE Bubble Blaster $2.99, Square Up $2.99, Dirt Line $2.99. All-Access Pass $14.99 (saves $15.92).
- Free: Crowd Run, DARE Buckets, DARE Chess, DARE Connect, DARE Dice, Crown Rush, Rumble Karts (online games stay free so anyone a friend invites can join), Crate Digger, Game Day, DARE 2048 and DARE 1010 (endless score chasers that bring players into the arcade), DARE Grand Prix, DARE Pool, Live Fire Range, Truth or Dare, Frostbound.

## DARE Bubble Blaster
- Bubble shooter on a 10-wide hex grid. Drag to aim (the guide shows bank shots and where the bubble will land), let go to shoot, tap NEXT to swap. Arrow keys, space and S work too.
- Match 3 or more of a color to pop them: 10 points each. Bubbles left hanging fall: 20 each, doubled when 5 or more drop. Clearing the board pays 1,000 x the round and starts the next round with more rows and colors.
- Every 6 misses the ceiling drops a new row (the gold bar at the top counts down). The game ends when a bubble crosses the dashed line.
- Home screen (best, total popped, top round, Continue / New game) and a separate game screen. Saved on the phone (localStorage keys `dbub-*`).
- Paid game ($2.99, also in the All-Access Pass): rounds 1 to 3 are the free tryout. Clearing round 3, or continuing a saved game past it, shows the unlock panel from `/dare-unlock.js`.

## Dirt Line
- 3D BMX racer (three.js r128). Custom 2D bike physics at 240 Hz drives a 3D rider and bike; crashes switch the rider to a ragdoll while the bike stays on the ground.
- Race mode: three AI riders from the gate, medals per track. Trick Jam: score run with nine tricks (trick, style and flair buttons plus a lean), combos and landing grades. Ghosts, replays with slow-mo, photo mode, a garage (tag, number, kit, frame, helmet) and a guided First Ride tutorial.
- Paid game ($2.99, also in the All-Access Pass): First Ride, Rookie Loop and Pro Rhythm are the free tryout. Big Air, Desert Mesa, Pine Ridge and Night Session show the unlock panel from `/dare-unlock.js`.
- Leaderboards use `/api/scores?game=dl`: best race time per track (`t-<track>`) and best Trick Jam score (`j-<track>`) in `arc:dl:*`, rider names in `arc:dl:names`. The page runs in arcade mode because it sets `window.DL_ARCADE=true` before loading.
- Progress is saved on the phone (localStorage keys `dirtline*` and `dl_pid`).

## Chat and match alerts (DARE Buckets, DARE Chess, DARE Connect, DARE Dice, DARE Pool, Crate Digger, Game Day, Crown Rush, Rumble Karts, Truth or Dare; match alerts also in the co-op and versus games Square Up, Dead Rise, Frostbound and Rare Rumble)
- `dare-play.js` is shared by all five games. It adds:
  - **Match chat**: a chat button during online matches. Each player's last few messages ride inside their `/api/room` presence, so chat needs no extra server calls. Quick replies, a mute button, and typing never reaches the game controls. In Buckets the button hides during play; new messages still pop up.
  - **Find an opponent**: posts an open match to `/api/lfg`. Anyone with either game open sees a "<name> wants to play" pop-up with a Join button, and open matches are listed on the games' online screens. The listing drops when someone joins, the host leaves, or 2½ minutes after the host's page stops checking in.
  - **Match alerts**: phone notifications when someone posts an open match (Web Push through `/sw.js`). Players turn them on with the switch on a game's online screen. iPhones need the arcade on the Home Screen first (iOS 16.4+).
- Joining from an alert opens `/<game>/?join=CODE` and drops the player straight into the match.
- `/api/lfg` keys in Redis: `arc:lfg` (open matches), `arc:push` (alert subscriptions), `arc:pushdup:*` (one alert per phone per match), `arc:pushcnt:*` (at most 6 alerts per phone in 5 minutes), `arc:vapid` (push signing keys, created on first use; set `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` env vars to use your own).
- Delivery: a push the push service turns away with a busy or network error is retried once; an alert that wasn't delivered doesn't count against the phone's limit. Addresses the push service reports as gone (404/410) are removed.
- Staying subscribed: phones replace their push address now and then. `/sw.js` re-subscribes on `pushsubscriptionchange` and moves the phone's games to the new address (`op:"move"`), and every game page re-checks the phone's registration when it loads (`DAREPlay.alerts.sync`, at most every 12 hours unless the address changed), so the switch never shows On for a phone the server has dropped.
- Tapping an alert while that game is already open focuses the tab and opens the match in it.

## Crate Digger
- Music trivia across hip hop, R&B and soul, pop and neo soul, 1970s to 2026. Players pick a genre (or all) on the home screen. Four question types: Trivia (four choices), Who's from where (hometowns), Name the year (slider from 1970 to 2026, one year off still counts for 60% of the points) and Which came first (tap three releases oldest first).
- Questions live in `crate-digger/questions.js`: `mc` (four-choice questions with category, era `c`/`n`, difficulty 1 to 3 and a liner note), `rel` (releases with years, used for Name the year and Which came first) and `ori` (artist hometowns). Every item has a genre `g`: `hh` hip hop, `rnb` R&B and soul, `pop`, `neo` neo soul. Add new questions by appending lines; keep each `id` unique.
- Classic round: 10, 20, 30 or 50 questions (the player picks; saved on the phone) filtered by genre, era (All, Classics, New era 2020+) and category (13 categories plus Hometowns and Timeline). Difficulty follows the streak: easy at the start, medium from a 2-streak, hard from 5. A wrong answer on a hard question halves the streak instead of resetting it. Grades go by percentage, and players get one 50/50 per 10 questions.
- Variety: each round rotates evenly through the genres in the mix, never repeats an artist, never puts the same category back to back, caps any one category at a fifth of the round, never runs the same question type three times in a row, and caps Name the year and Which came first at 15% and hometowns at 20% of the round. Difficulty leans toward the streak's level without locking to it. If a narrow mix runs out, these rules relax one at a time.
- No repeats: each phone remembers which questions and releases it has seen (`dcd-seen`) and serves unseen ones first, including the three releases in each Which came first, then starts over once a mix is used up.
- Daily Dig: the same 10 questions for everyone each day (seeded from the Central Time date, fixed easy-to-hard plan), one try, with a copyable result grid. Daily Dig #1 is October 15, 2026.
- Head to head: rooms `cd-<code>` on `/api/room`. The host's question count and genre (from the home screen) set the race; the host starts each race with a random seed and both phones build the same questions from it, then play at their own pace, each sending its points per question (`p`) so the other sees the score live. Rematches, chat, Find an opponent and match alerts work like the other online games (`crate-digger` in `dare-play.js` and `/api/lfg`).
- Landing page: opening `/crate-digger/` from the arcade shows a landing screen first (record-in-a-crate art, question count, Start digging, Daily Dig and Race a friend buttons, the three modes, one live sample of each question type, and a crate per genre that opens a classic round in that genre). Tapping the Crate Digger logo inside the game returns to it. Match invite links (`?join=CODE`) skip it.
- Sound is synthesized with Web Audio (808 kick on correct, record scratch on wrong, hi-hat ticks in the last 5 seconds). Saved on the phone: localStorage keys `dcd-*`.

## Game Day
- NBA and NFL trivia, 2000 to 2026. Built on the same format as Crate Digger: landing page, Daily Huddle, classic rounds, and head-to-head races, plus a solo Two-Minute Drill.
- Questions live in `game-day/questions.js` as compact rows: `MC` (four-choice: league, year, category, difficulty 1 to 3, question, answer, three wrong answers, a note), `TL` (events with years, used for Name the year and Which came first) and `COL` (players and their college, used for College; an optional sixth field lists other schools the player attended so they never show up as wrong answers). League is `nba` or `nfl`; the year sets the era (2000s, 2010s, 2020s). Super Bowls go by the year the game was played. Ids are built from the question text.
- Categories: Champions, MVPs, Draft, Records, Moves, Moments, Coaches, Halftime (NFL) and Texas teams, plus College and Timeline.
- Classic round: 10, 20, 30 or 50 questions filtered by league (Both, NBA, NFL), era and category. Streak-driven difficulty, streak multipliers (x2 from 3 in a row, x3 "on fire" from 6), one 50/50 per 10 questions and one Timeout (+10 seconds) per round. Leagues alternate evenly when both are in play. No repeats until a mix is used up (`dhg-seen`).
- Daily Huddle: the same 10 questions for everyone each day (seeded from the Central Time date), alternating NBA and NFL, one try, with a copyable grid. Daily Huddle #1 is October 30, 2026.
- Two-Minute Drill: 120 seconds of four-choice and College questions from the chosen league and era; a miss takes 5 seconds off. Best drill score is saved separately.
- Head to head: rooms `hg-<code>` on `/api/room`. The host's question count, league and era set the race; both phones build the same questions from the host's seed and send points per question (`p`). Rematches, chat, Find an opponent and match alerts work like the other online games (`game-day` in `dare-play.js` and `/api/lfg`).
- Lifetime NBA and NFL accuracy shows on the home screen. Sound is synthesized with Web Audio (net swish and crowd on correct, arena horn on wrong, whistle chirps in the last 5 seconds). Saved on the phone: localStorage keys `dhg-*`.

## DARE Pool
- Portrait canvas pool table, no libraries. Three games: **8-Ball** (bar rules, any pocket for the 8), **Tournament 8-Ball** (call the 8 by tapping a pocket; after contact a ball must sink or hit a rail) and **9-Ball** (lowest ball first, sink the 9 on any legal shot, the 9 respots if it drops on a foul). Fouls give ball in hand anywhere; the break is from behind the head string.
- Physics run at 240 steps a second with interpolated drawing. Balls slide then roll, so follow, draw and stun come from real spin; side spin (english) changes rail rebounds. Pockets have jaw facings, so fast or badly angled balls rattle out. Balls are drawn as lit 3D spheres whose numbers and stripes roll with the spin. Sunk balls roll into a ball return in the right rail.
- Controls: drag on the table to aim, the Fine wheel for small turns (it accelerates: slow drags move a fraction of a degree, quick flicks swing the cue, and it shows the aim angle while turning; arrow keys work on desktop, Shift for bigger steps), drag the gold knob left to pull the cue (the knob shows the power %, and the phone buzzes harder as the pull builds), and the cue-ball button for follow, draw and english.
- Settings (menu and pause): Aim sensitivity 1 to 5 and Power sensitivity 1 to 5 (both default 4; power 4 reaches full power in about half the bar), sound and vibration. Saved as `dpool-aim`, `dpool-pow`, `dpool-buzz`. The aim guide is long on Easy, shorter on Pro and barely there on Legend.
- CPU: Easy aims by ghost-ball geometry. Pro and Legend simulate dozens of candidate shots (power and spin variants) on a copy of the table, pick the pot that leaves the best next shot, and play safeties when nothing good is on. Thinking runs a few milliseconds per frame so the game never freezes.
- Online: rooms are named `dp-<code>` on `/api/room`, with chat, Find an opponent and match alerts from `dare-play.js`. The host picks the game in the lobby and breaks the first rack; the break swaps on every rematch. The shooting phone runs each shot and publishes it in its presence as `sh`: the stroke (angle, power, spin, cue spot, called pocket), the whole table afterwards and the rules state. The other phone replays the stroke on its own table and then snaps to the published table, so both phones always agree, and a phone that misses a shot jumps straight to the latest table. `am` streams the live aim so the opponent watches the cue move. A player disconnected for 45 seconds loses; leaving mid-game counts as a loss.
- Replays: shots that sink two or more balls, banks, combos and game winners offer a slow-motion replay; the game-over screen can replay the winning shot.
- Stats, 16 badges, and a Locker of cues and felts earned by winning and by badges are saved on the phone (localStorage keys `dpool-*`). Free to play: every mode and CPU level is open.

## Crown Rush
- Landscape game: on an upright phone the whole game turns sideways (Settings picks which way), and on Android it goes full screen and locks landscape when a race starts.
- Side-scrolling rooftop racer on a 2D canvas, no libraries. 16 runners (each with a trait and a ★ special), six maps (Southside Rooftops, Stockyards Rails, Neon Freeway, Frostbite Docks, Magma Works, Jungle Ruins), 16 items with level II versions, slides, dashes, tricks, wall jumps and ground pounds.
- Modes: Quick race and Crown Cup against three bots, Time trial against your best ghost, and Online. Upgrades, wardrobe, body mods, trails, daily challenges, ranks and replays are saved on the phone (localStorage key `crownrush.v2`).
- Online: up to 4 racers per room on `/api/room` (rooms are named `cr-<name>`: `cr-quick` for Quick match, `cr-r-<code>` for private rooms, `cr-clan-<id>` for clan rooms). Each phone polls about 6 times a second while racing and every 0.6s in the lobby. A racer's presence carries their look, `s` (position, motion flags, item, finish time) and `ev` (the last 12 item/special uses), so each phone replays the others' items locally and each player's own phone decides whether they got hit. The host picks the track and starts the race with `go` (race id, track, racers). Upgrades are off online so races are fair.
- Private rooms post to Find an opponent and match alerts through `dare-play.js` (`crown-rush` in `/api/lfg`); joining from an alert opens `/crown-rush/?join=CODE`.
- Clans (`/api/clans`): players have no accounts, so each phone makes a random player id and secret key (localStorage `crownrush.pid` / `crownrush.pkey`); the server keeps a hash of the key so only that phone can change its racer. Starting a clan costs 100 in-game coins. Every finished race adds the player's rank points to their clan (at most 80 per save). Redis keys: `arc:cr:clans`, `arc:cr:players`. Limits: 300 clans, 5,000 players.
- The same file also runs as a Claude artifact, where online play uses Claude's live rooms and clans use the artifact's shared database.

## Rumble Karts
- 3D kart racer (three.js r128): 8 racers, 8 tracks with a second weather or time-of-day version each (Sunny Meadow, Dusty Canyon, Frostbite Pass, Neon Boulevard, Coral Coast, Magma Mountain, Jungle Ruins, Haunted Hollow), 13 items, drift mini-turbos, slipstreams, ramps and tricks. Modes: Grand Prix (Classic Cup = first four tracks, Wild Cup = last four; four races, points, podium, a trophy per cup and class), Quick race, Time trial (saved ghost) and Online. Replays after every race. Progress, records, trophies and found shortcuts are saved on the phone (localStorage keys `rk.*`).
- Hidden shortcuts: each track has one narrow side road behind a breakable barrier (hay bales, boarded cave, ice blocks, hologram). The first time a player gets through, the minimap and track card mark it as found (`rk.scf`). Skilled CPU racers sometimes take them too.
- Online: up to 8 racers per room on `/api/room` (rooms `rk-q` for Quick match, `rk-r-<code>` for private rooms). The earliest player in a room is the host: they pick the track, weather, class and whether CPU racers fill the grid, and start with `go` (race id, grid order, characters, names, start time on the server clock). Each phone runs its own kart and decides its own hits, and the host's phone also runs the CPU racers. Presence carries each kart's state (polled about 7 times a second while racing) and `ev`, a numbered queue of item uses that every other phone replays locally. Quick match starts on its own 12 seconds after a second racer joins.
- Private rooms post to Find an opponent and match alerts through `dare-play.js` (`rumble-karts` in `/api/lfg`); joining from an alert or invite link opens `/rumble-karts/?join=CODE`. Match chat rides in presence and shows in the lobby and results.
- The same game runs as a Claude artifact without online play.

## Live Fire Range
- First-person 3D shooting game (three.js r160 from jsDelivr, with bloom from its addons). The sky, sunlight and ground come from real photographs: four Poly Haven HDRI skies (Afternoon, Golden hour, Midday, Hazy evening; CC0) and photo textures from the three.js and Babylon.js sample libraries, all in `live-fire-range/assets/`. Each HDRI ships as two lossless PNGs (RGB and exponent), and the sun's direction and strength were measured from each photo.
- Six venues: Main Range (7 to 150 m with the shoot house), South Side Bays (three practical pistol bays with a swinger), Long Range Valley (steel at 300, 500, 700, 850 and 1,000 m, three wind flags), Container Yard (pop-up threats among shipping containers), Tactical Obstacle Course (vault walls, tire run, crawl under wire, window port, climb wall) and 3-Gun Ridge (pistol, shotgun with flying clays, rifle to 300 m). Each venue sits far from the others under the same sky; `VENUES` in the game holds their layout.
- 30 guns in five classes. DARE originals (P9, K45, AR16, M12, B308) plus Glock 17, 19, 43X and 21, Canik TP9SFx and METE SFT, Smith & Wesson M&P9 M2.0, Shield Plus, Model 686 and M&P15 Sport III, PSA Dagger, PA-15 and PSAK-47 GF3, Sig Sauer P320 and MCX Spear LT, Beretta 92FS, HK MP5A3, CZ Scorpion EVO 3 S1, Kel-Tec SUB-2000, Daniel Defense DDM4 V7, Mossberg 590A1, Remington 870, Benelli M4, Ruger Precision Rifle and Barrett M107A1. Models are procedural, built per family (striker pistol, revolver, AR, AK, MP5, Scorpion, SUB-2000, pump and semi shotgun, chassis bolt gun, Barrett). Brand and model names are trademarks of their owners and are used without a license.
- Every bullet flies a real arc with drag, gravity and wind drift, and moving targets (mover, swinger, clays) need lead. Scopes have a true mil reticle, elevation and windage clicks (mouse wheel, Shift for whole mils, [ ]) and a range card (DOPE) for the gun in hand.
- Armory: per gun, optic (iron, red dot, holographic, 1-6x LPVO, 8/12/20x scopes), muzzle (compensator, brake, suppressor), magazine (extended, drum), grip (vertical, angled, bipod), laser, shotgun choke. Three equipped slots: sidearm, primary, secondary (keys 1 to 3). Select-fire guns switch with B. Saved on the phone (`lfr_load`, `lfr_equip`, `lfr_pref`).
- Movement: sprint, crouch, prone, lean, mantle over walls up to 1.35 m and climb walls up to 2 m with Space, step over tires. Crouching at a bench or going prone rests the gun.
- 15 drills with par times and gold/silver/bronze medals. Medals unlock gun classes: pistols at the start, SMGs and carbines at 1 medal, rifles at 2, shotguns at 3, precision rifles at 4. Progress lives on the phone (`lfr_prog`).
- Free to play.
- Leaderboards: `/api/scores` keeps each player's best per drill in Redis sorted sets `arc:lfr:<drill>` (500 kept per drill) and names in `arc:lfr:names`. Players pick a range name on the leaderboard screen; the phone keeps a random player id (`lfr_pid`). Challenge links open a drill directly: `/live-fire-range/#bill-2.31`.
- The same game also runs as a Claude artifact, where the leaderboards use the artifact's shared database.

## Rare Rumble online play
- Modes: Stock, Timed, Stamina, Team battle, Climb (six rounds to the Titan), Training and Online (up to four players with a 4-letter code, or Quick match).
- Fighters: Don, Volt, Brick, Nova, Sable, Juno, Riot, Glace and Roy. Roy is the tallest; his Double Barrel (neutral B) holds two shells, and B with both spent reloads instead (about half a second). His shell count rides in the match snapshot so every phone shows it.
- Phones in a match open a direct WebRTC link to each other (data channel, STUN only, no TURN), introduced through a short-lived pair room `cb-<code>.p.<peer>.<peer>` on `/api/room`. Inputs and snapshots go phone to phone while it's open; the HUD shows `direct` or `server`. If a link can't open (some cellular networks block it) or drops, play continues over `/api/room` and the link is retried after 30 seconds.
- The host's phone runs the match. Guests send their inputs in presence; the host sends the match state back as numbered snapshots, with hits and KOs numbered too so a guest that misses a snapshot still sees each one once. Each guest shows its own fighter's moves at once and eases toward the host's position.
- Over `/api/room` the game polls about 10 times a second during a match (every 0.4s once every link is direct), every 0.6s in a match lobby, and every 1.5s in the open-match list (room `rr-lobby`, only while the Online page is open). Match rooms are named `cb-<code>`.
- Messages that would be live events in a Claude artifact ride inside each player's presence as a short numbered queue (`_ev`), and the host trims snapshots to stay under the 4 KB presence limit.
- A dropped player becomes a CPU after about 3 seconds; reopening the game and tapping Rejoin puts them back in their slot. Players who join mid-match watch until it ends.
- The same `rare-rumble/index.html` source also runs as a Claude artifact; there it uses Claude's live rooms instead of `/api/room`.

## Square Up online play
- Co-op for up to 4 players: Host a match, share the 4-letter code, and the host taps Start once at least one friend has joined. The host's chosen map is used.
- The host's phone runs the game (zombies, damage, waves, perks, the paywall). Each guest moves their own character on their own phone and sends position, aim and buttons as presence (`inp`); the host sends numbered snapshots (`snap`, about 10 to 20 a second) with every player, zombie, prop, pickup and map hazard, plus a short numbered event list (explosions, kills, toasts) so a guest that misses a snapshot still sees each moment once.
- Shared: score, combo, weapon unlocks, perks (the host picks for the squad), and the free tryout (the host's unlock decides whether the squad goes past wave 5). Per player: health, ammo, grenades and Second Wind.
- A player at 0 health goes down; a teammate standing next to them for 2.5 seconds revives them, and clearing a wave revives everyone. The run ends when the whole squad is down. Waves, zombie health and crate drops scale with the number of players.
- Transport is the same as Rare Rumble: `/api/room` rooms named `su-<code>`, with direct WebRTC links between phones when a network allows them. Over `/api/room` a match polls about every 110 ms (two requests in flight at most); the room rate limit is per player (with a per-network cap) so four phones on one Wi-Fi don't throttle each other.
- Smoothing: snapshots and guest inputs carry the sender's clock (`ht`, `t`). Each phone estimates the clock offset and network jitter, then draws teammates, zombies, projectiles, the train and bulls a short, adaptive delay in the past, interpolating between buffered positions instead of snapping. Events and removals play at their host time, so kills and explosions line up with the motion. Snapshots stay under the 4 KB presence cap by trimming the event list, then the zombies farthest from every player.
- Dropping and rejoining: a guest that stops sending for 6 seconds (for example, switched apps) shows as dropped and comes back automatically when their game reconnects. If the host's game pauses, guests see a "Waiting for the host" banner; the guests' match ends only after 25 seconds without the host.
- The same source also runs as a Claude artifact; there it uses Claude's live rooms instead of `/api/room`.

## Comp codes (free access for specific people)
- Private page: `/admin` (not linked anywhere, not indexed). Sign in with the admin password, which is the `ARCADE_ADMIN_KEY` environment variable in Vercel (at least 8 characters; redeploy after setting it).
- Make a code for a person: All-Access or chosen games, never expiring or for 7, 30, 90 or 365 days. Each code comes with a ready-to-send message and an unlock link (`/?unlock=CODE`); the person can also type the code under "Enter unlock code" in any game.
- The list shows every comp code with its status. Revoke (or turn back on) and Delete take effect the next time that person opens the arcade online.
- Storage: comp codes are ordinary unlock codes, `arc:lic:<CODE>` with `{ comp: true, label, games, created, expires, revoked }`, listed in the set `arc:comp`. `/api/comp` (password in the `x-admin-key` header) lists, makes, revokes, restores and deletes them; `/api/license` turns away expired and revoked codes. Wrong passwords are limited to 8 tries per 15 minutes per network.

## Dead Rise online play
- Co-op for 2 to 4 players: Play online, Host a match, share the 4-letter code, and the host taps Start once at least one friend has joined. The host's chosen starting area is used.
- The host's phone runs the zombies, waves, spawns, pickups, area travel and the paywall. Each guest moves, aims and shoots on their own phone against mirrored zombies and sends their position, aim, weapon, health and a numbered list of hits as presence (`inp`); the host applies each hit once, credits the kill to that player and acknowledges the last hit number in its snapshot.
- The host sends snapshots (`snap`, about 10 to 20 a second) with every player, zombie and pickup, plus a numbered event list (kills, damage to a player, explosions, acid, slams, pickups, banners, boss, wave clear, travel, revive, game over) so a guest that misses a snapshot still sees each moment once.
- Shared: score, combo, waves, areas and the free tryout (the host's unlock decides whether the squad goes past wave 5). Per player: health, armor, weapons, ammo and timed power-ups. Nuke and Frost hit every zombie for the whole squad.
- A player at 0 health goes down; a teammate standing next to them for 2.5 seconds revives them, and clearing a wave revives everyone. The run ends when the whole squad is down. Waves spawn more zombies, faster, with more players.
- Transport is the same as Square Up: `/api/room` rooms named `dr-<code>`, with direct WebRTC links between phones when a network allows them. A guest who stops sending for about 6 seconds drops out (and comes back if they return); if the host disappears for 15 seconds the guests' match ends.

## Truth or Dare
- Card game for 2 to 12 players on one phone (pass it around), or 2 to 8 online with everyone on their own phone. Opens on a title screen (Continue, New game, Play online, How to play, House cards, and this phone's games / cards flipped / dares done).
- Three heat levels: **Chill** (anybody), **Party** (embarrassing; mixes in about 28% Chill cards) and **Spicy** (18+: dating, crushes, confidence and romance; bold but never sexual, with no kissing or touching dares; mixes in about 38% Party cards). Spicy asks once that everyone is 18+, and cards that name another player show a reminder that it only happens if that player is up for it.
- 360 built-in cards (60 truths and 60 dares per level) in `DECK` inside `truth-or-dare/index.html`. In a card, `{l}` is the next player, `{r}` the previous player and `{p}` a random other player; `|30` at the end adds a 30-second timer.
- Scoring: truth +1, dare +2, Double Dare (10% of dares) +4, chicken out -1. Two free swaps per player per game. Rounds: 3, 5, 10 or no limit. The end screen crowns the top score (ties share it) with Most daring, Open book, Double trouble and Biggest chicken awards.
- Saved on the phone (localStorage `dtod-cfg`, `dtod-mine`, `dtod-game`). Online games are never saved; they live on the host's phone.
- **Online** (Play online): rooms are `td-<code>` on `/api/room`. The host's phone runs the table: it shuffles, draws, scores and moves the turn, and publishes the whole table in its presence as `st` (`g` game id, `v` version, `ph` pick/card/over, heat, rounds, round, turn, the current card, the last score event, and every player as `[peer, name, score, truths, dares, chickens, swaps, doubles, away]`). Guests act by putting `act: {g, v, a}` in their presence (`a` is truth, dare, random, done, chicken or swap); the host applies it once, only when `v` matches and only from the player whose turn it is. Everyone sees every card; only the player on turn can pick or mark it done.
- The host picks heat and rounds in the lobby and starts with 2 or more players. People who join mid-game are seated at the end (up to 8; extra people watch). A player gone 5 seconds is marked away and skipped; if the player on turn stays gone 20 seconds their turn is skipped. The host can also skip a player or end the game from the menu. If the host leaves, everyone else waits 45 seconds, then returns to the title screen. Play again (host) starts a new game with whoever is still in the room.
- Polling: the host every 0.6s, guests every 0.9s (0.4s while their move is on its way), 1.2s in the lobby. A 20-minute game with 8 phones is roughly 15,000 `/api/room` calls. All phones on one Wi-Fi share the room API's 1,500-per-minute per-IP limit; 8 phones use about 800.
- Group chat, Find players (`truth-or-dare` in `/api/lfg`), match alerts and `?join=CODE` invite links come from `dare-play.js`, whose chat now labels each message with the sender's name when a game passes one (`receive(peer, list, name)`).
- The same game also runs as a Claude artifact, where online rooms use Claude's live rooms (people the artifact is shared with), without chat, Find players or alerts.

## Seasonal enter page
- All of October (Central time) the enter page turns into a Halloween night, with a glowing orange "ARCADE", "Enter if you dare" and a countdown to Halloween. It switches back on November 1 by itself.
- A spider walks along the top edge of the Enter button, drawn by `/halloween-spider.js` on its own small canvas: eight legs with hips, knees and feet (two-bone IK), the alternating four-leg gait real spiders use (feet stay planted while the body moves, then step), pauses with leg twitches and feeling pedipalps, and turns around in place. The static SVG in `.hw-bug` is the fallback.
- Premium touches: the scene fades up from black and the title letters rise in one by one ("DARE" in a carved bone gradient, "ARCADE" in ember orange that flickers like it's lit). The scene shifts in layers with the mouse (desktop) or phone tilt (where the phone allows it). Lightning forks behind the hills every 14 to 28 seconds and lights the clouds. The Enter button is lit from inside with a slow sheen; tapping it throws a burst of embers, then the page pushes into the scene and fades to the lobby.
- Sound is off until the viewer taps the speaker in the top bar (remembered on the phone as `dare-hw-sound`): synthesized wind, an owl now and then, thunder with each lightning strike and a whoosh on Enter. Nothing is downloaded; it's all Web Audio.
- The scene is painted by `/halloween.js` on one canvas at up to 2x pixel density, loaded only while the Halloween enter page is showing: a textured moon (seas, craters, limb darkening), twinkling stars, drifting noise clouds and two layers of ground fog, a far treeline with a lit chapel, a gnarled tree drawn branch by branch, moon-rimmed headstones, an iron fence and grass, shaded jack-o'-lanterns that flicker and light the ground, bats with flapping wings, rising embers, a vignette and film grain. Static layers are drawn once per screen size; each frame only composites them and moves the animated parts. It stops when the gate closes, and draws one still frame for people with reduced motion turned on.
- Preview it any time with `/?season=halloween`; `/?season=off` shows the normal page. Styles are under `html.halloween` in `index.html`.
- From November 1 through the Sunday after Thanksgiving (the fourth Thursday of November, worked out each year) the enter page is a Thanksgiving harvest sunset: "Thanksgiving Edition", "Pull up a chair", "Gather round", a countdown to Thanksgiving, a cream-and-gold title that rises in letter by letter, and a harvest-gold Enter button that a maple leaf drifts down onto, rocks on, and blows off. It switches off by itself after Thanksgiving weekend.
- The scene is painted by `/thanksgiving.js` on one canvas, loaded only while the Thanksgiving enter page is showing: a harvest sunset. A low sun with soft, feathered rays that turn slowly and a faint lens flare sets behind three hazy ridges (the nearest one covered in patchwork fields and hedgerows); sunset clouds drift and thin cirrus wisps catch the light. The farm: fields with crop rows, a dirt lane, haystacks, a red barn with board siding, shingles, a side shed, a cupola and a weathervane, a silo with a dome and ladder, a farmhouse with clapboard, a porch, paned windows that glow and chimney smoke, a fence, and a windmill whose wheel turns with the wind. In front: a big autumn tree with bark, sunlit highlights and shade under the crown, and a rope swing that rocks, hay bales with straw and twine, ribbed glossy pumpkins with curling vines, corn shocks, a scarecrow in a plaid shirt with a crow on his arm, a crate of apples, goldenrod and dried grass. Wild turkeys walk the field, stop to peck, and the tom fans his tail. Leaves tumble in the wind, each with veins, jagged edges, mottled color and a sunlit rim; now and then a big, solid, backlit leaf drifts right past the lens with a soft shadow (drawn from a separate high-resolution set so it stays crisp), geese fly over in a V and dust drifts in the light, with a vignette and film grain. Sound (off until turned on): wind, dry leaves in the gusts, and geese honking when the flock passes. Tapping Enter swirls leaves out of the button as the scene pushes in. It steps its resolution down on slow phones, stops when the gate closes, and draws one still frame for reduced motion.
- The harvest scene follows each visitor's own clock: the sunset by day, fading over about 90 minutes from 5:15 pm into a moonlit night (stars, Milky Way, full moon, shooting stars, porch and window lights, turkeys gone to roost), and back to the sunset from 5:45 am. Preview with `/?season=thanksgiving&tod=night` (or `tod=dusk`, `tod=day`, or `hour=21.5`).
- A second version, a candlelit table with a cornucopia, is kept as `/thanksgiving-table.js`; preview it with `/?season=thanksgiving&scene=table` (share image `icons/og-thanksgiving-table.png`).
- Preview it with `/?season=thanksgiving`. Styles are under `html.thanksgiving` in `index.html`.
- Share preview image: `icons/og.png` is the Thanksgiving image right now. The Halloween one is `icons/og-halloween.png` and the everyday one is `icons/og-classic.png`; copy the right one over `og.png` (and bump `?v=` in `index.html`) when the season changes, since link previews can't run the page's date check.

## Smooth opening (Home Screen launch)
- The app's splash and theme colors are black (`manifest.webmanifest`), and while the enter page is up the page's `theme-color` is switched to black so the status bar matches; it goes back to the light/dark values when the lobby opens.
- The enter page's text stays hidden until its fonts (Bebas Neue, Crimson Pro) have loaded, at most 1 second, then fades in, so the title never jumps from a fallback font. The Halloween letter reveal starts at that moment.
- The Halloween scene makes its moon, cloud and fog textures in a background worker (falls back to the main thread after the first frames), so the page doesn't freeze while it opens. Film grain is a CSS layer. If frames come slower than ~45 a second, the scene steps its resolution down (2x, 1.5x, 1x) so it stays smooth.

## Frostbound
- Vertical tower climber on a 2D canvas, no libraries. Run to build speed (faster runs jump higher), bounce off the walls in mid-air to keep momentum, and skip 2+ floors per jump to chain combos (each combo pays floors² points). The tower starts sinking at floor 5 and speeds up every 30 seconds.
- Five zones of 100 floors (Glacier, Basalt, Aurora, Ember, Crown) with ice, crumbling, moving, spring and spiked ledges; falling icicles and rocks, wind gusts, and rising lava from floor 300. Floors 450–500 are the Crown Ascent; landing on floor 500 takes the crown and ends the run as a win.
- Modes: Classic (random tower), Daily (the same seeded tower for everyone each day) and Race (online, first to floor 100 or last one standing).
- Coins, six outfits (Boy or Girl climber), 16 missions, settings (buttons or swipe controls, left-handed, haptics, music, reduced effects) and best scores are saved on the phone (localStorage `frostbound.v3`).
- Leaderboards use `/api/scores?game=fb`: `all` (best Classic score) and `d<YYYYMMDD>` (that day's Daily; each daily board expires 3 days later) in `arc:fb:*`, names in `arc:fb:names`. Players set their name in Settings; the phone keeps a random player id.
- Races: rooms `fb-<code>` on `/api/room`. The host's presence carries `go` (race number) and `seed`; every phone builds the same tower from the seed. Each racer's presence carries floor, position, status (`climb`, `out`, `done`) and finish time. Polls about 6 times a second while racing and every 0.6s in the lobby.
- The same `frostbound/index.html` body also runs as a Claude artifact, where it uses Claude's database and live rooms instead.


## Reviews

- `/reviews/` lets players rate any game 1 to 5 stars with an optional comment (one review per player per game; posting again updates it, and they can delete it). Browse all reviews or one game's, newest or top rated, with each game's average and star breakdown. The lobby shows each game's rating and has a Reviews button in the top bar.
- Kept clean automatically: strong swears are starred out, links, handles and phone numbers are refused, and posting is rate limited. Players can tap Report.
- Moderate from `/admin` under **Player reviews**: reported reviews come first; Delete removes one for good.
- API: `api/reviews.js`. When you add a game, add it to the `GAMES` list there so it can be reviewed.

## Slang Search settings
- Words live in `slang-search/words.js`: 12 themes, each `"WORD|definition|example with ~ where the word goes"`. Themes with a `day` (0 = Sunday) run the Daily Search on that weekday; every theme is also an unlimited pack. Words are letters only, 10 letters max, and must be unique across the file.
- Levels (`CFG` in `slang-search/index.html`): Rookie 7×7, Easy 9×9, Regular 10×10, Hard 12×12 and Legend 13×13 (no letter counts or examples). Daily #1 is November 1, 2026.
- Leaderboard: `/api/scores?game=ss`, one board per level per day (`d<YYYYMMDD>-<K|E|R|H|L>`, kept 3 days) plus `all` (all-time points).
- Head to head: rooms `ss-<code>` on `/api/room`; presence `{app:"slang",nick,ready,readyAt,found,done,ms,score}`. The code's first letter is the level, and both phones build the same board from the code. Two to four players.
- The same page also runs as a Claude artifact, where the leaderboard and head to head use Claude's own shared data and rooms instead.


## Black Friday enter page

- From the day after Thanksgiving through Cyber Monday (Central time), the enter page turns black and gold: spotlights sweeping over a city skyline, a mirror-black street with a red neon horizon and grid, gold bokeh, falling foil confetti, glitter and camera flashes. On Cyber Monday the neon turns electric blue. The countdown pill reads Black Friday, then the days to Cyber Monday. Enter throws a burst of gold confetti (with a cash-register "cha-ching" if sound is on).
- Built on the Thanksgiving enter page (`html.thanksgiving.bf`), so it keeps all its effects; the scene is `blackfriday.js`. Thanksgiving now runs through Thanksgiving Day.
- Preview with `/?season=blackfriday` (add `&bfday=2` or `3` for the weekend) or `/?season=cybermonday`.


## Christmas enter page

- From the day after Cyber Monday through December 26 (Central time): a snowy Christmas night with northern lights, the moon, snowy mountains and pine forests, a village with warm windows, chimney smoke and roof lights, a big decorated tree with twinkling lights and a glowing star, presents, a snowman, a strand of colored lights swaying across the top, falling snow in three depths, and Santa's sleigh crossing the moon now and then. Icy white DARE, candy-red ARCADE, a red Enter button with gold trim; Enter bursts red, green, gold and white ribbons and snow (sleigh bells if sound is on; the sound also has soft wind and a music-box tune).
- The countdown pill counts the days to Christmas, then Christmas Eve, Merry Christmas, and Happy Holidays on the 26th.
- Day and night follow each visitor's own clock, like Thanksgiving: a sunny snowy day with a winter-blue sky, sun and clouds; from 5 pm it fades over about 90 minutes through a pink winter sunset into the Christmas night (northern lights, moon, glowing windows); from 6:45 am it fades back to day. Window, roof and tree lights glow brighter at night. Preview with `&tod=day`, `&tod=dusk`, `&tod=night` or `&hour=17.5`.
- Built on the Thanksgiving enter page (`html.thanksgiving.xmas`); the scene is `christmas.js`. Preview with `/?season=christmas` (add `&xday=24` for a given day).

**New Year's (Dec 26 – Jan 2).** Fireworks over a midnight skyline mirrored in the river, champagne bubbles and gold/silver confetti; Enter pops a cork and fires a volley. The chip counts down the days to the new year, ticks live to midnight on New Year's Eve (visitor's clock), then reads HAPPY NEW YEAR on Jan 1–2 (a heavier finale show).
- Built on the Thanksgiving enter page (`html.thanksgiving.ny`, plus `ny-day` on Jan 1–2); the scene is `newyear.js`. Preview with `/?season=newyear` (add `&nyday=31` or `&nyday=1`; `&nyday=31&nyclock=1` shows the Eve clock 2h out).
- The skyline is downtown Fort Worth from Trinity Park looking east past the West 7th bridge, in its real left-to-right order: the Tarrant County Courthouse floodlit on its bluff (north, left), then Wells Fargo and Bank of America (Rudolph's gray-glass pinwheel City Center towers with their stepped "ears"), The Tower (octagonal green glass on a limestone base), Frost Tower (bluish glass), 777 Main, Burnett Plaza (Brutalist slab with its exposed elevator shafts at staggered heights) and the Omni (blue-gray glass, curved face). Heights are to scale; phones keep the courthouse, City Center, 777 Main and Burnett. Riverbank trail lights, a low Historic Southside row on the south (right) edge, and rockets launching off the riverbank.
- The show: an opening volley, the year spelled out in gold sparks every ~20s, crossettes, rings, willows, burst glow and drifting smoke, towers rim-lit by each flash, a lit tied-arch bridge, a shimmering river reflection, and shooting stars. In the last 24 hours of the year a big gold HH:MM:SS clock sits under the title.

## Sharing, challenges and take-your-turn matches

`dare-social.js` loads on every game page and the lobby.

- **Link previews.** Every game has a 1200×630 card in `/og/<game>.jpg` and Open Graph tags, so a pasted link shows the
  game's card in iMessage, WhatsApp and the rest. Shared links go through `/s/...` (`api/share.js`, rewritten in
  `vercel.json`), which writes the preview text and sends the person on to the game:
  `/s/<game>` the game, `/s/<game>/j/<CODE>` a live match, `/s/<game>/m/<ID>` a take-your-turn match,
  `/s/<game>/b/<score>?n=Nick` "Beat my score". The card generator script isn't in the repo; ask Claude to regenerate cards when games are added.
- **Challenge a friend.** Multiplayer games show a gold "Challenge a friend" button next to the room code. It opens the
  phone's share sheet with a link that drops the friend straight into the room.
- **Beat my score.** Score games call `DARESocial.score(value)` at game over. The player can send a "Beat my score"
  link; whoever opens it sees the target at the top and a "You beat Don!" card when they pass it.
- **Take-your-turn matches** (Chess, Connect, Dice, Spades): `api/turn.js` keeps each player's state for 45 days.
  Make a move, close the app, and the other player gets a "your turn" alert (the Match alerts switch with the "turns"
  topic). Spades fills empty seats with bots; whoever's turn it is runs the table on their phone.
- **Your games** in the lobby lists your matches (your move first) and your friends with head-to-head records. Pick a
  game next to a friend to start a match and alert them.
- **Add to Home Screen tip** shows on phones after the first good game (a new best score), at most every 14 days.
- **Text each move.** After your move in a take-your-turn match, a "Your move is in · Text it" card opens the share
  sheet with the match link. Each link carries the move count (`&k=`), so every text gets a fresh preview.
- **Live preview pictures.** `api/card.js` draws 1200×630 PNGs with Node built-ins only: the Chess or Connect board as it
  stands, the Dice roll and stacks, the Spades score, "Don scored 6,400" and "Don challenged you" cards. Fonts, pieces,
  chips, dice and game icons come from `api/_card.bin` (regenerate it when games are added).
- **Install button.** On Android and desktop Chrome the lobby shows "Get the DARE Arcade app" with the browser's own
  install prompt. iPhone keeps the Add to Home Screen steps.
