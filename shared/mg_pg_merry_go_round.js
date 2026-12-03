// Merry-go-round: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game, in two parts.
// "spin": you stand beside it and push. It has BARS bars; push as one passes you (within `tol` of a bar's spacing) and it speeds up, push between bars and you
//   fumble and it slows. One push a bar. It also slows by itself. Once it is at `vmin` you may get on ("hold"), or keep pushing: every bit of speed over vmin is
//   worth more at the end and makes the second part harder. If the spin time runs out it is decided for you: on if it is fast enough, lost if not.
// "hold": it tries to throw you, `lurches.length` times. Before each lurch one of four handholds comes up; grab it (up, down, left, right) before the window
//   shuts. The wrong one, or none, costs a grip; the third lost grip throws you off. The window is shorter the faster you spun it.
// The lurches are in the state from the start. No physics: the turn is speed x time.
export const BARS = 3;
export const GRIPS = 3;
export const FUMBLE = 0.05;             // speed lost to a push between bars
export const FRICTION = 0.05;           // the share of its speed it loses a second
export const SLOWEST = 0.15;
export const DIRS = ["up", "right", "down", "left"];
const LEVELS = [
  {tol: 0.26, gain: 0.07, vmin: 0.45, window: 1.3, lurches: 6},
  {tol: 0.24, gain: 0.065, vmin: 0.5, window: 1.15, lurches: 7},
  {tol: 0.22, gain: 0.06, vmin: 0.55, window: 1, lurches: 8},
  {tol: 0.2, gain: 0.055, vmin: 0.6, window: 0.88, lurches: 9},
  {tol: 0.18, gain: 0.05, vmin: 0.65, window: 0.78, lurches: 10},
];
export const SPIN_TIME = 24;
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp01 = v => Math.min(1, Math.max(0, v));
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;

export function start(rng, level) {
  const c = config(level);
  let prev = -1;
  const lurches = Array.from({length: c.lurches}, () => { let d = Math.floor(rng() * 4); if (d === prev) d = (d + 1 + Math.floor(rng() * 3)) % 4; prev = d; return {gap: r3(0.8 + rng() * 0.8), dir: DIRS[d]}; });
  return {
    level: lv(level), phase: "spin", tol: c.tol, gain: c.gain, vmin: c.vmin, base: c.window, lurches,
    a: r3(0.3 / BARS + rng() * 0.3 / BARS),          // how far round it is, in turns
    v: 0.25,                            // turns a second
    pushed: false, pushes: 0,
    grip: GRIPS, i: 0,                  // grips left, and which lurch is next
    wait: 0, open: 0, window: 0,        // seconds until the next handhold comes up, seconds it stays, and how long it stays at this speed
    last: "",                           // what the last thing did, for the view: "push" | "fumble" | "on" | "held" | "wrong" | "missed" | ""
    t: 0, spin: SPIN_TIME,
    over: null,                         // null while playing, then "rode" | "thrown" | "slow"
  };
}

// how far the nearest bar is from you, as a share of the bars' spacing: 0 = right here, 0.5 = you are between two. Negative: it has not reached you yet.
export function bar(s) { const f = s.a * BARS - Math.floor(s.a * BARS); return f < 0.5 ? f : f - 1; }
export const canHold = s => s.phase === "spin" && !s.over && s.v >= s.vmin;
const getOn = s => { const window = r3(s.base * s.vmin / Math.max(s.v, s.vmin)); return {...s, phase: "hold", window, wait: s.lurches[0].gap, open: 0, last: "on"}; };
const next = (s, ok, last) => {
  const grip = s.grip - (ok ? 0 : 1), i = s.i + 1, n = {...s, grip, i, open: 0, last};
  return grip <= 0 ? {...n, over: "thrown"} : i >= s.lurches.length ? {...n, over: "rode"} : {...n, wait: s.lurches[i].gap};
};

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (s.phase === "spin") {
    if (input.t === "hold") return canHold(s) ? getOn(s) : s;
    if (input.t !== "push" || s.pushed) return s;                       // one push a bar
    const e = Math.abs(bar(s));
    return e <= s.tol ? {...s, pushed: true, pushes: s.pushes + 1, v: Math.min(1, s.v + s.gain * (1 - 0.5 * e / s.tol)), last: "push"}
      : {...s, pushed: true, v: Math.max(SLOWEST, s.v - FUMBLE), last: "fumble"};
  }
  if (input.t !== "grab" || !DIRS.includes(input.d) || !(s.open > 0)) return s;          // a grab before the handhold is up is not a grab
  return next(s, input.d === s.lurches[s.i].dir, input.d === s.lurches[s.i].dir ? "held" : "wrong");
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), frac = x => x * BARS - Math.floor(x * BARS), a = s.a + s.v * d;
  let n = {...s, t: s.t + d, a: a >= 1 ? a - 1 : a};
  const f0 = frac(s.a), f1 = frac(n.a);
  if (s.phase === "spin") {
    if (f0 < 0.5 && (f1 >= 0.5 || f1 < f0)) n.pushed = false;           // the bar has gone by: the next one is yours to push
    n.v = Math.max(SLOWEST, s.v * (1 - FRICTION * d));
    if (n.t >= s.spin) n = n.v >= s.vmin ? getOn({...n, t: s.spin}) : {...n, t: s.spin, over: "slow"};
    return n;
  }
  if (s.open > 0) { n.open = s.open - d; return n.open > 0 ? n : next(n, false, "missed"); }
  n.wait = s.wait - d; if (n.wait <= 0) { n.wait = 0; n.open = s.window; n.last = ""; }
  return n;
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over === "slow") return {won: false, score: r2(0.1 * clamp01(s.v / s.vmin))};
  if (s.over === "thrown") return {won: false, score: r2(0.1 + 0.2 * s.i / s.lurches.length)};
  return {won: true, score: r2(0.3 + 0.3 * (s.grip - 1) / (GRIPS - 1) + 0.4 * clamp01((s.v - s.vmin) / (1 - s.vmin)))};          // grips kept, and the speed you dared
}
