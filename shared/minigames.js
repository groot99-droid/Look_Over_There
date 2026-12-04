// Mini-games throughout the world (docs/MINIGAMES.md): the catalog of all 29, where each one stands, and what a result pays. Pure: no DOM, no Math.random.
// Every game is a timing or logic overlay (rules in shared/mg_<id>.js, view in mg/<id>.js, both loaded by mg/host.js). None reads a physics object
// (docs/PHYSICS.md: nothing that pays may), and the money is the City's in-game money only (docs/WORLD.md: no real-money gambling).
//
// What a result pays is decided here and nowhere else, so nothing is a money pump:
//   - skill, puzzle, lock and hack games pay only on a win: $min to $max by score; the first win at a spot that has `first` pays that instead (once ever per spot);
//   - wager games settle by `net`, which is never below -stake (and never below what you have) and never above stake x maxWin;
//   - every game has a cap: what it can pay in one City day, first clears and winnings included. At the cap a skill game pays $0 and a table is shut.

// kind: skill (timing) | puzzle (logic) | lock | hack | wager. `verb` completes the prompt "Press F to ...". pay: {min, max, first?, cap} or, for a wager, {maxWin, cap}.
// extra: {arcade: true} (played on the computer) | {world: true, scene} (played in the 3D world, in that scene: see WORLD below).
const G = (id, title, kind, verb, what, pay, where, extra = {}) => ({id, title, kind, verb, what, pay, where, ...extra});
export const STAKE = {min: 1, max: 10, steps: [1, 2, 5, 10]};          // a wager's stake: the player picks one of `steps` they can afford
export const GAMES = [
  G("lockpick", "Lock pick", "lock", "pick the lock", "Lift each pin to its set point and set it while the tension is in the band. Picks can snap.", {min: 3, max: 10, first: 15, cap: 30}, "the key room"),
  G("padlock", "Padlock", "lock", "pick the padlock", "A small brass lock: fewer pins and a quicker needle than a door. Lift each pin to its set point and set it in the band.", {min: 2, max: 8, first: 12, cap: 24}, "the locked shed in the meadow"),
  G("vent_grille", "Vent grille", "lock", "pick the grille's latch", "The latch behind a vent grille: a flimsy tool, only two picks and a pick may snap at the first slip.", {min: 4, max: 11, first: 16, cap: 30}, "the vents of Going back in"),
  G("cell_door", "Cell door", "lock", "pick the cell door", "A heavy cell lock: more pins and a slow needle in a narrow band, with four picks and time to be careful.", {min: 4, max: 12, first: 18, cap: 30}, "the cell beside the control room in Secret Operations"),
  G("hack", "Hack terminal", "hack", "hack the terminal", "Three boards in a row: outrun the trace, fetch the keys for the firewalls, slip past the security bots.", {min: 3, max: 12, first: 15, cap: 30}, "card readers and the control room in Secret Operations; the computers of Right Door, Wrong Exit's finale"),
  G("wires", "Wire splice", "puzzle", "splice the wires", "Join each wire to its own colour without crossing a live one.", {min: 2, max: 8, first: 12, cap: 24}, "breaker boxes; the puzzle spots of Going back in"),
  G("safe", "Safe cracking", "lock", "crack the safe", "Turn the dial and feel for each number of the combination.", {min: 4, max: 12, first: 18, cap: 30}, "the stash on the hotel roof and in each safe house"),
  G("cards", "Dealer's table", "wager", "sit at the dealer's table", "Twenty-one against the dealer: closer to 21 wins, over 21 loses.", {maxWin: 1.5, cap: 30}, "the three dealers in the hotel lobby"),
  G("dice", "Dice", "wager", "play dice", "Call the roll, then throw.", {maxWin: 2, cap: 30}, "beside the market's weapons stall"),
  G("shell", "Shell game", "wager", "play the shell game", "Watch the pea, follow the cups, pick one.", {maxWin: 2, cap: 24}, "beside the market's gear stall"),
  G("arcade_corridor", "Corridor", "skill", "play Corridor", "Run the corridors and pick up fuses without crossing your own trail.", {min: 2, max: 8, cap: 16}, "the apartment computer, GAMES", {arcade: true}),
  G("arcade_sweep", "Anomaly sweep", "puzzle", "play Anomaly sweep", "Clear the floor plan without opening a room that has an anomaly in it.", {min: 2, max: 10, cap: 20}, "the apartment computer, GAMES", {arcade: true}),
  G("arcade_filing", "Filing", "skill", "play Filing", "Sort each form into the right tray before the stack falls over.", {min: 2, max: 8, cap: 16}, "the apartment computer, GAMES", {arcade: true}),
  G("pg_swing", "Swing", "skill", "ride the swing", "Push at the top of each swing: the higher, the more it pays.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_slide", "Slide", "skill", "go down the slide", "Lean into each bend and beat the clock to the bottom.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_seesaw", "Seesaw", "skill", "ride the seesaw", "Keep it level against a weight that keeps shifting.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_merry_go_round", "Merry-go-round", "skill", "spin the merry-go-round", "Spin it up, then hold on as it tries to throw you.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_monkey_bars", "Monkey bars", "skill", "cross the monkey bars", "Reach for each rung in time and cross without dropping.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_sandbox", "Sandbox", "skill", "dig in the sandbox", "Dig where the sand sounds hollow and find what is buried.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_spring_riders", "Spring riders", "skill", "ride a spring rider", "Ride out the bucking: a race between the three.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("pg_climbing_frame", "Climbing frame", "skill", "climb the frame", "Pick each hold and race to the deck.", {min: 2, max: 6, cap: 12}, "the playground", {world: true, scene: "playground"}),
  G("freethrow", "Free throws", "skill", "shoot hoops", "Set the angle, stop the power meter, sink as many as you can.", {min: 2, max: 8, cap: 16}, "the basketball court (sports)", {world: true, scene: "sports"}),
  G("rally", "Rally", "skill", "play a rally", "Serve, then meet each return in time and keep the rally going.", {min: 2, max: 8, cap: 16}, "the tennis court (sports)", {world: true, scene: "sports"}),
  G("lap", "Timed lap", "skill", "run a timed lap", "Brake before the bend, accelerate out of it, beat the lap time.", {min: 2, max: 10, cap: 20}, "the racetrack's start line", {world: true, scene: "racetrack"}),
  G("stones", "Stacking stones", "puzzle", "stack the stones", "Stack the stones by size without toppling the pile.", {min: 2, max: 8, first: 12, cap: 24}, "the endless hills", {world: true, scene: "endless_hills"}),
  G("ring", "Mushroom ring", "puzzle", "step into the mushroom ring", "Watch the mushrooms light, then step on them in the same order.", {min: 2, max: 8, first: 12, cap: 24}, "the endless hills", {world: true, scene: "endless_hills"}),
  G("doorframe", "Lone door frame", "puzzle", "study the door frame", "Walk round it and through it in the order the frame shows.", {min: 2, max: 8, first: 12, cap: 24}, "the endless hills", {world: true, scene: "endless_hills"}),
  G("hopscotch", "Hopscotch", "puzzle", "play hopscotch", "Hop the grid: one foot or two, and never the square with the stone on it.", {min: 2, max: 8, first: 12, cap: 24}, "the endless hills", {world: true, scene: "endless_hills"}),
  G("mirror", "The right mirror", "puzzle", "look into the mirrors", "One reflection is right. Find what is wrong in each of the others.", {min: 3, max: 10, first: 15, cap: 25}, "the mirror bathroom"),
];
const BY_ID = new Map(GAMES.map(g => [g.id, g]));
export const game = id => BY_ID.get(id) || null;
export const isWager = g => !!g && g.kind === "wager";
export const ARCADE = GAMES.filter(g => g.arcade);
// `world: true` marks a game that is played in the 3D world (docs/MINIGAMES.md, "In-world activities"): mg/world.js carries the player to the equipment and mg/w_<id>.js draws it,
// with `scene` the scene the equipment stands in. The overlay (mg/<id>.js) stays for the gallery, for `?mgui=1` and for a scene that cannot take the activity.
export const WORLD = GAMES.filter(g => g.world);                               // played on the apartment computer: no place in the world
// The puzzle spots no game claims by name (the pools, the mazes, the tree house, ...) take one of these, chosen by the spot's own name: the same game there every visit.
export const ROTATION = ["wires", "stones", "ring", "hopscotch", "mirror", "doorframe"];
export const LEVELS = {min: 1, max: 5};
export const clampLevel = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(LEVELS.max, Math.max(LEVELS.min, n)) : LEVELS.min; };

