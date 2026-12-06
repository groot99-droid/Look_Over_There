# Farway: world bible v2

Built from the owner's answers to a planning questionnaire (2026-11-04 to 2026-11-06), then checked against this repo at commit 6c4bcb1.

Every line carries a tag.

- **[SETTLED]** the owner said it.
- **[BUILT]** verified in this repo, and a test covers it.
- **[MY CALL]** proposed by the planning assistant where the owner said "you decide" or left it open. Not confirmed; the owner may veto it.
- **[OPEN]** needs a decision from the owner.

---

## 1. Premise

- Farway is the generated world. Project Never Land runs it. A supercomputer in Secret Operations generated it and controls everything. [SETTLED]
- The world is an allegory for being taken. "Far Away" means taken, Never Land echoes the ranch, and being "noclipped" means being abducted. The Backrooms resonates because it is hard to accept how many people go missing, so it works as a quiet answer to a scarier real world. [SETTLED]
- The allegory lives in the mechanics. [MY CALL]
  - The lure is a job application: the drag-and-drop quiz, for the Intern and every other job.
  - Isolation is the empty city and the one apartment.
  - Surveillance is the cameras and the agents.
  - Confinement is the cell.
  - Control is the keycards and access levels.
  - The player's base weapon is the Error Deletion Ray, which no-clips a monster to another place. That is the same act as taking a person. Admin's red version, renamed "ATL X", deletes.
  - The showroom's name, "Look Over There" (the game's title until 2026-12-06, when it became esc-ZINE99), is the abductor's distraction line.
- Guardrails. [MY CALL]
  - No real names, cases or victims in the game.
  - Nothing graphic.
  - Show the machinery of taking people, never the harm.
  - Consider a short content note on first launch.
- The Neverland ranch is a real place. Keep "Never Land" generic in-game, with no direct reference.
- Different truths per area. [OPEN] Proposals are in section 9.

## 2. Tone: how to tell the three apart [SETTLED]

| Mode | Feels like | Where |
|---|---|---|
| Dreamcore | Happy and dreamlike, but fake | Overworld, the dreamcore forest and house, playground, tree house |
| Liminal | Off and empty but seemingly normal | City, hotel upper floors, mall, grocery |
| Backrooms | A mix of both, but hostile and stripped of navigability, built to disorient | Look Over There floors and chambers, the atrium anomaly maze, Secret Operations |

- The Overworld is plastic, like a simulation, and eerily beautiful.
- It has four skies: clear with no clouds, drifting anime clouds, sunrise and sunset, and a bright starry night. A game day is 15 real minutes.
- Film grain and a VHS look, both. Voice and text, both. Each game keeps its own walker scale, because it adds to the liminal oddness.

## 3. The map

```
FARWAY
|
OVERWORLD (hub, 10 minutes end to end)
|  table and chairs (spawn), Market, groundskeepers, playground (mini-games for money),
|  tree house, parking lot, Look Over There store, endless hills with physics toys,
|  fake 2D horizon, "more to come" facades
|
+-- LOOK OVER THERE doors ----> options: [Original] or [Going back in]
|        Original: B1 > L1 > L2 > L3 > L4, then walk out onto the parking lot
|        Going back in: top down L4 > L3 > L2 > L1 > B1, 4 chambers a floor, 20 waves
|
+-- bus station (just a ride) --> CITY
|        Hallam Row (jobs), apartment tower = HOTEL, mall, grocery
|
+-- road > forest > meadow with SHED > DREAMCORE HOUSE (Right Door, Wrong Exit, ~50 rooms)
|        shed and tree house lead to their own addons later
|
SECRET OPERATIONS (Project Never Land): hidden no-clearance entrance deep in the Right Door,
Wrong Exit maze, keycard doors everywhere else, hardest boss (The Registrar), Admin access
```

### Connector types you named [SETTLED]

| Connector | Used for |
|---|---|
| Stair door with lit hallway (built) | Look Over There floors |
| Painted-sky hall with an EXIT door | Every hall between worlds |
| Elevator (reused from the Intern) | Hotel floors; the apartment to every level |
| Service corridors and lifts | The hidden network; Intern, grocery back-of-house, Look Over There backstage |
| Bus ride | Overworld to city |
| Pool dive | Intern escape to Secret Operations; hotel sub-floor pools to B1 pools (a long way) |
| Vent crawl, stairs, door | Chamber to chamber in Going back in (all mixed) |
| Gate (built) | Overworld to games. Today the gates to Right Door, Wrong Exit and the Intern are solo only. |

## 4. Places

