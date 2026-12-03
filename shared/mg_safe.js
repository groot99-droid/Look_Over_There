// Safe cracking: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A dial with `n` numbers and a combination of 3 to 5 of them, one wheel each. A wheel turns one way only, and the ways alternate: right, left, right.
// The dial is heavy: a tap turns it one number, holding it lets it run, faster the longer it is held. As the dial comes up on the wheel's number the
// mechanism can be felt, more with each step, and fully on the number itself; one step past it there is nothing, and the way back is the whole way round.
// From level 2 a wheel also has false gates: they feel the same on the way in but never more than a little over half. Whatever was felt is kept as a mark
// on the dial (`felt`), so a number run past at speed can be found again. Set the dial on the number: the wheel drops and the next one turns the other way.
// Set it anywhere else: a strike. Three strikes jam the lock; there is also a clock.
export const STRIKES = 3;               // the third wrong set jams the lock
export const DELAY = 0.22;              // seconds a direction is held before the dial starts to run (a tap is one step)
export const BASE = 4, ACCEL = 14, MAX = 30;          // the run: numbers a second at first, gained each second, at most
export const FALSE_GATE = 0.6;          // the most a false gate ever feels
const LEVELS = [
  {n: 20, wheels: 3, range: 5, decoys: 0},
  {n: 30, wheels: 3, range: 4, decoys: 1},
  {n: 40, wheels: 4, range: 4, decoys: 1},
  {n: 50, wheels: 4, range: 3, decoys: 2},
  {n: 60, wheels: 5, range: 2, decoys: 3},
];
export const config = level => { const k = Math.round(Number(level)), c = LEVELS[(Number.isFinite(k) ? Math.min(5, Math.max(1, k)) : 1) - 1]; return {...c, time: 30 + c.wheels * 12}; };
const mod = (v, n) => ((v % n) + n) % n;
const ring = (a, b, n) => Math.min(mod(a - b, n), mod(b - a, n));          // how far apart two numbers are on the dial

export function start(rng, level) {
  const c = config(level), first = rng() < 0.5 ? 1 : -1, combo = [], dirs = [], decoys = [];
  let from = 0;
  for (let i = 0; i < c.wheels; i++) {
    const dir = i % 2 ? -first : first, target = mod(from + dir * (Math.ceil(c.n / 4) + Math.floor(rng() * (c.n - Math.ceil(c.n / 4)))), c.n), false_ = [];          // at least a quarter turn away
    for (let guard = 0; guard < 200 && false_.length < c.decoys; guard++) {
      const q = Math.floor(rng() * c.n);
      if (ring(q, target, c.n) > c.range + 1 && false_.every(f => ring(q, f, c.n) > c.range + 1)) false_.push(q);
    }
    combo.push(target); dirs.push(dir); decoys.push(false_); from = target;
  }
  const s = {
    level: LEVELS.findIndex(l => l.n === c.n) + 1, n: c.n, range: c.range,
    combo, dirs, decoys,                // the number of each wheel, the way it turns (1: the numbers go up), its false gates
    at: 0,                              // the wheel being worked
    pos: 0, hold: 0, held: 0, spin: 0,  // the number under the mark, the way the dial is held (0: not), for how long, and the part of a step run so far
    felt: new Array(c.n).fill(0),       // the most that was felt at each number, for this wheel
    strikes: 0, t: 0, time: c.time,
    last: "",                           // what the last "set" did, for the view: "set" | "wrong" | ""
    over: null,                         // null while playing, then "open" | "jammed" | "time"
  };
  return mark(s);
}

// how much of the mechanism can be felt with the dial where it is, 0..1: 1 only on the wheel's number. This is all the player is told about it.
export function feel(s) {
  const dir = s.dirs[s.at], ramp = to => { const ahead = mod((to - s.pos) * dir, s.n); return ahead <= s.range ? 1 - ahead / (s.range + 1) : 0; };
  let v = ramp(s.combo[s.at]);
  for (const q of s.decoys[s.at]) v = Math.max(v, FALSE_GATE * ramp(q));
  return v;
}
function mark(s) { const f = feel(s); if (f <= s.felt[s.pos]) return s; const felt = [...s.felt]; felt[s.pos] = f; return {...s, felt}; }
function turn(s, steps) { for (let i = 0; i < steps; i++) s = mark({...s, pos: mod(s.pos + s.dirs[s.at], s.n)}); return s; }
export const speed = s => s.hold && s.held > DELAY ? Math.min(MAX, BASE + ACCEL * (s.held - DELAY)) : 0;          // numbers a second, now

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  const dir = s.dirs[s.at];
  switch (input.t) {
    case "step": return input.d === dir ? turn({...s, last: ""}, 1) : s;                         // the wheel does not turn the other way
    case "hold": return input.d === 0 ? (s.hold ? {...s, hold: 0, held: 0, spin: 0} : s) : input.d === dir && s.hold !== dir ? {...s, hold: dir, held: 0, spin: 0} : s;
    case "set": {
      if (s.pos !== s.combo[s.at]) { const strikes = s.strikes + 1; return {...s, strikes, hold: 0, held: 0, spin: 0, last: "wrong", over: strikes >= STRIKES ? "jammed" : null}; }
      const at = s.at + 1;
      if (at >= s.combo.length) return {...s, hold: 0, held: 0, spin: 0, last: "set", over: "open"};
      return mark({...s, at, hold: 0, held: 0, spin: 0, last: "set", felt: new Array(s.n).fill(0)});
    }
    default: return s;
  }
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), t = s.t + d;                                                    // a stalled tab does not eat the whole clock in one step
  let n = {...s, t};
  if (s.hold) { n.held = s.held + d; const run = s.spin + speed(n) * d, steps = Math.floor(run); n.spin = run - steps; if (steps) n = turn(n, steps); }
  return t >= s.time ? {...n, t: s.time, hold: 0, held: 0, spin: 0, over: "time"} : n;
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.over !== "open") return {won: false, score: Math.round(0.3 * s.at / s.combo.length * 100) / 100};
  return {won: true, score: Math.round((0.5 * (1 - s.strikes / STRIKES) + 0.5 * Math.min(1, Math.max(0, 1 - s.t / s.time))) * 100) / 100};          // half for the strikes not taken, half for the time kept
}
