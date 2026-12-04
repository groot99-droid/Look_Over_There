# Mini-games

Twenty-six small games stand through the world: locks to pick, terminals to hack, a dealer's table, the playground's equipment, three games on the apartment computer. Each is an overlay over the page: you walk up to its sign, press F, play, and are paid in the City's money. This file is the contract every one of them is built against.

Status: the framework and all 29 games are built (the lock-picking ones are one base and four descriptions: section 7a). The four `rdwe_finale` hack placements are not shown yet (that room runs inside its own game), and nothing in the world reads the saved clears and flags yet.

Some of them are played **in the 3D world** rather than in the overlay (section 6a): you step onto the equipment and the camera and the moving parts animate in the scene. The swing is the first and the reference.

Three rules come from the other documents and are not open:

- **No physics.** `docs/PHYSICS.md`: nothing that pays may read a physics object. Every game is timing or logic on a screen of its own. The playground's swing as a game does not read the swing in the world: when it is played in the world (section 6a) the rules move the seat, never the seat the rules.
- **In-game money only, nothing graphic.** `docs/WORLD.md`, off limits. The wager games stake $1 to $10 of the City's money, and a table stops paying after its cap for the day.
- **The rules decide, the view draws.** A view never changes the state itself and never reports a win the rules did not work out.

## 1. The parts

| File | What it is |
|---|---|
| `shared/minigames.js` (+ test) | The catalog of the 29, `placements(sceneId, doc)`, `settle(...)` with the daily caps, the saved state. Pure. |
| `shared/mg_<id>.js` (+ `shared/mg_<id>.test.js`) | One game's rules. Pure: no DOM, no `Math.random`, no clock. |
| `mg/<id>.js` | One game's view: draws the rules' state inside the element it is given, turns actions into rule inputs. |
| `mg/host.js` | The `#mg` overlay: keyboard, Xbox controller and on-screen buttons become the same actions; the stake picker; the result card and the pay; play again and leave; the "not built yet" card. |
| `index.html`, the region between `MINI-GAMES: BEGIN` and `MINI-GAMES: END` | The glue: signs, the F prompt, the pause, the pay through `payNeeds`, the save, the computer's GAMES page, the `?mg=` hook. |
| `shared/lockbase.js` (+ test), `mg/lockbase.js` | The lock base: the rules and the view of every lock-picking game (the Lock pick, padlock, vent grille, cell door). Section 7a. |
| `mg/world.js`, `shared/mg_world.js` (+ test) | The in-world runner (section 6a): the phases, the rider's camera, the HUD, the result card, the pay; and its pure helpers. |
| `mg/w_<id>.js`, `shared/mgw_<id>.js` (+ test) | One converted game's in-world view, and its geometry kept pure (section 6a). |
| `tools/minigames_test.mjs` | The browser test: plays `lockpick` to a win with key presses, plays each lock variant, opens every game of the catalog, drives the in-world flow, the touch buttons and a controller. |

`mg/` is served wherever `shared/` is: `server/server.js` (`SERVE`), the `Dockerfile` and `.github/workflows/pages.yml`. `server/dockerfile.test.js` checks all three.

## 2. The rules contract: `shared/mg_<id>.js`

```js
export function start(rng, level)        // -> state. A wager: start(rng, level, stake)
export function act(state, input)        // -> a new state
export function tick(state, dt)          // -> a new state; dt in seconds. Only timed games export it
export function result(state)            // -> null while playing, then {won: boolean, score: 0..1}
                                         //    a wager: {won, score, net}
```