### Overworld [SETTLED unless tagged]
- v0 is built (session 6): finish the Original alone, press "Walk out" on the results screen, and you arrive at a table and chairs in the parking lot, facing the store, under a clear sky. Walking up to the glass doors opens the options screen: Original (starts a fresh round) or Going back in (session 8: it lands you in the first chamber, with its wave starting). In a room the host, the player in it longest, chooses for everyone (owner, 2026-11-28: "solo and party rooms"): the server closes the room and every player comes to a fresh room of that mode under the same code, where the usual countdown starts the round; the others' screens say who is choosing. [BUILT]
- Walking out of Look Over There onto the parking lot ends the Original. The results screen already shows place, time and your best time on this browser. [BUILT] Still to add: deaths (downs nobody revived), revives, a score that counts revives, an online ranking, a congratulations and a welcome to Farway. [SETTLED]
- A first-time player sees the whole Overworld at once, and new facades appear as things are added.
- The Market sells weapons, gear, food, keycards and cosmetics. It is also where lost ammo, consumables and perks are bought back (section 5).
- Groundskeepers maintain the hedges. They watch you or ignore you.
- The endless hills never get you further away. They hold little puzzles and toys you can kick around, with physics.
- The edge of the world is a fake 2D render of more world that looks real.
- You land back at the door you left after any game.
- The playground has real playground equipment, each a mini-game that pays money (section 5).