// a small stable hash of a string (FNV-1a): which game a rotating spot gets and how hard a spot is
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// a seeded random source for a game's rules (mulberry32): the rules take this, never Math.random
export function rngFrom(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const HILLS = {Spot_puzzle_1: "stones", Spot_puzzle_2: "ring", Spot_puzzle_3: "doorframe", Spot_puzzle_4: "hopscotch"};
const SPORTS = {basketball: "freethrow", tennis: "rally", racetrack: "lap"};
const MARKET = {Spot_shop_1: "dice", Spot_shop_2: "shell"};
const GBI_LEVEL = {L4: 1, L3: 2, L2: 3, L1: 4, B1: 5};                            // Going back in starts on L4 and goes down: the locks get harder on the way
// which game a spot is, or null. `scene` is the scene id, `s` one record of the scene file's `spots`.
function gameOf(scene, s) {
  const gbi = /^gbi_/.test(scene);
  switch (s.kind) {
    case "vent": return "vent_grille";                                                  // the vents of Going back in: a latch behind a grille (the lock base: shared/lockbase.js)
    case "computer": return "hack";
    case "reader": return "hack";
    case "breaker": return "wires";
    case "stash": return "safe";
    case "dealer": return "cards";
    case "shop": return scene === "market" ? MARKET[s.name] || null : null;
    case "minigame": return SPORTS[s.equipment] || (BY_ID.has("pg_" + s.equipment) ? "pg_" + s.equipment : null);
    case "puzzle":
      if (scene === "key_room") return "lockpick";
      if (scene === "control_room") return "hack";
      if (scene === "mirror_bathroom") return "mirror";
      if (scene === "endless_hills") return HILLS[s.name] || null;
      if (gbi) return "wires";
      return ROTATION[hash(scene + "/" + s.name) % ROTATION.length];
    default: return null;
  }
}
function levelOf(scene, s) {
  const gbi = /^gbi_([A-Z]\d)_/.exec(scene);
  if (gbi) return GBI_LEVEL[gbi[1]] || 3;
  if (s.kind === "reader") return clampLevel((Number(s.keycard_tier) || 1) + 1);
  if (s.kind === "computer") return 3;
  if (s.kind === "dealer" || s.kind === "shop") return 1;                         // a table has no level: the stake is the player's choice
  return 1 + hash(scene + "/" + s.name + "/level") % 3;
}
const ok3 = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
// Places the world files have no spot for yet, by explicit coordinate (never a change to collision data or to shared/farway.scenes.js; shared/minigames.test.js checks each one stands
// on open ground). The meadow's shed is locked until its addon (docs/WORLD.md, "Dreamcore forest and house"); its padlock hangs at the front corner, 2.8 m from the door's own
// spot (MEADOW.shed.door in shared/forest.js: [-11, -30], reach 2.4) so the door still says it is locked there. reach 2.2 keeps the two prompts apart.
const EXTRA = {meadow: [{game: "padlock", name: "Shed_padlock", at: [-11, 0, -27.2], reach: 2.2, level: 2}]};
const CELL_DOOR_IN = 0.7;                                                        // the cell door's lock stands this far in front of its hinge (x), the cell's side
// Where the games stand in a scene: [{game, at: [x, y, z], reach, prompt, level, spot, flag?}]. `doc` is world/<sceneId>.json as fetched (only its `spots` are read).
// `spot` names the place ("<scene>/<spot name>"): the first clear and anything a win opens are remembered by it. A spot that is malformed is left out, never guessed.
export function placements(sceneId, doc) {
  const out = [], spots = doc && Array.isArray(doc.spots) ? doc.spots : [];
  if (typeof sceneId !== "string") return out;
  // Locks that are not a `spots` record (docs/MINIGAMES.md, "The lock base"). They come first, so near them they win over a spot that is close by.
  // The cell door is data: the scene file's own door that says `puzzle: "cell"` (world/control_room.json, DoorLeaf_cell, locked, opens from inside). It stands just inside the cell, at the hinge.
  for (const d of doc && Array.isArray(doc.doors) ? doc.doors : []) {
    if (!d || d.puzzle !== "cell" || typeof d.name !== "string" || !ok3(d.hinge)) continue;
    out.push({game: "cell_door", at: [d.hinge[0] + CELL_DOOR_IN, d.hinge[1], d.hinge[2]], reach: 1.5, prompt: `Press F to ${BY_ID.get("cell_door").verb}`, level: 3, spot: `${sceneId}/${d.name}`});
  }
  for (const x of EXTRA[sceneId] || []) out.push({game: x.game, at: [...x.at], reach: x.reach, prompt: `Press F to ${BY_ID.get(x.game).verb}`, level: x.level, spot: `${sceneId}/${x.name}`});
  for (const s of spots) {
    if (!s || typeof s.kind !== "string" || typeof s.name !== "string" || !ok3(s.position)) continue;
    const id = gameOf(sceneId, s), g = id && BY_ID.get(id); if (!g) continue;
    let at = [...s.position];
    if (s.kind === "shop" && Array.isArray(s.face) && s.face.length === 2) at = [at[0] + s.face[0] * 3.2 - s.face[1] * 3, at[1], at[2] + s.face[1] * 3.2 + s.face[0] * 3];          // in front of the counter at the stall's end, not on its keeper (who stands behind it): the stall keeps its own F when it opens
    const p = {game: id, at, reach: s.kind === "dealer" || s.kind === "shop" || s.kind === "minigame" ? 2.6 : 2.2, prompt: `Press F to ${g.verb}`, level: levelOf(sceneId, s), spot: `${sceneId}/${s.name}`};
    if (s.kind === "computer") p.flag = `cameras_off:${sceneId}`;                // the finale's computers: a win turns the cameras off (the flag is kept; the finale reads it when it is wired)
    out.push(p);
  }
  return out;
}

// ---- the state the page keeps and the bed saves: {day, plays: {game: n}, earned: {game: $}, cleared: {spot: true}, flags: {name: true}}
// plays and earned are today's; cleared (spots won at least once, which is also "this lock is open") and flags are for good.
export const newMg = () => ({day: 1, plays: {}, earned: {}, cleared: {}, flags: {}});
const KEY = /^[\w:./-]{1,80}$/, isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
const dayNum = d => { const n = Math.floor(Number(d)); return Number.isFinite(n) && n >= 1 ? n : 1; };
// a stored state (from a save) -> a clean one: unknown games dropped, numbers clamped to what a day can hold, keys checked. Anything else: a new state.
export function cleanMg(v) {
  const m = newMg(); if (!isObj(v)) return m;
  m.day = dayNum(v.day);
  for (const g of GAMES) {
    const p = Math.round(Number(isObj(v.plays) ? v.plays[g.id] : NaN)); if (Number.isFinite(p) && p > 0) m.plays[g.id] = Math.min(p, 9999);
    const e = Math.round(Number(isObj(v.earned) ? v.earned[g.id] : NaN)); if (Number.isFinite(e) && e !== 0) m.earned[g.id] = Math.min(g.pay.cap, Math.max(-1e6, e));
  }
  for (const k of ["cleared", "flags"]) if (isObj(v[k])) for (const [id, on] of Object.entries(v[k]).slice(0, 600)) if (on === true && KEY.test(id)) m[k][id] = true;
  return m;
}
// a new City day starts every game's count and cap again (so does a day that went backwards: New Game)
export const rollDay = (mg, day) => { const d = dayNum(day); return mg.day === d ? mg : {...mg, day: d, plays: {}, earned: {}}; };
export const earnedToday = (mg, id, day) => { const m = rollDay(mg, day); return m.earned[id] || 0; };
export const capLeft = (mg, id, day) => { const g = BY_ID.get(id); return g ? Math.max(0, g.pay.cap - earnedToday(mg, id, day)) : 0; };
export const isCleared = (mg, spot) => !!(spot && mg.cleared[spot]);
// the stakes a player with this much money may pick
export const stakes = money => STAKE.steps.filter(s => s <= Math.floor(Number(money) || 0));
// may this game be started now? A wager needs a stake and a table that has not paid out its day; everything else can always be played (at the cap it pays $0).
export function canPlay(mg, id, day, money) {
  const g = BY_ID.get(id); if (!g) return {ok: false, reason: "No such game."};
  if (!isWager(g)) return {ok: true, reason: ""};
  if (!stakes(money).length) return {ok: false, reason: `You need at least $${STAKE.min} to play.`};
  if (capLeft(mg, id, day) <= 0) return {ok: false, reason: "The table is closed to you for today: you have won what it pays in a day."};
  return {ok: true, reason: ""};
}
const cleanStake = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(STAKE.max, Math.max(STAKE.min, n)) : STAKE.min; };

