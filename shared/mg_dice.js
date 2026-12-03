// Dice: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js). A wager: start(rng, level, stake), result {won, score, net}.
//
// The game. Two dice lie on the stall: the mark. You call the next throw HIGHER or LOWER than the mark's sum, then throw. Right: you go up one rung of the
// ladder and the throw is the new mark. Wrong: the stake is the stall's. Four rungs:
//     1 right  you may take your stake back (even)        (not at level 2: there the first rung cannot be taken)
//     2 right  you may take your stake back (even)
//     3 right  you may take +1 x the stake
//     4 right  +2 x the stake, paid at once
// So every round has two real decisions: which way to call (a mark of 7 is a coin with a hole in it, a mark of 3 is nearly safe), and whether to take what
// the rung holds or throw again for the next. A third, once a hand: have the mark thrown again (NEW MARK), free, when the one on the table is a bad one.
// A throw equal to the mark is a tie. On some calls a tie is thrown again, on the others it loses; the table says which for each call, and that is the level.
//
// THE HOUSE EDGE, WITH THE MATHS. Two dice give the sums 2..12 with 1 2 3 4 5 6 5 4 3 2 1 ways out of 36. From a mark m, HIGHER wins with P(sum > m),
// LOWER with P(sum < m), a tie has P(sum = m): from 7 that is 15/36, 15/36 and 6/36; from 4 it is 30/36, 3/36 and 3/36. Where a tie is thrown again the
// chances are those of the other 36 - ties ways. The hand is a small finite tree, so it is solved backwards exactly: the value of standing on rung r with mark
// m and k new marks left is the best of
//     take          the rung's pay (where it may be taken)
//     call a side   P(right) x the value of rung r + 1 with the throw as its mark, minus P(wrong, and a tie where ties lose)
//     new mark      the 36-way mean of the value of the same rung with the new mark and k - 1
// and the value of the game is the 36-way mean over the first mark. Per $1 staked, with perfect play (all pays are whole stakes, so every stake is the same):
//
//   level  a tie loses on calls   rung 1 may be taken   the player's expected net
//     1    1 and 3                yes                      -1.23%
//     2    1 and 3                no                       -1.89%
//     3    2, 3 and 4             yes                      -2.48%
//     4    1, 2 and 4             yes                      -4.44%
//     5    1, 3 and 4             yes                      -5.81%
//
// The stall keeps $1.23 of every $100 put down at level 1 and under $6 at level 5 (a roulette wheel keeps $2.70 or $5.26). For scale: with no new mark at
// all level 1 would cost 19.6%, and with ties never losing the player would be 21% ahead, so the two knobs are worth about 20 points each and the levels sit
// in between. Played plainly (the likelier side every time, never a new mark, the +1 taken whenever it is there) level 1 costs about 33%: knowing when to
// ask for the new mark (a 6, 7 or 8 on the upper rungs) and when the +1 is worth less than the throw (nearly always) is where the game is. shared/mg_dice.test.js solves the same tree again and plays 200,000 hands a level with a seeded rng to check EDGE against both.
export const TOP = 4;                   // right calls to the top of the ladder
const LEVELS = [
  {pay: [0, 0, 0, 1, 2], tieLose: [true, false, true, false]},
  {pay: [0, null, 0, 1, 2], tieLose: [true, false, true, false]},
  {pay: [0, 0, 0, 1, 2], tieLose: [false, true, true, true]},
  {pay: [0, 0, 0, 1, 2], tieLose: [true, true, false, true]},
  {pay: [0, 0, 0, 1, 2], tieLose: [true, false, true, true]},
];
// the player's expected net with perfect play, percent of the stake (see the table above)
export const EDGE = [-1.23, -1.89, -2.48, -4.44, -5.81];
export const MARKS = 1;                 // new marks a hand
export const clampLevel = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => { const c = LEVELS[clampLevel(level) - 1]; return {pay: [...c.pay], tieLose: [...c.tieLose], marks: MARKS}; };
export const cleanStake = stake => { const n = Math.floor(Number(stake)); return Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 1; };
export const sum = dice => dice[0] + dice[1];
// two dice: the state carries its own seed (drawn once from the host's rng), so act() needs no rng and the same seed is the same hand
function die(seed) {
  const a = (seed + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return [a, 1 + Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * 6)];
}
function throwDice(seed) { let a, b; [seed, a] = die(seed); [seed, b] = die(seed); return [seed, [a, b]]; }
export const canTake = s => !!s && !s.over && s.rung >= 1 && s.pay[s.rung] != null;
export const canMark = s => !!s && !s.over && s.marks > 0;
export const held = s => (s.pay[s.rung] || 0) * s.stake;          // what taking now would net

export function start(rng, level, stake) {
  const c = config(level); let seed = Math.floor(rng() * 4294967296) >>> 0, mark; [seed, mark] = throwDice(seed);
  return {level: clampLevel(level), stake: cleanStake(stake), pay: c.pay, tieLose: c.tieLose,
    rung: 0,                            // right calls so far
    mark,                               // the two dice to beat
    call: 0,                            // 1 higher, -1 lower, 0 not called yet
    marks: c.marks, seed,
    thrown: null,                       // the last throw made against a mark: {dice, mark, call} (for the view)
    throws: 0,                          // how many times dice have been thrown (a throw or a new mark), so the view can tell a new one
    last: "",                           // what the last input did: "right" | "tie" | "wrong" | "tielost" | "mark" | ""
    over: null,                         // null while playing, then "top" | "take" | "lost"
    net: 0};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "call": return (input.d === 1 || input.d === -1) && input.d !== s.call ? {...s, call: input.d} : s;
    case "throw": {
      if (!s.call) return s;            // call first
      const [seed, dice] = throwDice(s.seed), d = sum(dice) - sum(s.mark), n = {...s, seed, thrown: {dice, mark: s.mark, call: s.call}, throws: s.throws + 1};
      if (d === 0) return s.tieLose[s.rung] ? {...n, last: "tielost", over: "lost", net: -s.stake} : {...n, last: "tie"};          // thrown again: the mark and the call stay
      if (d * s.call < 0) return {...n, last: "wrong", over: "lost", net: -s.stake};
      const rung = s.rung + 1;
      return rung >= TOP ? {...n, rung, mark: dice, call: 0, last: "right", over: "top", net: s.pay[TOP] * s.stake} : {...n, rung, mark: dice, call: 0, last: "right"};
    }
    case "take": return canTake(s) ? {...s, last: "", over: "take", net: s.pay[s.rung] * s.stake} : s;
    case "mark": {                      // a new mark, free, once a hand: the rung stays
      if (!canMark(s)) return s;
      const [seed, mark] = throwDice(s.seed);
      return {...s, seed, mark, call: 0, marks: s.marks - 1, throws: s.throws + 1, last: "mark"};
    }
    default: return s;
  }
}

export function result(s) {
  if (!s || !s.over) return null;
  return {won: s.net > 0, score: Math.round(Math.min(1, Math.max(0, (s.net + s.stake) / (3 * s.stake))) * 100) / 100, net: s.net};          // lost 0, even 0.33, +1 0.67, the top 1
}
