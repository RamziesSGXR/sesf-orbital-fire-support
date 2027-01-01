# Orbital Fury

A Super Destroyer targeting minigame for the **Super Earth Special Forces** community. You are the gunner in orbit, watching four Helldivers and their SEAF troops fight across the map below through a thermal view. The Helldivers move, fight and call their own stratagems. Your job is to cover them: scan with the UAV, drop orbital strikes, fire the ship gun and send in SEAF.

## ▶ [Play Orbital Fury](https://orbitalfury.com/)

It runs in your browser on a computer, phone or tablet. There is nothing to install. Turn the sound on. Your progress and best scores stay on your own device. The one thing the game sends out is the **SESF feed**: a short post to the SESF Discord when an operation starts and ends (see [Share your score](#share-your-score)). You can turn it off in **Settings**.

**Languages:** English, Français, Español and 简体中文 (Simplified Chinese). Pick one on the title screen or in **Settings**. Operation names, callsigns, ship names and the reports you post stay as they are, so posts read the same in the channel whoever wrote them.

> Unofficial fan project. Not affiliated with or endorsed by Arrowhead Game Studios or Sony Interactive Entertainment. It uses no assets, text or audio from Helldivers. The music is by [Scott Buckley](https://www.scottbuckley.com.au) (CC BY 4.0).

**Game design document:** [docs/DESIGN.md](docs/DESIGN.md) covers the concept, the gameplay and its systems, the story and content, the art, audio and interface, and how the game is built.

## Quick start

0. New here? Press **PLAY TUTORIAL** first, in the tutorial window on the title screen. It walks you through every control in one short, doomed mission (see [the tutorial](#tutorial-last-stand-on-mars)).
1. Open the link above. The title screen is the view from your Super Destroyer: the planet below, the tutorial in the big window, and the menu beside it with **CAMPAIGN**, **QUICK PLAY**, settings, credits, feedback and **SUPPORT** (0.37). **QUICK PLAY** opens **NEW OPERATION**: type a callsign if you want one on your score, set your **SQUAD NAMES** if you like, pick the **difficulty** the operation starts at (3 if you're new) and the enemy, read how an operation works, and press **START AT LEVEL**.
2. The **armory** opens. You start with a UAV scan, three orbital strikes and the ship gun. Buy something or just press **DEPLOY**. Most of it is locked at first: every mission you finish raises your rank and opens more (see [ranks](#how-a-session-works)).
3. Read the briefing while the mission loads, then press **CONTINUE**.
4. The Helldivers drop in and head for the objective. The ship gun is ready at once; your UAV scan and orbital strikes are still charging for the first twenty seconds or so. Aim, pick a weapon and call strikes on the enemy, not on your own squad.
5. Not sure what to do? Press **INFO** (or `I`) at any time for the mission's steps and what the enemy does.

## What's new

Recent changes, by version. The guide sections after this cover everything in full.

**Your difficulty stays where you set it (0.64).**
- **The level you pick is the level you play,** mission after mission. **RISING DIFFICULTY** on the NEW OPERATION screen brings the old climb back. It is off unless you turn it on.
- **You can pick levels up to 15** (it was 10). Levels 7 to 15 are easier than they were, each still harder than the one before. Past 15 it gets steep fast.
- **Starting high comes with credits:** 2,500 more for every level above 6, to spend before the first drop.
- **After each mission, the first offer is at your difficulty.** The other two are +1 and +2, for more pay. It used to be +1, +2 or +3, so there was no way to stay level.
- **The campaign stays at your level too.** An operation already under way goes on at the level you started it at.

**Music (0.64).** The game has a soundtrack: orchestral recordings by [Scott Buckley](https://www.scottbuckley.com.au).
- **It follows the mission.** A quiet track until a fight builds up, then the enemy's own, a bigger one for a super heavy or a mothership, and one each for a win and a loss.
- **Leveled on its own.** The music keeps a little under the effects whatever track or fight is on, and dips for a moment under a big blast. Blasts are held closer to the rest of the effects.
- **Settings > AUDIO** has the music's volume, and Dynamic, Ambient (a mission stays on its quiet track) or Off.
- **The game opens as fast as before.** Tracks download one at a time after your first click or tap, and none with the music off. Offline, the website plays the tracks you have already heard; the PC download has them all.

**Every enemy of Helldivers 2 (0.64).** Bugs, bots and squids now field the enemies you know from Helldivers 2, 84 in all, each drawn from above and each fighting its own way:
- **The regulars:** 14 bugs, 20 bots and 8 squids of the ordinary kinds, from Scavengers to Charger Behemoths, Troopers to War Striders and Voteless to Harvesters, plus the giants: Bile Titan, Dragonroach, Hive Lord, Factory Strider and Leviathan.
- **The special groupings:** the Predator, Spore Burst, Rupture, Caustic and Noxious strains, the Jet Brigade, Incineration Corps, Cyborg Legion and Botnet Squadron, the Vote Snatchers and the Appropriators. From level 3 a mission may be held by one of them. The briefing names it and says how to beat it. A grouping never shares a mission with another, takes the place of the regulars it replaces in Helldivers 2, and its units are never seen in an ordinary mission. The tutorial is the Appropriators'.
- **Gone or changed:** the bot Commander and its jamming ring had no counterpart and are gone. The others became the real thing: Swarmer to Scavenger, Bruiser to Warrior, Leaper to Hunter, Raider to Devastator, Rocketeer to Rocket Devastator, Tank to Annihilator Tank, Drone to Obtruder, the squid Warrior to Overseer, Bombardier to Crescent Overseer, Brood Titan to Bile Titan, Siege Walker to Factory Strider and Warp Colossus to Leviathan.

There are no more enemies on the field than before. They arrive a few at a time as the difficulty level goes up. **INFO** says who holds the ground and how to deal with them. (Under the hood: `js/data/roster.js`, `js/sim/roster.js`, `js/render/foes.js`; tests: `test/r64.mjs`, `test/foes.mjs`, `test/groupings.mjs`.)

**Troops by touch (0.63).** Players found calling in and handling troops on a touch screen nearly impossible: the controls had been a PC game's. With the **TROOPS** tab open on a touch screen it now works like a mouse:
- **Tap a trooper** to pick his whole squad (tap him again for just him; hold a finger on others to add them).
- **Tap anywhere else** to mark the spot. **CALL says what the squad will do there** (MOVE S1, ATTACK S1, GO IN S1, MAN S1, BUILD S1) and does it. A **double tap** does it straight away. With nothing picked CALL says PICK SQUAD; with a weapon armed it says CALL and the weapon's name.
- **PAUSE** is on the troops panel, where MOVE, PROTECT and ATTACK were (CALL does those now). Paused, orders queue up and go out together on GO ON.
- **Every building in sight can be tapped:** enemy bases, side objectives (radio and broadcast towers, jammers, spore towers, the old cannon), the objective and the extraction. Its card says what it is and how it stands, with a button to send the squad picked (or the nearest one).
- **Sent to a building, troops go in.** That holds for a right-click with a mouse too. Building cards say what their buttons do: GO IN, MAN, COME OUT.
- **Formations are gone.** A squad in a fight is pinned where it stands, so they made no difference; squads move loose, as they did by default.
- With a mouse nothing else changes: right-click orders, and the MOVE, PROTECT and ATTACK buttons are still there.

**iPhones (0.62.28).**
- **Held sideways,** the screen was squeezed by the notch's margin on both sides. The game now works out which side the notch is on and keeps only a rounded corner's room on the other, so the bottom panel gets that width back: every order's name fits (PROTECT, DISBAND, the weapons), and the threat meter no longer runs into the clock.
- DRAW, DISBAND, MERGE and FORM show their glyphs sideways too, as they do upright. A name that still does not fit its button (a small iPhone SE, a long French word) steps its type down until it does.
- The arrows to off-screen objectives stay out of the notch and step round the squad chips instead of hiding under them; their names flip side rather than run under a panel.
- **Sound starts on the first tap** (Safari only counts a finger lifting), and comes back after a call or switching apps. A pinch on a menu no longer zooms the page, and a long press no longer brings up iOS's copy menu.
- Added to the home screen, it opens full screen with no Safari bars.

**Simplified Chinese (0.62.27).**
- **简体中文** is a fourth language: pick it on the title screen or in **Settings**, or open the game with `?lang=zh`. Every line is translated: menus, the HUD, the armory, the briefings, the radio, the tutorial and the campaign.
- Names follow the official Chinese terms from Helldivers 2 (绝地潜兵, 超级驱逐舰, 战备, 飞鹰, 鹈鹕, the enemy names and the difficulty names). Operation names, callsigns and ship names stay as they are, as in every language.

**Play offline, and touch screens on a laptop (0.62.26).**
- **PLAY OFFLINE** on the title screen. On Windows it downloads an installer (Orbital-Fury-Setup.exe): no administrator needed, a Start menu and desktop shortcut that opens the game in its own window, and Uninstall in Settings > Apps. On a Mac or Linux it downloads Orbital-Fury-PC.zip: unzip it and open Orbital-Fury.html. Neither needs the internet.
- **The website plays offline too,** once it has been opened once: it keeps a copy of itself. On a phone, add it to your home screen (the button tells you how) and it opens like an app with no signal.
- **Touch-screen laptops** (a Surface with its keyboard on): the first finger on the screen switches to the tablet layout, with buttons big enough to tap; a mouse or trackpad click switches back. Tablet mode was already fine.
- Windows may warn that the installer is from an unknown publisher (it is not signed): More info, then Run anyway.

**A cleaner map; groups that stand still; squids that keep apart (0.62.25).**
- **No more dashed circles.** The rings round the launch site, bases, side objectives and your own buildings are gone. Dashed lines are now only your own marks: where a strike or pod will land, what you are placing, your squads' orders. Red warnings stay.
- **The launch site has no symbol beside it,** and a side objective has no outline.
- **Damage shows on the building, not on a bar.** Side objectives, bases, their turrets, cannons and shield nodes crack and scorch as they are hurt, smoke under about half health, and burn under a third. A destroyed side objective leaves a crater and rubble, not an X.
- **Units are drawn flat with a small shadow.** The dark copy under each body, meant as its side, read as a smeared second shadow.
- **No wavy ground round the squids.**
- **Groups no longer shake on the spot.** A group standing at a base or walking a patrol was being pushed off its places by the rule that keeps enemies apart, and walking back, every other step. The formation now sets the room inside a group. The bots' line and block keep fixed places and turn smoothly, as the squids' arrow does.
- **Patrols from one base walk their own lanes,** and two patrols meeting head on pass through each other instead of stopping in each other's places.
- **Squids closing on a target keep apart.** A school that left its arrow to surround a target had nothing keeping it apart, so it arrived as one knot. Six in ten were under 3 m from a neighbour; now fewer than one in ten. It also fans out as it comes in.
- Squids are harder for it: spread out, fewer of them are caught by one strike.

**How bodies move, and quieter dashed lines (0.62.24).**
- **Forward and back.** Everyone, friend and enemy, is a little quicker going the way they face (12%). One that has turned to fire and is still moving the other way is backing up, and slower: 68% of its pace straight backwards, 86% across its aim, in proportion in between. Advancing on what it fires at costs nothing.
- **Momentum.** Heavies, mediums, every bug and anything going faster than 6.5 m/s no longer turn on the spot. The way they move swings round toward the way they want to go, and the faster they are going the wider the turn: a tank at walking pace comes round in about a second and a half, a charger at a sprint overshoots by more than ten metres. While it is swinging round a body goes slower. From a standstill it sets off any way it likes, and shuffling slowly onto its place it turns freely. Light bots, light squids and troopers on foot turn as before.
- Not touched: leaps, flyers, the super heavies, anything thrown by a blast, and the push that keeps bodies apart.
- **Dashed lines.** Every dashed line on the map (the edge of the area, pickup rings, objective rings, reaches) is drawn at 40% of its strength. They come back to full while you are placing something, for a selected squad's orders, for your own aim and drawn lines, and red warning rings are never dimmed.
- Balance: with the test bot, missions take about as long as before; the Helldivers lose more lives against bugs and bots, because backing away while firing is slower and the enemy closes faster.

**Heavies keep their distance, and fewer circles (0.62.23).**
- **Less clumping at high levels.** A high-level group is mostly heavies, and they stood as close as lights do, so a pack read as one mass.
  - Heavies now keep 2.3 times the room a light keeps from each other (about 15 m for squids, 14 m for bots, 10 m for bugs), and mediums 1.3 times.
  - Every formation (the squids' arrow, the bots' line and block, the bugs' trail) stands wider the more heavies are in it.
  - A group starts spread over the room its members need, not on one small spawn disc.
  - Two squid groups on the same spot now push each other apart. They used to stay one heap.
- **Fewer circles on the map.**
  - Squid heavies' shields are drawn as one field: one wash and one outline round a whole pack, where each heavy used to have a disc, a rim, a second small dome and a ring of its own.
  - A heavy's own ring is faint, and not drawn while its shield is up.
  - The strike zone's outline is faint while your aim is inside it and lights up when your aim is outside it.
- The shields still work the same: a hit from outside a shield field lands on the shield first.

**Twitch chat plays along (0.62.22).**
- **For streamers.** Settings has a TWITCH button. Type your channel name, press CONNECT, and the game reads your chat. No login, no key, nothing to install, and the game never writes to chat. The channel is remembered for next time.
- **Chatters become troopers.** Everyone who chats goes into a pool, and the SEAF troopers in your next drops take their names (rank first: "SGT ALICE_W"). Nobody gets a second trooper while their first is alive. When one falls, the feed says so by name. Common chat bots are left out.
- **Chat votes.** A minute into a mission, and every two minutes after, a vote opens at the top of the screen for half a minute. Chat types !1, !2, !3 or !4 (one vote each, the last one counts): a SEAF squad (a free Pelican of four beside the squad), a supply pod (free and already full), an enemy patrol hunting the squad, or enemy reinforcements called on it. The most votes wins; a tie is drawn; no votes, nothing happens. A pause holds the vote.
- Both parts can be switched off on the Twitch screen. Nothing changes for anyone who has not connected a channel. Not available in the tutorial.
- Scores: help from chat is not marked on the score feed.
- **Android icon.** A second, full-bleed icon (img/icon-maskable-*.png, marked `maskable` in the manifest) fills Android's own icon shape, so it no longer sits small on a white disc. Remove the home-screen shortcut and add it again to see it.

**Past level 8 the enemy gets heavier, not only more numerous (0.62.21).**
- **From level 9 up, every level trades lights for mediums and heavies.** At level 8 about 83 of every 100 that come are light. At 10 it is 68, at 15 it is 32, and at level 20 there are none: only mediums (70) and heavies (30).
- **From 20 to 30 the mediums go the same way.** At 25 about two in three are heavy; at level 30 and beyond, everything is.
- **There are still more of them as the levels climb, but not a sea of lights.** A medium counts as several lights and a heavy as many, so level 20 has about 390 alive at most (it was about 680) and level 30 about 410 (it was 1,000).
- **Groups get smaller as they get heavier,** and past level 20 the enemy's bases start sending heavies out too.
- Levels 9 and 10 are harder than they were: in a small test the squad lasted a few minutes less.

**The final icon (0.62.20).**
- The icon chosen from four poster-style versions: upright drop pods in the poster's own layout (two small, two larger, all kept small so the cloud shows), flame layers under the cap, a puffy ring round the stem, on the concrete wall.

**The icon in the poster's style (0.62.19).**
- The icon is redrawn after the poster: the concrete wall and its rings, a layered cloud, and the four drop pods coming in at a slant with long flame trails. Nothing at the bottom covers the pods any more.

**A new icon (0.62.18).**
- The game's icon is now a mushroom cloud with four drop pods falling through it, after the Operation Swift Disassembly poster. Drawn new as a vector (img/favicon.svg), and used for the browser tab, the home-screen icon and the app icons.

**The squad waits for a light bridge when it's quicker (0.62.17).**
- **A light bridge on its way:** if crossing it gets the squad where it's going sooner, counting the wait for it to come down, the squad walks to its near end and waits there. It says so on the radio. If the way round is quicker, a ford across the shallows included, it carries on without waiting.
- **Fixed:** the squad's planner (0.62.15) didn't notice a bridge coming down or being lost. It kept planning on the old distances, sometimes for many minutes. It now measures again as soon as a bridge lands or goes.
- On the first Squid mission, for a spot just across a lake from the landing zone: with a bridge down in 30 s the squad gets there in 50 s instead of 73. With one down in 60 s it doesn't wait, because wading the shallows is quicker.

**A fairer evacuation, and held sites that follow the level (0.62.16).**
- **Fixed:** near the end of an evacuation, the shelter sent the last few civilians out one at a time, each alone across the site. Each one lost meant another sent out alone, eleven seconds later. Squads with 43 of 44 out held on for minutes while the enemy kept coming, until they ran out of lives. The shelter now keeps sending full groups until enough are out. Any spares board too.
- **Held sites follow the level:** the enemy's backup at the sites the squad has to hold (the nuke launch site, the evacuation, the oil pump and the defence gun) came at the level-10 pace at every level. It now scales with the level like everything else: easier below 10, the same at 10, and harder past it.
- **The evacuation's waves come a little further apart.** It was still the hardest site to hold.
- On bot test runs with upgrades bought, the evacuation was won 9 times in 9 at level 6, 6 in 9 at level 10 and 2 in 9 at level 13 (before: 6, 2 and 4 in 9). With no upgrades, level 10 was won 3 times in 9. The level-3 run that took 28 minutes and every life is now done in 6 minutes, with 19 lives left.

**The squad stops walking to the map's edge and back (0.62.15).**
- **Fixed:** on the first Squid mission, and on other maps with lakes or rivers, the squad could set out for a side objective that looked close but lay across the water. The way round went by the map's edge. Partway there it turned back for something else, then back again, and the clock ran out.
- **Distances on foot:** the squad now measures how far it really has to walk, round the water, to choose which side objectives are on its way and to time the way out. On that map a propaganda tower 570 m away in a straight line is a 2 km walk, so the squad no longer counts it as on the way to the objective.
- **One target at a time:** the squad keeps going for the side objective it chose. It switches only when another is less than half as far, or when the one it chose no longer makes sense (well out of the way, or no time left for it).
- On a test run of that mission at level 6, the squad gave up on a side objective partway five times on its way to the dome before this fix, and not at all after. It finished the dome 1.2 minutes sooner.

**A code check and clean-up (0.62.14).**
- **Fixed:** the build preview, its hover card and its info card checked your credits against the list price, not the price after 0.62.13's 10% per build. It could show a build as affordable and then refuse it.
- **Removed what nothing used:**
  - Code: the tutorial's old mid-fight rank prompt, the feed's start-of-operation post (gone since 0.50.1), the squids' ring school (an arrowhead since 0.62.4), and a dozen unused helpers.
  - Text: 30 lines in each language that nothing showed.
  - Settings: the SEAF spotter's (gone since 0.50), the tutorial's pre-0.26 wave sizes, and an unused link.
  - Styles: about 90 rules for screens and panels that no longer exist. Every element on every screen tested looks exactly as it did.
- **Notes put right:** comments that described things the game no longer does (spotters, a breathing squid school, squads 1 to 4). Two tests that had gone stale (a hard-coded version number, a description that lost its numbers in 0.62.12), and one that couldn't run at all (a comment had swallowed part of a line), work again.

**More cannons, more rounds; builds cost more as you add them (0.62.13).**
- **Artillery cannons:** each cannon has its own round and reloads on its own. Build three and weapon 9 fires three rounds back to back, each from the nearest loaded cannon. The weapon bar shows a counter of rounds loaded (like **2/3**). On the map, a loaded cannon has a gold shell under it, and an empty one has a bar filling as it reloads. A crew still reloads faster.
- **Build prices:** each build costs 10% more for every one of the same kind you already have standing or on its way. The build menu shows the price now and how many you have. Losing one brings the price back down. A captured cannon doesn't count, and free builds (wire, foxholes) stay free.
- **Free builds don't explode:** a foxhole or concertina wire has **REMOVE** instead of DEMOLISH. It comes off the map with no charges and no blast. Broken by the enemy, it doesn't go up either.

**Less told, more found out (0.62.12).**
- **Field manual:** from about 2,900 words to about 400. Each section says what a thing is for and leaves how it works to be found in play. No timings, multipliers or odds.
- **Mission INFO panel:** every entry is one to three short sentences, about half the words. The tables of hit multipliers, range bands, friendly-fire shares and armour penetration are gone; what is left are hints ("Every unit has a front and a back. The back is softer.").
- **New operation screen:** the six rules are one line each, and the climb in difficulty is no longer given as a formula.
- **Choosing the next mission, the SESF coin, the threat rank, post and build descriptions, weapon cards and armory blurbs:** shorter, without the numbers behind them. Prices, levels and each upgrade's stat line stay.
- Left as they were: the controls list, settings, save and retry warnings (they say what you would lose), the story and the radio.

**The Shield Dome can be broken, and a shorter tutorial (0.62.11).**
- **Shield Dome fixed.** The squad used to stand beside a node for minutes without hurting it (their rifles were always on the enemy) and was worn down inside a dome the ship could not reach. Now:
  - Troops on foot beside a node break it as they fight: four Helldivers take about 20 seconds, and SEAF sent in with them make it quicker.
  - Each node gone, the dome shrinks, so more of the ground under it is open to the ship.
  - Each node gone, the dome flickers for 14 seconds and stops nothing: the radio calls it, and that is the gunner's window to fire.
  - Enemy backup comes slower while the dome is up.
- **Tutorial updated.** Every step is now two to four short sentences (about half the words), and it matches the game as it is: the ship gun fires through its magazine and then reloads, turrets and towers come by Pelican one at a time, buildings are solid, fights and enemy packs are heard from where they are, and after each mission you choose what comes next.

**The field has its own sound (0.62.10).**
- **Sound from where things are.** With the music off, what you hear is what is on the field. Each source plays from its own place: louder near the middle of the view, left or right by where it is on screen, louder zoomed in and quieter zoomed out. Only the nearest eight play at once (five on a phone).
- **Packs of enemies** in sight each make their faction's noise: bugs skitter, chitter and screech; bots hum, clank and give orders in a flat machine voice; squids hum and whisper. Enemies you cannot see make no sound of their own.
- **Your own troops.** The Helldivers and every SEAF squad have boots when they march, kit, and a handset or talk when they stand.
- **Fights.** Wherever shots are being traded there is a crackle and thump of gunfire from that spot, busier with more firing, and heard from well outside the view. It dies away when the firing stops.
- **Buildings and aircraft.** Bug nests breathe, bot fabricators pound, squid ships hold a deep chord, SEAF posts and work sites run a generator, masts and jammers hiss with static and Morse, Pelicans have turbines that rise as they leave.
- **Little voices.** Every line a Helldiver or trooper says in a bubble now has a voice: not words, the sound of speech, from where they stand. Each Helldiver has their own pitch, and SEAF come over the handset with a click. The voice and the positional sound system come from FOB Super Commander.
- A pause silences the field. All of it runs on the Effects volume.

**Mission start on a phone without scrolling, pay that keeps pace at level 10 and beyond, ground with height (0.62.9).**
- **Starting a mission on a phone.** The new-operation screen and the briefing fit one screen in portrait, with about a quarter of the words. The briefing is five lines with an icon each (enemy, ground, objective, difficulty, lives), the tip and CONTINUE. "How an operation works", "The situation" and "The squad's stratagems" are a tap away behind a +. In the armory each card is its name and its buy button until you tap it open.
- **Pay at high levels.** A long operation at level 10 and up used to pay more every mission without limit (about 70,000 CR by mission 5 and 210,000 by mission 15, when the whole armory costs 222,600). Now a mission's kills pay in full up to 5,000 CR and 30% after that, the operation bonus grows to +60% and stops, and it no longer multiplies kills. Level pay runs from 75% at level 1 to 120% at level 10 and keeps rising above it. A level-10 operation now pays about 7,000 CR on its first mission, about 31,000 by mission 5 and levels off near 34,000, so the whole armory takes about nine missions. Scores are credits earned, so scores from long high-level operations will be lower than before.
- **Height you can see.** Units, buildings and props are drawn up to 10% bigger on high ground and 10% smaller on low ground. The ground is stepped: each rise has a shaded edge on its dark side and a lit edge on its sunny side.
- **Craters stay.** A blast of any size leaves a crater for the rest of the mission (the newest 220). Craters are lit like the ground: the wall on the sun's side is in shade, the far wall is lit, in the colours of the biome, and they dim at night. None in water.

**Buildings you walk round, one Pelican at a time, side missions redrawn, feedback from inside the game (0.62.8).**
- **Nothing walks on buildings.** Every building is now solid to what is drawn of it (bases, spawners, cannons, turrets, the enemy's targets, side missions, the oil pump, the launch silo, the crashed shuttle, the Helldivers' sentries), and a body keeps its own width off the wall. Enemies come out at a spawner's edge, not up through its roof, and a place in a formation that falls on a building is swapped for the spot at its edge.
- **Troops that stopped for no reason.** A squad ordered to move while its Pelican was still dropping troops kept the landing's "hold here" order and stopped; and a trooper whose place in the formation fell in a river waited at the near bank for good. Both fixed.
- **One Pelican at a time.** Five turret nests ordered at once used to bring five Pelicans down together. Now one cargo Pelican makes the trips: in, crate down, away, next. SEAF pickups work the same way, a load at a time.
- **The Helldivers' Pelican** is the same size as the SEAF's (it was more than twice as big).
- **Side missions cleaned up.** A map never has the same side mission twice, and none that repeats the mission's own objective: no SEAF to rescue beside a VIP or an evacuation, no howitzer beside a defence gun, no jammer under the shield dome. The bugs had four things named "spore": the jammer is now the **Shrieker Nest**, their broadcast tower the **Pheromone Spire**, their relay the **Brood Spire**. The bots' **Artillery Battery** is a **Mortar Pit**, and their mast a **Broadcast Tower**.
- **Side missions and targets redrawn.** Every relay, cache, battery, broadcast tower, jammer, the radio tower, the SEAF redoubt and the abandoned howitzer is a solid building with its own outline, standing up like the bases do. They were circles with lines in them.
- **Feedback from inside the game.** FEEDBACK opens a short form: type, press SEND, and it goes to the SESF Helldivers Discord with your callsign, the version, your device and (if the box is ticked) the debug report. One a minute, six a day from a device.
- **No music for now.** The score is switched off while the game's sound is rebuilt round what happens on the field.
- **The next-mission cards** say how much harder the mission is than your last one ("+2 HARDER THAN YOUR LAST MISSION") instead of a level number and name.
- Balance: bots and squids hit a little softer (they stand wider since 0.62.5, so more of them have a clear shot).

**A plain magazine for the ship gun (0.62.7).**
- **No more slow fire.** The gun fires at its normal rate through whatever is in the magazine. Empty, it stops and reloads, even with the trigger held.
- **No minimum to wait for.** Press again and it fires what has reloaded so far, however little. It used to stay locked until 45 rounds were back.

**The ship gun no longer fires in spurts (0.62.6).**
- **Held on empty, it keeps firing.** An empty gun used to lock until 45 rounds were back, so a held trigger gave two seconds of fire and five of nothing, over and over. Now it fires on steadily at a slower rate, straight off the loader. Let go and it reloads; press again and it fires at full rate on what it has.
- The aim marker says **MAGAZINE EMPTY. FIRING SLOW** while it does.

**Room to breathe, and a gun you can see (0.62.5).**
- **Enemies stand apart.** Every faction now keeps real room between bodies instead of only just not overlapping: bugs about 5 m (was 3.6), bots 6 m (was 5.2), squids 7.5 m on the hunt too (was 4.6). Bot lines and blocks are wider, and bugs still close in when they have someone to bite.
- **Grenades keep up.** The enemy stands about a quarter wider, so Helldiver and SEAF grenades reach a quarter further.
- **The ship gun shows in a big fight.** With a lot going on, the game stopped drawing new effects, and that included every round of your own gun: it hit, and you saw nothing. Your gun and your strikes are always drawn now.

**Squids swim as an arrowhead; the ship gun lets go on phones (0.62.4).**
- **Squid schools are an arrowhead now.** One at the point, two behind it, three behind those, about 8 m apart, the leaders in the middle. Everyone has a fixed place, so nobody chases a turning ring through its neighbours any more: that was the shaking and the clumping.
- **The school waits for itself.** Its point slows down when its members fall behind their places, so the arrow forms in a few seconds and holds. On a sharp turn it re-forms facing the new way; it does not wheel round.
- **Phones: a tap on your own troops puts the ship gun away.** The gun stays armed after it fires, and with it armed a tap only moved the reticle, so nothing could be selected and the next burst landed where you had tapped: on your own squad. Now a tap on a trooper, a post or a work site selects it. Tapping the gun's card again, or anything in the troop panel, puts the gun away too.

**The freeze, found — and a debug readout (0.62.3).**
- **The freeze is fixed.** With a squad selected, a right-click on an enemy sent the squad to "man" it like a building, and the game froze until another order replaced that one. A right-click on an enemy is an attack order again.
- **One broken part no longer stops the rest.** If one part of the game hits an error, the other parts carry on: no more Helldivers walking while every enemy stands still.
- **Debug info (F3, or Settings).** A small readout in the corner: version, frame rate, the mission, what is holding the game if anything, and the last error. It opens by itself if something goes wrong. **COPY REPORT** puts a report on the clipboard to paste to us; errors are kept even after a reload. Nothing personal is in it.

**The squids, redrawn — and they fight better (0.62.2).**
- **New squid art.** The warrior, the overseer, the bombardier and the fleshmob are armoured now, not blobs: flared shoulder plates, a narrow head with a lit visor, limbs folded back under the mantle, and a plasma weapon held across the body. The overseer carries a crest and an energy lance.
- **A proper harvester.** It walks on three heavy legs with knee plates and clawed feet, under a chamfered hull with a wide lens at the nose that whitens as its beam charges. Its shield shows as a dome of light.
- **No more plinking from safety.** An enemy shooting one of your buildings now walks into that building's own reach, so a turret nest it is chipping at can shoot back. It used to stand just outside and fire for free.
- **The squids spread out.** A school keeps its shape but no longer piles into one spot, so a single blast can't wipe it out, and every faction's bodies now ease apart instead of stacking. A group that loses sight of you goes back on patrol together instead of stringing out one by one.
- **No more frozen frame.** If a step of the game throws, the picture keeps drawing and the game carries on instead of locking up. Nothing can hold the game with no card on screen to let go of, and pressing Escape clears a card too.

**No more stutter on buildings (0.62.1).** Bases, points of interest, mission sites, posts and turrets no longer judder as the camera sways: they glide with the ground instead of stepping a pixel at a time. What moves on them (the oil pump's beam, pulsing lights, smoke, a turret turning or firing) now moves every frame instead of jumping every few seconds.

**Solid ground (0.62).**
- **Nobody walks through things any more.** Boulders, tree trunks, your turret nests, towers, SAM and artillery sites, and the enemy's buildings and turrets are solid. Helldivers, SEAF and the enemy go round them, sliding along the edge the way they slide along a shore.
- **Who is let in.** A trooper walks into the post it mans or was sent to man. Enemies come out of their own bases. Whatever starts inside something (a pod that lands on a rock) walks out. What flies, a Helldiver on a jump pack, and the bosses are not held; the heavies walk over trees and small boulders and round the rest.
- **Nobody gets stuck.** Anyone held up for a second and a half without getting anywhere is let through for three seconds. That is also how a bug reaches the wall it wants to claw.
- **Still walked on:** foxholes, wire, landing zones, bridges, bastion walls (troopers stand between them), and the mission's own buildings that people must enter (the shelter, the hangar, objectives).

**A clearer map (0.61.5).**
- **Fewer zones.** A Helldiver's pod coming down shows a small blinking beacon where it will land, not two rings (it is theirs, not yours). Your own SEAF drop shows one small ring. The dashed cyan rings round posts and sites you can man show only while a squad is selected (when you could send it there). While you are placing a building or a drop, the rings round objectives, sites and the evacuation area are hidden, so you can see the ghost and the ground.
- **Names only when you want them.** Labels over buildings, objectives, drops and squads are hidden until the thing is selected or your aim is within 20 m of it. What stays: your own strikes' countdowns, urgent warnings (a nuke coming in), the Helldiver groups' tags, and the arrows at the screen's edge.
- **Zoom in further.** The closest zoom is now 90 m across (it was 200 m), so you can watch a fight up close.
- **Footprints look like footprints.** They are their true size (they were drawn several times too big when zoomed out, which made smoky trails), a left and a right with a sole and a heel, much fainter, gone after 9 seconds, and not drawn at all at the widest zooms.

**Players' feedback: strike areas, gun tracers, a smoother game (0.61.4).**
- **Your own strikes show where they will land.** Every strike you call (the ship's orbitals and your Eagles) draws its area on the ground again: the ring or the corridor, and the Eagle's approach line. Nothing the Helldivers call does: theirs still show only their beacon. Settings > Show blast areas now only adds the rings for the enemy's rockets, mortar shells and grenades.
- **The ship's Gatling gun throws more tracers.** Each round is a longer, brighter streak down out of the sky, with two more tracers beside it striking the ground round the mark.
- **Smoother movement.** The mission runs 30 steps a second, and until now everything moved 30 times a second whatever your frame rate. Now troops, enemies, pelicans and dropships are drawn part-way between steps, so they move every frame: 60 times a second at 60, 144 at 144.
- **Frame rate.** Settings > Frame rate has a 144 choice, and AUTO on a computer is now as fast as your screen, up to 144 (it was capped at 60). Phones stay at 30 on AUTO.
- **Holding 60.** If the game drops under 50 frames a second for two seconds on a computer, it drops its extras one step at a time (first the units' true sides and the heat shimmer, then the whole 3D look) before it lowers the graphics. The units' sides also cost about half what they did.

**Towers (0.61.3).**
- **SEAF drops no longer snap onto a Propaganda Tower.** A drop called within 40 m of a tower lands where you call it (it used to jump to the tower itself). The tower still lets you call the drop there from anywhere on the map. Pickups by a tower work the same way.
- **The Propaganda Tower looks like one.** In the 3D look it stands up: a lattice mast narrowing to the top, four yellow loudspeaker horns, a Super Earth banner hanging from an arm, a red light on its tip, and broadcast rings going out while someone mans it.
- **The Lookout Tower stands on its stilts**, braced, with its platform and searchlight on top.
- **Shadows all fall the same way now.** The Lookout Tower's, the Propaganda Tower's, the Eagle's, the pelicans' and the dropships' shadows pointed their own ways; they now fall down and to the right like the trees' and everything else's.

**A slight 3D look (0.61.2).**
- **Units.** Helldivers, SEAF and every enemy now have sides: the body is drawn a little up from its feet with its own shape, dark, underneath it, and its shadow falls down and to the right, as long as the unit is tall. The light is the same as the land's and the trees' (from the upper left). With a big crowd on screen the sides are simpler, and at the widest zoom the crowd's dots are as before.
- **Buildings.** Enemy bases, turrets, cannons and nodes, your turret nests, towers, SAM and artillery sites, sentries, bastion walls and sandbags, work sites, crashes, caches and points of interest all stand up off the ground with walls and a cast shadow.
- **Your weapons.** A shell coming down throws a shadow that closes in on its mark. A blast's fireball climbs off the ground while its glow stays on it. Debris is thrown higher and has a shadow. Smoke climbs and shades the ground beside it.
- **Settings > 3D look:** AUTO, ON or OFF. AUTO is on, except on phones and LOW graphics, where the game stays flat as before (it is extra drawing).

**The squids' school (0.61.1).**
- **Wider schools.** A squid school used to swim in two tight rings, 5 and 10 m out, however many were in it, so one blast took the lot. Now a school is as wide as it is many: rings 6.5 m apart with about 6.5 m between neighbours, each ring turning the other way from the one inside it. Twenty lights reach about 20 m out, and a 12 m blast on the best spot takes about a third of them.
- **It breathes.** The whole school swells and closes a little every few seconds as it swims.
- **It startles, like fish.** Hit one of them, or kill one, and the school bursts outward to about 1.75 times its size at a faster pace, then closes up again over 4 seconds. It can't be startled again for 5 seconds after that, so your second strike wants to land as it closes back up.
- Two tests that failed now and then are fixed (they were the tests' fault, not the game's).

**Pay in credit by credit, the armory in a mission, a better heat haze (0.61).**
- **PAY IN is a "+".** A tap puts one credit toward an item. Hold it and it keeps paying, faster the longer you hold; let go to stop. The item's bar, its price and your credits follow as it goes, and the credit that covers the rest buys it.
- **The armory in a mission is a window.** ARMORY (the command panel's button, `Y`, or the pause menu) now pauses the mission and opens the armory as it looks before each mission: every tab, the full cards, UPGRADE and "+". What you buy works at once. What can only be bought between missions says so. BACK TO THE MISSION (or `Esc`) closes it; opened from the pause menu, it goes back there.
- **The squids' heat haze.** The wavy lines are gone. The picture under the haze now shimmers (a real distortion of what is there), with a soft violet warmth over it. The shimmer runs on HIGH graphics on a computer; on phones and LOW graphics it is the soft warmth alone.

**The sci-fi interface is the game's look (0.60).**
- The new interface is now the default everywhere, on desktop and phones: menus, armory, briefing, the mission screen and the tactical panels. Amber is what you spend or call, cyan is information and troops, red is the enemy.
- The last green pieces follow it too: the frame corners round the map, the minimap's rim and the big map's grid.
- `?ui=classic` on the address brings the old green look back (remembered in that browser); `?ui=scifi` returns.
- How to rebuild this style in another project: `docs/scifi-ui-style.md`.

**Sci-fi interface, beta (0.59.1).** An opt-in new look for the whole interface, on desktop and phones: amber and cyan on dark plates, thin lines, cut corners. Open the game with `?ui=scifi` on the address to turn it on (it stays on in that browser); `?ui=classic` turns it off. The default look is unchanged.

**Super heavies that are worth the name; a lighter ship gun; effects you can see (0.59).**
- **Super heavies only from difficulty level 8.** That applies to every way one turns up: at random, at five threat chevrons, as a citadel's guardian, or in the mothership's first drop. Reinforcement heavies still start at 10.
- **Much tougher, and all equal.** The Brood Titan, Siege Walker and Warp Colossus each take about 20,000 damage to kill, 3 times what the old full 600-round ship gun could do to one. The Colossus's shield counts toward that. The squid mothership has 80,000 in all, as much as four super heavies.
- **The ship gun starts light.** It has 200 rounds and light penetration: full damage to light enemies, a third to mediums, about a tenth to heavies. A new armory upgrade, **Penetrator Rounds**, takes it to medium and then heavy penetration. The other gun upgrades are unchanged; each Ammo Bay level still adds 150 rounds.
- **Ricochets and hits from the ship gun.** Its rounds now glance off armour they can't go through, doing a little durability damage and throwing a bright streak, as rifle rounds already did. Every round that strikes an enemy throws off that faction's burst: bug ichor, bot sparks or squid goo.
- **Effects sized for the screen.** Hit bursts, ricochet streaks and footprints were sized in metres, so at the normal zoom (especially on phones) they were a pixel or less. They now have a minimum size on screen; far enough out, a line of footprints reads as a trail. Bug scent, squid heat haze and bot smoke are stronger.
- **No more old-TV filter.** The scanlines and film grain over the map are gone, and the dark edges are much lighter. They were cutting through the small details on the ground.
- **Phones:** the PLACE bar's text no longer wraps one word a line.

**Enemies look like themselves again; the bots' flags (0.58.2).**
- **No more blobs.** Since 0.56 every ordinary enemy was drawn as a plain dot at the normal zoom. A speed-up meant only for when you're zoomed far out was kicking in all the time. Enemies have their full bodies again. The dots now only appear when a few hundred enemies are on screen at once.
- **Bot banners and flags only where the bots are.** They no longer stand at random across the map. Each base flies a pair of banners at the side facing your landing zone, with more flags around it. The cannon or dome they guard and their side structures get a few too.
- **They fall with what they belong to.** Destroy a base and its banners and flags lie on the ground.
- Enemy shadows are a flat one under the feet, not a disc behind them.

**Phone fixes (0.58.1).**
- **Tapping an enemy no longer takes over the troop panel.** Since 0.58 a tap on an enemy shows its armour and health. It was also selecting the enemy, so the troop panel treated it as a work site and your troops, SEAF DROP and orders vanished from it. Now a tapped enemy only gets its popup; your selection and the panel stay as they were.
- **The TROOPS tab is on phones.** TROOPS, BUILD and ARMORY are all in the panel's side column now, as icons, so you can always get back to your troops and the SEAF call.
- **Small landscape phones:** the threat meter takes its short form, so it no longer runs under the mission clock.

**Friendly fire, armour and a living battlefield (0.58).**
- **Every blast hurts everyone in it.** Grenades, rockets, mortars, acid and your own strikes all hurt whoever is in the blast. Each weapon's damage against light, medium and heavy armour applies to every side (Helldivers count as medium armour, SEAF as light). A hit on one's own side does half damage, except a rocket or blast right into a unit's back, which does the full hit.
- **Time to react.** Allies take half a second to see a blast coming, then run from it. Grenades land and go off 2 seconds after they're thrown, so you can see them lying there.
- **Ricochets.** A round that hits armour heavier than it can go through may glance off (you see it skip away), but it still does a little damage. Every hit does at least a little.
- **Penetration shown.** The armory and every weapon card show what each weapon gets through. Click an enemy to see its armour, health and shield.
- **You see the blast, not the plan.** Where a strike, grenade or shell will land is no longer drawn; your troops still know. Settings › Show blast areas turns the rings back on. Big blasts leave craters that fade, and hits throw off ichor from bugs, sparks from bots and glowing goo from squids.
- **The ground.** Every planet now has its own rocks, trees and grass: meadows and woods, jungle, snow pines, desert cactus and stone, red spires on Mars, boulders on the Moon, rubble in the city. Big rocks are cover (troopers with no walls near get behind one), and a big blast breaks them up. Grass parts where something walks, and water ripples round anyone wading. Trees, rocks, poles and walls cast shadows from one light.
- **Footprints and the enemy's mark.** Everyone leaves fading tracks: boots, claw marks, bot feet, tank treads, the fleshmob's drag, giant prints for the super heavies. The enemy also marks the ground it holds: the bots fly red banners and flags and leave black smoke, the squids leave ruins and pillars and a heat haze, and the bugs leave glowing mushroom patches, ruins and an orange scent.

**The big fight, and friendly fire (0.57).**
- **Up to 1,000 enemies.** Past level 10 the crowd keeps climbing: about 400 alive at once by level 15, about 700 by level 20, and 1,000 from level 25. The game now runs a fight of 1,000 enemies against 300 allied units: in very big fights the who-sees-what pass runs every other tick, and picking a target tests the line of fire to only the few nearest enemies.
- **Friendly fire, both sides.** Troops hold fire when a friendly is in the line of fire, and only rarely take the shot anyway (it hurts more when they do). A missed shot flies on, and a friendly who has stepped into its path takes it. The enemy now plays by the same rules: it holds fire for its own, its stray shots and the ones it takes anyway hit its own, and its splash, rockets and mortars hurt its own too (a kill that way pays credits but no score).
- **Your fire is harder on allies.** Your strikes and the ship gun do 35% more to allies, and allies run out of a strike more slowly, so watch where you drop them.

**Lighter, and more of them (0.56).**
- **Faster drawing.** Units and effects off screen are no longer drawn, and zoomed out each ordinary enemy is a dot instead of its full body. With 600 enemies on screen, a zoomed-out frame takes about 7 ms to draw, down from about 93 ms.
- **SAM sites carry 24 missiles.** Their loaded tubes and a bar underneath show what is left. An empty site says EMPTY and stops firing; build another to keep the sky covered.
- **More dropships at higher levels.** From level 6 each reinforcement call sends extra craft (one more every four levels, up to four more), and more of them can be in the air at once. The ceiling on enemies alive at once now goes up to 600.
- **The mothership brings a super heavy.** Its first wave comes 5 seconds after it is in place (it was 8), and it brings a Warp Colossus down with the troops, unless another super heavy is already on the field.

**Super heavy arrivals (0.55.1).**
- **Each super heavy has its own entrance.** The Brood Titan's ground swells and cracks, then it bursts out of a crater in a spray of earth. The Siege Walker is dropped from orbit: a red target ring tightens and its shadow grows as it falls trailing fire, then it slams down in a shockwave and rises out of the dust. The Warp Colossus warps in: a column of light and rings of glyphs close in while it builds up out of light, then a flash.
- The screen shakes on the impact, with a sound to match. While it arrives (about 3 seconds) it can't move, fight or be hurt.

**Super heavies, reinforced (0.55).**
- **New art.** All three super heavies are redrawn. The Warp Colossus is now a great C, a claw that opens wider as it charges. Squids no longer have tails.
- **New weapons.** The Brood Titan sprays acid over an area, and the blobs leave burning pools. The Siege Walker carries two turrets on its back. The Warp Colossus's beam comes down short of its target and walks across the ground after the squad, like the orbital laser: keep moving to get out of it.
- **Seen and reached.** A super heavy (or a mothership) on the field is always visible and can always be targeted. Every super heavy fights from the edge of the squad's natural sight (125 m), stops there, and backs off when the squad gets close. None walk on top of the squad any more.
- **They come by reinforcement.** From level 11 up, a bot dropship can bring a super heavy and one can dig out of a bug hole, more often the higher the level. Shooting down a lot of bot dropships also raises the chance, and a super heavy aboard a dropship that is shot down walks out of the wreck. At most three a mission, never two at once, and none once the pelican is on its way.
- **Hype music.** Whenever a super heavy or a mothership is on screen, the boss theme plays at full intensity.
- **Bases by faction.** Bug bases have 3 to 8 holes to close. Squid spawners carry light shields that come back when left alone. Bot bases have one or two turrets that fire on anyone in reach and can be destroyed.
- **Mothership fixes.** It never hangs over or crashes onto the extraction pad, an objective or the landing zone. Its wreck lies on the ground, under everything. After the third set is shot down no more come that mission, and every mission starts fresh.

**The squid mothership (0.54.1).**
- **SAM farming gets an answer.** Once SAM sites have shot down about four warp ships in a squid mission, a MOTHERSHIP (the campaign's jellyfish) comes in and hangs over the map, sending out two groups of troops every 24 seconds for as long as it lives. It has a huge shield and health pool and heals, and a SAM hit does only a fifth of its damage: it takes about 20 sites firing all the time to bring it down. The ship gun and the orbital strikes hit it at full strength.
- **It falls, and stays.** A mothership that is shot down sinks over seven seconds, burning, and crashes with a blast that clears what is under it. The wreck stays on the map. 70 seconds later the next set comes: two, then three.
- Squids only; the tutorial has none.

**New enemies, and groups that move in formation (0.54).**
- **Bug LEAPER.** A light bug that clears the last 12 to 38 metres to its prey in one jump (about 60 m/s, over in half a second or less), then bites. Nothing can hurt it in the air; it jumps again every few seconds. About one light bug in five.
- **Bot ROCKETEER.** A medium that stands still and fires a barrage of six light rockets, aimed at the thickest bunch of your troops. Each rocket is a small blast (4 m), so a pile of allies all gets hurt. Rings on the ground show where they will land, so spread out and move. Out of the medium draws, about three in ten.
- **Squid BOMBARDIER.** A medium with a mortar. It stands back and lobs a shell every few seconds at the middle of the biggest pile of allies near its target: a wide blast (6 m) that comes down after about a second and a half, with a ring on the ground showing where. About two in ten of the mediums. (It replaces the buffing warlord that was in the first 0.54 build.)
- **Formations.** Bots march in one long line across the way they face, or in a square, with the mediums at the back. Bugs go like ants: a trail where each follows the one ahead and the bigger ones lead, or a loose swarm as before. Squids move as a school: the lights circle the leaders in the middle, and in a fight the leaders stand with the ring rather than in front of it.
- **Squids on two legs.** The drone and the warrior are redrawn walking on two legs.
- **Names hidden (Settings > Show names).** The names of buildings and enemies no longer show on the map unless Show names is on, or the thing is selected or under your aim. HIDE UI (F2) now hides every map label and the arrows to off-screen objectives too.
- **Turret nests and cannons.** The heavy turret nest no longer fires at half rate without a crew (full rate on its own, a little faster crewed), and nests and the artillery cannon see 32 m round themselves. The cannon's messages no longer tell you to man it: it never needed a crew.
- **Hide UI** now also hides health bars, outlines and rings on units, bases and enemies.
- The new enemies are rolled on a stream of their own, so maps and the special mediums are the same as before. Numbers are in `CONFIG.variants` and `CONFIG.formations`. A new test, `test/r54.mjs`, covers them.

**Save codes and ship names (0.53.12).**
- **Save codes.** SAVE GAME now shows your operation as a code under the slots. Copy it and keep it anywhere (a note, a message to yourself). To carry on, on this browser or another, paste it into the box in LOAD GAME and tap LOAD CODE: the operation carries on from the armory, credits, armory and rank and all, and takes a free save slot before it drops. Each filled slot in LOAD GAME also has a CODE button that puts that slot's code in the box, ready to copy. A code that's cut short or mistyped is turned away (it carries a short check), and so is one from before the 0.53 save reset. Loading a code over an operation under way asks for a second tap first, as LOAD does. During a mission the code holds the operation as it was at the start of that mission, like a save.
- **Ship names in the reports.** The debrief now names each group's Super Destroyer, and how many of its Helldivers were lost. The after action report you copy has a Super Destroyers line, and the operation's final report lists the ships that flew in it (the ones you named first, since they fly every mission).

**Difficulty (0.53.11).**
- **Idle troops fade.** A SEAF squad that has had no new order for about 100 seconds fights worse, down to half damage over the next two minutes, and a notice says so. Any order (move, hold, clear, build) restores it. Snowballing SEAF still works, but only while you direct it.
- **More enemies, for longer.** Past level 10 the crowd grows twice as fast per level, and the ceiling on enemies alive at once rises with the level (up to 340, it was a fixed 230).

**Fixes from the players (0.53.10).**
- **Propaganda Tower text.** Its armory card said "Troopers inside widen it" right after the line about vision, so it read as if troopers widen its vision (it has none since 0.47). It now says what they widen: the area where allies get the UAV's boost, up to a UAV scan's reach.

**Fixes from the players (0.53.9).**
- **The armory on phones.** With the coin, loadout and rank above it, the list of upgrades was squeezed to a strip one line high, with no way to scroll it, so nothing could be bought. On phones (and any short window) the whole armory page now scrolls, the list at its full length, and DEPLOY, MENU and BACK stay pinned to the bottom of the screen. Buying something keeps the page where it was, and picking a tab from far down brings the tabs back into view.
- **Paused means paused.** Rounds in flight, explosions, tracers and thrown bodies now run on the mission's clock: they stop when the game is paused and slow down at half speed. A Helldiver's mortar round used to fly on through a pause and vanish, then go off later.
- **One message per oil load.** An oil load leaving was said twice at once, on the radio and in a notice. Now just the radio says it, and the objective panel counts the loads.

**Difficulty re-spaced, and the bugs tuned (0.53.8).**
- **Level 3 is easy, 6 is hard, 9 is very hard.** Before, level 3 was nearly as far into the war as level 10 (38 of 42 war minutes), so the low levels weren't really easier. The steps now run evenly up to 9. The full table and test numbers are under Difficulty below.
- **Bugs were the hardest enemy at every level by far.** Most Helldiver deaths were to chargers, which ran faster than a Helldiver and killed in two blows. Bugs now hit lighter all round, the charger is slower and weaker, and their packs are smaller (9, was 14). At level 6 the bot now wins 11 of 12 bug missions; it won 3 of 6 before.
- **Bots and squids hit harder** (×1.45, was ×0.8 and ×0.75; overseers' rifles and the harvester's beam a little more), so they're as hard as bugs at the same level. At level 6, bot missions used to cost 3 lives; now about 15.
- **The tutorial plays as before:** it keeps its own tuning.

**Extraction under fire, and the squad going for the full clear (0.53.7).**
- **The extraction answers the alert.** The waves at an extraction are now sized with the alert: every chevron makes them bigger and more frequent, and from MOBILIZED up they come from one more side. They are never sized below where the mission started. Before, a player at an ALL-OUT extraction saw hardly an enemy: the waves followed the field's pressure, which every destroyed base had cut, and took no notice of the alert.
- **A full map no longer blocks them.** When the map is at its enemy cap, the farthest patrols wandering out of everyone's sight are taken off to make room for the extraction's waves. Before, a map full of patrols far away could mean nothing came at all.
- In bot tests at difficulty 7 (sharp bot, bots and squids), about twice as many enemies are near the pad while the pelican is coming, and most squads still get out.
- **The squad goes for the full clear.** Four missions in five, once the objective is done (and with more than three lives), the squad is set on a full clear: every base and side objective left, nearest first, even if the mission clock runs out. A mission that times out after its objective still counts; only the extraction's pay is lost. Near the end they may still ask you, once, for a couple of minutes to get out too; say no and they finish the clear on the clock they have. The fifth mission they play it safe and only take what still fits before extraction. Down to three lives, they break off and head home, as before.
- **Ready at the ramp.** For the last 15 seconds before the pelican lands, every Helldiver closes on the pad, fighting on the move. A squad wiped after the pelican is called comes back down by the pad, not 110–170 m away. And the pelican holds up to 25 seconds longer while nobody is aboard yet but Helldivers are on their way or about to drop back in.

**Work sites, and dropping your own troops in the tutorial (0.53.6).**
- **Work sites are left alone until you use them.** The refinery, salvage yard or dark-fluid lab is out of the enemy's mind until SEAF first go in and work it: no probes, no fire, no damage. The moment they do, the radio says the enemy will come for it now and to leave troopers outside to defend it. From then on probes come as before, and the radio says when one is on its way. Its notice on the map, and its panel, say so.
- **A fallen site is left be.** Once it's down the enemy stops shooting it and sends no more probes, so SEAF can patch it up. Before, they kept pouring fire into the ruin.
- **The tutorial starts with nobody on the ground.** The first lesson after the radio has you drop your first squad by Pelican, by the shelter, and it's done once they land, since your strike zone is round your people on the ground. A later lesson drops the second by the hangar and spells out the limits, with your own numbers: how many troopers a Pelican brings, the most on the ground at once, how long the Pelican takes to come round, where a drop can land, and that every trooper lost is replaced from your credits when a mission ends. If you skip the lessons, both squads are at their posts when the shelter opens.
- **No work site in the tutorial.** The lab there was a mistake: it was placed before the tutorial set itself up.
- **The first drop of any mission.** Before the Helldivers are down, with nobody on the ground, SEAF DROP is ready (it used to say NO ALLIES) and the landing zone's ring shows where a drop can go. Outside it, the ghost and the refusal say "NOBODY IS DOWN YET: DROP BY THE LANDING ZONE".

**The jellyfish mothership, and players' reports (0.53.5).**
- **A new mothership.** The Illuminate mothership over the defence gun is now a jellyfish, from the project lead's sketch: a broad ribbed cap with a pale blue rim, a collar with a row of lights, and a bundle of long tendrils. In the mission it's a 3D model tipped 45° toward the camera, turning slowly, with its shadow across the city. It fades back while anyone is under it, so the fight there shows. The gun's shots hit the ends of its tendrils, every hit cracks the cap, and it burns and falls when the last shot lands. The Mars outro's fleet is drawn the same ship side-on.
- **Asking for more time.** After the objective the squad clears the map task by task while the next one still fits. Only near the end (the last 5 minutes), and only once a mission, do they ask for up to 2 more minutes to finish the next one. Say no and they head for extraction. Before, they asked straight away, even with 20 minutes left, and a no sent them home with the map half done.
- **Health bars under names.** A heavy's (and a special's) health and shield bars are drawn right under its name, so they no longer slip behind it when zoomed out. The map's labels, bars and name tags now follow Settings > UI size.
- **The pelican.** Its left engine and left tail no longer show holes, and the extraction pelican is drawn over the barricades round the pad.
- **Credits:** Zovc is listed as "Blitz Diver · GhostDivers".
- **A note on the title screen.** Under the menu, in all three languages and on phones too: the game is in active development and an update may reset saves, and saves are kept in this browser only, so a different browser, a private window, or clearing browser data or cache starts a fresh save.

**Players' reports (0.53.4).**
- **Work sites say what they give.** The label over the refinery, yard or lab, its panels and its notices now spell out the lift and how big it is with the crew inside: orbitals up to 30% faster (refinery), builds up to 35% cheaper (yard), a UAV up to 35% wider and faster (lab). Each worker also pays 4 CR every 10 s. The tactical panel no longer calls the site a "defence position".
- **The citadel.** Nobody shoots the keep while it only falls to a Hellbomb, and the Helldivers shoot the base they came for before whatever is nearest. In a stalemate at a base that keeps feeding troops in, a Helldiver with no enemy right on him shoots the structure. The squad alone now takes every outer base down (before, it could stand by the keep for good with one base left).
- **The pause.** R turns the Defilade Bastion's layout in the pause too. A build picked in the pause stays picked on RESUME (and the other way round). A box dragged round SEAF picks them in the pause. On a phone, a finger held still on open ground and then dragged draws that box (phones had no box at all). The soft pause draws at the full frame rate, so panning and the animations on the ground are smooth; only the pause menu still draws slowly.
- **Planned calls keep your weapon.** A stratagem planned in the pause no longer puts down the weapon picked after it when the game runs again (only the ship gun was spared before).
- **LOOK in the pause.** LOOK on a super heavy's warning (or a supply pod's, or J) takes the camera there in the pause too.
- **The Helldiver rows.** Hover the line for what it says: health (or GUN while one carries a support weapon), stims, grenades and Ultimatum rounds left. The field manual explains it too.

**Eagles and bridges (0.53.2).**
- **Each Eagle has its own runs.** Every Eagle stratagem in the loadout has the Hangar's runs of its own (2 to start, more with Hangar levels), so a 500 kg called twice no longer grounds the rocket pods. The Eagle flies back to rearm only once every Eagle is out of runs.
- **Early rearm.** Press **0** (after the weapon keys 1–9; rebindable in CHANGE KEYS), or tap the button of an empty Eagle, to call the Eagle back to rearm now. It takes the usual rearm time, no Eagle can be called while it is away, and every Eagle comes back full.
- **Helldivers cross light bridges.** A Helldiver whose place in the squad lay off the side of a deck no longer stands at its edge for good: his place is pulled in onto the deck, and a mover who can't walk round a corner of the route plans again cell by cell.

**Fixes from the players (0.53.1).**
- **Right-click the work site to send a squad.** With a squad selected, a right-click on the refinery, yard or lab sends them to it, and **GO INSIDE** comes up over it. Before, the right-click did nothing (an error).
- **Picking a squad lets go of the building.** With a post or the work site selected, picking a squad (its button, its key, or Shift+click) now shows that squad in the panel. To send a squad in through a building's door, pick the squad first, then the building.
- **A shorter tutorial blurb** on the title screen.

**Operation Sweet Liberty (0.53).**
- **A new campaign, ten chapters.** The Illuminate are closing in on Super Earth, and the one answer is a planetary defence gun on the outskirts of the capital. Three arcs of three missions, each on one world, then the finale:
  - **The dunes (bugs):** take the E-710 fuel the gun needs (oil, a VIP, a hive citadel).
  - **The ice (bots):** strip the Automatons for scrap parts (the cannon, an evacuation, a nuke).
  - **The jungle (squids):** break the vanguard on the road to the capital (the dome, a VIP at night, a citadel).
  - **The capital:** hold the gun while it brings down the mothership.
- **The defence gun** (the finale, and an operation squids can offer on their own ground, half the time in a city). It is shut down under its armour until your squad reaches it. Then it sets up, charges on its own and fires five shots at the mothership overhead, each one paid. The enemy comes at it harder with every shot, and drops land in the streets just out of sight. SEAF at the gun patch it up. If the gun falls, the mission is lost. It has its own music, **LAST LIGHT**, from setup until the mothership comes down.
- **A new ground: the city.** Blocks of buildings that nobody walks through, with streets between them and open plazas in the middle.
- **The tutorial can be won.** Get 70 people off Mars and it is **MISSION COMPLETE** (no extraction: the Helldivers stay). Then pick **FIGHT ON** to the end, **TO THE CAMPAIGN** (straight into chapter 1), or **MAIN MENU**.
- **A fresh start.** The first time you open 0.53, your old runs, save slots, campaign progress and history are cleared, once, and the title screen says so. Settings, names, keys, your callsign and SESF coins are kept.

**Work sites (0.52).**
- **Every mission has a work site**, dressed for the enemy: an **E-710 Refinery** (bugs), a **Salvage Yard** (bots) or a **Dark-Fluid Lab** (squids). It's away from the landing zone, the bases and the objectives, and marked on the map and minimap.
- **Send SEAF in to work it.** Click it, then use its door (SEND IN) like any building. Up to 6 troopers work inside; the rest of the squad guards it outside. You can see the work: forklifts run crates across the yard.
- **While anyone works it:**
  - it pays credits as it goes (4 CR per worker every 10 s, at the mission's pay rate)
  - it lifts your tools, more the fuller it is. At a full crew, the refinery's fuel recharges orbitals 30% faster, the yard's scrap makes builds and bridges 35% cheaper, and the lab widens the UAV's scan by 35% and recharges it that much faster.
- **The enemy probes it.** Small groups come rarely at first, then more often and bigger as the mission runs and the alert climbs. Shot down, the site **falls** and the workers come out. SEAF at it patch it up, and at half health it can be worked again. Credits it already paid stay paid.
- **Bases are harder to wipe in one shot.** A precision strike now kills one spawner, never the whole base. A base's spawners stand at least 26 m apart, and bases vary in size (16–28 m across the middle); the biggest is about the footprint of a 380 mm barrage. A bigger base has more spawners (2 to 4).
- The debrief lists what the work site earned.

**Choosing missions (0.51).**
- **MISSION COMPLETE.** After a mission that counts, you pick a **commendation** from three cards. It lasts the rest of the operation, and picking the same one again stacks it. There's one kind per armory tab, and you can hold at most 10 per operation:
  - Orbital Efficiency: orbitals, utilities and minefields recharge 6% faster
  - Hangar Crews: Eagles rearm and pelicans turn round 8% faster
  - Gun Overcharge: the ship gun deals 8% more damage and regenerates ammo 8% faster
  - Veteran Troops: SEAF get 6% more health and damage
  - Engineering Corps: builds cost 8% less
- **Then pick the next mission** from three offers. Each shows its enemy, ground, objective, level and pay. Each offer adds +1, +2 or +3 levels on top of the operation's climb, for that mission only. A bigger bump pays more: every credit is worth the higher level's rate plus 15% for each bump level. In the campaign, the mission is set by the story, so you only pick the bump.
- **Your score is the credits you earn** over the whole operation, including rank bonuses. The debrief shows the mission's credits as its score and states the difficulty's pay rate.
- A reload in the middle of these picks shows the same choices again.
**0.50.1.**
- **Change your keys.** Settings → CHANGE KEYS, or HELP → CHANGE KEYS on the COMPUTER tab, lists every desktop action with its key: camera, weapons 1–9, SEAF orders, panels and callouts, and time. Pick one and press its new key. If another action had that key, the two swap, so no key ever does two things. RESET TO DEFAULTS puts them all back. The buttons in a mission show your keys. ESC and the Shift, Alt and Ctrl combinations stay fixed: Shift+1–9 picks squads, Alt+1–9 joins them, and Ctrl+A selects all.
- **The SESF feed posts once per operation, when it ends**, not at the first drop. The post lists the squad names you typed in (SQUAD NAMES). The final screen says the result went to the SESF Discord when that setting is on.
- **COPY SCORE** replaces the report text box on the debrief, tutorial and final screens. Paste it anywhere.

**Armory & SEAF (0.50).**
- **All five orbital slots are open from the start.** Slots are no longer bought. A save that had bought the 4th or 5th slot gets those credits back.
- **Pay toward anything.** An item you can't afford yet has **PAY IN**: each press puts a quarter of its price (or what you have) on it. What's paid stays on the item, shown as a bar, and its price drops to what's left. It can't be taken back out.
- **The SESF coin is now credits.** Ending an operation yourself pays a coin worth 300 CR plus 150 CR for every mission that counted (at most 4,500, before the armory's price scaling). In a later armory, SPEND A COIN pays that much toward any item but Classified; whatever is over the price goes toward its next level. Coins from before 0.50 are worth 750 CR.
- **The SEAF Barracks costs a little more** (about 8% more at first, 18% by level 6).
- **Troop mixes.** The SEAF tab starts with the TROOP MIX, picked between missions: STANDARD (as before), ASSAULT (riflemen only, 2 more grenades each), ANTI-ARMOUR (a Specialist in every drop and a chance of a second) and MEDICAL (the same for Medics). The number of troopers doesn't change. **Specialists** and **Field Medics** now open ANTI-ARMOUR and MEDICAL, and each level raises the chance of the second one; they no longer make every drop more likely to bring one.
- **Leader Command** replaces Leader Radios: no more Eagle fire missions. SEAF within 22 m of their Squad Leader (the bot Commander's ring) fire 12% faster and 8% more accurately, plus 6% and 4% for each level after the first. The ring shows faintly round the leader.

**Base overhaul (0.49).**
- **Bases are clusters.** Each base is two or three small spawners inside its circle, each with its own health. One precision strike takes one out, and the base falls with its last spawner. A citadel's outer bases are clusters too; its keep still needs a Hellbomb.
- **Scouting.** A base's place is always on the map, but its layout (how many spawners, and where) stays under smoke, marked UNSCOUTED, until an ally sees it. Powering a **radio tower** side objective reveals every base's layout.
- **One at a time.** A base's garrison and the groups it sends come out of its spawners one trooper at a time, not in a chunk.
- **Heavies come by call-in.** Bases no longer send heavies; they arrive with reinforcements. A base can already have one heavy in its garrison when it's first found, more likely the higher the difficulty.
- The Helldivers aim their strikes at a base's nearest spawner, and rifle fire hits the spawner nearest the shooter.
**0.48.1.** The SESF Discord feed posts each operation's start once and its end once, whatever happens to its saves. Loading a save, an autosave, a retry or a reload no longer posts again. Switching away from the game no longer posts an end either; only closing the page on a failed mission's debrief does. Runs from before 0.43 no longer post a start when loaded.

**Difficulty (0.48).**
- **The alert level.** Every mission has an enemy threat rank, shown on the resource bar (beside SEAF) as up to five rank chevrons and a name: CALM, STIRRING, HUNTING, MOBILIZED, ALL-OUT, EXTERMINATION (0.49; it was stars at first).
  - Attacking a base makes it jump: the base calls for help. Destroying the base calms that, but every base destroyed, every main objective done, the extraction call and every bit of time bought from the Helldivers leaves it a notch higher for the rest of the mission. Each calm is hotter than the last.
  - A base fight's part fades once the squad has been out of contact for a while. Nothing the gunner does raises or lowers it, and side objectives don't touch it.
  - Every rank brings the off-map patrols sooner and more flares through. At HUNTING (2) those patrols come hunting the squad, at MOBILIZED (3) the enemy drops troops on the squad every so often, at ALL-OUT (4) each patrol brings a heavy, and at EXTERMINATION (5) the super heavy comes (once).
  - The music follows it: each rank brings in more of the score, and a rank going up is audible.
- **The operation curve steepens.** Up to mission 10 the climb is as before. After that each mission adds a little more than the last, so a strong player's operation ends: from level 3, missions 10 to 16 run 10 10 11 13 14 16 17.
- **No cliff past level 10.** War minutes now grow 1.5 a level past 10 (it was 10, a jump from 42 to 52).
- **Time from the Helldivers.** They ask for 2 minutes at a time (it was up to 10), at most twice a mission, at 60 CR a minute (rising the longer the mission runs). Each yes raises the alert a notch.

**0.47.1.** Helldivers' 20–40 m throw is measured from the Helldiver who throws. Every other ally only needs the strike's own safety gap (at least 9 m, as before). The 20 m minimum from every ally had left almost nowhere to strike near a crowded site, and evacuations were losing most of their civilians.

**Fixes 2 (0.47).**
- **The vision ladder.** An ally sees farthest, shoots less far than he sees, and throws a stratagem beacon less far than he shoots. Your strike zone never reaches past what you can see (it used to reach about 40 m past it), and a strike range upgrade widens your view with it.
- **Helldivers throw 20–40 m.** Strikes, barrages and zones land 20–40 m from the Helldiver who calls them, and at least 20 m from every ally. Support weapons (recoilless, autocannon, flamethrower, railgun, MG-43, Spear, EAT) aren't thrown: their pod lands beside him and each fires at its own range.
- **Lookout and Propaganda towers do different jobs.** The **Lookout Tower** owns vision: turn it as you place it, and it sees at least twice as far as an ally inside a 180° cone the way it faces, with that ground open to strikes. The **Propaganda Tower** gives no vision. While it stands, every ally near it gets your UAV's boost (speed and dodge), crewed or not.
- **The build queue.** A squad that finishes a build goes straight on to the nearest thing still to build within 60 m. Lay out a whole position and one squad works through it. A squad already building nearby isn't pulled off to the newest order.
- **Foxholes are lines.** Every foxhole is a straight line of places. A foxhole put down near the end of another snaps on and carries the line on, like wire. The automatic trench links are gone.
- **Building while paused.** Wire and foxholes planned in the pause snap to each other as you lay them out, and go down exactly where the plan showed.
- **The Defilade Bastions' corner.** A third layout beside RING and LINE: an L of walls, one arm across the front and one down the left flank (turn it with Q / E).
- **Bug fixes from the SESF testers:**
  - Tutorial cards stay on screen at any UI Size (at 130% they landed partly off it).
  - In the tutorial, a stratagem bumped out of a full bar by a new one can be put back: it shows at the front of its armory tab with **EQUIP**.
  - In the pause, a stratagem you pick shows its own rings at once, and squads' order lines start from where the squads are now (after picking troops into a new squad, say).
  - Calling stratagems in the pause and then picking the ship gun before you unpause keeps the ship gun in hand.
  - Formations (Loose, Wedge, Line, Column, Ring) can be picked in the pause.
  - The extraction pad is never put on an objective (it once landed on an evacuation bunker).
  - A pickup point with more troops than one pelican carries gets a pelican per load, all at once, while the fleet has them.

**Fixes 1 (0.46).**
- **Every operation saves itself.** A new operation takes the first free save slot when it first drops, and saves there after every mission: no need for **SAVE GAME** (it's still in the menu to pick a slot yourself). The armory says "Operation saved to slot n" after each mission. If all three slots are in use, the game asks which one to overwrite before the first drop, or you can **DEPLOY WITHOUT SAVING**.
- **An ended operation can't be loaded again.** Ending an operation, by choice or with a failed mission, now clears its save slot too. **RETRY MISSION** after a failed mission still keeps it: the slot comes back with the retry.
- **The SESF feed hears more operations.** If the page is closed or put away on the debrief of a failed mission, the end of the operation is still posted. An operation saved before 0.43 now posts its start at its next drop.
- **The title screen.** **LOAD GAME** is above **CAMPAIGN**, and **PLAY TUTORIAL** looks like the other menu buttons.
- **SEAF drops are a squad of their own.** A drop no longer joins whichever squad is selected (and takes on its orders, such as escorting the Helldivers across the map). It comes down as a new squad and holds where it lands. With all nine squads in use, it joins the one nearest where it lands. The whole load gets off the pelican at once.
- **Move orders pull troops out of a fight.** A move order (or a drawn route) is a forced move: the troops keep going and fire on the way, and only stop to fight once they get there. Auto, attack, protect and the other orders still stop to fight what they meet.
- **Helldivers throw big stratagems further out.** An attack stratagem now keeps its whole footprint clear of the squad (a 380 barrage at least 34 m from any ally, the 500 kg 34 m, a walking barrage 45 m), so a barrage no longer lands almost on the Helldiver who called it. They also don't throw a second area strike on ground another strike is already hitting. Supply, turrets, mines and shields still go close.

**Name your operation (0.45).** QUICK PLAY's **NEW OPERATION** screen has an **OPERATION** field, under your callsign. It starts with a rolled name: keep it, press **ROLL** for another, or type your own (up to 24 letters, digits, spaces and - . ' & !). "Operation" goes in front for you. Leave it blank for a rolled one. The name is used everywhere: the briefing, the HUD, the save slots, the after action report and the SESF feed. The campaign keeps its own name.

**END OPERATION and the SESF coin (0.44).** **END OPERATION** is easier to find: it's now in the armory as well as on the briefing and on the debrief after a mission that counts. It takes two taps. Ending an operation yourself earns an **SESF coin**. In a later operation's armory, press **SPEND A COIN** and pick any unlock or upgrade open at your rank, except the Classified stratagems: it's free. You can hold up to 3 coins, and each operation pays only once (loading the same run from a save slot and ending it again pays nothing). A failed mission's ending pays no coin.

**The SESF feed (0.43).** The game now posts to the SESF Helldivers Discord when an operation first drops (the callsign, the operation and the difficulty) and when it ends (the final score, missions flown and won, the difficulty reached, the time, the campaign chapter, and how it ended). A retry never posts twice. It only posts from the live site at orbitalfury.com, and **Settings > SESF feed** turns it off.

**The enemy never runs out (0.31).** Patrols keep walking in from beyond the edge of the map for the whole mission, even once every base is down: more often as the mission goes on (and when the map is nearly empty, or extraction is open), and in bigger numbers after the first ten minutes or so. They walk past where the squad is and on out the far side; if they spot the squad, they hunt it like any patrol. A dim line in the feed says where one came in.

**The radio tab (0.42.1).** On a phone, the news, radio lines and tips no longer cover the map. They all go into the command radio's log, which every mission on a phone now has. The radio button lights up when there is something new, and turns red for bad news; tap it to read. The tutorial's cards in the hold go away once read, and are kept in the log instead of folding into a banner that repeated HOLD THARSIS. The "HOLD THARSIS" pop-up at the start of the hold is gone too, since the objective line says it. A new tutorial step (step 3 of 15) shows the radio button and what it's for.

**Phones (0.42).**
- **A stratagem armed, a tap aims it.** With a stratagem or weapon armed, a tap on the map slides the map so the reticle sits on that spot, ready for CALL. It no longer orders the selected SEAF there. With nothing armed, a tap still orders them.
- **Cooler phones.** The game now draws at most 30 frames a second on a phone and 60 elsewhere. Before, a 90 or 120 Hz screen drew it as often as the screen refreshed. A phone also draws at 1.5x its screen's CSS pixels at most, the minimap redraws 10 times a second, and the pause menu redraws the still game only a few times a second. **Settings > Frame rate** changes the cap (30, 60 or no limit), and Graphics: High lifts the resolution cap.
- **The HUD fits the screen.** The HUD is as tall as what the browser actually shows, so the command panel at the bottom is no longer half hidden behind the browser's toolbars (the Discord and Chrome in-app browsers among them).
- **The minimap is folded away** on a phone until **MAP** opens it (MAP sits at the end of the top row when the phone is upright). A small − on its corner folds it again, and the choice is remembered. Folded, it leaves a narrow column at the right, so the Helldivers' chips and the objective get the room.
- **No overlaps.** The tutorial's card no longer covers the camera and radio buttons, and a rank in the tutorial is one short line low on the screen for a moment, with nothing to answer (what's new waits in the ARMORY).
- **Credits:** SESF tester Muffin has been added.

**AI tools in the credits (0.41.1).** The CREDITS screen lists Claude (Anthropic) under Technology, as the AI tool used as a coding assistant during development.

**Save slots (0.41).** Three save slots. **SAVE GAME** in the pause menu saves your operation, QUICK PLAY or campaign, and from then on it saves itself to that slot after every mission. **LOAD GAME** on the title screen picks it back up from the armory. Saving during a mission keeps the run as it was at the drop, so that mission starts over when you load it. A failed mission leaves the slot as it was. The run under way is also kept safely now if the tab closes mid-mission: you come back to the same mission. Saves are kept in the browser's storage, on this browser only. See [how a session works](#how-a-session-works).

**The war goes on after the campaign (0.41).** Once the last chapter is flown, the campaign's run carries on as an endless run, with everything in its armory: credits, rank, and all you bought and equipped. It always did this if you went straight on. Now it can also be picked up later: the campaign screen has a **THE WAR GOES ON** card with **CONTINUE** at the top, the title screen says which mission is next, and a save slot shows it.

**A rank every mission (0.40.1).** Ranks come one per mission now, so the whole armory is open after nine missions; it used to take thirty. Each rank still pays its level bonus (400 cr at rank 1, up to 4,000 at rank 9), and the four classified stratagems come at missions 6 to 9. Each rank now adds an eighth of a level to the difficulty instead of a quarter, so a session climbs at about the same pace as before.

**The squad knows when a fight is lost (0.40).**
- **Breaking off.** If three Helldivers go down close together inside two minutes, or a wave far bigger than the squad can hold closes in, the squad breaks off. It makes for a side objective well away from the trouble if one is open (and there's time), or else pulls back about 150 m to the safest spot nearby, on the move even under fire. It regroups there and goes back to the job. A side objective it broke off from is left alone for four minutes. It won't break off while it holds a site, carries the VIP or works a Hellbomb, and not more than once every two minutes.
- **The edge of the map.** A hurt Helldiver pulling back used to be pushed into the edge of the map and pinned there. Now he slides along it and back in, toward the side with fewer enemies.
- **Wipes.** If the whole squad goes down at once, it drops again together, 110 to 170 m from where it fell, on the quietest side (away from the enemy round where they fell, out of bases' detection rings, well inside the map).
- **Full kit.** Every Helldiver who comes back drops with a full kit: four stims, six grenades and the Ultimatum. Support weapons and stratagems are called again as usual.
- **Grenades and Ultimatums shared out.** The Helldivers no longer all throw at the same target. A target another Helldiver has just thrown a grenade at, or has his Ultimatum on, is left to him. The squad's Ultimatums go at least 2.5 seconds apart and at different targets (a super heavy can take more than one), and only one of them empties his whole pouch at a time. SEAF do the same: a group another trooper (or a Helldiver) has just put a grenade on is left alone for 2 seconds, and a heavy another Specialist has just fired an EAT-17 at is left for 1.5 seconds (a super heavy can take them all).
- **The bot commander jams in bursts**: 10 seconds on, then 20 off. Its label counts down to the next burst, and a ring closes in just before it starts. Strike between bursts, or kill it.
- **Spore towers** (bugs, about three maps in five): a new side objective. It's a fungal stalk breathing out a green cloud 150 m across, and every ally inside the cloud sees less than half as far while it stands. Shoot it down like a broadcast tower; the squad goes for it as a side task.
- **Level 10 is winnable.** The war's escalation at the top levels is flattened (war minutes 42 at level 10, was 60), so enemies at level 10 are less tough and hit less hard than before, and a session started at 10 can usually win its first mission. Levels 1 to 3 are unchanged, and the climb past 10 goes on as before.
- **Specials come with the heavies.** The hive guard, the bot commander and the fleshmob are now drawn from the heavy share of every wave (a third of it) instead of from the mediums. They share the heavies' cap on how many can be alive at once, so the difficulty level and the war's ramp scale both together. Each wave still has about as many heavies, plain mediums and specials as before.
- **Concertina wire is free (0.39.2)**, strung on the spot by the squad like a foxhole: no crate, no pelican. Heavies are slowed by it now (under half speed) and can't tear it; only a super heavy can.
- **Defended sites come under real attack.** The nuke launch site, the evacuation, the oil pump and the VIP's landing zone are what the enemy most wants the squad off, so it comes harder there:
  - Every call comes in from two sides at once.
  - Calls come a little faster.
  - Calls stay big even after enemy bases are destroyed.
  - Up to 70 enemies can gather round the site before the next call waits (was 60).

  With the test bot at level 6, about twice as many enemies are round a site at any moment as before. The evacuation and the oil pump, already the hardest to hold, get less of the increase.
- **Bigger pickups.** A pickup point is 40 m across (it was 18 m), and the pelican takes every SEAF trooper standing in it, however many there are, not just one drop's load.
- **Picked-up SEAF come back sooner.** Troopers brought back down from the destroyer cut that pelican's cooldown: a full load of them comes round 60% sooner. Those one drop can't carry stay aboard for the next drop and cut its cooldown too.
- **Every enemy can miss.** No enemy attack is sure to hit any more:
  - The bug charger, the hive guard and the fleshmob now miss about one swing in seven.
  - The harvester's beam sometimes goes wide.
  - The bug titan's stomp sometimes lands beside its target.
- **Illuminate overseers carry rifles.** The squids' mediums now hold a rifle and fire quick gunshots, with a crack instead of a warble. They do the same damage a second as before.
- **Not everyone gets out (tutorial).** At 100 personnel off Mars, Tharsis Control stops the game to tell you plainly that there are too many people and too many of the enemy, and that most of the Special Forces on Mars won't leave it. The line goes on the command radio log too.
- **Trenches join up by themselves.** A new foxhole is trenched to the nearest foxhole within about 30 m (it was 12 m end to end), and to a second one off to another side. A chain of foxholes carries on and a ring closes on its own, without a web of crossing trenches: each foxhole takes at most three. The ghost shows the trenches it will get, and none crosses water.
- **No building on enemy bases.** Nothing can be put down on an enemy base, or reach onto one, while it stands. The same goes for fortress parts, the defence cannon and shield dome, outposts and enemy side structures. Once it's destroyed, its ground is free. The ghost turns red and says so.
- **The nuke flies.** Fired, the nuke now climbs off the launch site on a pillar of smoke, arcs over the map with a long trail (a white dot on the minimap too) and dives onto the mark. Just before it lands, the camera goes there, pulled back to take in the whole blast, holds a moment after, then goes back to where you were.
- **Operation bonus.** The longer an operation runs, the more it pays. Every mission already done adds 0.2 to the credits you earn: the second mission pays ×1.2, the third ×1.4, and so on. This comes on top of the level's pay. The briefing shows it, and so does the debrief's credit line. Score isn't affected.
- **SESF tester Radio Controlled** has been added to the credits.

**The heavy dropship (0.39.1).** Every pelican (SEAF drops, pickups, cargo and the extraction pelican) is now a heavy two-winged jet VTOL: a wide armoured troop bay with a ramp at the back, broad wings with a big jet pod slung under each that swivels down to hover (the nozzles glow white-hot) and back to fly (long jet streaks), and a tall tail.

**Pelicans, pickups and wire (0.39).**
- **The Hangar is open from the start.** It's no longer bought: the Eagles can be bought straight away. What the HANGAR tab sells now is pelicans: the **Pelican Fleet** (one pelican to start, up to six, each dearer than the last) and the **Pelican Bay** (moved from the SEAF tab: more troops per pelican, down or up).
- **PICKUP** (Shift+G, beside SEAF DROP, and on the phone's dock) puts down a pickup point anywhere in the strike zone. If SEAF are already standing in it, a pelican comes for them; if not, it waits like a building: select it and press SEND (or right-click it with troopers picked) and they go to it. The pelican takes up to its load up to the destroyer, and the next SEAF drops bring them back down, wherever you call them. Drops and pickups share the hangar's pelicans, so six pelicans means six in the air at once, not six of each. CALL OFF takes a point away.
- **Every pelican** (troop drops, pickups, cargo and the extraction pelican) is a rocket VTOL now. It comes down from orbit in about five seconds, takes about three to unload or load, and its autocannon fires the whole time; the extraction pelican's fires too.
- **Leaving orbit.** SEAF no longer get pelicans of their own at extraction. When extraction is called you're told to get them to a pickup point. Once the Helldivers are aboard, the destroyer leaves orbit 10 seconds later (the clock counts it down), and SEAF still on the ground are left behind, lost and replaced at a cost like any trooper. The same happens if the time runs out. Only troopers picked up count as SEAF survivors.
- **More time costs fuel.** When the Helldivers ask for more time, each minute costs more the longer the mission has run, and the price is in the request.
- **Turn your builds.** While placing a build, Q and E (or TURN) turn it. Foxholes close together are joined by a trench, so a ring of them round an objective is one trench. **Defilade Bastions** go down as a ring or a line (R, or RING / LINE).
- **Concertina wire**, the first build (no levels; 0.39.2: free, and strung on the spot by the squad like a foxhole, with no crate or pelican): a 12 m run of coils. A light enemy that walks into it stops, then crawls through; mediums wade through slowly; a heavy tears that section down (0.39.2: heavies are slowed too, at under half speed, and only a super heavy can tear it down). A section put down near a free end of wire carries on from it, so you can fence an objective in a few clicks. Nobody shoots at it, and it isn't cover.

**Clear of the Hellbomb (0.38.1).** Once a Hellbomb is armed, every Helldiver and SEAF trooper inside its blast runs straight out of it, even under fire; before, they stood and fought where they were, and most of the squad went up with it. Anyone still caught inside when it goes off may **dive clear**: likelier the nearer the edge (about one in five at the bomb, five in six at the rim; a SEAF trooper half that), and a dive that clears it still costs about a third of his health. A Helldiver in a mech can't dive.

**Light of the hour (0.38).** Every mission already dropped at its own hour and the clock ran on through it (six hours of the day for every hour of play), with the ground tinted and shaded from where the sun or the moon was. Now there's light as well, laid over any map:
- **At night** the ground goes dark, and every Helldiver and SEAF trooper carries a **flashlight**: a beam where they aim (or face) and a little light round them. Buildings have lights by what they are: a foxhole's lantern, a turret nest's work light, the lookout's sweeping searchlight, the propaganda tower's floodlights, a SAM site's red beacons, the artillery cannon's lamp, a light bridge's deck lights, a red flash on one about to be demolished. The objectives, the extraction pad, beacons, supply pods, drop pods coming in, fires, laser strikes and Hellbombs light up too, enemy bases and jammers glow in the enemy's colour, an enemy flare lights the ground red, and Automatons and Illuminate carry lights of their own.
- **The weapons:** every shot has a **muzzle flash** (allies' and the enemy's, the enemy's in their colour) that lights the ground round the gun, bolts, globs and shells glow in flight, tracers have a faint glow, and every explosion lights up its surroundings.
- **By day** the sun warms the ground, more on its side of the map when it's low; the **golden hour** turns it gold, **dusk** violet, and the night moonlight blue.
- **It's only a look:** what anyone can see, hit or be hit by is the same as before, and units, buildings and labels are drawn over the dark, never under it, so nothing is harder to see. Turn it off in **Settings → Lighting**; on the low graphics setting the lights' colour is left out to save time.

**0.37: the title, the tutorial, the Hellbomb, the campaign.**
- **The title screen.** The tutorial is the big window now, with a line on what it teaches and **PLAY TUTORIAL** (it asks for your callsign, with a small SQUAD NAMES button). **QUICK PLAY** (what used to be PLAY) sits under **CAMPAIGN**. Both open **NEW OPERATION**, which asks for the callsign, squad names, the starting level and (for Quick Play) the enemy, and says how an operation works. SQUAD NAMES is no longer on the main menu. **SUPPORT** goes to the developer's GitHub Sponsors page; the credits have it too.
- **Operations.** A session is an operation now, with one name for every mission in it (Operation Iron Harvest, mission 1, 2, 3...), on the briefing, the HUD, the debrief and the reports. Credits, ranks and everything in the armory carry over from mission to mission until one fails: the tutorial, NEW OPERATION and the field manual all say so.
- **The tutorial** starts at difficulty 3 and teaches more: building a foxhole, cover and manning a post, resupply (a Helldiver asks for a pod; you load it), and the Hellbomb (the Great Host drops a cognitive disruptor by the base; the squad clears round it and you put the Hellbomb together). A last card explains how an operation carries over from mission to mission.
- **Hellbomb side objectives.** From an operation's second mission, many maps have a **jammer**: a spore spewer, a stratagem jammer or a cognitive disruptor, by the enemy. No orbital or stratagem lands inside its dashed ring (the ship gun still fires there), and only a Hellbomb brings it down: the squad clears round it and asks you for one. From the second mission on, the enemy broadcast tower takes a Hellbomb too while it's still standing strong.
- **The campaign** is five chapters now, each a kind of mission you haven't flown yet, and the cast teach you something new on the radio as it comes up, with a how-to line for each: **Vacation's Over** (evacuation: the gun, orbitals, SEAF, lives, extraction), **Black Gold** (new: pump the oil; building, posts, cover, resupply, demolition), **The Long Night** (VIP at night: thermal, the UAV, escorts, flares), **Spore Season** (new: the citadel and a spore spewer; bases, side objectives, jammers, the Hellbomb) and **Freedom Vista** (the nuke: holding a site, more time). **Your progress is saved on this browser:** a cleared chapter stays cleared, the next one opens, and it carries on with the kit, credits and rank you had when you cleared the one before. The campaign's run is kept apart from Quick Play's, so starting one never loses the other.

**Fixes (0.36.1).** The tutorial's SEAF lesson works again: only the shelter is held when it starts, so there is room to drop the second squad (put it by the hangar; skip the lesson and that squad is at the hangar when the shelter opens). The tutorial starts at difficulty 3. On a computer the number keys always pick your weapons, even with the BUILD tab open: builds are picked with a click.

**Demolish (0.36).** Select any building you've put up (foxhole, bastions, turret nest, lookout, light bridge, propaganda tower, SAM site or artillery cannon) and press **DEMOLISH** in the selection panel, or `Delete` on a computer. The charges go on with a three-second fuse: a red ring shows how far the blast will reach, and anyone inside the building steps out. Press it again before it blows to pull the charges. When it goes up it hits every enemy inside the ring (credited to you), never your own troops, and the building comes off the map; a light bridge's deck comes off the water too. Let the enemy swarm a nest, then blow it. There's no refund.

**0.32.** The difficulty climbs faster: about three fifths of a level every mission (it was two fifths) and a quarter of a level more for every rank you earn, so the more of the armory you've opened, the harder it gets (see [difficulty](#difficulty)). `Ctrl`+`A` picks every trooper on the map. And a fix: a SEAF trooper who goes down now sees only what's right round him (he used to keep his full view while he lay there), and one who dies stops showing the map at once.

**Cleaner map (0.31).** The buildings you put up (foxholes, bastions, nests, towers and the rest) no longer have a name over them on the map. Select one and its name and crew show over it; the cyan ring still marks the ones your troops can use. See [tips](#tips) for the reinforcement changes.

**The title screen on a phone (0.35)** fits on one screen with no scrolling, held upright or sideways. The name sits on one line, the long notes under the difficulty and the enemy are left out (the level's name stays), and the menu is two buttons to a row. On phones and tablets the view from orbit behind it is drawn at 30 frames a second, which looks the same and saves battery.

**The AUDIO settings (0.29).** **Settings** is in sections now: **GAME**, **AUDIO**, **DISPLAY** and **CONTROLS**. **AUDIO** has:
- **Master volume:** everything together.
- **Music volume:** the score on its own.
- **Music:** **Dynamic** (a mission's music follows the fight), **Ambient** (a mission stays on its quiet track; the menus and endings play as they are) or **Off** (no music is downloaded).
- **Effects volume:** weapons, explosions, alarms and the ship, on their own.
- **Mute all.**

Each volume shows its per cent beside the slider, and every choice is saved on your device.

**The command radio (0.28).** In the tutorial and the campaign a radio button sits by the minimap (on a phone, in every mission: 0.42.1). It keeps everything said on the radio, to read again: the briefing (even if you skipped the cinematic), what the cast said during the mission, and the debrief. The cast also chat among themselves now and then; that chatter only goes to the radio (the button lights up when there is something new), so the feed stays clear. Nothing in it is an order you missed. In the tutorial it's Base Tharsis: Tharsis Control, the Pelican lead and a SEAF sergeant. (0.42.1) On a phone the whole feed goes there instead of over the map: the news, the radio lines and the tips. The button lights up when something new comes in, and turns red for bad news. The tutorial's cards in the hold are kept there too, and its third card is now about the radio.

**SEAF reinforcements (0.27.3)** wait where they land for your orders instead of running off: they fight anything that comes at them, and if the drop zone has a structure or cover in it (a bastion, a foxhole, a nest, a rock line) they go straight to it.

**On phones and in French or Spanish (0.27.3)** the labels that ran long are fitted to their buttons, the armory's tabs sit three to a row on a narrow screen, and a tutorial card no longer covers the drop countdown.

**On a computer (0.27.1)** the menus use the whole screen: the campaign, settings, controls, the debrief and the end of the tutorial are laid out in columns so they fit without scrolling, the armory lists two items to a row, and the field manual, mission info and credits spread across a wider panel.

## Tutorial: last stand on Mars

**Mars, 20 May 2185.** Within the hour after New Haven falls, the Illuminate **Great Host** enters the Sol System on its way to Super Earth, and Mars is in the way. The Super Earth Special Forces hold **Base Tharsis** and the last Pelicans off the planet, and you are their fire control on the destroyer overhead.

Press **TUTORIAL: LAST STAND ON MARS** on the title screen. A short cinematic opens it: Mars from space, and how the Great Host came (**SKIP** or a tap ends it). Then a card walks you through the controls one at a time. (0.53.6) Nobody holds the base at first: you drop your own SEAF, by Pelican, and learn what limits a drop. Each card stops the game while you read it and sits next to the thing it's about, which lights up. **GOT IT**, or just starting to do it, lets the game run again, and the card folds to its heading at the top until you've done it (or press **SKIP**): looking around, the tactical screen, pausing, picking troops and giving them orders, building, dropping the Helldivers, the ship gun, the UAV, an orbital strike, a SEAF drop and a Harvester. Each lesson sends a small group at the base to practise on. Then the shelter opens. Personnel run for the hangar, and every Pelican that lifts takes ten of them off Mars, while the Illuminate come in waves, bigger every time.

**The Great Host comes in stages (0.26).** At first only light squids come at the base. With 30 personnel off Mars (or after a while anyway) heavier ones join them, at 60 the first Harvesters, at 90 a Harvester in every wave, and at **120 it becomes overwhelming**: waves every few seconds, each bigger than the last, several Harvesters at a time, tougher and harder-hitting by the minute. The log calls out each stage.

**Ranks in the tutorial (0.26).** The last stand is one long mission, so its ranks come with kills (10, 25, 45, 70, 100, 140, 190, 250 and 320) rather than missions. Each one pays its level bonus at once and a prompt says what's new, with **SHOW ME** to open the armory on it. In the tutorial everything your rank has opened can be bought mid-mission, new stratagems included (they go straight into a free slot).

(0.53) It can be won: once 70 people are off Mars it is **MISSION COMPLETE**, and you choose to fight on, go to the campaign, or go to the main menu. If you fight on, it ends as it always did. Once the evacuation opens, the waves never stop: they come faster and hit harder every minute until every Helldiver is dead. Then the Great Host burns the plain to glass, the camera pulls back over it, and a last cinematic shows Mars burning as the Host's ships pass. The end screen tells you how long the base held and how many people got out. **START THE EVACUATION** skips the rest of the lessons at any point. The tutorial doesn't touch your saved session, and **PLAY A SESSION** on its end screen starts a real one.

## Your job

From difficulty 3 up the Helldivers can't win this alone. Left to themselves they run out of lives before the job is done, and the run ends. What you do from orbit decides whether they get out. Every minute you spend covering them is a minute you're not hitting something else, and that choice is the game.

- **Select, then aim.** With no weapon armed, your cursor selects things: posts, sentries, defence sites and SEAF troopers. Press a weapon key (or tap the weapon bar) to arm it and the reticle appears; after one call the cursor goes back to selecting. Hold `Shift` while you click to keep it armed. A right click or `Esc` puts it down. The ship gun stays armed until you put it down.
- **You run the sky.** You aim the UAV scan and the orbital strikes. Strikes can only land inside the **strike zone** around your allies or inside a UAV scan circle. Your strikes hurt friendlies, so watch where the squad is.
- **Stratagems by kind (0.23).** Your weapon bar colours each one like Helldivers 2 does: **orbital strikes** (orange), **Eagle strikes** (yellow) and **minefields** (green). **Eagles** are bought in the armory's **HANGAR** tab. The Hangar itself is open from the start (0.39); the first Eagles open at rank 2, and one Eagle Strafing Run comes with the Hangar (0.31), put straight into a free slot if you have one. They come in quickly, but the Eagle has two runs and then flies back to rearm (about 110 seconds); the button shows `EAGLE 1/2`, then `REARM 98S`. A save that bought Hangar levels before 0.39 keeps them: more runs, a shorter rearm and a shorter wait between SEAF drops. **Minefields** seed the ground where you call them: only the enemy sets a mine off, but the blast hurts anyone near it. Incendiary mines leave fire, and anti-tank mines let the small ones walk over and wait for something heavy. Every kind of strike has its own explosion: fire for napalm, a cloud for gas, a blue crackle for EMS, a huge fireball for the 380 mm and the 500 kg, a beam for the railcannon, dust and sparks for strafing runs and cluster bombs.
- **The ship gun** (slot 8) fires anywhere you can see, needs no strike zone and never hurts allies. Its rounds are heavy-penetrating (0.26): full damage on mediums and most of it on heavies (a round that lands on a big enemy's body counts, not only one at its centre), so a long burst brings down a Harvester, shield and all. Hold to fire. It has its own ammo that refills by itself. It is the one weapon ready the moment a mission starts.
- **Utilities** help the squad instead of hurting the enemy. Buy them in the armory and put them in an orbital slot: a **med pod** that heals every ally where it lands, **smoke** the enemy can't shoot through, a **shield dome**, and a **sentry**. They are safe to drop right on top of your allies.
- **SEAF troops** are yours to command. Each drop comes down as a squad of its own (S1 to S9; only squads with troops show). Click a trooper to pick him, click him again for his whole squad, `Shift`+click to add one, or drag a box round several. Give a pick an order and it becomes a squad. `Alt`+`1`-`9` (or a double tap on a squad button, or the squad row on the TROOPS tab) moves what you picked into that squad. **DISBAND** (`M`) takes troopers out of their squad: they hold where they stand. You can also draw a play on the map: a route to run, a line to hold or a ring to defend. An order stays until you give another one.
- **Pelicans (0.39).** SEAF drops and pickups share the Hangar's pelican fleet: you start with one, and the armory's **HANGAR** tab sells up to six (**Pelican Fleet**) and more troops per pelican (**Pelican Bay**). Each pelican comes down from orbit in about five seconds, takes about three to unload or load, and its autocannon fires the whole time. A pelican is away until it comes back, so a bigger fleet means more in the air at once. **PICKUP** (`Shift`+`G`) marks a spot 40 m across: every SEAF trooper standing in it is flown back up to the destroyer, and the next drops bring them back down on a shorter turnaround (a full load of them, 60% shorter).
- **SEAF roles (0.26).** Every squad comes down with a **Squad Leader** (Liberator, a radio pack with its antenna, a pad on the right shoulder, a mic on the helmet, and a gold chevron over him on the map). If he falls, the senior trooper takes over. **Riflemen** carry the Liberator too and go for cover close by when a fight starts. Some drops bring a **Specialist** (the most armour, an MG-43 he braces behind and barely moves while it fires, and an EAT-17 for heavies, armour and dropships) and a **Medic** (light grey armour with red, a white medical pack, a helmet that comes forward over the cheeks, sometimes an orange uniform, and an SMG-37). A Medic stims anyone hurt within 20 m (a full stim close in) and revives the downed: a trooper who falls with a Medic in reach goes down instead of dying, lies there with a red cross over him, and is back up at 40% health if the Medic gets to him within 14 seconds. Everyone carries **G-12 grenades** for groups. The armory's SEAF upgrades: **G-12 Grenades** (one more each a level), **Specialists** (more drops bring one, and the EAT hits harder), **Field Medics** (more drops bring one, and they work faster) and **Leader Radios** (Squad Leaders call Eagle fire missions on big groups; without it they fight like Riflemen).
- **The command panel.** It's always up, at the bottom centre of the screen, and it changes with what you pick or the key you press (0.20). It's the same height in every context, so nothing jumps when it changes. Three buttons on its left switch it: **TROOPS** (SEAF drop, the orders, the squad bar, DRAW, DISBAND and the formations), **BUILD** (`B`: everything SEAF can build, `1`-`8`, and a button for every crate and group of posts on the map) and **ARMORY** (`Y`: upgrades bought on the spot, with the war still going). The same key, or `Esc`, goes back to the troops. It runs in **real time**: the fight goes on while you use it. What you've selected shows in its own panel to its left, the way Age of Empires does: a tile for each trooper (his role and health; tap one to pick him alone), or a post with its crew inside it and its doors; it flashes when the selection changes. The Helldivers' health and status sit just above it, always in view. Your weapons are a strip just above it. With troops selected, right-click the map (tap it on a phone): on a post they man it, on an enemy they attack, anywhere else they move.
- **Pause to look.** `Space` (or `P`, or the pause button) stops the game. You can look around the map and the tactical screen, but no orders go out until you play on.
- **The start of a mission.** Each mission opens with a **30-second countdown** before the Helldivers drop, with the game running and every panel shut. The first SEAF drop is ready straight away and can come down at the landing zone. Use the time to call SEAF in, give orders and build; **DEPLOY NOW** (`Enter`) drops the Helldivers early. Sometimes a SEAF squad is already holding the site the Helldivers are heading for (a launch site, an evacuation site, an oil pump or a VIP's pickup point), under your orders from the start; the briefing says so.
- **Credits** show big at the top left, with a flash of what just came in or went out.
- **SEAF build.** There is no limit on how many you put up, but each one costs credits and takes time, so each one is worth having:
  - **Concertina Wire** (0.39, the first build, no levels; free since 0.39.2 and strung on the spot by the squad, like a foxhole): a 12 m run of coils. A section placed near a free end carries on from it. A light enemy that walks into it stops, then crawls through; mediums and heavies wade through slowly (heavies at under half speed); only a super heavy tears the section down (0.39.2). Nobody shoots at it, and it isn't cover.
  - **Foxhole** (free): light cover, and troopers in it shoot faster. It is dug, so no crate is needed. It is dug for the troops who dig it (0.28): a place for each trooper of the squads you picked (three to twelve), in a straight line across the front (0.47: always a line; the pit and the crescent are gone). Pick two squads together and both dig it and man it; with every squad picked, the nearest one digs its own size. (0.47) Foxholes chain like wire: one put down near the end of another snaps on and carries the line on, so a trench line is laid out a section at a time (in the pause too). The ghost shows the shape, where it snaps and who digs it before you place it. Nothing can be built on an enemy base while it stands (0.40).
  - **Defilade Bastions**: a ring of walls the troops fight from, (0.39) a line of them, or (0.47) a corner: an L, one arm across the front and one down the left flank. `R` or the RING / LINE / CORNER button while placing; Q / E turn it.
  - **Heavy Turret Nest**: a heavy gun behind a thick concrete wall, with three times the health the old MG nest had. It hits like a heavy weapon. (0.54) It needs no crew: on its own it fires at the full rate, a full crew inside the wall a little faster, and it sees a small way (32 m) round itself, crew or none; the artillery cannon sees the same way.
  - **Lookout Tower**: (0.47) it owns vision. Turn it as you place it: it sees at least twice as far as an ally inside a 180° cone the way it faces (and an ally's sight all round it), and that ground is open to strikes. A crew sees a fifth farther. It also spots a quarter farther down the cone: enemies there show up on the map with a red mark (seen, but not yet in strike range).
  - **Light Bridge** (0.22: from the ship): place its ghost on a river or a lake shore anywhere an ally (or a UAV) can see, and 30 seconds later a hard-light span comes down across to the far bank. Nobody has to build it. Helldivers, SEAF and the enemy all walk it.
  - **Propaganda Tower**: (0.47) no vision (that is the Lookout's job). While it stands, every ally within a UAV scan's reach of it gets the UAV's boosts (speed and dodge, at your UAV upgrades), crewed or not; a crew widens it. SEAF drops can land at it from anywhere on the map.
  - **SAM site** (unlock in the armory): automatic, with the reach of a UAV scan. It shoots down dropships and warp ships.
  - **Artillery cannon** (unlock in the armory): see below.

  Nothing needs a crew any more: the turret nest, lookout, propaganda tower, SAM site and cannon all work on their own and take longer to build. Nobody goes inside one on their own (0.22): a squad sent to one (or that has just built it) holds beside it, and the game asks whether to send them in. Troopers who go **inside**: they leave their squad, you can't see them, the building takes the hits for them, and it works better (a turret nest fires faster, a lookout and a tower see farther, the cannon reloads faster). Select the post to see who is inside and to bring them out. Foxholes and bastions are cover, for whoever stands in them.

  While placing, `Q` / `E` (or **TURN**) turn the build 15 degrees at a time (45 on the button), so you can face it at the threat. Each build shows its **ghost** first: the building, see-through, where it will stand, which squad will build it (the one picked, or the nearest) and the price, in red where it cannot go. You pay when you order it. A cargo pelican drops a crate at the spot and the squad deploys it: you see it go from the crate to the open crate, to parts going up, to built. Every trooper on it adds speed, and the **Combat Engineers** upgrade in the armory's SEAF tab makes them faster still. If the squad is moved off, the crate keeps its progress: select any squad and right-click the crate (tap it on the tactical screen) and they carry on. A trooper under fire stops working; the others don't. The squad stays on what it built: if you move it away and that was its last order, it goes back. Troops at a post repair it when nothing is shooting at them. Helldivers holding nearby use the posts too. Every buildable except the foxhole is upgraded in the armory's **BUILDABLES** tab.
- **Select a post.** Click or tap anything SEAF built, a sentry or a defence site's walls. Its name, level and health show in a small panel just above it. Like a tower in Age of Empires, a post has a **door**: it sends the selected troops in. As many as fit go inside, out of sight, leave their squad and stay for good, so you can move the squad on. Garrisoned troopers still count toward your SEAF total. Once someone is inside, a **door out** brings them back. On a defence site the door sends the squad to man its walls.
- **Select troops.** Click (or tap) a SEAF trooper to pick him, again for his whole squad; use the squad buttons or `Shift`+`1`-`9` for a squad; drag a box round troopers to pick them.
- **Troops stay in cover.** Helldivers and SEAF holding walls or a post don't step out to shoot at something they can hit from there. Pushed off, they go back.
- **The artillery cannon** (weapon 9) fires a **mini-nuke** anywhere in its range that you can see, on a slow recharge. It hurts allies too, and it only fires while someone mans it. Unlock it in the armory and have SEAF build one, or let the squad take over an **abandoned artillery cannon** some maps have.
- **The Helldivers** play on their own. They go for the main objective and pick up side missions that are on the way. They call their own stratagems (0.23: always with at least two orbital strikes among them, on their own recharges, so keep SEAF clear when they call one in; 0.26: every Helldiver runs on his own clock, so two or three of them can call at the same moment, and the draw leans toward heavy weapons, so nearly every Helldiver has a recoilless, autocannon, railgun, Spear or EAT and some have two. Their calls show as a red beacon with the stratagem's name, not a strike circle: circles are only for your own strikes) and drop back in when one dies, as long as the squad has lives left. They get **20 lives every mission**, and the lives reset at every drop. The Helldivers can't be upgraded in the armory. Each one carries an **Ultimatum** and **six grenades** for groups and heavies (about four bring a heavy down; 0.26: when a crowd piles onto one spot, a heavy gets close or they are falling back under pressure, they throw every grenade they have about a quarter second apart). They mark a target on the map before they use them, so you see it too, and a supply pod reloads both. The Ultimatum is one round, a blast about 9 m across that kills every enemy in it through any armour or shield (a super heavy only loses a big piece, 0.26), saved for heavies or for when they are overrun.
- **SEAF lives cost credits.** Every trooper lost is replaced at the end of the mission, each one a little dearer than the last, so the bill grows fast in a bloody mission.
- **Bases see the squad coming.** Every enemy base has an invisible **detection range**. It stays asleep until someone walks into it or the structure is hit; then its garrison turns out, it keeps sending groups, and its neighbours follow. The Helldivers stop just outside, **mark the base** (a red ring with a countdown) and wait about 18 seconds before they go in: your time to soften it up, bring SEAF in and build. The citadel is one big base: wake any part of it and all of it turns out. SEAF know nothing about the detection range, so walk them near a base and it wakes.
- **Defences start with a set-up.** When the squad reaches the launch site or the evacuation site, it gets 25 quiet seconds to take the walls facing the threat before the enemy comes. You never steer them, but they talk to you: they say what they are about to do, ping where they are going, and ask you for help. At an evacuation the Helldivers split between the walls round the shelter and round the hangar (0.26), facing the threat, instead of standing in the open between them.
- **The UAV helps the squad too.** Allies under an active UAV dodge more often, and move faster when they're not in a fight (0.26: while they're fighting they keep their pace, so the lift doesn't drag them into the enemy faster; enemies never get anything from it). Two armory upgrades, **Target Relay** and **Threat Warning**, make it help more. The scan circle is drawn faint so it doesn't hide the fight.
- **Radar.** Your UAV sweeps the whole map every few seconds and marks every enemy as a blip, even far out of sight. The blips stay where the enemy was until the next sweep, like real radar. A better UAV sweeps faster. The sweep is silent (0.22), so it does not ping over and over.
- **Shooters give themselves away.** An enemy that fires on your allies is marked on the map. Once it has been marked for three seconds it is **locked**, and your strikes and the ship gun can hit it even outside the strike zone.
- **You hold the camera.** It starts at the landing zone and only moves when you move it. Nothing pulls it away: not a supply drop or a super heavy. `F` (or **RE-CENTER** on a phone) locks it on the squad. Arrows at the edge of the screen point to every Helldiver and every SEAF squad you can't see, and they stand out on the minimap. **Double-tap** (or double-click) a Helldiver in the Helldiver list, or a SEAF squad on the squad bar, to move the camera to them.
- **Specials.** Each enemy brings a tough medium alongside the others, and kills on them pay three times as much:
  - **Bugs:** the **Hive Guard** leads the swarm in behind an armoured front.
  - **Bots:** the **Heavy Devastator** walks behind a shield with a machine gun over the top of it. Hit it from above or from behind.
  - **Squids:** the **Fleshmob** is a slow melee mass that soaks part of every hit.

  Heavies got tougher too. A bug **Charger** shrugs off rifle and rocket fire from the front, but strikes from above still hit it in full. Bot tanks have more health, but their weak points crit more often. Squid heavies carry a **shield** that takes hits first and comes back if they're left alone.
- **Super heavies.** Now and then the enemy sends a giant into the mission: a **Bile Titan**, a **Dragonroach** or a **Hive Lord** (bugs), a **Factory Strider** or a **Vox Engine** (bots) or a **Leviathan** (squids). The radio calls it in, a red callout tracks it, and the pelican won't land until it is dead. It is rare early in a session and more likely later.
- **Supply drops.** When the Helldivers run low on stims or grenades, one of them asks you for supplies. You have thirty seconds to notice and answer. Press **LOAD POD** (or `U`) and time slows down while you load the pod: tap each compartment (stims, grenades, ammo) until it's full. What you load is what they get, and a pod filled within five seconds gives the squad a short boost. Press **LOOK** if you want to watch it land. Ignore the request and they make do; they can ask again after a minute.

## Controls

| | Computer | Phone and tablet |
|---|---|---|
| Select | Click a trooper to pick just him, double-click for his squad, `Shift`+click to add or take out one more, or drag a box round some. `Ctrl`+`A` picks every trooper on the map (0.31): their squads together, each taking your next order as itself. Click a post, sentry or defence site to select it. What is selected shows at the bottom left | Tap a trooper (double-tap for his squad; hold a finger on another to add him), or tap a post, sentry or site |
| Arm a weapon | `1` UAV scan, `2`-`6` orbitals, `7` the nuke (once armed), `8` ship gun, `9` artillery cannon, whatever tab of the command panel is open (0.36.1). `Q` / `E` cycle. The reticle shows | Weapon bar. The crosshair shows |
| Fire or call | Click (hold for the ship gun). The cursor then selects again; hold `Shift` to keep it armed | **CALL** button (hold for the ship gun) |
| Put a weapon down | Right click or `Esc` | It goes down after the call |
| Order the selected squad | Right click: a crate (build it), a post (hold beside it), an enemy (attack), anywhere else (move). Each order shows in its own colour: move blue, attack red, protect green, build yellow | Tap the map |
| Mission info | `I` or the **INFO** button | **INFO** button |
| Command radio (tutorial and campaign) | `O`, or the radio button on the minimap's corner: the log opens above the minimap. The pause menu, the debrief and the end of the tutorial have **RADIO LOG** too | The radio button by the camera button: sideways the log takes the minimap's place; upright it opens under the top rows |
| Command panel (always up, real time) | Bottom centre: the troops (orders, squads, formations), `B` build (then click a build; since 0.36.1 the number keys stay on your weapons), `Y` armory. `Esc` goes back to the troops | Tap its **TROOPS**, **BUILD** or **ARMORY** button |
| Garrison a post | Nobody goes into a building on their own: sent to one (or after building it), a squad holds beside it. With the squad selected, right-click the building and a small **GO INSIDE** button shows over it for a few seconds (0.27.3; no more question in the middle of the screen). Or select the post, then its door (the door out brings them back). Foxholes and bastions are cover, not buildings: a squad sent there just takes its places | Tap the building, then **GO INSIDE** over it |
| Demolish a building (0.36) | Select it, then **DEMOLISH** in the selection panel or `Delete`: a three-second fuse (press again to cancel), then it blows, hitting the enemy round it | Tap it, then **DEMOLISH** |
| Big map | `Tab`, `M` or `L`, or click the minimap (bottom right); the same key shuts it. Click a spot on it to look there | Tap the minimap (bottom right), then tap a spot to look there |
| Supply request | `U` (or **LOAD POD**), then `1`-`3` or click the compartments; `Space` loads the next one | **LOAD POD**, then tap the compartments |
| Look at a callout | `J` or **LOOK**: the latest supply drop or super heavy | **LOOK** |
| What does this do? | Hover or pick a weapon, build, formation, stratagem or squad: a one-line tip shows just above it (damage, rounds left, cost, ready or not). **ⓘ** opens the full details. It goes by itself, or at a click elsewhere | Tap it: the same tip over the button; **ⓘ** for the rest, a tap elsewhere closes it |
| Look at a super heavy | **LOOK** on its callout | **LOOK** |
| Pickup point (0.39) | `Shift`+`G` at the cursor: every SEAF trooper standing in it (40 m across) is flown up; if none are, select the point and send troopers to it | **PICKUP** in the dock, then tap the map |
| Turn a build while placing it (0.39) | `Q` / `E`, or **TURN** | **TURN** |
| SEAF drop | `G` at the cursor, or click **SEAF DROP**: its ghost follows the cursor (where the pelican lands, how many troopers, red where it cannot go), then click the map | **SEAF DROP**: its ghost shows at the crosshair; tap the map to move it, then **PLACE** |
| SEAF squads | `` ` `` all squads, `Shift+1`-`9` pick one, `Shift`+click a squad's button to pick it as well (orders go to each, lit with a **+**), `Alt+1`-`9` move what is picked into that squad, `Delete` disband. **MERGE**: click the squads to merge (they are listed over the button), then **MERGE INTO**; click anywhere else to let it go | Squad buttons (double tap to move the pick in; hold a finger on one to pick it as well); **MERGE** the same way |
| Pause, and the drop | `Space` or `P` pauses, to look and plan; `Enter` drops the Helldivers before the countdown ends | Pause button; **DEPLOY NOW** |
| SEAF orders | `X` auto, `V` move, `Z` protect, `N` attack, `C` escort | Order buttons |
| Move the camera to a team | Double-click its Helldiver row or SEAF squad | Double-tap it |
| More time for a full clear | `K` or **APPROVE** | **APPROVE** |
| Draw a play | `R`, then drag: a loop is a ring, a straight stroke is a line, anything else is a route | **DRAW**, then drag one finger |
| Send SEAF at a target | Click a bug hole or point of interest | Tap it with an order selected |
| Armory (upgrades, live) | `Y`, or **ARMORY** in the command panel: the game runs on; upgrades are buttons that fit the panel, in pages when there are many | **ARMORY** in the command panel |
| Camera | `WASD`, drag with the right button, wheel or `+` / `-` to zoom, `F` to follow the squad, drag on the minimap | Drag one finger, pinch |
| Artillery cannon | `9`, once one is built or captured and someone mans it. It reaches the whole map, wherever an ally (or a UAV) can see | Weapon bar |
| Pause and plan | `P`: the game stops, but you can still move the camera, zoom, open the map and pick. Orders, builds, SEAF drops and weapon calls given now are planned (0.22): each shows on the map with its number, the pause strip counts them (**UNDO** takes the last back), and they all go out, in order, as soon as you play on. Build a row of foxholes with a click each. `P` again to play on | Pause button (**II**). It turns into **▶**; tap it or **RESUME** to play on |
| Half speed | `,` or the **1×** button next to pause (it shows **½×**). Every control still works | **1×** button next to pause |
| Menu | **MENU** or `Esc` opens the pause menu: **RESUME**, mission info, the armory, **SETTINGS** (with squad names and HIDE UI), **HELP** (the controls and the field manual), **SAVE GAME** (0.41), **MAIN MENU** and **RETIRE** | **MENU** |
| Hide the HUD | `F2` (again, or **SHOW UI**, brings it back) | **HIDE UI** in the menu; **SHOW UI** brings it back |
| Other | `T` white-hot / black-hot, `H` relief map (height, water and slow ground) | Relief map in Settings |

**Screen layout (0.20):** laid out like an RTS, with nothing on top of anything else (the tutorial's card is the one exception) and nothing that scrolls. Top left, the resource bar: your credits, the Helldivers' lives (when they run out, the mission is lost) and SEAF on the ground. Top centre, the Helldivers' drop countdown (with **DEPLOY NOW**) and big alerts in red, kept off the middle of the map. Top right, the clock and mission, the objective, and requests for supplies or time under them. On the left, the Helldivers (health, what each is doing, stratagem cooldowns), always on show, just above what you have selected. Bottom centre, the command panel, which shows one thing at a time: the troops (orders, squads, formations), building, or the armory. Your weapons sit in a row just above it. Bottom right, the minimap with the INFO, MENU, speed, pause and camera buttons beside it, and a short log of what is happening above it. Buildings your troops can use (posts with places in them, defence sites to man) wear a dashed cyan ring.

**Three layouts (0.21):** the in-mission screen comes in a **desktop**, a **tablet** and a **phone** layout. **Settings > Interface layout** picks one, or leaves it on **Auto**, which chooses by your screen: a short side under about 540 pixels is a phone, a touch screen bigger than that is a tablet, anything else a desktop. The tablet layout is the desktop one with controls sized for fingers (buttons of 40 px or more, larger text). The phone layout puts the game first: **MENU**, **PAUSE** and half speed sit with the resource bar in one thin row at the top; the clock and the objective (tap either for the mission's info) are a thin line too; the Helldivers are four chips (a letter, the health and how many stratagems are ready; tap one for its full row, double-tap to go to them); what you have picked is one line over the command panel, and only shows when something is picked; the weapons sit by **CALL** (in two rows held upright); and the command panel is two rows of big buttons: the squads with **DRAW**, **DISBAND** and **FORM** (it steps through the formations), and the orders. **BUILD** and **ARMORY** pull it up as a drawer while you use them (picking a build folds it away so you can place it), and pressed again go back to the troops. The minimap is small in a corner: tap it for the big map. Buildings your troops can use (posts with places in them, defence sites to man) wear a dashed cyan ring.

Every panel closes with its ✕ button or `Esc`. In **Settings** you can make the in-mission controls bigger or smaller (**UI size**), turn the info tips off, and set the music and sound (**AUDIO**: master, music and effects volumes, the music's style, mute all). **CONTROLS**, the **FIELD MANUAL** (everything you can do, with tips), **SQUAD NAMES** and **SETTINGS** are in the menu, which the armory and the briefing open with their **MENU** buttons too. The armory's **BACK** goes to the title screen, where you can change the starting difficulty before you begin. The briefing's **CANCEL** goes back to the armory; the same mission waits for you when you deploy again.

## Missions

Each mission has a random operation name, enemy (Bugs, Bots or Squids), terrain and time of day. Each has one objective, and later missions have two:

- **Nuclear Launch.** Hold the launch site until it is armed, then fire the nuke anywhere. It flattens everything within 230 m after a ten-second countdown, so give your allies time to clear. Firing it is your job: it never launches itself, and if the launch window closes the squad has to hold the site while it re-arms.
- **VIP Rescue.** Find the VIP and get them to the pickup point.
- **Destroy the Citadel.** A keep with a ring of bases round it, walled together and guarded by a super heavy that turns out when the squad arrives. Knock out the bases round it, then clear the keep: only a **Hellbomb** brings it down. When the squad calls one, a panel opens in slow motion and you put the bomb together: tap the part that lights up (`1`-`4`), in order, before the timer runs out. A wrong part costs time; too slow and it's a dud, and another can be called a little later. A Helldiver arms it, everyone runs (0.38.1: anyone in the blast runs for it even under fire, and one still caught when it goes off may dive clear), and ten seconds later the keep is gone.
- **Evacuate Civilians.** Hold a site while forty-four civilians walk from the shelter to the hangar and fly out. Your strikes can kill them too.

Each enemy also has an operation of its own:

- **Pump the Oil** (Bugs). Hold an oil pump while it fills a tank. Bugs on the pump slow it right down. A pelican lands for each full tank; three loads and it's done.
- **Destroy the Defence Cannon** (Bots). An orbital defence cannon is shooting at your ship. While it stands the ship keeps dodging: your strikes land wide and the ship gun spreads more. Knock it down like a base.
- **Bring Down the Shield Dome** (Squids). A big shield dome covers two warp-ship bases. Nothing from outside gets through it: no strikes, no ship gun, no fire from outside. The squad and any SEAF you send walk in and knock out the nodes beside the tower in the middle; then the dome falls and the bases are fair game.

**Pick your enemy.** The title screen has an **ENEMY** choice: **RANDOM** (the default), or Terminids, Automatons or Illuminate for every mission. You can change it in **Settings** during a session; it counts from the next mission.

The places the squad has to hold (the launch site, the shelter and the hangar, the VIP pickup and the extraction pad) have **low walls** round them. Helldivers and SEAF spread out behind them instead of bunching up in the middle, and take less damage there. You can select these walls to send SEAF to man them.

**Side missions** sit around the map, more on bigger maps. The Helldivers take the ones close to their way:

- **Radio tower.** A Helldiver stands by it while it powers up. From then on the ground for 200 m around it stays in view, and you can call strikes there, for the rest of the mission. A freed SEAF squad or a destroyed enemy broadcaster does the same.
- **Enemy broadcaster** (a spore broadcaster, broadcast mast or psychic beacon). While it stands it sends the patrols around it after the squad. Destroy it.
- **Hidden SEAF.** A SEAF squad lies low somewhere near the way the squad will walk. You can't see them, or anything round them, until a Helldiver or one of your SEAF walks close by. Then they join your SEAF. Nobody goes looking for them.
- **Abandoned artillery cannon** (from the second mission, on some maps). A Helldiver gets it working again, and then it's yours to fire as weapon 9 while someone mans it.

**Finds** lie about the map: a crashed pelican (ammo for the ship gun and the Helldivers' support weapons), a lost hellpod (a support weapon), a Super Earth strongbox (credits) and a SEAF supply cache (everyone near patched up). Whoever walks into one, Helldiver or SEAF, takes what's in it. The squad doesn't go out of its way for them, but most lie near the way. There are only a few targets to blow up now.

Once the objective is done, the Helldivers decide what's next. With **more than three lives left** and the time for it, they go for a **full clear**: every base and side mission on the map, for a big bonus. If they have the lives but not the time, they **ask you for more minutes**: a callout says how many and what it costs in credits. Press **APPROVE** (or `K`) and they go for it; say nothing and they head out. If lives run down to three, they break it off. With fewer lives they head straight for the **extraction point**. A Helldiver calls the pelican and the squad holds the pad while the enemy throws reinforcements at it. When the pelican lands, everyone runs for the ramp. SEAF no longer get pelicans of their own (0.39): get them to a **pickup point** first. Ten seconds after the Helldivers lift off, the destroyer leaves orbit, and any SEAF still on the ground are left behind, lost and paid for like any trooper. The same happens if the clock runs out. Extracting wins the mission with full pay. If the squad is lost or the clock runs out **after** the primary objective is done, the mission still counts (**OBJECTIVE COMPLETE**) and the session goes on, just without the extraction pay. If the squad runs out of lives with no Helldiver left standing **before** the objective is done, the mission fails, SEAF or not.

**Maps grow with every mission.** Maps are round, like the minimap. The first is 760 m across, small enough for a full clear with your help. Each mission adds about 110 m, up to 1.5 km. Missions take ten to fifteen minutes. The extraction pad is on the map from the drop, locked until the objective is done, so SEAF can dig in round it early. A Helldiver there throws a blue beacon; when it lands the pelican is two minutes out, the enemy always comes for it (drop ships, or bugs breaching), and once it lands everyone has twenty seconds to get aboard. After about an hour of a session each mission has two objectives. Each mission has a 30-minute limit, and each gets harder the longer it runs: more enemies on the field and harder hits.

## Enemies

The enemies are those of Helldivers 2. Each is light (about 30 health), medium (about 200) or heavy (1,000 and up); giants take around 20,000. The higher the difficulty and the longer the war, the tougher they get.

From level 3, more missions than not are held by one of the special groupings. Its units come with the regulars they fight beside in Helldivers 2, never with another grouping's, and never in an ordinary mission.

**Bugs (Terminids)** swarm in loose packs from every side. They fight up close, and have the shortest sight.

| Enemy | Size | What to know |
|---|---|---|
| Scavenger | light | Comes in numbers |
| Hunter | light | Clears the last stretch in one jump |
| Pouncer | light | Small, and jumps from close by |
| Shrieker | light | In the air. Hard to hit with a blast until it dives: use the ship gun |
| Warrior | medium | The bulk of the swarm |
| Hive Guard | medium, special | Leads behind an armoured front |
| Nursing Spewer | medium | Hoses bile up close and bursts when it dies, on its own side too |
| Stalker | medium | Unseen until it is close, hit or under a UAV. Slips away once when badly hurt |
| Brood Commander, Alpha Commander | medium | Call young up out of the ground, and charge on for a moment when shot dead |
| Alpha Warrior | medium | Keeps up with a running Helldiver |
| Charger, Charger Behemoth | heavy | Plated in front: hit them from orbit or from behind |
| Impaler | heavy | Digs in far off and strikes from under the ground, with cracks a second before |
| Bile Titan | giant | Sprays bile that leaves pools, and stomps |
| Dragonroach | giant | Circles, then flies a line of fire across the squad |
| Hive Lord | giant | Rains bile, goes under, and comes up somewhere else |

| Grouping | Who is in it | How to beat it |
|---|---|---|
| **Predator Strain** | Predator Hunter, Predator Stalker | They are fast and come round the side |
| **Spore Burst Strain** | Spore Burst Scavenger, Hunter, Warrior and Bile Titan | Their spores burn your people and speed the others up |
| **Rupture Strain** | Rupture Warrior, Spewer and Charger | They come under the ground. A blast digs them out |
| **Caustic Strain** | Caustic Spitter, Warrior, Spewer and Charger | They burst into acid: kill them bunched up and far off |
| **Noxious Strain** | Noxious Scavenger, Noxious Spewer | Bites and webs slow your people. Break the Spewers first |

**Bots (Automatons)** are slow, but they stand off and form a firing line. They see the farthest.

| Enemy | Size | What to know |
|---|---|---|
| Trooper, MG Raider, Marauder | light | Fire from range |
| Rocket Raider | light | A rocket every few seconds |
| Brawler | light | Blades, and a run-up |
| Commissar | light | The troops round it hurry while it stands |
| Devastator | medium | The best range of the mediums |
| Heavy Devastator | medium, special | A shield in front, a machine gun over it |
| Rocket Devastator | medium | Barrages where the squad is thickest |
| Berserker | medium | Two saws. Faster once it is down to half its health |
| Scout Strider, Reinforced Scout Strider | medium | The driver sits behind a plate, open at the back |
| Gunship | medium | In the air, four rockets at a time. Use the ship gun |
| Annihilator, Shredder and Barrager Tank | heavy | Cannon, quad guns, and mortars from out of sight |
| Hulk Scorcher, Bruiser and Obliterator | heavy | Flame, cannon and rockets. The back is the way in |
| War Strider | heavy | Cannon at range, grenades over cover |
| Factory Strider | giant | Keeps dropping bots while it stands |

| Grouping | Who is in it | How to beat it |
|---|---|---|
| **Jet Brigade** | Trooper, MG Raider, Commissar, Assault Raider, Devastator, Hulk Bruiser and Hulk Scorcher, all with jump packs | Hit them before they land. The packs explode |
| **Incineration Corps** | Pyro Trooper, Incendiary Rocket Raider, Incendiary MG Devastator, Conflagration Devastator, Hulk Firebomber | Keep them out of flamethrower range |
| **Cyborg Legion** | Cyborg Hound, Radical, Agitator, Vox Engine | Kill the Agitator and the bots round it stand stunned |
| **Botnet Squadron** | Autonomous Strafer | Use the ship gun while it dives |

**Squids (Illuminate)** spread out and surround whoever they hunt.

| Enemy | Size | What to know |
|---|---|---|
| Voteless | light | Unarmed crowds. Whoever they hold is slowed |
| Watcher | light | In the air, unarmed. Seven seconds with the squad in view and it calls a warp ship |
| Overseer | medium | Quick shots with a rifle |
| Fleshmob | medium, special | Slow; soaks about 60% of every hit |
| Crescent Overseer | medium | Mortars the thickest bunch of your people |
| Elevated Overseer | medium | In the air behind a shield, lobbing charges |
| Stingray | medium | A fighter: a blue line on the ground, then the strafing run |
| Harvester | heavy | A charged beam. Its shield is a bubble that comes back |
| Leviathan | giant | The longest reach in the game |

| Grouping | Who is in it | How to beat it |
|---|---|---|
| **Vote Snatchers** | Wretch and Crusher, with only Voteless and Fleshmobs beside them | The Wretch dodges the first strike. The Crusher heals unless you keep hitting it |
| **Appropriators** | Obtruder, Veracitor and Gatekeeper, with Overseers and Harvesters but no Voteless or Fleshmobs | Break the shields and keep at them, or they come back |

Most of what comes at you is light; mediums, heavies and super heavies are rarer, and only so many can be on the field at once. Every enemy attack can miss, the melee ones and the beams included. Specials pay three times as much for a kill. A super heavy has to die before the pelican will land.

## Tips

- **Hit them from behind.** Every unit shows which way it faces: Helldivers have a visor at the front and a blinking backpack edged in their squad colour at the back; enemies have eyes or sensors at the front, and the bigger ones have a glowing weak spot on the back. Hits from behind do 1.5× damage, and 2.2× on heavies.
- **Critical hits** do double damage. Your orbital strikes crit most often (14%), then the ship gun (10%).
- **Everything can be destroyed.** Bases, the citadel, points of interest, enemy broadcasters, bug holes and dropships all go down to enough fire. Bases go down faster than they used to.
- **Bases close together work together.** Bases come in clusters, and the clusters get bigger and tighter later in a session and on higher difficulties. When one wakes, its neighbours turn out a few seconds later, and each one sends troops faster for every neighbour still standing. Take them out one at a time, and keep SEAF away from the ones you aren't hitting yet.
- **Watch for flares.** A patrol that spots the squad or gets shot may fire a flare. Kill the one holding it within about four seconds and no reinforcements come. If you're too late, **bugs** dig up out of a hole, and **bots** and **squids** arrive by ship. Troops the ship has just let down are shielded by it (a dashed ring) until it pulls away. Since 0.31:
  - **Bug holes** spill bugs a pack at a time for longer, so more come out in all. A fresh hole can't be blown shut for its first ten seconds (its health stops at a quarter, marked on its bar); after that, blowing it up stops the rest.
  - **Dropships** can be shot down while they hover low, for credits, but at least half of the troops still aboard climb out of the wreck, hurt.
  - **Warp ships** have a shield like a Harvester's: it soaks the first hits, and comes back after a few quiet seconds. Shot down, a warp ship takes everyone aboard with it.
  - **More than one at a time.** Later in a mission a flare can bring two holes or ships from different sides, and an objective's wave sometimes does too. Extraction always brings at least two when it's called (three late in a long mission), and its waves come from more sides the longer you wait for the pelican.
- **Range matters.** Everyone sees farther than they can shoot well. Shots at long range miss more and hit softer, and that goes for the enemy too.
- **Kill the super heavy.** Hit it with your heaviest strikes, from behind if you can. The Leviathan's shield comes back if you leave it alone, and the Factory Strider keeps dropping bots while it stands.
- **Dig in.** A foxhole costs nothing and makes troopers shoot faster. A manned Heavy Turret Nest, Lookout Tower or Propaganda Tower is worth more than a squad standing in the open.
- **A harvester's shield is a bubble.** It reaches out over the squids round it: anything you fire at them from outside hits the bubble first. Break it, or get inside. **Shields don't care about armour (0.26):** a Harvester's bubble, a squid heavy's own shield and the Leviathan's take every hit at full strength, rifle rounds included, so light fire strips them as well as anything. The armour behind them is another matter.
- **Read the briefing.** If a special grouping holds the ground, the briefing names it and says how to beat it.
- **Load supplies fast.** A full pod refills every stim and grenade, and a fast one makes the Helldivers hit harder and move quicker for a while. A half-loaded pod only gives half.
- **Pause to plan.** Press `P` (or the pause button on a phone) to stop the game without opening the menu. Look around the map, check where your teams are, then play on and make your call.
- **Use the map.** The tactical map has compass points and a lettered grid, so when the radio says "dropship inbound west" you know where to look.
- **Know your enemy.** Bugs swarm in from every side. Bots form a firing line and stand there shooting. Squids spread out and surround you.
- **Mind the ground.** Deep water can't be crossed on foot: go round, wade the shallows, or have SEAF throw a **light bridge** across. Mud, snow and sand slow everyone down. High ground helps whoever holds it: units on a rise see farther and hit harder. Press `H` to see it.
- **Patrols come from the bases.** Each base sends patrols out on a route of its own: bugs roam round their nest, bots march out and back, squids sweep a wide circle. They come over when they hear fighting. Destroy a base and it stops replacing its patrols.
- **Backup never stops at a mission site.** While the squad works an objective, a side mission or the extraction, the enemy keeps calling in more. Clearing the map doesn't stop it, but it only comes so fast. Keep the site clear from orbit.

## Difficulty

Pick a level from 1 to 15 on the **NEW OPERATION** screen (3 if you're new). **The operation stays at that level** (0.64). After each mission you pick the next from three offers: one at your level, one a level harder and one two levels harder, for that mission only and for more pay. An operation picked above level 6 starts with 2,500 extra credits for every level above it.

**RISING DIFFICULTY** (off unless you turn it on) makes the operation climb instead: about three fifths of a level every mission, an eighth more for every rank, and faster once the armory is all open. From level 3, missions 1 to 10 are at 3 4 4 5 6 7 7 8 9 10. There's no ceiling: past 10 the levels are **Super Helldive +1**, **+2** and so on. The briefing and the HUD show the level of the mission you're on, and **RESUME** shows the level of the next one. To change level, start a new operation, or replay a campaign chapter at another level.

Each level sets two things. **How many come**: patrols, backup, group sizes, how many can be on the field, and how often mediums, heavies and super heavies turn up. And **how far the war has gone** (the **War** column, in "war minutes"): the enemy's toughness, how hard it hits, how fast the pressure builds and how many heavies come out of the bases. With RISING DIFFICULTY on, the operation's own minutes add a little more to that. Higher levels pay more credits and more score, and your score block shows the level you picked and the highest you reached.

**How hard each level is (0.53.8).** Level 3 is easy, 6 is hard and 9 is very hard, and it goes on getting harder past 10. Two curves set it:
- **Between missions,** the level stays where you picked it while what you buy makes you stronger, unless RISING DIFFICULTY is on.
- **The mission curve, inside one mission.** Each mission starts at its level and gets harder as it runs: the enemy hits harder minute by minute, the field fills up, and the alert only ratchets up (every base destroyed, the objective done and the extraction called). It starts again from the mission's level next time.

In 0.64 levels 7 to 15 were brought down and levels past 15 made steeper. The sharp test bot, 15 missions a level (every objective against every enemy), with what it has bought by an operation's sixth mission; before, with what it had bought by the time the climb reached that level:

| Level | 6 | 8 | 10 | 12 | 15 | 17 |
|---|---|---|---|---|---|---|
| Won, 0.63 | 14 | 9 | 1 | 1 | 0 | 0 |
| Won, 0.64 | 14 | 15 | 13 | 12 | 7 | 1 |

`node test/curve.mjs` flies these. It is a bot: it compares versions, it doesn't say how a level feels.

In 0.53.8 the levels were re-spaced so each step is felt. Before, level 3 was nearly as far into the war as level 10, and only enemy numbers set them apart. The three enemies were also evened out: bugs (lighter hits, a slower charger that no longer outruns a Helldiver, smaller packs) had been the hardest at every level by far, while bots and squids hit too softly. A sharp bot on its first mission with a new player's kit (12 missions per cell):

| Level | Bugs | Bots | Squids |
|---|---|---|---|
| 3 | 11 of 12 won, 2 lives lost | 12 of 12, 1 lost | 12 of 12, 0 lost |
| 6 | 11 of 12, 8 lost | 10 of 12, 15 lost | 12 of 12, 8 lost |
| 9 | 5 of 12, 22 lost | 8 of 12, 23 lost | 4 of 12, 23 lost |

Before the change: at level 6, bugs won 3 of 6 and cost 22 lives against 3 for bots. In two whole operations from level 3, with the bot buying upgrades, it got through 15 and 16 missions, reaching level 16 or 17.

Left alone, the Helldivers mostly lose from level 3 up (about 5 of 18 first missions survive with nobody at the controls). Your fire support is what gets them through.

| Level | Name | Enemies | Mediums | Heavies | Super heavies | War | Credits and score |
|---|---|---|---|---|---|---|---|
| 1 | Trivial | 55% | 60% | 40% | 30% | 0 | ×0.75 |
| 2 | Easy | 60% | 64% | 47% | 38% | 9 | ×0.80 |
| 3 | Medium | 65% | 69% | 53% | 46% | 18 | ×0.85 |
| 4 | Challenging | 70% | 73% | 60% | 53% | 25 | ×0.90 |
| 5 | Hard | 75% | 78% | 67% | 61% | 31 | ×0.95 |
| 6 | Extreme | 80% | 82% | 73% | 69% | 36 | ×1.00 |
| 7 | Suicide Mission | 82% | 84% | 76% | 72% | 37.2 | ×1.05 |
| 8 | Impossible | 84% | 85% | 78% | 74% | 38.1 | ×1.10 |
| 9 | Helldive | 85% | 86% | 79% | 76% | 38.7 | ×1.15 |
| 10 | Super Helldive | 85% | 87% | 80% | 77% | 39 | ×1.20 |
| 12 | Super Helldive +2 | 87% | 88% | 82% | 79% | 39.5 | ×1.30 |
| 15 | Super Helldive +5 | 88% | 89% | 84% | 81% | 39.9 | ×1.45 |
| 17 | Super Helldive +7 | 120% | 109% | 113% | 116% | 45 | ×1.55 |

The percentages are shares of the full war the game is tuned on, which a rising operation reaches just past level 16. From level 9 up the enemy also gets heavier: fewer lights, more mediums and heavies. "Enemies" covers everything that brings them in: patrols, backup calls, group sizes and how many can be on the field at once. "Mediums" and "heavies" are how often they turn up among those enemies.

**Testing the balance.** `node test/difficulty.mjs` runs whole missions headless at each level for three kinds of gunner: nobody at the controls, a new player (the bot with slow reactions) and a sharp one (the bot at full skill), one mission per objective type. It checks that with nobody at the controls every mission from level 3 up is lost, and that the sharp gunner wins most missions at levels 1 to 3. `node test/difficulty.mjs session 3 16` plays one whole session from level 3 with the bot shopping between missions (add `0` to play it without upgrades), so you can see how far a gunner gets and what upgrades are worth.

## How a session works

**A session is an operation (0.37).** Quick Play and the campaign are each an operation, with one name for all its missions. In Quick Play you can name it yourself (0.45), or keep the one rolled for you. **Everything carries over from one mission to the next:** your credits, your rank, and everything you buy and equip in the armory. Quick Play's operation and the campaign's are saved apart, so starting one never loses the other.

Missions follow one another until one fails. A mission fails when **all 20 Helldiver lives are lost before the primary objective is done**, or the clock runs out before it is done. Retiring from the pause menu always fails the mission, even with the objective done, so you can't skip ahead by leaving early. Otherwise, once the primary objective is done, the mission counts whatever happens next.

**Leave for the main menu.** **MAIN MENU** in the pause menu (tap it twice in a mission) goes back to the title screen. The mission you were on doesn't count: your session goes back to how it was at the drop, and **RESUME** brings you back to the same mission. (0.41) The same goes if the tab is closed or the browser quits mid-mission: the run is kept as it was at the drop, with that mission waiting.

**Save slots (0.41).** **SAVE GAME** in the pause menu (in the armory, the briefing or a mission) saves your operation, QUICK PLAY or campaign, to one of three slots on this browser. Between missions it saves the run as it stands; during a mission, as it was at the drop, so loading it starts that mission over (nothing half-earned is kept). Once an operation is in a slot, it saves itself there again after every mission. (0.46) Every operation takes a free slot by itself at its first drop (if all three are in use, it asks which to overwrite, or deploys without saving), and an operation that ends, by choice or with a failed mission you don't retry, leaves its slot empty. **LOAD GAME** on the title screen lists the slots, with the chapter or operation, the missions done, the level, the rank, the credits and when it was saved. **LOAD** carries the run on from the armory. Loading over a run you have under way asks for a second tap, and **DELETE** asks for one too. Saves live in the browser's own storage (not a cookie). Clearing the site's data removes them, and they don't move between browsers or devices.

**End it yourself, and earn an SESF coin (0.44).** Once a mission has counted, **END OPERATION** is in the armory, on the briefing and on the debrief (tap it twice). It ends the operation there and takes you to the final score. Under the button it says what ending pays: **+1 SESF COIN**. The coin is kept on this browser. In any later operation's armory, **SPEND A COIN** turns every unlock or upgrade open at your rank into a free pick, except the **CLASSIFIED** ones. You can hold up to 3 coins (the button says COINS FULL then). Each operation pays once, even if it comes back from a save slot or a campaign checkpoint, and an operation that ends with a failed mission pays none.

**Retry a mission.** Every debrief has a **RETRY MISSION** button (tap it twice). It flies the same mission again: same map, same enemy, same bases and targets, same time of day. Your credits, upgrades, score and session time go back to what they were when you dropped. Use it after a failed mission to keep the session alive, or after a good one to go for a better score. A retry replaces the result you just got. If you don't retry a failed mission, the session ends.

Between missions the **armory** opens. Credits from kills, bases, targets, super heavies, the objective and extraction buy new orbital strikes and utilities, more loadout slots and upgrades for your orbitals, the ship gun, the UAV scan, SEAF, the buildables and the strike zone. The armory is split into tabs (**ORBITALS**, **HANGAR**, **SHIP**, **SEAF**, **BUILDABLES**, **CLASSIFIED**); a green dot on a tab means there is something in it you can afford. Every upgrade shows what it does **now**, what the **next** level adds, and its whole **path** level by level. The **SEAF Barracks** has no top level: each level puts more troops on the ground and costs a little more. A very long session earns enough to max out everything. (Sessions saved before version 0.13 that bought extra Helldiver lives get those credits back.)

**Ranks (0.25; 0.24 called them milestones).** Every mission you finish in a session raises your rank by one (0.40.1), from **Fresh Recruit** to rank 9, **Super Earth's Favorite Gunner**, at 9 missions, where it tops out. Each rank has a name (Certified Patriot, Liber-Tea Sommelier, Orbital Hobbyist, Senior Button Presser, Democracy Officer, Freedom Dispenser, Sky Marshal of Liberty, Grand Admiral of Managed Democracy). Each one pays a **level bonus** (400 cr at rank 1, up to 4,000 at rank 9) and opens more of the armory. You can see everything from the start, but what your rank hasn't reached is locked: its button says which rank it needs. A bar at the top of the armory shows your rank, one segment per rank, how far you are into the next one, and how many missions to go. Reaching a rank splashes a band across the debrief with its name, the bonus and what it opened; **SHOW ME** opens the armory on the right tab, where the new things pulse and say **NEW** until bought, and **LATER** leaves the debrief as it is. What comes when: from the start the smoke and EMS strikes, a 4th slot, the first gun, UAV and SEAF upgrades, bastions and turret nests; rank 1 the gas strike, the med drop, the walking barrage and more upgrades; rank 2 the **Pelican Fleet** and the first Eagles (the Hangar itself is open from the start), AP mines, napalm and the shield dome; rank 3 the 5th slot, the 380 mm, incendiary mines, the cluster and napalm Eagles, the sentry and the SAM site; rank 4 the railcannon, Eagle rockets and anti-tank mines; rank 5 the laser, the 500 kg and the artillery cannon.

**Classified (0.25).** Ranks 6 to 9 each declassify one over-the-top stratagem. Until then they sit in the **CLASSIFIED** tab with their names blacked out and the rank they need. Each has one level and is the gunner's alone (the Helldivers never get them): **Orbital Liberty Storm** (rank 6, 15 missions: thirty-six heavy shells over a huge area for sixteen seconds), **Eagle Squadron** (rank 7, 20 missions: every Eagle in the hangar in one long bombing run, for one of the Eagle's runs), **Democracy Lance** (rank 8, 25 missions: a beam far bigger than the laser, steered for twenty-two seconds) and **Super Earth's Final Word** (rank 9, 30 missions: one shot from the main gun that wipes out everything within 70 m, allies included, on a five-minute recharge). Ranks count for the session (a retry takes back a bonus with the result it replaces); the campaign will keep them for good.

**Campaign (in development, 0.27).** (0.53: *Operation Freedom Vista* has been replaced by *Operation Sweet Liberty*, ten chapters; see What's new. The cast, cinematics, saving and CONTINUE work as described here.) **CAMPAIGN** on the title screen opened *Operation Freedom Vista*, set on **Fronteria** in the Umlaut Sector, the real Helldivers 2 world: a desert oasis that was a nuclear test range in the First Galactic War, where Super Earth was building Class A resorts when the Predator Strain came out of the dunes in May 2186. It's told by Super Earth Special Forces command: General Ramzies gives the orders, KTL of the P.H.A.N.T.O.M. Helldivers is his second in command, Rudolph the Red's Tibit Tigers are on the ground, Neonboot of F.E.A.R. brings the Ministry of Science's read on the enemy, and Mota, the SESF Knight of Midnight, speaks for the Ministry of Defense. (0.37) Five chapters, all on the desert, each a kind of mission you haven't flown yet and each teaching something new on the radio as it comes up: **Vacation's Over** (get the construction crews out of the shelter), **Black Gold** (hold the test range's old oil pump while it fills), **The Long Night** (a downed survey shuttle's team lead, after dark), **Spore Season** (the citadel across the road to the launch site, with a spore spewer that blinds the destroyer; the keep and the spewer only fall to a Hellbomb) and **Freedom Vista** (the test range's old launch site, and a nuke for the hive under the landing field). Each one opens with a briefing and closes with a debrief, played like the tutorial's cinematics over Fronteria with the squad's four destroyers in orbit (0.27.2: a black drive block and long hull with bright blue light lines, drawn from the project lead's sketch), one per Helldiver, its colour on the mast beacon (won or lost, the debrief is different), and the cast comes on the radio through the mission: the drop, the first heavy, a flare, a super heavy, a big hit from orbit, lives running out, the objective, the pelican. A chapter starts an operation (after NEW OPERATION); the chapters after it are its next missions, and after the last one it goes on as usual. **Progress is saved on this browser (0.37):** a cleared chapter stays cleared and the next one opens; playing it carries on from where the chapter before was cleared, with the kit, credits and rank you had then, and **CONTINUE** picks a campaign run back up where you left it.

With RISING DIFFICULTY on, the war gets worse every mission: more enemies, tougher and harder-hitting, with more heavies. Upgrades are how you keep up, and every run ends eventually. With it off, the level stays and only the maps grow.

## Share your score

**The SESF feed (0.43).** Every operation is announced in the SESF Discord on its own, with no copying needed. It gets one line when it first drops, for example:

> 🛰️ Super Destroyer in orbit · Gunner **RAMZIES** starts **OPERATION STEEL HAMMER** · Difficulty 3 Medium

and the score when it ends:

> 💀 **OPERATION STEEL HAMMER** is over · Gunner **RAMZIES** · final score **23,456**
> 3 missions, 2 won · Difficulty 3 → 4 Challenging · 40:00 · fell on mission 3 (SQUIDS, DEFEAT)

It sends only what the post shows. **Settings > SESF feed** turns it off.

Every ending screen has an **after action report**, ready to paste into Discord: the debrief after each mission, the final screen when a session ends, and the end of the tutorial. Press **COPY FOR DISCORD**; copying never ends anything. It uses Discord's bold, so it reads cleanly in a channel:

```
**ORBITAL FURY · AFTER ACTION REPORT**
**IRON HARVEST** · Mission 2 · DIFFICULTY 4 CHALLENGING
Gunner KESTREL · BUGS · Tall-grass highlands · 18:42 on the ground
**Result:** OBJECTIVE COMPLETE
**Objective:** LAUNCH THE NUKE ✅ · Side 2/3 · Bases 3/4
**Kills:** 301 (gunner 188 · allies 113) · BILE TITAN KILLED
**Helldivers:** 6 lost · 14/20 lives left
**SEAF:** 22 lost
**Damage:** gunner 61% · Helldivers 27% · stratagems 12%
**Score:** 7,800 · operation 13,010 after 2 missions
Orbital Fury v0.39.1
```

A campaign chapter's report also names the operation, the chapter and Fronteria, and ends with the General's last word. The operation's report has the totals and every mission on a numbered line:

```
**ORBITAL FURY · OPERATION AFTER ACTION REPORT**
**IRON HARVEST** · Gunner KESTREL · **FINAL SCORE 14,210**
3 missions, 2 won · 35:00 · DIFFICULTY 3 MEDIUM
**Missions**
1. Mission 1 · BOTS · VICTORY · 5,210 · 214 kills
2. Mission 2 · BUGS · OBJECTIVE COMPLETE · 7,800 · 301 kills · BILE TITAN KILLED
3. Mission 3 · SQUIDS · DEFEAT · 1,200 · 88 kills · LEVIATHAN ESCAPED
**Totals:** 603 kills · 11 Helldivers lost · 41 SEAF lost · 1 super heavy killed
Orbital Fury v0.39.1
```

The reports are always in English, whatever language you play in. Your callsign is left out if you didn't set one.

## Give feedback

This is a work in progress, and feedback from players is how it gets better. Press **FEEDBACK (DISCORD)** on the title screen, the pause menu or the final screen, or join the **[SESF Helldivers Discord](https://discord.com/invite/qruRY4nkEz)**. Every post there gets read. Tell us what you played on, how far you got, what was fun, what was confusing or broken, and what you'd change. The version you played is on the title screen and under every mission's result.

## Credits

The same text is on the **CREDITS** screen in the game (title screen and pause menu), in English, French and Spanish.

**Created by** Robert Troumbley (RamziesSGXR), Head Admin of the Super Earth Special Forces: creator, design and development.

**Testing**

| Tester | Group | Role |
|---|---|---|
| KTL | P.h.a.n.t.o.m. Helldivers | playtesting, French review |
| rudolphtheredscare | Tibit Tigers Helldivers | playtesting |
| squally_wally740 | Super Earth Special Forces Helldivers | playtesting |
| Radio Controlled | Super Earth Special Forces Helldivers | playtesting |
| Muffin | Super Earth Special Forces Helldivers | playtesting |
| d3c4p1t4p3r | | playtesting, design feedback |

And every SESF member who has played, tested and sent feedback.

**From idea to launch**
- **2024: the idea.** Helldivers 2 launches, and across the community one wish keeps coming up: a gunship stratagem, an AC-130 circling overhead and raining fire for the squad below.
- **2024: the community.** The Super Earth Special Forces is founded around the same time and grows fast.
- **2024–2025: early experiments.** SESF tries other minigames, mostly Discord integrations, among them a community base-building game. It grew beyond what could be built and was set aside.
- **2026: a new direction.** Six months of changes in the SESF staff made one thing clear: the experience at hand was in web applications, sites built for friends and family. A game that runs in the browser played to that strength, and the picture of the game was already clear.
- **October 2026: first builds.** Orbital Fire Support reaches SESF testers within days of its first build, with a new revision almost every day.
- **30 October 2026: Orbital Fury.** The game takes its name, and its home at orbitalfury.com.
- **Today: in the field.** It runs well on phones, tablets and computers with nothing to install, so everyone could play and test it, the same way, from the start.

**Music.** By [Scott Buckley](https://www.scottbuckley.com.au), released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each track was edited for the game: shortened, evened out in loudness and saved at a smaller size. [music/CREDITS.txt](music/CREDITS.txt) records where each came from, its licence and what was cut.

| Track | Plays |
|---|---|
| [Legionnaire (2022 Remaster)](https://www.scottbuckley.com.au/library/legionnaire-2022/) | The title screen and the armory |
| [Decoherence](https://www.scottbuckley.com.au/library/decoherence/) | The briefing, and a mission while it is quiet |
| [Vanguard](https://www.scottbuckley.com.au/library/vanguard/) | A fight against Terminids |
| [Uprising](https://www.scottbuckley.com.au/library/uprising/) | A fight against Automatons |
| [Simulacra](https://www.scottbuckley.com.au/library/simulacra/) | A fight against the Illuminate |
| [Terminus](https://www.scottbuckley.com.au/library/terminus/) | A super heavy or a mothership in view, and the defence gun |
| [Hyperion](https://www.scottbuckley.com.au/library/hyperion/) | A win |
| [Shadows and Dust](https://www.scottbuckley.com.au/library/shadows-and-dust/) | A loss |

To swap a track, make the new file with `tools/track.sh`, change its line in `js/data/tracks.js` and its entry in `music/CREDITS.txt`. Use only music whose own page gives a licence that allows it. The CREDITS screen follows that list; this table is changed by hand. Posting a video of the game on YouTube? Put "Music by Scott Buckley, released under CC BY 4.0, www.scottbuckley.com.au" in the description, or the video may get a copyright claim.

**Sound effects** are synthesised as the game plays, from tones and noise.

**Art.** It is drawn in code: the terrain, troops, enemies, explosions, HUD and cinematics. There are no image files in the game, and none of it is an AI-generated image.

**Technology.**
- **Built with** JavaScript, HTML5 Canvas and the Web Audio API.
- **Nothing else in the game:** no game engine, frameworks or third-party libraries, and nothing loads from other sites while you play.
- **Build and test tools** (not part of the game): esbuild (MIT) and Playwright (Apache 2.0).
- **AI tools:** Claude (Anthropic), used as a coding assistant during development.
- **Hosting:** GitHub Pages, at orbitalfury.com.

**Inspired by** Helldivers 2 by Arrowhead Game Studios, published by Sony Interactive Entertainment.

**Legal notice.**
- Orbital Fury is a free, unofficial fan project. It is not affiliated with, endorsed by or sponsored by Arrowhead Game Studios or Sony Interactive Entertainment.
- Helldivers, Super Earth, Super Destroyer, SEAF and all related names, factions and settings are the property of their respective owners, and are used here only to refer to them. If a rights holder asks for anything to be changed or removed, it will be.
- The game is free, has no ads, sells nothing and collects no data: progress and scores stay on your device. The one exception is the SESF feed: when an operation starts and ends, it posts the callsign, the difficulty, how far you got and the score to the SESF Discord. Settings > SESF feed turns it off. It is provided as is, without warranty.

If you add an outside asset (a font, an image, a sound, a library), add it here and to the CREDITS screen with its author and licence.
