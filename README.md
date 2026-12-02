# Shoallhell

A card-driven tactical dungeon crawler set in the world of **Dungeon Joe**. The Landlord is gone, but four hundred
years of skimmed rent pooled at the bottom of the world into a warm, glowing sea: the Shoal. Everything washes up
there — every Dungeon Joe monster, every boss, and the Landlord's will. Whoever stands at the bottom at Low Tide
inherits the deed to everything under the stairs. Joe has formed a Tenants' Union. They are going down to the sea.

Plays at **https://josephjackman.com/games/shoallhell/** (once deployed, see below). Solo or online co-op for up to
four players, with email + password accounts.

## How it plays

- **Cards, Gloomhaven-style.** Every round each hero picks two ability cards. The first one picked sets initiative.
  On your turn you play the **top half of one and the bottom half of the other** (any top can be a basic Attack 2,
  any bottom a basic Move 2). Chose the wrong half? **Undo** (Ctrl+Z) takes it back until you move, attack, skip
  or use an item. Played cards are discarded; halves marked LOST are gone for the scenario.
- **Plan your turn.** While picking cards, right-click a top or bottom half to star it: the other picked card's
  opposite half is starred too, and the stars stay on both cards through the round so you remember the plan.
- **Rests.** *Short rest* any time between rounds (even with an empty hand): all discards come back except one
  random card, which is lost; you may pay 1 HP once to keep that card and lose a different random one instead.
  *Long rest* (when you are out of cards, or whenever you like): it takes your turn, heals 2, refreshes items, and
  you choose which discarded card to lose (any time once you have chosen to rest; on your turn one click confirms). Run out entirely and you are exhausted. Any attack that would knock you out,
  or that does half your max HP or more, can be avoided by losing a card of your choice from your hand, or two of
  your choice from your discard pile (you confirm before anything happens).
- **Hexes and drag and drop.** The board is a hex grid. On a move, drag your hero up to the number of hexes the card
  gives (blue hexes), or click one. Click red-ringed enemies to attack, green-ringed allies to heal or shield, aim area attacks by hovering.
  Hover any hex to see what it is (obstacle, hazard, rubble, trap, door, loot) in the corner panel, and right-click
  a hex to ping it for everyone in the game.
- **Dungeon Joe rules carried over.** Red attacks ignore Shield; Blue attacks hit every hero in their area. The
  weakness chart (Magic › Holy › Void › Fire › Magic) gives +1/−1 damage. Fire, Magic, Void and Holy are elements
  heroes infuse and spend for bonuses. Spending is your choice: when a card could spend an element that is up,
  you are asked to spend it (pick which, for "any") or keep it for a later card.
- **Monsters.** All 80 Dungeon Joe enemies, with their own art, names and jokes, each with an ability deck built
  from its Dungeon Joe attacks; elites; 8 Dungeon Joe bosses plus the new final boss, The Executor.
- **Maps.** Every scenario is procedurally generated: a chain of large, irregular hex rooms behind doors in the Depth's zone style
  (props, hazards, difficult ground, traps, chests, coins), with packs built the Dungeon Joe way. Some packs wash up
  from other zones, and the bottom Depth mixes them all. A room stays dark and its monsters do not exist until
  someone opens its door. Move the view by dragging empty ground or with WASD/arrow keys; zoom with the wheel or +/−.
- **Campaigns.** Nine Depths, 27 scenarios (clear, destroy targets, escape, survive, boss), plus random Riptide Delves.
  Keep up to 8 campaigns at once (📜 in the hall): each has its own tenants and progress; unlocked classes, Tasks and
  records are shared by all of them.
- **Co-op lobby.** Open a lobby and friends join with the 4-digit code, an invite, or Join from their friends list.
  The lobby stays together across missions: the host starts each one and every guest is brought along automatically,
  then everyone returns to the lobby. Each player picks their own heroes in the lobby and keeps what they earn.
  Refreshing the page (host or guest) puts you straight back in the lobby or the fight; the server holds a host's room
  for 3 minutes while they reconnect.
- **Friends.** Every account has a 4-digit friend code. Add a friend by code (requests wait if they are offline),
  see who is online and who is in a lobby, invite them with one click, or join theirs.
- **Inventory.** Dungeon Joe style paper doll on each hero's sheet: one helmet, one chest, one pair of shoes, two hand
  items (one for classes with a two-handed weapon) and potions/utility items up to half the level, rounded up. Everything
  else waits in the bag; click to equip or swap. Only equipped items come into a scenario.