### Dreamcore forest and house [SETTLED]
- Road, then forest, then a meadow with the shed, then the house. The shed is in the forest, not in the Overworld.
- The shed is an entrance and a puzzle. The tree house is a puzzle and an entrance. Both lead to their own addons later.
- The house is much bigger inside.
- **v0 is built** (`shared/forest.js`, scenes `forest` and `meadow`): a signpost by the parking lot's north-west hedge walks you down the road (F, as the bus is taken; the Overworld's own road scene is still planned). The forest is a winding path north through pastel trees under a pink haze; a bright gap at its end leads into the meadow (you walk through it, and back out the meadow's south edge). The meadow has flowers, the shed beside the path (the owner's Meshy model, `models/world/shed.glb`; locked: its puzzle and addon come later) and the house at the end (the owner's "moonlit cabin", `models/world/cottage.glb`). The house's door is Right Door, Wrong Exit, solo only as its other gate is, and you come back out in front of the house. Both scenes are presence scenes: a party sees each other walk there. Blockout trees and flowers; no groundskeepers, puzzles or sounds yet. [BUILT]

### Look Over There [SETTLED unless tagged]

**Original (built).** A co-op round for 2 to 10 players, about 20 minutes, solo allowed. [BUILT]
- You climb B1, L1, L2, L3, L4 together and get out. One puzzle gates each floor.

| Floor | Puzzle |
|---|---|
| B1 pools | Three fuses, carried one at a time to the stair door |
| L1 offices | Two far-apart switches, each flip is loud and draws monsters |
| L2 | A 4-digit code, one digit on each of four notes the team finds |
| L3 white room | No monsters. An optional fuse box powers L4's doors early. |
| L4 showroom | The glass doors are shut unless the power is on. Then a 60-second alarm hunt, then out onto the parking lot. |

- Survival: crouch is quiet and halves how far monsters see you, but you cannot outrun them, so you hide and use doors. Doors can be closed, and a door you shut is shut for everyone.
- Health: 100 HP, 35 per monster hit. In a room you are downed, not dead: teammates revive you in 4 seconds, and you wake at the stairs after 45 seconds. Solo: die, wait 3 seconds, respawn at a random spot.
- Monsters are server-run: Sinew of the Abyss on B1, the Pale Traveler on L1, the clawed creature on L2, the first creature on L4, none on L3. Monster count scaling by player count is planned.
- Cameras sweep each floor, and monsters show on the team map only when a camera sees them.
- Five playable characters: plaid, suit, shorts, red, white. The suit is the agent model for Secret Operations. [SETTLED]
- The owner's own solo run took 36 minutes with about 23 downs on B1, so the numbers are untuned. [BUILT note]

**The base kit (built).** Three items, all non-lethal. [BUILT]

| Item | Primary | Secondary |
|---|---|---|
| Error Deletion Ray (the "noclipper") | Fires a ray that no-clips a monster to another place at least 15 m away and out of sight; it flickers, waits 4 seconds, then patrols again. A shot is as loud as running. 3 starting rounds, 9 max. | Aim and zoom |
| Cloak | Monsters cannot see you beyond 1.5 m but still hear you. About 15 seconds of use, 45 to recharge. | Short circuit: stuns every monster within 8 m for 5 seconds, then the cloak is dead for 5 minutes |
| AFK Beacon | Roll it up to 12 m. For 25 seconds monsters within 30 m go and idle around it. | Reverse: monsters run from it for 12 seconds, then group up round it. Once per beacon. |

- Controls: Y takes out the gun, cloak or beacon (tap rotates, hold opens a wheel). Shift or left-stick click crouches (toggle). R or right-stick click runs (hold). RT or left click uses what you hold. LT or right click aims the gun. X is action.
- Q and E (LB and RB on a controller) are consumable slots, empty today. That is where the arsenal's consumables and the dealer items will go.
- Loot today: B1 has 8 lockers, each holding one ray and one cloak, taken once. Ammo packs lie on every floor (3 rounds each). Two beacons per floor.
- The existing locker is a one-time pickup. The Going back in locker is a loadout station. They need different names. [OPEN]

**Going back in.** [SETTLED]
- A 20-wave run: 5 floors, 4 chambers each, top down: L4, L3, L2, L1, B1. A chamber is as big as an original floor, and the 4th always has the stairs down.
- Version 1 is 4 chambers per floor with no randomness yet. The existing floor is one of the four, so that is 15 new chambers.
- Each chamber has one wave, triggered on entering. The rest is quiet time: find objects, puzzles, loot, build defences, explore.
- A chamber is cleared by all of these: missing objects, puzzles, kill count, surviving a timer.
- Chambers connect with any mix of vent crawls, elevators, stairs, doors and painted-sky halls.
- Unkillable threats: crushing walls, floor is lava, high tides, toxic gas, moving chainsaw blades. Special entities come later.
- Soft pressure: light, battery, a noise meter, hunger.
- Doors can be closed, trapped or barricaded. Doors only.
- You can crawl into vents. Monsters never use them.
- Safe houses on every floor hold a shop, stash, save, crafting and a respawn point.
- Lockers sit one per safe house and one per chamber. They show your loadout, let you change it, and return your gear for free after you die.
- Money comes from clearing chambers and from every kill and revive. Level comes from achievements.
- Own save, with money and items shared. Online leaderboard per run, plus personal and overall bests.
- Lethal weapons are bought at the Market. The arsenal is in section 5.

### City [SETTLED unless tagged]
- Open streets plus interiors. 15 real minutes a day. Needs: hunger and sleep. Food comes from the grocery by cart and checkout. A bed saves and skips the night.
- At night stores close. There is a grace period until midnight, then everything turns dangerous. Unkillable monsters come out and you must get to your apartment. The mall can lock you in.
- The stalker is the city's creature. It never touches you while you look at it. If you ignore it too long while alone, it grabs you and bites your head off. It is the only monster that follows between areas.
- Threats are separate: stalker, agents, cell (a puzzle escape), death. You can also get into trouble by stealing or being seen on camera in a restricted area. Anomalies are both spot-and-report and avoid.
- NPCs: mannequin-like figures and people with routines. The lit windows are a mix of decoration, NPC apartments, apartments you can visit and things watching you.
- Apartment computer: job search, mini-games, mail, news, bank, map.
- Applications are a drag-and-drop quiz. Answer wrong and you are rejected, answer right and you are accepted. One application at a time.
- The player is whoever they choose. Customisable: name, face and body, clothes, starting gear. The Intern and every other role are jobs the player takes.

**City v0 plan (session 9).** Slice 1 is built: a bus stop in the Overworld's parking lot takes you to `street`, a blockout of Hallam Row (road, sidewalks, shop doors with signs, the apartment tower's entrance, lamp posts, a bus shelter), with a 15-minute game day and the first half of the night rule (stores close). The clock starts at 08:00 on day 1, runs only while you are on the street (leaving by the bus pauses it; a reload starts again at 08:00), and stores are open 08:00 to 20:00. Solo only. No art exists, so it is boxes. Slice 2: the apartment interior with its computer is built (the tower door opens into it; four pages: mail, news, job search, map). The danger after midnight is built too (one stalker on the street from 00:00 to 06:00, frozen while you look at it, a blackout wakes you at 06:00 in your apartment, the bus does not run, a bed skips the night). Defaults: no death and no penalty in v0, the stalker is the only night threat (the other unkillable monsters in the owner's note are not built) (20:00 to midnight is the grace period; the owner's wording is "everything turns dangerous" at midnight, taken as 00:00 to 06:00). Slice 3 (its own PR, stacked on this one): the Intern's job at 666 Hallam Row through the shared application quiz: apply on the computer, a wrong answer is a rejection until tomorrow, an acceptance sets `job_intern`, and the door of 666 then starts a shift (the Intern game). Defaults: the quiz is three rounds (sort tasks, match a form to a day, an ungraded intrusive round), rejection waits one game day. Slice 4 (stacked on slice 3): hunger and the grocery. Hunger drains with the City's clock over 36 game hours, warnings at 30 and 10, fainting at 0 wakes you at home at 06:00; the grocery behind the street's door is open by day, with a cart (8 items, 2 without), four foods, a checkout, and the food going to a fridge in the apartment; you start with $20; the computer has a Bank page. Slice 5 (stacked on slice 4): pay by performance. The Intern game reports how the shift went and the pay follows it: a base by ending (ASSIMILATION $20, RETAINED $14, PENDING $8, EXPULSION $4), plus $1 per point of conformance, minus $1 per point of friction, $0 to $30, and nothing for quitting. Defaults: those numbers; an expulsion does not cost you the job. Slice 6 (stacked on slice 5): the other four jobs. Each has its own application quiz and flag; you can hold several jobs; their shifts are stubs (a screen, 4 hours and flat pay, 3 hours in the evening for the museum guard) until each job's game is built. Slice 7 (stacked on slice 6): saving. The bed saves the City to the browser (by day it only saves; from 20:00 it also skips the night) and a reload resumes from the last save. Defaults: the bed is the only save point; no New Game control yet. Slice 8 (stacked on slice 7): the three city anomalies from section 9, as blockout. A PHARMACY sign on the filler building across from the mall changes one letter each time you walk past it; six pedestrians stand on the sidewalks while the stores are open, all facing up the street toward 666, and are gone when the stores close; after dark a single lit window hangs high over the grass past the east side's last building, where there is no building. Defaults: they are drawn only (nothing to bump into, no interaction), the sign's changes are not saved (a reload puts PHARMACY back), and the pedestrians stand still. Slice 9 (stacked on slice 8): New Game and the save line. The bank page says when the City was last saved (or that it has not been); a sixth computer page, SYSTEM, has New Game, which asks twice and then forgets the City (the save, every job, money, the fridge, the clock, the sign) and starts it again at 08:00 on day 1 with $20. Defaults: New Game is only on the apartment's computer; it keeps the Original's flag and everything outside the City. Slice 10 (stacked on slice 9): the stalker follows you. At night only the street and your apartment are open (the stores shut at 20:00, the bus does not run), so following means it no longer goes away when you go in: if it is out, it waits outside the tower's door, 14 m up or down the street on the side it came from, and is there when you step out (a toast warns you). The apartment stays safe. Defaults: it waits 14 m away (its closest spawn distance), it is gone at dawn, after you sleep and after a blackout, and it follows only between the street and the apartment. Slice 11 (stacked on slice 10): the trash truck worker's game, the first job game after the Intern. The route is Hallam Row: starting the shift at 41 puts eight green bins at the kerb; F at a bin empties it and F back at 41 clocks you out. It keeps the stub's hours (4, starting between 08:00 and 16:00) and is paid by performance: $2 a bin and $4 more for the whole route clocked out on time ($20 at best, the stub paid $10). Running out of time or leaving the street (the bus, a door) ends the shift and pays the bins only. Defaults: those numbers, the eight bin spots, no truck yet (you walk the route), and the bins collide with nothing. Slice 12 (stacked on slice 11): sleep as a need. Rest (0 to 100, on the HUD after the money) drains while you are awake in the City, so a full bar lasts 20 waking hours; it warns at 30 (tired) and 10 (exhausted), and at 0 you pass out and wake at home at 06:00. The bed refills it: 12 an hour asleep, so a night from 20:00 fills it; by day, when you are tired, the bed lets you nap for 3 hours (and saves). Rest is saved. Defaults: those numbers; you start the City at 90; passing out, fainting or being caught leaves you at 60 at least; being exhausted does not slow you down yet (the walking speed is in the physics region, which this slice does not touch). Slice 13 (stacked on slice 12): the mall locks you in. The street's MALL door opens by day (08:00 to 20:00) into a blockout atrium: a dry fountain, two benches and eight shuttered shopfronts. Unlike the grocery, nobody shows you out: at 20:00 the lights go down to the emergency lights and the doors lock with you inside until 06:00. The clock, hunger and rest run as usual, the stalker cannot come in, and a bench lets you sleep through to 06:00. Defaults: locked until dawn (06:00), not until the stores open; the benches do not save (only the bed at home does); no shops open inside yet. Slice 14 (stacked on slice 13): the museum night guard's game. With the job, 108's door between 20:00 and 21:00 starts a 3-hour shift in the galleries, a blockout hall with six statues on plinths. The statues follow the stalker's rule: the one you look at never moves, and the others, out of your sight, step off their plinths one step at a time (three at most) and turn to face you. F next to a moved statue sets it back. At the end of the shift you are back on the street, paid $2 for each statue on its plinth and $1 for each you set back (up to $8): $20 at best, against the stub's $16. Walking out early, fainting or passing out loses the shift and pays nothing. Defaults: those numbers, a statue moves every 9 seconds it is not watched, the statues cannot hurt you, and they are drawn only (you can walk through them). Slice 15 (stacked on slice 14): reporting the anomalies ("spot-and-report"). You spot one by seeing it yourself: the PHARMACY sign once it has changed, two or more of the pedestrians at once by day, the lit window at night (a line on screen says you noticed). The computer has a REPORT page (key 6; SYSTEM moves to key 7) with six reports, three real (the slice 8 anomalies) and three that are not (a streetlight that follows people home, a door that was not there yesterday, a bus driver with no face). A true report of something you have spotted pays $5, once each; a report of something unreal, or of a real thing you have not seen yourself, is false and costs $2. What you have spotted and reported is saved; New Game clears it. Defaults: those numbers and the three decoys; no cost for looking. Slice 16 (stacked on slice 15): the factory floor worker's game. With the job, 330's door between 08:00 and 16:00 starts a 4-hour shift on the factory floor, a blockout hall with one conveyor belt and three bins (gears, bolts, springs). A part comes down the belt every 4 seconds in a fixed mixed order; F by the belt picks one up (one at a time), F at a bin drops it in, and what reaches the end of the belt falls into the reject chute. Pay: $1 for each part in the right bin, $1 off for each in the wrong one, from $0 to $20 (the stub paid $12). Walking out early, fainting or passing out loses the shift. Defaults: those numbers, the belt's speed (0.8 m/s, 20 s end to end) and no cost for missed parts. Only the lab is still a stub. Slice 17 (stacked on slice 16): the laboratory worker's game, the last of the five jobs. With the job, 214's door between 08:00 and 16:00 starts a 4-hour shift in the lab, a white blockout room with five stations (sink, scale, centrifuge, freezer, log book) and a sealed door on the north wall marked "B2 · AUTHORISED STAFF ONLY" (the way toward Secret Operations, not built). Each procedure card, shown on the HUD, names three stations in order; F at each in turn does the card, and F at a wrong station spoils it (the toast says which station it wanted) and the next card comes up. Pay: $3 a card done, $1 off a card spoiled, from $0 to $20 (the stub paid $14). Walking out early, fainting or passing out loses the shift. Defaults: those numbers, three stations a card, no time limit per card. Every job now has its own game; the stub shift screen is no longer reached (its hours, `STUB_SHIFTS`, still set when each shift can start). Slice 18 (stacked on slice 17): pedestrians with routines ("people with routines"). By day, each of the six pedestrians walks a short beat up and down its sidewalk (3 m either side of where it stood) while you are not looking, and stands still the moment it is in your view; they always face up the street, even mid-step, so whenever you look they are all facing the same way. At night they are gone and their routines stop. Spotting them for the REPORT page uses where they are now. Defaults: a 3 m beat at 1.2 m/s, no turning, no collisions, not saved (a reload puts them back where they started). Slice 19 (stacked on slice 18): stealing and the camera ("you can also get into trouble by stealing or being seen on camera"). A security camera high on the grocery's north wall sweeps to and fro (40 degrees each way every 12 seconds); its red light shows where it is looking, and it watches the door about a third of the time. Walking out of the door with what you have not paid for: if the camera is turned away you keep it (it goes to your fridge, like a purchase); if it is on you, you are fined $5 plus what it would have cost (never more than you have) and it goes back on the shelves. Being shown out at closing still puts everything back. Defaults: those numbers, the camera only in the grocery, no record of thefts and no police yet. Slice 20 (stacked on slice 19): the City HUD's layout. With rest and the job games the needs line had grown long enough to run into the toast at the top of the screen. The needs now sit on one line and what you are doing (a cart, a route, a shift's statues, parts or card) on its own line under them, wrapping inside the HUD's width; while the City HUD is up the toast sits below it (further down on narrow screens). Outside the City the toast is where it always was. Slice 21 (stacked on slice 20): the watchers ("the lit windows are a mix of decoration, NPC apartments... and things watching you"). At night three of the street's lit windows (one on the filler block across from the mall, one at 330, one high in the apartment tower) have a dark figure against the lit glass that turns to follow you (the buildings are solid blockout boxes, so it stands just in front of the pane as a silhouette) as you walk past; by day they are gone. Seeing one in front of you within 30 m spots it, and "Someone in a lit window who turns to watch you" is now a fourth real report on the REPORT page ($5, like the others). Defaults: three windows, drawn only, no other effect yet. Defaults: those numbers, no stealing, no penalty for fainting, nothing saved. Left out of slice 1: hunger and sleep, the stalker, NPCs, any interior (the doors say "nothing inside yet"), saving the clock, multiplayer in the City. Decisions taken by default: the street is the manifest's `city`/`street` scene and the other `jobs` area stays planned (Hallam Row's doors are on `street` for now); `Press F` is the action key in new prompts because that is what the game binds (older prompts say E).