- `rng` is a function returning a number in [0, 1). The host seeds it. The rules never call `Math.random` or read the time: the same seed and the same inputs are the same game, which is what lets `node:test` play whole games.
- `level` is an integer 1 to 5. Level 1 must be winnable by a first-time player; 5 is hard. Clamp anything else.
- The state is a plain object that survives `JSON.parse(JSON.stringify(state))`. No functions, classes, `Map`, `Set`, `undefined` fields or `NaN`.
- `act` and `tick` never mutate the state they are given. An input the game does not know, or one not allowed now, returns **the same object** (`act(s, bad) === s`). After the game is over both return the same object.
- Inputs are small objects with a `t` field: `{t: "set"}`, `{t: "select", d: 1}`. There is no input that means "I won". A hidden answer (a code, a set point) is in the state; that is fine, the state never leaves the browser and the pay is capped.
- `result` is `null` until the game is over, then the same value every time. `score` is 0 to 1: how well, not whether. A loss may carry a small score (it pays nothing; the card can show it).
- A wager's `net` is the money change in whole dollars: `-stake` for a loss, `0` for a push, up to `stake x maxWin` for a win (the catalog's `maxWin`; a 3:2 payout rounds down). It is never below `-stake`. `won` is `net > 0`.
- `tick` must cope with any `dt`: cap a long one (a stalled tab) so it does not end the game in one step.
- The test file plays the game: it proves every level can be won by legal inputs at many seeds, that it can be lost, that bad inputs change nothing, that the state is JSON-able, and whatever is particular to the game. Copy `shared/mg_lockpick.test.js`.

## 3. The view contract: `mg/<id>.js`

```js
export function mount(el, api)           // -> {input(action, down), tick(dt), destroy(), state()}
```

- `el` is an empty block element the host owns, at least 280 px wide and 200 px high (about 650 x 360 on a desktop, 400 x 360 on a phone). Put one root element in it and size to `el.clientWidth` / `clientHeight`. Touch nothing outside it: no `document.body`, no global styles, no `window` listeners that outlive `destroy()`.
- No libraries, no network, no images or sounds fetched. Canvas 2D or plain DOM.
- `api`:

| Field | What |
|---|---|
| `rng` | the seeded source to hand to `start` |
| `level` | 1 to 5 |
| `stake` | dollars put down; 0 unless the game is a wager |
| `money` | what the player has at the start (for showing; the host settles) |
| `reducedMotion` | `true` when the player asked for less motion: no shake, flash or slide. Say it with colour and text |
| `end(result)` | call **exactly once**, with what the rules' `result(state)` returned. A second call is ignored |
| `say(text)` | one line of text under the game (an `aria-live` line: also what a screen reader hears) |

- `input(action, down)`: `action` is one of `"up"`, `"down"`, `"left"`, `"right"`, `"a"`, `"x"`, `"y"`; `down` is `true` on press, `false` on release. A release comes only for an action whose press the view received. The keyboard's auto-repeat is filtered out: holding a key is one press and one release.
- **`"b"` never reaches a view.** It is the host's way out (section 4). A game needs no back or quit of its own.
- A view never reads the keyboard or a gamepad itself. Pointer and touch **inside `el`** are the view's own, as an extra way to play; every game must be fully playable with the seven actions alone.
- `tick(dt)`: once a frame while the game is on, `dt` in seconds, at most 0.05. Advance the rules (`tick`), then draw. A game with no clock may leave `tick` out, or use it only to draw.
- `destroy()`: remove what `mount` added (listeners, the root element, timers). It can be called at any moment, also mid-game.
- `state()`: returns the rules state as it is now. Only the browser tests read it. Optional, but a game without it cannot be played by the test.
- After `end()` the view gets no more input and no more ticks; the host shows the result card under the stage, so leave the final picture drawn.
- A view that throws does not take the page down: the host shows "stopped" with the message and takes no stake. It is still a bug; `tools/minigames_test.mjs` fails on it.

### The actions