// One finished game -> the new state and the money change. `result` is what the rules' result() returned ({won, score} or, for a wager, {won, score, net});
// it is checked here, not trusted: a missing or odd result pays nothing (a wager without a clean result loses its stake).
// opts: {spot (the placement's spot, for first clears), stake (wagers: what was put down), money (what the player has: a loss never takes more), flag (set on a win)}.
// Returns {mgState, pay (the money change; negative only for a lost wager), note (what the bank shows), first (this was the spot's first clear), capped (the cap cut the pay)}.
export function settle(mgState, id, result, day, opts = {}) {
  const g = BY_ID.get(id), mg0 = rollDay(isObj(mgState) ? mgState : newMg(), day);
  if (!g) return {mgState: mg0, pay: 0, note: "", first: false, capped: false};
  const r = isObj(result) ? result : {}, won = r.won === true, sc = Number(r.score), score = Number.isFinite(sc) ? Math.min(1, Math.max(0, sc)) : 0;
  const mg = {...mg0, plays: {...mg0.plays, [id]: (mg0.plays[id] || 0) + 1}, earned: {...mg0.earned}, cleared: {...mg0.cleared}, flags: {...mg0.flags}};
  const room = Math.max(0, g.pay.cap - (mg.earned[id] || 0)), spot = typeof opts.spot === "string" && KEY.test(opts.spot) ? opts.spot : null;
  let pay = 0, first = false, want = 0;
  if (isWager(g)) {
    const stake = cleanStake(opts.stake), money = Number.isFinite(Number(opts.money)) ? Math.max(0, Math.floor(Number(opts.money))) : stake, n = Math.round(Number(r.net));
    want = Number.isFinite(n) && isObj(result) && typeof r.won === "boolean" ? n : -stake;                     // no clean result: the stake is gone
    want = Math.min(Math.floor(stake * g.pay.maxWin), Math.max(-stake, want));
    if (!won && want > 0) want = 0;                                                                              // a loss never pays
    pay = Math.max(-money, Math.min(want, room));
  } else if (won) {
    first = !!(g.pay.first && spot && !mg.cleared[spot]);
    want = first ? g.pay.first : Math.round(g.pay.min + (g.pay.max - g.pay.min) * score);
    pay = Math.min(want, room);
  }
  if (pay) mg.earned[id] = (mg.earned[id] || 0) + pay;
  if (won && spot) mg.cleared[spot] = true;
  if (won && typeof opts.flag === "string" && KEY.test(opts.flag)) mg.flags[opts.flag] = true;
  return {mgState: mg, pay, note: g.title, first, capped: pay < want};
}

// the computer's GAMES page (the page draws one button per arcade game under it)
export function arcadePage(mg, day) {
  return {title: "GAMES", lines: ["Three games came with the computer. They pay a little, up to a limit each day.", "",
    ...ARCADE.map(g => `${g.title}: ${g.what} Pays $${g.pay.min} to $${g.pay.max}; today $${earnedToday(mg, g.id, day)} of $${g.pay.cap}.`)]};
}