- **Class tasks and perk checkmarks.** Every class has two career goals (e.g. the Knight's *The Wall*: block
  10 / 30 / 60 damage with Shield) with three stages each. Each stage reached is a checkmark, and every three
  checkmarks earn an extra perk, on top of the one per level-up. They count the hero's lifetime stats; see
  `src/data/classTasks.ts`.
- **Modifier deck viewer.** 🂠 Modifiers (next to Discard/Lost) shows, at any time in a mission, the cards left to
  draw and the ones already drawn, grouped and counted, with the chance of a ×2 and of a ×0.
- **Start hexes.** Every mission has six start hexes. Before the first round, drag your hero or click a blue hex
  to choose where you start; positions lock when the round begins.
- **Line of sight, Gloomhaven style.** You can see a hex if any line from your hex (centre or a corner) to it crosses
  no wall; walls straight in the way still block. Obstacles and figures never block.
- **Recover** takes back lost cards of your choice (up to the number on the card).
- **Ranged monsters stand and shoot.** Their plain ranged attacks no longer move first, so you can walk up to a
  shooter and make it attack with disadvantage. (Their Advance, lunge and reposition cards still move.)
- **Readable enemy turns.** Enemies act at half speed (1.5 s a beat, walking half as fast), and an attack plays
  once the attacker has finished walking.
- **Damage sums.** Every attack, hero or monster, shows its sum over the target: `2 + 1 = 3`, `(3 + 1) × 2 = 8`,
  `3 × 0 = 0`, `4 + 0 + 1 weak − 1 shield = 4`.
- **×0.** The modifier card that used to be called Miss is ×0: the log shows the damage, e.g. "3 ×0 = 0 damage".
- **Ranged attacks at an adjacent target** have disadvantage (two modifier cards, the worse one counts); the log says so.
- **Settings (⚙ in the hall).** Difficulty per campaign: *Normal* (monsters 15% less health, a quarter fewer hazard
  hexes) or *Hardcore* (monsters 30% more health).
  Turn chime: a sound whenever you need to act (picking cards or resting each round, your hero's turn, a big hit to avoid) (bell, ding-dong, steam whistle, harp, gong, triangle,
  kettle, or off) with volume, saved in the browser.
- **Recent games.** The hall's Records tab lists your last 10 finished games (date, mission, result, rounds,
  difficulty, heroes) and opens each one's full stats table.
- **Class balance.** A balance report plays every class through the same seeded missions with the same bot and
  compares win rates; all classes sit within ±20% of the average. See `docs/BALANCE.md` for the method, the results
  and the card changes it led to.
- **Stats.** When a scenario ends, the results screen shows a full stats table: damage, hits and misses, kills,
  damage taken and blocked, healing, shields, elements, cards, rests, items, movement and loot, one column per
  hero plus the party total, with the best in each line highlighted. 📊 Stats shows the same table mid-fight.
- **Gary's stall.** 46 items (healing, shields, retaliate, next-attack bonuses, elements, blessings, max HP,
  hazard-proof boots...). Gary stocks new ones as the campaign reaches each Depth or as prosperity rises, and shows
  what is on order next. Chests can hold anything he would stock there. Item effects are data in `src/data/items.ts`.
- **Enhancer.** Gloomhaven enhancements: a hero spends their own gold to paint permanent stickers onto their cards'
  ability lines (+1 Attack/Move/Heal/Shield/Retaliate/Loot, +1 Range, +1 Target, Pierce, Push, Pull, Jump, a
  condition, or an element to infuse). Attack lines hold two stickers, Move/Heal/Shield/Retaliate/Loot one. Gloomhaven
  prices: doubled on multi-target abilities, +25 per card level above 1, +75 per sticker already on the line.
  Enhanced lines glow on the card (✦).
- **The Boiler.** Donate 10 gold for 2 Bless cards in that hero's modifier deck next scenario. Every 100 gold given in
  a campaign raises the union's prosperity, and Gary stocks goods from Depths down to the prosperity level.
- **End of the round.** Meeting a scenario's goal does not end it on the spot: the round plays out (everyone after
  the last kill still takes their turn) and the scenario is won at the end of it.