**Hallam Row, the jobs street.** The Intern's company is already at 666 Hallam Row in the game. [BUILT] The other addresses are a proposal. [MY CALL]

| Address | Job | Notes |
|---|---|---|
| 41 Hallam Row | Trash truck worker | Municipal sanitation depot. The job is on the street, along a route. |
| 108 Hallam Row | Museum night guard | A small museum where everything comes alive at night. |
| 214 Hallam Row | Laboratory worker | The nearest job to Secret Operations. |
| 330 Hallam Row | Factory floor worker | |
| 666 Hallam Row | The Intern | The last number on the street. |

- The numbers climb as the jobs get stranger, and new jobs fill in between. The street gets longer as you unlock addons.
- Pay scales with performance. Job games are their own addons, mixed with the Intern's engine and chamber tech.

### Hotel tower [SETTLED unless tagged]
- It is the apartment tower. Order from the bottom: sub-floor pools, lobby, floor 1 (motel), floor 2 (green carpet), floor 3 (apartments), roof.
- Entry: street, lobby front, a back door past the deli area under the loft, a narrow hall into the atrium. The atrium is the hub. Each floor has its own section of the atrium and you move between floors by elevator.
- Floors 1 and 2: 20 openable doors each, two levels joined by a staircase, each level a scene, rooms loaded in when opened. A Hello Neighbor style game. The neighbor is a hotel resident and the stalker. It guards a secret about the hotel.
- Floor 3: 10 doors on one level. Peaceful. Every player gets an apartment, and up to 10 players share the floor. The others hold other players, clues, empty rooms. The roof is the upper level: city skyline, a puzzle and a safe house.
- Sub floor: 11 separate pool scenes, peaceful with puzzles. Connected underwater to B1's pools but separate pools, and you must beat many levels to travel between.
- Lobby: peaceful, a hub with shops. Shady dealers sell items that change gameplay (section 5). It also has puzzles.
- Atrium anomaly maze: separate scenes off the atrium, one-way routes, you leave only by solving. Photos: IMG_2988, 2989, 2990, 2910, 2986, 3015, 3036. The elevator can glitch you into it.
- Facade doors that do not open are places for future features.
- Photos assigned: floor 1 corridor IMG_2999, Room 1 and Room 2 are two rooms, floor 2 dining IMG_2903 and reception IMG_2984 are hand-built key rooms, IMG_2985 is a hand-built key room and PNG image is a redesign of it. The escalators and the other staircase are separate places.

