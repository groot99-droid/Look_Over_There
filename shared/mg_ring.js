// Mushroom ring: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. A ring of mushrooms (away from the hills: a ring of anything). They light one at a time ("show"); then you walk the ring and step on them in the same
// order ("step"). Get a round right and the next is one longer. Step on a wrong one and the ring goes dark, one of your three tries is gone and the same round is
// shown again. Finish every round to win. The level makes the ring bigger, the rounds longer and the lights quicker; from level 4 every round is a new order
// instead of the old one with one more.
// Only the showing is on a clock; you step in your own time.
export const TRIES = 3;
export const LEAD = 0.7;                // seconds of dark before a showing starts
const LEVELS = [
  {n: 5, first: 3, rounds: 4, per: 0.75, anew: false},
  {n: 6, first: 3, rounds: 5, per: 0.65, anew: false},
  {n: 6, first: 4, rounds: 5, per: 0.56, anew: false},
  {n: 7, first: 4, rounds: 5, per: 0.5, anew: true},
  {n: 8, first: 5, rounds: 5, per: 0.42, anew: true},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});
const r3 = v => Math.round(v * 1000) / 1000;

export function start(rng, level) {
  const c = config(level);
  const draw = len => { const q = []; while (q.length < len) { const m = Math.floor(rng() * c.n); if (m !== q[q.length - 1]) q.push(m); } return q; };          // never the same one twice running
  const whole = draw(c.first + c.rounds - 1);
  const seqs = Array.from({length: c.rounds}, (_, r) => c.anew ? draw(c.first + r) : whole.slice(0, c.first + r));
  return {level: c.level, n: c.n, seqs, per: c.per, round: 0,
    phase: "show",                      // "show" (watch) -> "step" (your turn) -> "show" of the next round
    st: 0,                              // seconds into the showing
    at: 0,                              // how many of this round you have stepped on
    cur: 0,                             // the mushroom you stand by
    tries: TRIES, last: "", over: null};
}

// the mushroom that is lit now, or -1: during a showing each one is lit for most of its turn, with a dark moment before the next
export function lit(s) {
  if (!s || s.over || s.phase !== "show" || s.st < LEAD) return -1;
  const x = (s.st - LEAD) / s.per, k = Math.floor(x);
  return k < s.seqs[s.round].length && x - k < 0.72 ? s.seqs[s.round][k] : -1;
}

function stepOn(s, i) {
  const seq = s.seqs[s.round];
  if (i !== seq[s.at]) { const tries = s.tries - 1; return {...s, cur: i, tries, at: 0, st: 0, phase: "show", last: "wrong", over: tries <= 0 ? "lost" : null}; }
  if (s.at + 1 < seq.length) return {...s, cur: i, at: s.at + 1, last: "right"};
  const round = s.round + 1;
  return round >= s.seqs.length ? {...s, cur: i, at: s.at + 1, last: "round", over: "won"} : {...s, cur: i, round, at: 0, st: 0, phase: "show", last: "round"};
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "turn": return input.d === 1 || input.d === -1 ? {...s, cur: ((s.cur + input.d) % s.n + s.n) % s.n} : s;          // walk round the ring, either way, at any time
    case "step": return s.phase === "step" ? stepOn(s, s.cur) : s;                                                       // step on the one you stand by
    case "on": return s.phase === "step" && Number.isInteger(input.i) && input.i >= 0 && input.i < s.n ? stepOn(s, input.i) : s;          // or straight onto one (a tap)
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || s.phase !== "show" || !(dt > 0)) return s;
  const st = r3(s.st + Math.min(dt, 0.25));
  return st >= LEAD + s.seqs[s.round].length * s.per ? {...s, st: 0, phase: "step", at: 0, last: ""} : {...s, st};
}

export function result(s) {
  if (!s || !s.over) return null;
  return s.over === "won" ? {won: true, score: Math.round((0.4 + 0.6 * (s.tries - 1) / (TRIES - 1)) * 100) / 100} : {won: false, score: Math.round(0.3 * s.round / s.seqs.length * 100) / 100};
}
