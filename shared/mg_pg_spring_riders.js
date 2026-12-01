// Spring riders: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. Three spring riders in a row, a race, and none of them goes anywhere: the count is in bounces, first to `goal`. Yours bucks on every bounce, in a
// direction it shows before it lands: lean (left, right, up for forward, down for back) before the bounce is over. From level 4 some bucks are marked AGAINST:
// lean the opposite way. A bounce you rode counts, and the spring picks up pace: each bounce is shorter than the last, so the faster you go the less time you
// have to read the next one. A bounce you leaned wrong on, or not at all, does not count, costs most of the pace and one of your three holds; no holds: thrown.
// The other two riders bounce at a steady rate of their own. No physics: a bounce is a phase from 0 to 1, the pace a number from 0 to 1.
// Higher levels: a longer race, quicker rivals, more directions, a buck shown later in the bounce, and the AGAINST bucks.
export const HOLDS = 3;                 // wrong leans you can take before you are thrown
export const DIRS = ["left", "right", "up", "down"];
export const OPPOSITE = {left: "right", right: "left", up: "down", down: "up"};
export const PACE_UP = 0.12, PACE_DOWN = 0.4, QUICK = 0.5;          // pace per bounce ridden, pace lost on a wrong one, and how much shorter a bounce is at full pace
const LEVELS = [
  {goal: 16, period: 1.6, rival: 1.70, dirs: 2, cue: 0.00, against: 0.00},
  {goal: 18, period: 1.5, rival: 1.44, dirs: 2, cue: 0.06, against: 0.00},
  {goal: 20, period: 1.45, rival: 1.30, dirs: 3, cue: 0.10, against: 0.00},
  {goal: 22, period: 1.4, rival: 1.19, dirs: 4, cue: 0.14, against: 0.15},
  {goal: 24, period: 1.3, rival: 1.07, dirs: 4, cue: 0.18, against: 0.28},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp01 = v => Math.min(1, Math.max(0, v));
const r3 = v => Math.round(v * 1000) / 1000;

export function start(rng, level) {
  const L = lv(level), c = LEVELS[L - 1], n = c.goal + HOLDS * 4 + 8;          // more bucks than anyone can use: goal ridden, plus every wrong one a race can hold
  const bucks = []; let prev = "";
  for (let i = 0; i < n; i++) {
    let dir = DIRS[Math.min(c.dirs - 1, Math.floor(rng() * c.dirs))];
    if (dir === prev && rng() < 0.5) dir = DIRS[(DIRS.indexOf(dir) + 1) % c.dirs];          // fewer runs of the same buck
    bucks.push({dir, against: i > 1 && rng() < c.against}); prev = dir;
  }
  const quick = rng() < 0.5 ? 0 : 1;                                     // which of the two rivals is the one to beat
  return {
    level: L, goal: c.goal, period: c.period, cue: c.cue,
    bucks, i: 0,                        // the bucks, and which one this bounce is
    phase: 0,                           // where in the bounce you are, 0..1; the buck shows from `cue` on
    lean: "",                           // what you leaned this bounce ("" = not yet); the first lean of a bounce is the one that counts
    pace: 0, count: 0, holds: HOLDS,
    rivals: [0, 1].map(k => ({rate: r3(1 / (c.rival * (k === quick ? 1 : 1.12 + rng() * 0.15))), count: 0})),          // bounces a second
    t: 0,
    last: "",                           // how the last bounce went, for the view: "rode" | "wrong" | "late" | ""
    over: null,                         // null while playing, then "first" | "beaten" | "thrown"
  };
}

export const buck = s => s.bucks[Math.min(s.i, s.bucks.length - 1)];
export const wanted = s => { const b = buck(s); return b.against ? OPPOSITE[b.dir] : b.dir; };          // the lean that rides this bounce
export const shown = s => s.phase >= s.cue;                                                               // whether the buck can be seen yet
export const bounceTime = s => s.period / (1 + QUICK * s.pace);                                           // seconds this bounce takes

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t !== "lean" || !DIRS.includes(input.d) || s.lean) return s;
  return {...s, lean: input.d};
}

function land(s) {                                                      // the bounce is over: did you ride it
  const ok = s.lean === wanted(s), late = !s.lean;
  const count = s.count + (ok ? 1 : 0), holds = s.holds - (ok ? 0 : 1);
  return {...s, i: s.i + 1, lean: "", count, holds, pace: r3(ok ? Math.min(1, s.pace + PACE_UP) : Math.max(0, s.pace - PACE_DOWN)), last: ok ? "rode" : late ? "late" : "wrong",
    over: count >= s.goal ? "first" : holds <= 0 ? "thrown" : null};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), t = s.t + d;                           // a stalled tab does not run the race in one step
  let n = {...s, t, phase: s.phase + d / bounceTime(s), rivals: s.rivals.map(r => ({...r, count: Math.min(s.goal, Math.floor(r.rate * t + 1e-9))}))};
  if (n.phase >= 1) n = {...land(n), phase: n.phase - 1};
  if (!n.over && n.rivals.some(r => r.count >= n.goal)) n = {...n, over: "beaten"};          // a tie on the same step is yours
  return n;
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "first") return {won: false, score: Math.round(0.3 * s.count / s.goal * 100) / 100};
  const lead = s.goal - Math.max(...s.rivals.map(r => r.count));          // bounces ahead of the nearer rival
  return {won: true, score: Math.round(clamp01(0.4 + 0.3 * s.holds / HOLDS + 0.3 * clamp01(lead / (s.goal * 0.3))) * 100) / 100};
}