### Mall [SETTLED]
- Old and abandoned, and also being built. Nobody visible, scaffolding only. Themed wings: bookstore, cinema, entertainment.
- Shops you can enter: the bookstore, its front desk and the cinema lobby.
- IMG_2909 and IMG_3012 are scenes. The other painted-sky spaces are hall connectors. IMG_2991 and IMG_3014 are one scene. IMG_3008 and IMG_3010 are one scene.
- Mannequins are monster, set dressing and NPCs. The mirror bathroom is a portal and a puzzle.

### Grocery [SETTLED]
- Open by day and abandoned by night. Three scenes, plus basement, back-of-house, staff areas, more aisles, a second floor. It is the same room as the end of Right Door, Wrong Exit and a bigger version. The red-cart clearing is IMG_3027.
- The back-of-house door to Secret Operations is a staff door, a freight lift and a keycard reader.

### Right Door, Wrong Exit [SETTLED]
- About 50 rooms. Rooms are remade larger and psychedelic. Super Liminal style: object distortion, perspective shifting, off-looking objects, distorted halls, multi-choice navigation, psychological puzzles, environmental storytelling. Room mini-games also become gates. Every door is different, with fixed exits.
- The notebook is a graph of connections, not of space.
- No true exit. Each completed room builds to a finale: the map opens into hide and seek. You win by hacking the computers to turn off the cameras. A swarm of secret agents arrives late. After beating it, you can play with friends.
- One ending, many exits.
- Hidden Secret Operations entrance: a room that repeats, or a door visible from one angle.

