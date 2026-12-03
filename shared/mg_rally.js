// Rally: the rules (docs/MINIGAMES.md; the shape is shared/mg_lockpick.js).
//
// The game. Tennis against the back wall, on three lanes. You serve; the ball flies to the wall ("out") and comes back down one of the lanes ("in"), which is
// known the moment it leaves your racket. Stand in that lane and swing as it reaches you: within `win` seconds of the moment it arrives is a return, within a
// third of that a clean one. A swing at any other time, or in the wrong lane, is a whiff and the racket is slow to come back (COOLDOWN). A ball that passes you
// costs one of three balls, and you serve again. Reach `goal` returns to win. Every return makes the next ball a little quicker; the level makes all of it quicker,
// the window narrower and the goal longer. The lanes are drawn at the start, so a seed is a whole game.
export const BALLS = 3;
export const LANES = 3;
export const COOLDOWN = 0.35;           // seconds after a whiff before the racket swings again
export const QUICKEN = 0.985;           // each return multiplies the next ball's flight time by this
const LEVELS = [
  {leg: 1.15, win: 0.17, goal: 10},
  {leg: 1.0, win: 0.15, goal: 12},
  {leg: 0.88, win: 0.13, goal: 14},
  {leg: 0.76, win: 0.11, goal: 16},
  {leg: 0.66, win: 0.095, goal: 18},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1], level: lv(level)});
const r4 = v => Math.round(v * 10000) / 10000;

export function start(rng, level) {
  const c = config(level), lanes = [];
  for (let i = 0; i < c.goal + BALLS; i++) {                           // one lane for every ball that can be played; never the same lane three times running
    let l = Math.floor(rng() * LANES); if (i >= 2 && l === lanes[i - 1] && l === lanes[i - 2]) l = (l + 1 + Math.floor(rng() * 2)) % LANES;
    lanes.push(l);
  }
  return {level: c.level, win: c.win, goal: c.goal, leg: c.leg, lanes, k: 0,          // k: which ball of `lanes` is in play
    phase: "serve",                     // "serve" (waiting for you) -> "out" (to the wall) -> "in" (coming back) -> "out" ... ; a miss goes back to "serve"
    u: 0,                               // seconds into this leg
    lane: 1, from: 1,                   // where you stand, and the lane the ball left from
    hits: 0, clean: 0, balls: BALLS, cool: 0, last: "", over: null};
}

// seconds from now until the ball is at the racket (negative once it has passed); null when no ball is coming
export const due = s => s && s.phase === "in" ? r4(s.leg - s.u) : null;

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  switch (input.t) {
    case "move": { if (input.d !== 1 && input.d !== -1) return s; const lane = Math.min(LANES - 1, Math.max(0, s.lane + input.d)); return lane === s.lane ? s : {...s, lane}; }
    case "lane": return Number.isInteger(input.i) && input.i >= 0 && input.i < LANES && input.i !== s.lane ? {...s, lane: input.i} : s;
    case "swing": {
      if (s.phase === "serve") return {...s, phase: "out", u: 0, from: s.lane, last: "serve"};
      if (s.cool > 0) return s;
      const d = s.phase === "in" ? Math.abs(s.leg - s.u) : Infinity;
      if (d > s.win || s.lane !== s.lanes[s.k]) return {...s, cool: COOLDOWN, last: "whiff"};
      const hits = s.hits + 1, clean = d <= s.win / 3;
      const n = {...s, hits, clean: s.clean + (clean ? 1 : 0), last: clean ? "clean" : "hit", phase: "out", u: 0, from: s.lane, k: s.k + 1, leg: r4(s.leg * QUICKEN)};
      return hits >= s.goal ? {...n, over: "won"} : n;
    }
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), cool = Math.max(0, r4(s.cool - d));
  if (s.phase === "serve") return cool === s.cool ? s : {...s, cool};
  const u = r4(s.u + d);
  if (s.phase === "out") return u >= s.leg ? {...s, cool, phase: "in", u: r4(u - s.leg)} : {...s, cool, u};
  if (u <= s.leg + s.win) return {...s, cool, u};
  const balls = s.balls - 1;                                           // it went past
  return {...s, cool: 0, u: 0, balls, k: s.k + 1, phase: "serve", last: "miss", over: balls <= 0 ? "lost" : null};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "won") return {won: false, score: Math.round(0.3 * s.hits / s.goal * 100) / 100};
  return {won: true, score: Math.round((0.4 + 0.3 * (s.balls - 1) / (BALLS - 1) + 0.3 * s.clean / s.goal) * 100) / 100};          // the balls you kept and the clean returns
}
