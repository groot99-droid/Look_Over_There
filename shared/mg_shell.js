// Shell game: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js). A wager and a timed game: start(rng, level, stake), tick, result {won, score, net}.
//
// The game. Three cups in a row, a pea under one. You are shown which ("show"), you say when you have seen it, the cups go down and the stall-keeper swaps
// them two at a time ("mix"), then you point at one ("pick"). Right pays 2 x the stake, wrong loses it. Some of the swaps at the higher paces are feints: the
// two cups start to cross and go back to where they were.
//
// The pace is the level plus what you put down: +0 for $1, +1 for $2 to $4, +2 for $5 to $9, +3 for $10. The more money on the board, the quicker his hands.
// (A table has no level in the world, shared/minigames.js gives it 1, so on the street the stake is the whole of the difficulty.) More pace is more swaps,
// each one shorter, and more feints.
//
// THE HOUSE EDGE, WITH THE MATHS. There are always three cups and a right pick always pays 2:1. A player who cannot follow at all and points at a cup at
// random is right 1 time in 3: 1/3 x (+2) + 2/3 x (-1) = 0. So the pay is exactly fair to a blind guess at every level and every stake, the stall has no edge
// built into the odds, and nothing is hidden or switched: the pea is where the swaps put it (the tests replay the swaps and find it there every time). What
// the stall has is speed. A player who follows every swap wins every hand, +2 x the stake, which is why the table is shut for the day after $24 (the catalog's cap).
// shared/mg_shell.test.js checks the blind guess by simulation over a seeded rng
// (60,000 hands a pace: the mean net is within 3 cents of $0 a dollar) and that a perfect eye wins all of them.
export const CUPS = 3;
export const PAYS = 2;                  // a right pick pays this many stakes
export const LEAD = 0.45;               // seconds between the cups going down and the first swap
const PACES = [                         // index: pace - 1
  {swaps: 5, dur: 0.62, feint: 0},
  {swaps: 7, dur: 0.52, feint: 0},
  {swaps: 9, dur: 0.44, feint: 0.1},
  {swaps: 11, dur: 0.38, feint: 0.15},
  {swaps: 13, dur: 0.33, feint: 0.2},
  {swaps: 15, dur: 0.29, feint: 0.2},
  {swaps: 17, dur: 0.26, feint: 0.25},
  {swaps: 20, dur: 0.23, feint: 0.25},
];
const PAIRS = [[0, 1], [1, 2], [0, 2]];
export const clampLevel = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const cleanStake = stake => { const n = Math.floor(Number(stake)); return Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1; };
export const paceOf = (level, stake) => { const s = cleanStake(stake); return clampLevel(level) + (s >= 10 ? 3 : s >= 5 ? 2 : s >= 2 ? 1 : 0); };          // 1..8
export const config = (level, stake) => ({...PACES[paceOf(level, stake) - 1], pace: paceOf(level, stake)});
export const peaSlot = s => s.order.indexOf(s.pea);          // where the pea is now (the view shows it only in "show" and when the hand is over)

export function start(rng, level, stake) {
  const c = config(level, stake), pea = Math.floor(rng() * CUPS), steps = [];
  for (let i = 0; i < c.swaps; i++) {
    let k = Math.floor(rng() * PAIRS.length); const feint = rng() < c.feint;
    if (i > 0 && !steps[i - 1].feint && !feint && PAIRS[k][0] === steps[i - 1].a && PAIRS[k][1] === steps[i - 1].b) k = (k + 1 + Math.floor(rng() * 2)) % PAIRS.length;          // never the same pair straight back: that would undo itself
    steps.push({a: PAIRS[k][0], b: PAIRS[k][1], feint});
  }
  return {level: clampLevel(level), stake: cleanStake(stake), pace: c.pace, dur: c.dur,
    order: [0, 1, 2],                   // order[slot] = the cup standing there. The cups look the same; the view never says which is which
    pea,                                // the cup the pea is under
    steps,                              // the swaps to come: slots a and b change places (a feint: they start and go back)
    phase: "show",                      // "show" (the pea's cup is lifted) -> "mix" -> "pick" -> "done"
    lead: LEAD, i: 0, u: 0,             // mix: the wait before the first swap, the step under way and how far through it is (0..1)
    cur: 1,                             // the slot the player points at
    picked: null, t: 0,
    over: null};                        // null while playing, then "right" | "wrong"
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "go": return s.phase === "show" ? {...s, phase: "mix"} : s;                                  // seen it: the cups go down
    case "move": {                      // the pointer, at any time: following the cup with it is fair
      if (input.d !== 1 && input.d !== -1) return s;
      const cur = Math.min(CUPS - 1, Math.max(0, s.cur + input.d)); return cur === s.cur ? s : {...s, cur};
    }
    case "point": return Number.isInteger(input.i) && input.i >= 0 && input.i < CUPS && input.i !== s.cur ? {...s, cur: input.i} : s;
    case "pick": {                      // the cup pointed at, or slot `i` (a tap); only once the mixing is done
      if (s.phase !== "pick") return s;
      const i = input.i === undefined ? s.cur : input.i; if (!Number.isInteger(i) || i < 0 || i >= CUPS) return s;
      return {...s, cur: i, picked: i, phase: "done", over: i === peaSlot(s) ? "right" : "wrong"};
    }
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || s.phase !== "mix" || !(dt > 0)) return s;
  let left = Math.min(dt, 0.25), {lead, i, u} = s, order = s.order;          // a stalled tab does not skip the swaps
  const t = s.t + left;
  if (lead > 0) { const w = Math.min(lead, left); lead = Math.round((lead - w) * 1e6) / 1e6; left -= w; }
  while (left > 1e-9 && i < s.steps.length) {
    const need = (1 - u) * s.dur;
    if (left < need) { u += left / s.dur; left = 0; break; }
    left -= need; u = 0;
    const st = s.steps[i]; if (!st.feint) { order = [...order]; [order[st.a], order[st.b]] = [order[st.b], order[st.a]]; }
    i++;
  }
  return {...s, t, lead, i, u, order, phase: i >= s.steps.length ? "pick" : "mix"};
}

export function result(s) {
  if (!s || !s.over) return null;
  const won = s.over === "right";
  return {won, score: won ? 1 : 0, net: won ? PAYS * s.stake : -s.stake};
}