### Secret Operations (Project Never Land) [SETTLED unless tagged]
- A shooter. Fight the bad guys, destroy the base. It reuses and reskins Look Over There with weapons and gear carrying over. Agents are the suit character.
- Entrances: one hidden with no clearance, the rest need a keycard. Keycards are tiered by progress and very expensive at the Market.
- Admin access: noclip, spawn items, teleport, delete players and monsters. Unlocked by beating the hardest boss. The game does not end.
- The control room with a single chair in a cell: you are watched if caught.
- Sections before the boss are open-ended.

**The boss: The Registrar.** [MY CALL] The supercomputer that generated the world, in the green zone with the pink stripe.
- It runs on the world's own rules, turned on you. It sees through cameras, files people, and no-clips them away.
- Arena: a long green server hall with the pink stripe on the walls, the control room and cell at one end, cameras on every wall.
- Phase 1, Intake. Cameras and agents. You cut the breakers and smash cameras to blind it. Damaged cameras can hurt you.
- Phase 2, Processing. It "files" players: it no-clips each player to a random place in the base. You have to get back, and the cell is a puzzle room you must solve to leave.
- Phase 3, Release. The arena's sky and geometry glitch, like the four Overworld skies failing. You fire at the server racks while it deletes the floor under you.
- Win: its core is destroyed and you gain Admin access. Farway keeps running, but the world now answers to you.

