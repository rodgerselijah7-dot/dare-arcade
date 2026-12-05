// Every game in the DARE Arcade. Generated from the site's game list; turns = it has take-your-turn matches.
import Foundation

struct Game: Hashable {
    let slug: String
    let name: String
    let pitch: String
    let turns: Bool
    var icon: URL { URL(string: "\(Arcade.origin)/\(slug)/apple-touch-icon.png")! }
    var card: URL { URL(string: "\(Arcade.origin)/og/\(slug).jpg?v=1")! }
}

enum Arcade {
    static let origin = "https://darearcade.vercel.app"
    static let games: [Game] = [
        Game(slug: "the-last-don", name: "The Last Don", pitch: "Take Fort Worth back, block by block.", turns: false),
        Game(slug: "long-shot", name: "Long Shot", pitch: "Elemental archery duels: campaign, siege, 2v2, free-for-all and online play.", turns: false),
        Game(slug: "square-up", name: "Square Up", pitch: "A top-down zombie wave shooter across five Fort Worth maps, with combo-unlocked gear, grenades, perks and a boss every fifth wave.", turns: false),
        Game(slug: "dead-rise", name: "Dead Rise", pitch: "A 3D zombie survival shooter across five areas with 15 weapons, 10 power-ups and a boss every fifth wave.", turns: false),
        Game(slug: "rare-rumble", name: "Rare Rumble", pitch: "A platform fighter with 9 fighters, 8 hazard stages, items and smash attacks.", turns: false),
        Game(slug: "rumble-karts", name: "Rumble Karts", pitch: "A 3D kart racer: 8 racers, 4 tracks with hidden shortcuts, 13 items, Grand Prix, time trial and online races with up to 8 friends.", turns: false),
        Game(slug: "crown-rush", name: "Crown Rush", pitch: "Race 16 animal runners across six rooftop worlds: slide, dash, wall-jump, throw saws and rockets, and grab the crown.", turns: false),
        Game(slug: "chess", name: "DARE Chess", pitch: "A 3D chessboard with a ten-lesson tutorial, three computer levels, and two-player pass and play.", turns: true),
        Game(slug: "connect", name: "DARE Connect", pitch: "Connect 4 with lettered chips: the first to spell DARE in a line wins.", turns: true),
        Game(slug: "dice", name: "DARE Dice", pitch: "Street craps with 3D dice and stacks of play cash.", turns: true),
        Game(slug: "truth-or-dare", name: "Truth or Dare", pitch: "Pass one phone around, or play online with everyone on their own phone.", turns: false),
        Game(slug: "spades", name: "Spades", pitch: "The classic partnership card game, against the computer or online with friends.", turns: true),
        Game(slug: "pool", name: "DARE Pool", pitch: "8-ball, tournament 8-ball and 9-ball with real spin physics.", turns: false),
        Game(slug: "rebel-elimination", name: "Rebel Elimination", pitch: "Fort Worth is under siege. Three stages, one way out.", turns: false),
        Game(slug: "cosmic-encounter", name: "Cosmic Encounter", pitch: "Pick a ship, clear the waves, survive the bosses.", turns: false),
        Game(slug: "dirt-line", name: "Dirt Line", pitch: "A 3D BMX racing and trick game: race three riders from the gate, pump the rollers, clear the doubles and land square across seven tracks.", turns: false),
        Game(slug: "grand-prix", name: "DARE Grand Prix", pitch: "Qualify for your grid spot, then race seven rivals over three laps before the clock runs out.", turns: false),
        Game(slug: "live-fire-range", name: "Live Fire Range", pitch: "A 3D shooting range lit by real sky photos, with timed drills for medals, a pop-up shoot house, wind and bullet drop, and five guns to kit out.", turns: false),
        Game(slug: "open-season", name: "Open Season", pitch: "A realistic Texas hunting game: glass the ridge, play the wind and follow the blood trail across six maps, with a full season mode.", turns: false),
        Game(slug: "frostbound", name: "Frostbound", pitch: "Climb an ice tower through five zones to the crown at floor 500: build speed, chain multi-floor combos, dodge icicles, wind and lava, and race friends online.", turns: false),
        Game(slug: "crowd-run", name: "Crowd Run", pitch: "Lead a growing crowd through six city zones.", turns: false),
        Game(slug: "break-the-block", name: "Break the Block", pitch: "A brick breaker across 80 levels and eight Fort Worth zones.", turns: false),
        Game(slug: "bubble", name: "Bubble Blaster", pitch: "Aim, bank off the walls and pop three of a kind.", turns: false),
        Game(slug: "ori", name: "ORI", pitch: "18 five-block shapes, 30 levels across six zones.", turns: false),
        Game(slug: "2048", name: "DARE 2048", pitch: "Swipe to slide the tiles, merge matching numbers, and climb from Spark to the Crown.", turns: false),
        Game(slug: "1010", name: "DARE 1010", pitch: "Drag blocks onto a 10 by 10 board, fill rows and columns to clear them, and keep going as long as the pieces fit.", turns: false),
        Game(slug: "jenga", name: "Jenga", pitch: "A 3D wooden block tower with real physics.", turns: false),
        Game(slug: "buckets", name: "DARE Buckets", pitch: "A 60-second basketball shootout: play solo with money balls, against a Rookie, Pro or Legend CPU, two players on one phone, or online against a friend.", turns: false),
        Game(slug: "lunker-lake", name: "Lunker Lake", pitch: "Arcade fishing from sunrise to sundown: cast, hook and fight fish across four lakes and ponds, collect rods and outfits, and sell your catch at a daily fish market.", turns: false),
        Game(slug: "southside-acres", name: "Southside Acres", pitch: "A 3D farming game rooted in Fort Worth: grow crops, raise animals, run a taqueria and a print shop, fill truck orders, and build the farm of your dreams.", turns: false),
        Game(slug: "crate-digger", name: "Crate Digger", pitch: "Hip hop, R&B, pop and neo soul trivia from the '70s to 2026: a Daily Dig, classic rounds that get harder as you streak, and head-to-head races online.", turns: false),
        Game(slug: "game-day", name: "Game Day", pitch: "NBA and NFL trivia from 2000 to 2026: a Daily Huddle, classic rounds that get harder as you streak, the Two-Minute Drill, and head-to-head races online.", turns: false),
        Game(slug: "slang-search", name: "Slang Search", pitch: "A daily slang word search: read the definition, find the word.", turns: false),
        Game(slug: "divine-axioms", name: "Divine Axioms", pitch: "The game of the book Divine Axioms & Maxims: restore all 47 axioms word by word, climb the mountain trail, and read from each reflection.", turns: false)
    ]
    static var turnGames: [Game] { games.filter { $0.turns } }
}