- **Pushing.** When a hero pushes an enemy and it could go more than one way, you pick the hex (step by step).
- **Version** is shown on the sign-in screen and in the hall header.
- **Classes.** 14 classes: Dungeon Joe's ten (Knight, Brute, Duelist, Scholar, Pyre Priest, Battlemage, Hunter,
  Zealot, Berserker, Nobody) and four new ones (Shoal Diver, Notary, Glowsmith, Lamplighter). Four start unlocked;
  the rest unlock through **Tasks** as you play. Each class has ~21 cards: its level-1 hand plus three spare level-1
  cards to build with, two choices at each level up to 5, and a perk list that tunes its attack modifier deck.
- **Progress.** XP, levels, new cards, perks, gold, Gary's stall (items), enhancements, blessings, Tasks, records — saved to your account.

## Other games on this server

The same accounts, friends, presence, invites and lobby relay serve **Smash Your Bros** (game id `syb`, saves at
`/api/syb/*`), **Baker's Dozen** (game id `bd`, saves at `/api/bd/*`, plus a per-day board at `/api/bd/daily`
that shows you and your friends) and **She's A Keeper** (game id `sak`, saves at `/api/sak/*`, plus the Daily Catch
board at `/api/sak/daily`; its co-op uses the same host/guest relay). Their pages live in their own repos; their
server side ships with this one
(`fly deploy`). So do the **FlashGames** boards (`server/flashgames.js`, at `/api/fg/*`): the day's plan (two runs, 15 and
5 minutes, uploaded with the `FG_ADMIN_TOKEN` key from the owner's PC), runs and their clocks, you-and-your-friends
boards with points for each run's top three, medals and a year of days.

## FlashGames mode

Shoallhell is in the rotation of **FlashGames** (josephjackman.com/games/flashgames/), the daily speedrun:
each day a 15-minute run and a 5-minute run, each one game with 2–3 modifiers and the same seeded run for everyone.
Shoallhell can get either. A scenario takes several minutes, so a 5-minute run may not win one, and that's fine
(kills, doors and gold still score).
The contract is the FlashGames repo's
`docs/PROTOCOL.md`; its SDK is copied unchanged into `src/flash/flash-run.js` (+ `.d.ts`), and `public/flash.json`
(served as `/games/shoallhell/flash.json`) lists the modifiers.

Opened with `?flash=<code>`, the game skips sign-in, the hall, recruiting, lobbies and the server, and **saves
nothing**: it never reads or writes the account, offline saves, campaigns, unlocks, Tasks, records, recent games,
the resume slot or the co-op record. The run:

- **The party** is two different classes and a level (2 or 3) from `FlashRun.rng('party')`, as a player would have
  built them: their level-1 cards plus one level-up card per level, a perk per level-up, no items.
- **The scenarios** chain without a break: clear the rooms, escape, boss fight, clear, escape, boss… Each one is a
  Depth deeper (to 9) with monsters a level higher (to 7), on Normal, its map built from the day's seed. Win one and
  the next starts at once; the score keeps adding up. Heroes start every scenario fresh (full health, full hand).
- **The run ends** when the whole party is exhausted (`over(score, …, 'dead')`) or the time is up (the board freezes
  and shows the final score). A goal met in the last round before time runs out still counts as a win.
- **Monster turns** run about three times as fast as normal (0.5 s a beat, quicker walking); no story screens.

| id | Modifier | What it does |
|---|---|---|
| `elite` | Elite Squad | Every monster is an Elite, even the ones that turn up later. |
| `glass` | Glass Cannon | Every hero has 2 max HP, but every hero attack gets +3. (Not with Thorny Situation or Volatile Tide.) |
| `blessed` | Blessed Day | 15 Bless cards (×2) in every hero's modifier deck at the start of each scenario. |
| `coinflip` | Coin Flip | Every modifier deck, heroes' and monsters', is ten ×2 and ten ×0. |
| `glowen` | Glowen Flood | All four elements are always strong; card bonuses that spend one are free (and spent automatically). |
| `fullhand` | Full Deck | Heroes bring every card their class has, every level (about 21). (Not with Bottomless Hand.) |
| `veterans` | Veterans | The heroes are level 5: full health, best cards, four perks. The monsters don't level up with them. |
| `clearance` | Gary's Clearance | Every hero starts with a helmet, chest, shoes, hand items and two potions from Gary's whole stall. |
| `bossrush` | Boss Rush | Every room after the first holds a boss (at half health) and half of its usual pack. |
| `swarm` | Swarm Season | Twice as many monsters, each with half the health. |
| `shove` | Big Shove | Monster attacks push 1, and every push and pull goes twice as far. |
| `thorns` | Thorny Situation | Every monster has Retaliate 2. |
| `rush` | Rush Hour | Everyone moves 2 further, and every hero move is a Jump. |
| `volatile` | Volatile Tide | Dying monsters burst: 2 damage to every monster next to them, 1 to every hero. Chains. |
| `bottomless` | Bottomless Hand | Played cards go straight back to the hand; only LOST halves are gone. |
| `goldrush` | Gold Rush | Three times the coins, a chest in every room, all gold worth double. |

