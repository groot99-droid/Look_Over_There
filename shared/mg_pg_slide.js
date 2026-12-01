// Slide: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A long slide of bends with a short straight between each. The chute has three lines: left (-1), middle (0), right (1). In a bend the inside line is
// the fast one, the middle is slow and the outside is slower still; on a straight the middle is fastest and, from level 2, a straight may have grit on one line
// that halves your speed. You only choose the line (one step left or right at a time; the rider takes a moment to get there), and the clock runs: reach the
// bottom before it does. The bends are in the state from the start and the view shows the ones coming, so it is reading ahead and not luck.
// No physics: speed eases towards top speed x the line's factor, distance is speed x time.
export const BEND = [1, 0.65, 0.4];     // a bend's speed factor: on the inside line, the middle, the outside
export const SIDE = 0.85;               // a straight's factor off the middle
export const GRIT = 0.5;                // and on grit
export const SHIFT = 5;                 // lines per second the rider moves across
export const PULL = 2.5;                // how fast the speed follows the line (per second)
const LEVELS = [
  {bends: 12, vmax: 5, slack: 1.25, grit: 0},
  {bends: 14, vmax: 5.8, slack: 1.21, grit: 0.25},
  {bends: 16, vmax: 6.6, slack: 1.17, grit: 0.45},
  {bends: 18, vmax: 7.4, slack: 1.13, grit: 0.6},
  {bends: 20, vmax: 8.2, slack: 1.1, grit: 0.75},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp01 = v => Math.min(1, Math.max(0, v));
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;

// how fast a line is in a segment, 0..1, for a rider at `lane` (-1..1, between lines while moving across)
export function factor(seg, lane) {
  if (seg.dir) { const x = lane * seg.dir; return x >= 0 ? BEND[1] + (BEND[0] - BEND[1]) * x : BEND[1] + (BEND[1] - BEND[2]) * x; }
  const f = 1 - (1 - SIDE) * Math.abs(lane);
  return seg.grit !== null && Math.abs(lane - seg.grit) < 0.5 ? f * GRIT : f;
}
// the best line of a segment, and its factor
export function best(seg) { let l = 0; for (const c of [-1, 1]) if (factor(seg, c) > factor(seg, l)) l = c; return l; }

export function start(rng, level) {
  const c = config(level), segs = [];
  let at = 0, run = 0, prev = 0;
  const add = (len, dir, grit) => { segs.push({at: r3(at), len, dir, grit}); at += len; };
  add(6, 0, null);                      // the run-in
  for (let i = 0; i < c.bends; i++) {
    let dir = rng() < 0.5 ? -1 : 1; if (dir === prev && run >= 2) dir = -dir;          // never three bends the same way
    run = dir === prev ? run + 1 : 1; prev = dir;
    add(r3(7 + rng() * 3), dir, null);
    const grit = rng() < c.grit ? Math.floor(rng() * 3) - 1 : null;
    add(r3(3 + rng() * 2), 0, i === c.bends - 1 ? null : grit);
  }
  const ideal = segs.reduce((t, g) => t + g.len / (c.vmax * factor(g, best(g))), 0);
  return {
    level: lv(level), segs, total: r3(at), vmax: c.vmax, bends: c.bends,
    i: 0, d: 0, v: r3(c.vmax * 0.6),    // the segment the rider is in, how far down, how fast
    lane: 0, want: 0,                   // where the rider is across the chute, and the line asked for
    t: 0, ideal: r3(ideal), time: r3(ideal * c.slack + 1),
    over: null,                         // null while playing, then "bottom" | "time"
  };
}

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  let want = s.want;
  if (input.t === "lean" && (input.d === 1 || input.d === -1)) want = Math.max(-1, Math.min(1, s.want + input.d));          // one line over
  else if (input.t === "lane" && (input.l === -1 || input.l === 0 || input.l === 1)) want = input.l;                        // or straight to a line (a tap)
  return want === s.want ? s : {...s, want};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  let left = Math.min(dt, 0.25), {i, d, v, lane, t} = s;
  while (left > 1e-9) {                 // in small steps, so a slow frame rides the same slide as a fast one
    const h = Math.min(left, 0.02); left -= h;
    lane += Math.max(-SHIFT * h, Math.min(SHIFT * h, s.want - lane));
    v += (s.vmax * factor(s.segs[i], lane) - v) * Math.min(1, PULL * h);
    d += v * h; t += h;
    while (i < s.segs.length - 1 && d >= s.segs[i + 1].at) i++;
    if (d >= s.total) return {...s, i, d: s.total, v, lane, t, over: "bottom"};
    if (t >= s.time) return {...s, i, d, v, lane, t: s.time, over: "time"};
  }
  return {...s, i, d, v, lane, t};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "bottom") return {won: false, score: r2(0.3 * clamp01(s.d / s.total))};
  return {won: true, score: r2(0.3 + 0.7 * clamp01((s.time - s.t) / (s.time - s.ideal)))};          // the more of the clock you kept, the more
}