## 5. Systems

The rules for every item (the arsenal, consumables, dealer items, food, the med kit and Spicy Brew) are proposed in `docs/ITEMS.md` (session 18), for the owner to critique.

**Money.** Job pay by performance, chests and piggy banks in Right Door, Wrong Exit, chamber clears, kills and revives. Level is based on how much of the game you have beaten, marked by achievements.

**Death in Going back in.** [SETTLED]
- The locker returns your weapons and gear for free: the ray, cloak, beacon and your arsenal loadout.
- It does not return ammo, consumables or perks. You buy those back at the Market or a safe house.
- Starting prices (numbers to tune): ammo cheap, consumables mid, perks expensive. [MY CALL]

**Master arsenal (10 weapons, 3 consumables).** Pneumatic bolt driver, hunting crossbow, propane flamethrower, stun-baton capacitor, almond water aerosol rocket launcher, optical laser pointer dissector, hydraulic rebar shear, sound-amplified frequency horn, moth jelly dart, spring-loaded gravity gauntlet. Consumables: almond water land mine, compressed-air nail-bomb tripwire, phosphor-core incendiary flash-vial. These all need their own ammo rules, since today only the ray has rounds. Several names come from Backrooms community lore (almond water, deathmoths). That wiki is believed to be CC BY-SA, so attribute it if any text is lifted.

**Dealer items (fictional names from the start, effects everywhere).** The downsides were accepted by the owner ("use those"). Durations are starting numbers. [MY CALL]

| Item | Effect | Downside | Duration |
|---|---|---|---|
| Green plant | Slower, hungrier, all enemies become passive, 64-bit waving filter | Slowness and hunger | 5 min |
| Paper tab | Fast, mushroom effects, plus the wave filter | A longer, harsher crash | 5 min, then a 2 min crash |
| Mushrooms | A wavy, weirder world, in a good way | Unreliable depth: jumps and throws land off target | 3 min |
| White powder | Faster and stronger | A crash afterwards: slower, weaker, louder, as long as the boost | 60 s boost, 60 s crash |
| Alcohol | Funny walk and run, wobble grows with each drink, 5% less damage per bottle | Blackout at 5 drinks for 15 s, impossible to aim stably | per drink |

**Playground mini-games.** Each pays money by performance and doubles as a physics test. The list is an expansion of the owner's "real playground". [MY CALL]

| Equipment | Mini-game |
|---|---|
| Swing | Pump with good timing to reach the highest arc, then jump off at the peak for distance. |
| Slide | Steer a fast line down, picking up coins, fastest time wins. |
| Seesaw | Keep the plank level for 30 seconds with a partner or a groundskeeper. |
| Merry-go-round | Stay on as it spins faster. |
| Monkey bars | A stamina traverse. |
| Sandbox | Dig for coins against a timer. |
| Spring riders | Bounce onto targets. |
| Climbing frame | Climb a route to a prize. |

**Physics.** Kickable balls and toys, pushable furniture, throwable items, dropped loot, doors and barricades, water. Not ragdoll monsters. Applies everywhere. The playground is the best first test.

**Monsters.** Every monster has a custom kill animation, and the number of hits to kill you differs by monster. After a kill: depends on the monster, fade to a random respawn spot, a stats screen, a short replay.

**Cameras.** A sighting sends agents and sounds an alarm in that area, only in restricted areas. Cut the breaker or smash cameras: they stay damaged until fixed, and this can hurt players. Agents are killable.