**Scoring** (a whole number that never goes down): 100 per monster killed (Elites 200, bosses 1,000), 150 per door
opened, 10 per gold picked up. Every scenario won adds 1,000 × its Depth, 50 per round under 12, and 10 per HP and
20 per card (hand + discard) that the heroes still standing have left. The detail line reads like
`Scenario 3 · Depth 3 · 2 won · 21 kills · 20 gold`. `flash.json` caps scores at 1,000,000 and picks 2–3 modifiers a day.

Try it: `npx vite`, make a code with `node C:\dev\FlashGames\sdk\make-flash-url.mjs elite,shove 12345 120`, and open
`http://localhost:5174/games/shoallhell/?flash=<code>` (on its own it starts a second after loading and ends after
the given seconds). In development `window.__match` is the running fight.

Code: `src/flash/mods.ts` is the modifier list and the house rules each one sets; `public/flash.json` must match it
(`tests/flash.test.ts` checks; regenerate with
`node -e "import('./src/flash/mods.ts').then(m=>require('fs').writeFileSync('public/flash.json',JSON.stringify(m.flashJson(),null,2)+'\n'))"`).
`src/flash/run.ts` builds the party, the scenario chain, the map changes and the score without the browser;
`src/flash/boot.ts` puts it on screen. The engine sees modifiers only as `CombatState.house` (`HouseRules` in
`src/game/types.ts`: plain JSON, absent in normal play) and the optional `extras` of `createCombat`.

## Run it locally

Needs Node 22+ (24 recommended). PowerShell:

```powershell
cd C:\dev\Shoallhell; npm install
npm run dev        # server on :3031 + game on http://localhost:5174/games/shoallhell/
```

Other commands:

```powershell
npm run typecheck; npm test     # rules simulation (every scenario played by a bot) + server/accounts/co-op tests
npm run build                   # production build to dist/
npm start                       # the server alone; it also serves dist/ at /games/shoallhell/
```

Dev shortcut: `http://localhost:5174/games/shoallhell/?test=9c&classes=knight,lamplighter&level=3` jumps straight
into any scenario (nothing is saved). Co-op guest bot for testing: host a room, then
`$env:ROOM='123456'; npx vitest run tests/coop-bot.test.ts`.

Accounts and saves live in `data/` (git-ignored). "Play offline on this device" works with no server at all.

## How it deploys

Two parts, like Roleplay20:

1. **The game page** (static) on GitHub Pages through the `games` repo. Every push to `main` runs
   `.github/workflows/ready.yml`: type check, tests, build, then the built site goes to `site/` on the `ready`
   branch. Add `{ "folder": "shoallhell", "repo": "shoallhell", "publish": "site" }` to the games repo's
   `deploy/library.json`. The page talks to https://shoallhell.fly.dev unless the repository variable `SHOALLHELL_SERVER` says otherwise.
2. **The server** (accounts, saves, co-op relay) on Fly.io: `fly launch --no-deploy --copy-config`, then
   `fly volumes create shoallhell_data --size 1 --region ord`, then `fly deploy`. About $2–4 a month.

## Code map

```
src/game/      rules engine (rules.ts), map generator (procgen.ts), grid/pathing, modifier decks, campaign/saves,
               match controller (solo + co-op host/guest)
src/data/      classes, cards (one file per class), monsters (converted from Dungeon Joe), items, tasks, story
src/draw/      Dungeon Joe's vector art, copied as-is (enemies, bosses, Joe, weapons, props)
src/render/    the battle board, hero drawing, The Executor
src/ui/        sign-in, hall, recruit, character sheet, combat HUD, lobby, results, story cards
src/flash/     FlashGames mode (?flash=): the SDK, the modifiers, the run and its screen
server/        Express + Socket.IO: email/password accounts (scrypt), profile saves, co-op rooms, friends and presence
docs/          CARD_DESIGN.md (how cards are written)
```