| Action | Keyboard | Xbox controller | On-screen |
|---|---|---|---|
| `up` `down` `left` `right` | arrows, or W A S D | D-pad, or the left stick | the round pad on the left |
| `a` (confirm) | Space, Enter, F | A | A |
| `b` (leave; the host's) | Esc, Backspace | B | B |
| `x` | X | X | X |
| `y` | Y | Y | Y |

The on-screen buttons are shown on a touch screen (a coarse pointer, or after the first touch). While the overlay is up no key reaches the page.

## 4. The host: `mg/host.js`

`createHost({money, canPlay, settle, onOpen, onClose, abort})` makes the overlay once and returns `{open(id, ctx), close(), press(action, down), isOpen, phase, id, view, last, stake, el}`. `ctx` is `{level, spot, flag, seed}`.

The phases, in `host.phase`:

| Phase | What is on screen | Actions |
|---|---|---|
| `stake` | a wager's stake picker: $1, $2, $5, $10, those the player can afford | left / right choose, `a` plays, `b` leaves |
| `refused` | why the game cannot start (no money for a stake; the table is shut for today) | `a` or `b` leaves |
| `loading` | nothing yet: `mg/<id>.js` is being imported | |
| `play` | the view | everything but `b` goes to the view |
| `missing` | "<Title>: not built yet." (`mg/<id>.js` does not exist) | `a` or `b` leaves |
| `error` | "<Title> stopped: ..." (the view threw, or has no `mount`) | `a` or `b` leaves |
| `result` | won or not, the pay (`#mg-pay`: `+$7`, `-$5`, `$0`), why if it was a first clear or cut by the cap, the balance | `a` plays again, `b` leaves |

Leaving with `b`:

- a skill, puzzle, lock or hack game: at once, nothing is paid, nothing is counted;
- a wager in `play`: the first `b` warns ("Leave now and you lose your $5 stake"), any other action cancels, a second `b` leaves and the stake is lost (`settle` with no result);
- when the page takes over (`abort`: a scene change, the player is down) the overlay closes and nothing is settled.

A wager's stake is not taken when the hand starts. The whole hand settles once, by `net`, at the end.

## 5. The catalog and the pay: `shared/minigames.js`

`GAMES` is the list; `game(id)` one entry: `{id, title, kind, verb, what, pay, where, arcade?}`. `kind` is `skill` (timing), `puzzle` (logic), `lock`, `hack` or `wager`.

| id | Title | Kind | Where (places in the world files) | Pays | Cap a day | Status |
|---|---|---|---|---|---|---|
| `lockpick` | Lock pick | lock | the key room (1) | $3 to $10; first clear $15 | $30 | **built** |
| `padlock` | Padlock | lock | the locked shed in the meadow (1, by explicit coordinate) | $2 to $8; first clear $12 | $24 | **built** |
| `vent_grille` | Vent grille | lock | the vents of Going back in (4) | $4 to $11; first clear $16 | $30 | **built** |
| `cell_door` | Cell door | lock | the cell door beside the control room in Secret Operations (1, the scene file's own door) | $4 to $12; first clear $18 | $30 | **built** |
| `hack` | Hack terminal | hack | Secret Operations' card readers (7) and control room (3); the four computers of `rdwe_finale`; three boards in a row: the trace, then firewalls and their keys, then security bots | $3 to $12; first clear $15 | $30 | **built** |
| `wires` | Wire splice | puzzle | breaker boxes (9); Going back in's puzzle spots (15); rotation (4) | $2 to $8; first clear $12 | $24 | **built** |
| `safe` | Safe cracking | lock | the stash on the hotel roof (1) and in each safe house (5) | $4 to $12; first clear $18 | $30 | **built** |
| `cards` | Dealer's table | wager | the three dealers in the hotel lobby (3) | stake $1 to $10; net from -stake to +1.5 x stake | $30 | **built** |
| `dice` | Dice | wager | in front of the market's weapons stall (1) | stake $1 to $10; net from -stake to +2 x stake | $30 | **built** |
| `shell` | Shell game | wager | in front of the market's gear stall (1) | stake $1 to $10; net from -stake to +2 x stake | $24 | **built** |
| `arcade_corridor` | Corridor | skill | the apartment computer, GAMES | $2 to $8 | $16 | **built** |
| `arcade_sweep` | Anomaly sweep | puzzle | the apartment computer, GAMES | $2 to $10 | $20 | **built** |
| `arcade_filing` | Filing | skill | the apartment computer, GAMES | $2 to $8 | $16 | **built** |
| `pg_swing` | Swing | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_slide` | Slide | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_seesaw` | Seesaw | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_merry_go_round` | Merry-go-round | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_monkey_bars` | Monkey bars | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_sandbox` | Sandbox | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_spring_riders` | Spring riders | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `pg_climbing_frame` | Climbing frame | skill | the playground (1) | $2 to $6 | $12 | **built** |
| `freethrow` | Free throws | skill | the basketball court in `sports` (1) | $2 to $8 | $16 | **built** |
| `rally` | Rally | skill | the tennis court in `sports` (1) | $2 to $8 | $16 | **built** |
| `lap` | Timed lap | skill | the racetrack's start line (1) | $2 to $10 | $20 | **built** |
| `stones` | Stacking stones | puzzle | the endless hills (1); rotation (5) | $2 to $8; first clear $12 | $24 | **built** |
| `ring` | Mushroom ring | puzzle | the endless hills (1); rotation (4) | $2 to $8; first clear $12 | $24 | **built** |
| `doorframe` | Lone door frame | puzzle | the endless hills (1); rotation (3) | $2 to $8; first clear $12 | $24 | **built** |
| `hopscotch` | Hopscotch | puzzle | the endless hills (1); rotation (3) | $2 to $8; first clear $12 | $24 | **built** |
| `mirror` | The right mirror | puzzle | the mirror bathroom (1); rotation (5) | $3 to $10; first clear $15 | $25 | **built** |

When a game is built, change its Status here. `tools/minigames_test.mjs` prints which ids mounted and which said "not built yet".

**Rotation.** The puzzle spots no game claims by name (the eleven pools, the seven mazes, the tree house, the bookstore desk, the lobby's two, the roof's, the playground's "something buried") take one of `ROTATION` = `wires`, `stones`, `ring`, `hopscotch`, `mirror`, `doorframe`, chosen by a hash of the scene and the spot's name: the same game there on every visit. So those six games must make sense away from their home (a ring of mushrooms can be a ring of tiles).

**`placements(sceneId, doc)`** reads `doc.spots` of `world/<sceneId>.json` and returns `[{game, at: [x, y, z], reach, prompt, level, spot, flag?}]`. `spot` is `"<scene>/<spot name>"`: first clears and opened locks are remembered by it. The level comes from the place: Going back in gets harder as it goes down (L4 is 1, B1 is 5), a card reader is its keycard tier plus one, the finale's computers are 3, a table has no level (1), everything else is 1 to 3 by a hash of the spot. The arcade games have no placement: each play of one on the same City day is a level harder.

**`settle(mgState, id, result, day, opts)`** is the only thing that decides money. `opts` is `{spot, stake, money, flag}`. It returns `{mgState, pay, note, first, capped}`.

- Skill, puzzle, lock, hack: a loss pays $0. A win pays `min + (max - min) x score`, rounded. The first win at a spot of a game with a `first` pay gets that instead, once ever for that spot.
- Wager: `pay` is `net`, cut to the range -stake .. stake x `maxWin`, never more of a loss than the player has. A result that is missing, has no boolean `won` or no numeric `net` loses the stake. A loss never pays.
- **The cap.** A game never pays more than its cap in one City day, first clears and winnings included (a wager counts its day's wins minus its losses). At the cap a skill game still plays and pays $0; a table is shut (`canPlay`).
- `result` is checked, not trusted: `score` is clamped to 0..1, anything odd pays nothing.
- A win sets `cleared[spot]` (this lock is open, this terminal is hacked) and, when the placement carries a `flag`, `flags[flag]`. The finale's computers carry `cameras_off:rdwe_finale`.

**The state** (`newMg()`): `{day, plays: {id: n}, earned: {id: $}, cleared: {spot: true}, flags: {name: true}}`. `plays` and `earned` are today's and start again when the City's day changes; `cleared` and `flags` are for good. The bed saves it with the rest of the City (`shared/save.js`, field `mg`; a save from before the mini-games reads as a new state; a tampered one is cleaned by `cleanMg`). New Game forgets it.

## 6. In the page

- **Signs.** `loadScene` hands the scene file to `mgScene`, which keeps the placements and hangs one small lit sign (the game's name) 2 m over each.
- **F.** `tryMinigame` sits in `doAction` after the fuses, switches, notes, power, the Lost and Found, loot and barricades and before the City's doors: anything that already answers F at a spot keeps it. The prompt is `Press F to <verb>`.
- **Pause.** `MG.open` is in `update`'s early return with the other overlays: solo, the world stands still. The overlay closes on a scene change and when the player goes down.
- **Pay.** A win goes through `payNeeds` (the bank's "Last shift" line shows the game's name); a lost stake comes off the money.
- **The computer.** Key 8, GAMES: the three arcade games with today's earnings, a button each. The computer closes while a game is up and comes back on that page.
- **`?mg=<id>&level=N&seed=S`** (a converted game starts in the world: section 6a; `&mgui=1` forces the overlay) opens one game straight away, past the lobby, solo, in whatever scene the game starts in. `level` defaults to 1. With `seed` the game is the same every time. No spot, so no first-clear pay. This is how a game is built and tested.
- `window.__game.MG` (`{open, st, list, host}`), `mgOpen(id, ctx)`, `tryMinigame()` and `mgPrompt()` are there for the tests.

## 6a. In-world activities: `mg/world.js` and `mg/w_<id>.js`

The owner's request: "certain games like seesaw, swing, etc are 3d actions within the world". A converted game is not an overlay: pressing F at its placement **takes the player over**. They are walked onto the equipment (the camera goes from where they stand to the seat, 0.6 to 1.8 s), the camera becomes the rider's, the scene's `Play_<equipment>_<part>` objects (`docs/BLENDER_AREAS.md`, the `playground` row) move from the rules' state, and the same rules module decides the outcome and the same `settle()` pays it (same cap, same first-clear rule, same bank line). Nothing about the rules or the pay changes: `shared/mg_<id>.js` is untouched, and a seeded game is the same game in either view.

**The contract.**

```js
// mg/world.js: one per page, made in the page's mini-game region
createWorld({THREE, camera, player, root, canPlay, settle, money, toast, onEnter, onLeave, abort})
  -> {enter(id, ctx), leave(instant, restore), press(action, down), tick(dt), applyCamera(), active, phase, id, view, state, last, pending, el}
enter(id, ctx)   // ctx {level, spot, flag, seed, at: [x, y, z], reduced} -> Promise<boolean>: true = started (or refused with a toast), false = no in-world view: open the overlay
tick(dt)         // first line of the page's update(): true while an activity runs (update then returns, as for the overlay)
applyCamera()    // after the page set the camera from the player, in step(): the rider's camera wins

// mg/w_<id>.js: one per converted game
export function build(THREE, scene, site) -> {update(state, dt), pose(state, look), input(action, down, state), feedback(prev, next), hud(state), facing, help, intro, endLine?, reset?, destroy()}
// site = {id, at, root, find(name), level, reduced}; pose -> {eye, yaw, pitch, roll, feet}; hud -> {goal, left, right, cue?, cueDim?}
```

- **Phases** (`shared/mg_world.js`): `board`, `play`, `result`, `leave`. The rules' clock runs only in `play`; the equipment keeps moving in `result` (the view's own run-down, which pays nothing) and `leave`.
- **The player.** While it runs the page stands still (`update` returns early, as with `MG.open`), the held item is put away and restored, the keys are cleared, and the activity owns the keyboard (the host's key map: arrows or WASD, Space, Enter or F = `a`, Esc or Backspace or the B button = leave), the controller (the host's map; the right stick looks) and, on a touch screen, an A and a B button. The mouse or the right stick turns the head within about 70 degrees of the way the equipment faces; the pointer lock is released on entering, so click the world to get mouse look. Free look is not part of the rules.
- **The HUD** is minimal: the goal line, the score items, the money, a cue word in the middle ("PUSH"), one feedback line, the keys, and on the result the card with the pay and "Play again (A)" / "Leave (Esc)". The page's own HUD (reticle, held item, HP) is hidden while it runs.
- **Leaving.** Esc or B mid-game leaves with no pay (a skill game costs nothing; the wagers are not converted). A scene change, going down, or `abort()` ends it at once and settles nothing.
- **Others.** The page's net layer sends `P.p`, `P.yaw` and `P.moving` each tick, and the activity puts the player on the seat every frame, so in a room the others see the rider's figure walk to the swing and travel its arc. It cannot do more than that without a server change: the server relays a fixed set of fields, so the *equipment* (the seat object) moves only on the rider's own screen, and the figure has no seated pose. In a room the world does not wait for the rider (section 8).
- **Where the parts are.** `site.find("Play_swing_seat1")` and so on. A view uses the nearest to `site.at`. Where the scene has none (any scene that is not the playground) the view builds a plain equipment of its own in front of the player, so the activity works wherever it is asked for. A view puts back what it moved in `destroy()`.
- **The catalog** marks a converted game `world: true` and names its `scene` (`shared/minigames.js`, `WORLD`). F at a placement (`mgGo` in the page) rides a `world` game and opens the overlay for the rest; the overlay stays for the computer's arcade, for `mgOpen` (the test API), for the gallery and for `?mgui=1`.
- **The dev hook** `?mg=<id>&level=N&seed=S` loads the game's scene, stands the player at its placement and starts the in-world version when one exists; `&mgui=1` forces the overlay. `window.__game.mgGo(id, ctx)` is the test API for F.

**The swing** (`shared/mgw_pg_swing.js`, `mg/w_pg_swing.js`): the rider sits on `Play_swing_seat<n>` (the one nearest the placement: seat 2) facing +z, eyes 0.62 m over the seat. The seat object turns about x by `-pos(state) x 1.1 rad` (the rules' own `amp x -cos(phase)`; 1.1 rad is 63 degrees at full height), the camera follows the seat's arc and leans 0.5 of the lean (0.15 with reduced motion), the hands are on the chains and the knees are over the seat. A (or Space, or up) pushes; the cue word says PUSH in the clean window at the top of the back swing. When the swings run out the rules are over, the pay is settled, and the swing runs down by itself while the card is up.

**Converting the next game** (the seesaw, the merry-go-round, the sandbox, the spring riders, the climbing frame have `Play_` parts; the slide and monkey bars have none, so their views build their own):

1. Put the geometry that is not three.js (where the seat is for a state, the head's pose) in `shared/mgw_<id>.js`, with a `node:test` file: it is pure, takes the rules' state and returns numbers.
2. Write `mg/w_<id>.js` with `build(THREE, scene, site)`: find the parts with `site.find`, fall back to a plain mesh, move them in `update` from the state only, return a camera in `pose`, map actions in `input` (`inputFor` in `shared/mg_world.js` takes a plain table), and put everything back in `destroy`. Read `mg/w_pg_swing.js`.
3. Add `{world: true, scene: "<scene>"}` to the catalog row (the last argument of `G(...)`).
4. Add a section to the in-world block of `tools/minigames_test.mjs`: start it from `?mg=<id>&level=1&seed=S`, play it with real keys, see the settle. Run `node --test shared/*.test.js` and the browser tests.
5. Do not change the rules, `mg/host.js`, `mg/world.js` or the page for one game. If the contract cannot carry it (a game with two riders, a game that needs the player to walk), say so in the PR.

### Converted games (in-world views)

All 15 are played in the world: `world: true` in the catalog. Each has `mg/w_<id>.js` (view) and `shared/mgw_<id>.js` (+ test, pure geometry); `tools/world_<group>_test.mjs` plays each to a win with real key presses. Everything below is local to the player: others see the figure move, not the equipment.

| Game | What you do in the world | Controls |
|---|---|---|
| pg_swing | ride the swing from the seat | A / Space / Up pump |
| pg_slide | sit in a view-built chute, lean into bends | Left / Right change line |
| pg_seesaw | sit on the plank end (`Play_seesaw_plank` turns with the tilt) | Left/Down out, Right/Up in |
| pg_merry_go_round | push, get on, grab the lit handhold as the deck spins | A push, X/Y get on, arrows grab |
| pg_monkey_bars | hang and swing along a view-built ladder | A / Space / Up / Right reach |
| pg_sandbox | kneel at the board, dig the real sand; the scene's digger follows | arrows move, A digs |
| pg_spring_riders | ride the duck; two rivals bounce in view | arrows lean, Up forward |
| pg_climbing_frame | climb a view-built wall | Left/Up/Right take a hold, Down back |
| freethrow | stand at the line facing the real hoop | Up/Down arc, A meter, A throw |
| rally | stand behind the baseline over the net; three lanes painted | Left/Right lane, A serve/swing |
| lap | drive a kart from the start line on a view-built road | Up/A accelerate, Down/X brake |
| stones | hover a stone over a plate at a table and drop it | Left/Right, A/Up place |
| ring | walk round the toadstool ring and stomp the lit one | Left/Right, A step |
| doorframe | walk round and through the frame | Left/Right round, Up/A through, X undo |
| hopscotch | hop a chalked court | Up one foot, A both, Left/Right, X pick up |

Known limits: the slide chute and monkey ladder are longer than the scene's art (the rules need the length); the lap's rules strip is scaled to fit the 353 m asphalt lap; the baked puzzle props of the hills cannot be hidden; touch has only A and B, so ring and hopscotch are not fully playable on touch; only tested under software GL.

## 7. Adding or building a game

1. Read `shared/mg_lockpick.js`, `shared/mg_lockpick.test.js` and `mg/lockpick.js`. They are the model; their header comments repeat this contract.
2. Write `shared/mg_<id>.js` and its test first. The id, title, kind and pay are already in the catalog: do not change them (a new game is a new row in `GAMES`, a line in `gameOf` for its spots, a row in this file, and the count in `shared/minigames.test.js`).
3. Write `mg/<id>.js`. Open `/?mg=<id>&level=1` and play it with the keyboard only, then with the on-screen buttons at a phone's width, then with reduced motion on.
4. A wager: `start(rng, level, stake)`, result `{won, score, net}`. Play one hand per game: the result card's "Play again" is the next hand, with a new stake.
5. Run `node --test shared/*.test.js` and `node tools/minigames_test.mjs`. The second must list your id under "built".
6. Do not edit `mg/host.js`, `shared/minigames.js` or the page's region for one game. If the contract cannot carry your game, say so in the PR.

## 7a. The lock base: `shared/lockbase.js` and `mg/lockbase.js`

The owner's Lock pick is the base of every lock-picking game. Its rules (pins with hidden set points, the tension needle and band, the bend and the snap, picks, the clock, the score) are `shared/lockbase.js`; its view (the pins, the pick, the gauge, the controls, the touch tap on a pin) is `mg/lockbase.js`. `lockpick` is the plain **door lock** of that base: `shared/mg_lockpick.js` is three lines, its tests (`shared/mg_lockpick.test.js`) are unchanged, and a game played from a seed is the game that was played before the move (a test replays 630,000 inputs against the old file). Safe cracking is a different game (`mg_safe`) and is not part of the base, whatever its `kind`.

A **lock type** is a plain description. Every field is optional and defaults to the door lock; a nonsense value is clamped or replaced, never a crash (`lockType`):

| field | what it does | door lock | padlock | vent grille | cell door |
|---|---|---|---|---|---|
| `pins` | pins at levels 1 to 5 | 3 4 5 6 7 | 2 3 3 4 4 | 4 4 5 6 6 | 4 5 5 6 7 |
| `tol` | a factor on how close a pin must be lifted to bind | 1 | 1 | 0.9 | 1.1 |
| `band` | a factor on the width of the tension band (never over 0.6 of the gauge) | 1 | 1.1 | 0.9 | 0.85 |
| `period` | a factor on the needle's sweep time (below 1 is faster) | 1 | 0.85 | 0.9 | 1.25 |
| `picks` | picks to start with | 3 | 3 | 2 | 4 |
| `timeBase`, `timePerPin` | the clock is `timeBase + pins x timePerPin` seconds | 30, 12 | 24, 10 | 22, 9 | 45, 14 |
| `snap` | the chance a pick snaps the first time it bends (0 = a bent pick snaps on the second bend, as always) | 0 | 0 | 0.2 | 0 |
| `skin` | the frame the view draws round the pins | `door` (none) | `padlock` (brass body, shackle rises) | `vent` (louvres, screws) | `cell` (riveted door, bolts draw back) |

The base's own level table (3 to 7 pins, tolerance 0.09 down to 0.05, band 0.44 down to 0.22, needle 3.2 s down to 1.8 s) is the door lock's; the factors scale it, so every lock still gets harder with each level. A pick that snaps early draws from a seeded stream kept in the state (`rs`, only in a lock with `snap`), so `act` is still pure. The score is half the picks kept (out of the lock's own) and half the time kept; the pay is the catalog's.

**Adding a lock** takes a catalog row, a description and a skin:

1. `shared/mg_<id>.js`: `import {rulesOf} from "./lockbase.js"; export const LOCK = {id: "<id>", skin: "<skin>", pins: [...], picks: 2}; export const {config, start, act, tick, result, feel, inBand} = rulesOf(LOCK);`
2. `mg/<id>.js`: `import * as rules from "../shared/mg_<id>.js"; import {mountLock} from "./lockbase.js"; export const mount = (el, api) => mountLock(el, api, rules, rules.LOCK.skin);`
3. A skin that is new is one entry in `SKINS` in `mg/lockbase.js`: `{top, chamber, edge, rest, back(g, L, s)}`; `back` draws behind the chambers from the layout `L` and the rules' state `s`, and keeps no state of its own. Nothing about the feel (the amber bind, the green band, the needle, the controls) is a skin's to change.
4. The catalog row (kind `lock`), its place in `gameOf` or `placements`, the row above, and the lock in `LOCKS` in `shared/lockbase.test.js`, which proves every level of every lock can be opened inside its clock.

**Where the locks stand.** The Lock pick: the key room. The vent grille: the four `vent` spots of Going back in (the same spots, so a lock opened there stays cleared in a save). The cell door: the scene file's own door that says `puzzle: "cell"` (`world/control_room.json`, `DoorLeaf_cell`), standing just inside the cell at its hinge, listed ahead of the cell's hack spots so it wins where it stands. The padlock: `world/meadow.json` has no spots (the meadow is made by `shared/forest.js`), so it has an explicit coordinate, `EXTRA` in `shared/minigames.js` (`[-11, 0, -27.2]`, the shed's front corner, 2.8 m from the door's own spot so the door still says it is locked); a test checks it is open ground. Collision data and `shared/farway.scenes.js` are untouched. Winning any of them is remembered by spot and changes nothing else yet (question 6).

## 8. Solo and rooms

Everything here is the player's own: the overlay, the money (the City's needs are per browser), the state, the save. Nothing is sent to the server and the server knows nothing of it.

- **Solo** the world stands still while a game is up.
- **In a room** the overlay still opens, but only your own page pauses: the others, and the monsters the floor's host runs, keep moving, and you stand where you are. On a Going back in floor that is a real risk, and it is meant as one. Going down closes the overlay; a stake is not taken.
- What a win opens (`cleared`, `flags`) is yours alone. Nothing in the world reads it yet: the vents stay shut ("crawling is not in the game yet"), the readers' doors and the finale's cameras are not wired to it.
- `rdwe_finale` is a room of Right Door, Wrong Exit, which runs in its own loop (`games/rdwe/`), not through the page's `loadScene`. Its four `hack` placements are in the catalog and tested, but nothing shows them until that game calls `placements` itself.
- The market's stalls do nothing on F yet. The dice and the shell game stand in front of the counter at the stall's end so the stall can have its own F later.

## 9. Questions for the owner, with the defaults used

1. **Pay.** Skill games $2 to $6 or $8, puzzles $2 to $10, locks and hacks $3 to $12, first clears $12 to $18, caps $12 to $30 a day per game. If every game were played to its cap, a day would pay about $520; a shift pays about $20 to $30. *Default: as in the table; the caps are the knob.*
2. **What a day is.** The caps follow the City's day, and the City's clock only runs on Hallam Row, in the tower and at work. A player who never goes there never gets a new day. *Default: kept; it sends the player home.*
3. **Stakes.** $1, $2, $5 or $10, the player's choice; a table pays out at most $24 to $30 a day and then is shut until the next day. *Default: as said.*
4. **Leaving a wager mid-hand** loses the stake, after one warning. *Default: as said.*
5. **In a room** the world does not wait for a player in a mini-game. *Default: as said. The other choice is to make them solo only, like the City's jobs.*
6. **What winning opens.** A picked vent, a hacked reader and the finale's cameras are remembered but change nothing yet. Should a picked vent be a way through, a hacked reader open its door without the keycard? *Default: remembered only.*
7. **The bank's line.** A mini-game's pay shows as "Last shift: +$7 (Lock pick)". *Default: kept; say if it should have its own line.*
8. **Saving.** The mini-game state is saved by the bed, with everything else. A reload before sleeping forgets today's plays and caps along with today's money. *Default: kept.*
9. **Rotation.** The pools and mazes get one of six puzzles by a hash, so `sub_pool_03` has the mirror puzzle and `maze_04` the door frame. *Default: as said. A table of scene to game would replace the hash.*
10. **Signs.** Every placement has a small floating sign with the game's name. *Default: kept until the places have their own props.*
11. **In-world scope.** The swing is converted as the reference; the other fourteen of the owner's fifteen (the rest of the playground, freethrow, rally, lap, stones, ring, doorframe, hopscotch) are the overlay until they get a `w_<id>.js`. *Default: as said.*
12. **The others see the equipment?** They see the rider's figure ride the arc, not the seat move, and the figure stands instead of sitting. Showing the seat to the others needs the server to relay one more field. *Default: local, as said in 6a.*
13. **The swing's arc.** 63 degrees at full height, the head following half of the lean. *Default: as said; `ANGLE_MAX` and `TILT` in `shared/mgw_pg_swing.js` are the knobs.*