**Co-op.** Parties group by game so friends can join whenever, like Roblox's multi-lobby system. Hide and seek with friends: either side seeks.
- Built: rooms of up to 10 on a Node server, with the monsters simulated on the server at 20 Hz. [BUILT]
- Room size is 10. Co-op inside the games is optional: players enter any game alone or together, and friends can pop in at any time, so a party of 10 can split across levels and games. Today the gates to Right Door, Wrong Exit and the Intern are solo only. [SETTLED]
- A death is a down nobody revived. Revives given are counted and add to the total score. [SETTLED]

**Accounts and saves.** Account-based. Checkpoints plus beds and safe houses. Achievements plus a found-things list. Online leaderboard. None of this exists yet. The best time is stored per browser.

## 6. Scene budget (rough)

| Area | Hand-built | Templated or reused |
|---|---|---|
| Overworld and forest | about 6 | |
| Look Over There original floors | 5 (exist) | |
| Going back in, version 1 | 15 new chambers | 5 existing floors |
| Right Door, Wrong Exit | about 43 new rooms | 7 exist |
| Hotel | about 35 scenes | 50 rooms from a handful of layouts |
| Mall | about 18 scenes | connectors |
| Grocery | about 5 scenes | |
| Secret Operations | about 12 scenes plus boss | reskinned chambers |
| Job addons | 4 to 5 games | |

This is on the order of 150 hand-built spaces. The photos are all AI-generated, so they are references to recreate. Use them as textures only after checking the generator's terms.

## 7. Technology and plan

- **Corrected from v1:** there is already a backend. A Node server (`server/server.js`, a Dockerfile, deployed to Railway) runs rooms of up to 10. It simulates the monsters per floor at 20 Hz, owns each player's HP, rounds and downs, and has message rate limits. The rules are shared with solo play in `shared/`. [BUILT]
- **What the server lacks for the plan:**
  - accounts and saves;
  - an online leaderboard (best time is per browser);
  - parties that split across levels and games, and join at any time;
  - gates and addons inside rooms.
- **The key integration point.** The server accepts only the five floors (`FLOORS` in `shared/world.js`, plus the puzzle and loot tables). New scenes, chambers and addons must be added there, so the manifest must drive that list or every addon needs a server change.
- **Unverified:** a real controller, the live site after the merge, Safari, and the speeds. The unit tests pass; the browser flows were not all driven.
- The owner's stated order: connection system and shared save, then the physics decision, then the Overworld from the existing exterior, then the options screen and safe houses, with a world manifest soon. Overworld, city, manifest and physics come before the hotel, mall, grocery, Going back in and Secret Operations. [SETTLED]
- Weeks to months, no time limit, the owner and the planning assistant, one repo. [SETTLED]
- Backend decided: PostgreSQL on Railway (Hobby now, Pro when needed), anonymous start and Discord sign-in, audience 18 and over. See `docs/BACKEND.md`. [SETTLED]
- Addons are folders in one repo, loaded on demand through the manifest. [SETTLED]
- A small editor for doors, spawn points and links. [SETTLED]

## 8. Version 0 [MY CALL]

The smallest version where the world feels real:
- Finish Look Over There, walk out onto the parking lot, and get the results with deaths and the welcome to Farway.
- The Overworld with the table, store, parking lot, one sky mode and the road to the forest.
- A bus to one short city street with the apartment, the Intern's job at 666 Hallam Row, the grocery and the night rule.
- Everything else as a facade, reserved in the manifest.

## 9. Proposals for what you left open [MY CALL]

- Three city anomalies: a shop sign that changes one letter each time you pass; pedestrians that all face the same direction; a lit window in a building that is not there.
- Intern application questions: sort tasks, match a form to a day, then slowly more intrusive ones (who knows where you are, who would notice if you were gone).
- Secret Operations reskin: all five floors' chamber pools plus unique lab and corridor sections.
- Off limits: real names and cases, graphic harm, real-money gambling, committing keys, and changing the original floors' collision data without the tests.
- Lore: the Overworld is the holding area, a safe-looking world that makes the taken feel fine. Red means flagged by the system. The hum is the servers. The final secret is that the player was taken too.

## 10. Still open

1. Settled 2026-11-24: the score formula stays (`docs/ROUND.md`, RND-27) and a board ranks by score, the faster time breaking a tie.
2. Settled 2026-11-24: the Going back in locker is called the Lost and Found in the game.
3. Ranking: deaths, an online leaderboard and accounts need a backend the owner has not chosen yet.
4. Company names for the Hallam Row jobs, if you want them.
5. Lore truths per area.
6. How the arsenal's ammo works, since only the ray has rounds today.
7. The Intern's redesign.
