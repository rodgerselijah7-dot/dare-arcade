# DARE Arcade for iMessage (source)

An iMessage app that puts the DARE Arcade in the Messages app drawer. Pick a game and it lands in the chat as a bubble
with the game's card. Chess, Connect, Dice and Spades start a real take-your-turn match first, so the bubble opens
straight into that match. Tapping any DARE bubble opens the game on darearcade.vercel.app, where it's played.

**Status: untested.** This was written without a Mac, so it has never been compiled or run. Expect to fix small
build errors the first time.

## What you need

- A Mac with Xcode 15 or newer
- An Apple Developer account ($99 a year) to put it on the App Store. A free account can run it on your own iPhone.

## Build it

1. In Xcode: **File → New → Project → iOS → iMessage App**. Name it `DARE Arcade`, language Swift, interface Storyboard.
2. Xcode makes a `MessagesExtension` folder. Replace its `MessagesViewController.swift` with the one in
   `DAREArcadeMessages/`, and drag `Games.swift` in next to it (tick the MessagesExtension target).
3. In `MainInterface.storyboard`, delete the "Hello World" label so the view is empty.
4. In the extension's **Info.plist**, nothing extra is needed: the app only calls `https://darearcade.vercel.app`.
5. Set the app icon in `Assets.xcassets` → `iMessage App Icon` (sizes from 27×20 up to 1024×768). The arcade's
   `/icons/arcade-512.png` is a good starting point.
6. Pick your team under **Signing & Capabilities**, choose your iPhone, and press Run. Open Messages, start a chat,
   and find DARE Arcade in the app drawer.

## How it works

- `Games.swift` lists every game. Regenerate it when games are added (names and pitches come from the site).
- Take-your-turn games call `POST /api/turn {op:"create", open:true}`, which makes a match with no seats taken, then send
  `https://darearcade.vercel.app/s/<game>/m/<match id>`. Whoever taps the bubble first sits first and moves first.
- Other games send `https://darearcade.vercel.app/s/<game>`.
- `/s/...` links serve a preview card, so even people without the iMessage app see a rich bubble.

## Submitting to the App Store

Archive in Xcode (**Product → Archive**), upload to App Store Connect, and fill in the listing. iMessage apps appear
in the App Store inside Messages. Apple reviews them like any other app.
