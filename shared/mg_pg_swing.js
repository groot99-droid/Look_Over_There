// Swing: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. A swing goes to and fro; one whole to-and-fro is a "swing" and you have a fixed number of them. Push once per swing, at the top of the back swing:
// within `tol` seconds of it is a clean push (the full gain), within WIDE x tol a half push, anywhere else you scuff your feet and lose height. A swing with no
// push only loses a little to drag, so sitting one out is allowed. The swing slows as it climbs (a longer arc takes longer) and, from level 3, each swing is a
// little off the beat, so the rhythm has to be watched and not counted. When the swings run out, the height you are at is the score: at or over the bar wins.
// No physics: the seat's place is amp x -cos(phase). Nothing here reads the swing that stands in the playground.
export const WIDE = 2.4;                // a push within WIDE x tol of the top is a half push
export const SCUFF = 0.07;              // height lost to a push anywhere else
export const FLOOR = 0.08;              // the swing never quite stops
export const START = 0.15;
const LEVELS = [
  {swings: 12, tol: 0.16, gain: 0.13, drag: 0.03, target: 0.6, period: 2.2, jitter: 0},
  {swings: 12, tol: 0.13, gain: 0.12, drag: 0.04, target: 0.68, period: 2.05, jitter: 0},
  {swings: 13, tol: 0.11, gain: 0.115, drag: 0.05, target: 0.75, period: 1.9, jitter: 0.06},
  {swings: 13, tol: 0.09, gain: 0.11, drag: 0.055, target: 0.82, period: 1.8, jitter: 0.1},
  {swings: 14, tol: 0.07, gain: 0.105, drag: 0.06, target: 0.88, period: 1.7, jitter: 0.14},
];
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp01 = v => Math.min(1, Math.max(0, v));
const r3 = v => Math.round(v * 1000) / 1000, r2 = v => Math.round(v * 100) / 100;
const periodOf = (s, amp, k) => r3(s.base * (1 + 0.2 * amp) * (1 + (s.jit[k] || 0)));

export function start(rng, level) {
  const c = config(level);
  const s = {
    level: lv(level), swings: c.swings, of: c.swings, tol: c.tol, gain: c.gain, drag: c.drag, target: c.target, base: c.period,
    jit: Array.from({length: c.swings + 1}, () => r3((rng() * 2 - 1) * c.jitter) + 0),          // how far off the beat each swing is
    k: 0,                               // which swing this is
    ph: 0.6,                            // where in the swing: 0 = the top of the back swing (push here), 0.5 = the top of the front swing (a swing ends here)
    per: 0, amp: START, pushed: false, clean: 0,
    last: "",                           // what the last push did, for the view: "clean" | "early" | "late" | "scuff" | ""
    t: 0, over: null,                   // null while playing, then "done"
  };
  s.per = periodOf(s, s.amp, 0);
  return s;
}

// where the seat is, -1 (back, left) .. 1 (front), and how far in seconds the swing is from the top of the back swing (negative: not there yet)
export const pos = s => -s.amp * Math.cos(2 * Math.PI * s.ph);
export const off = s => (s.ph < 0.5 ? s.ph : s.ph - 1) * s.per;

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t !== "push" || s.pushed) return s;                         // one push a swing
  const o = off(s), e = Math.abs(o), q = e <= s.tol ? 1 : e <= s.tol * WIDE ? 0.5 : 0;
  const amp = r3(Math.max(FLOOR, clamp01(q ? s.amp + s.gain * q : s.amp - SCUFF)));
  return {...s, pushed: true, amp, clean: s.clean + (q === 1 ? 1 : 0), last: q === 1 ? "clean" : q ? (o < 0 ? "early" : "late") : "scuff"};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25);
  let ph = s.ph + d / s.per; const ended = s.ph < 0.5 && ph >= 0.5; if (ph >= 1) ph -= 1;
  const n = {...s, t: s.t + d, ph};
  if (!ended) return n;
  const swings = s.swings - 1;
  if (swings <= 0) return {...n, swings: 0, ph: 0.5, over: "done"};      // the height you are at now is the score
  const amp = r3(Math.max(FLOOR, s.amp * (1 - s.drag))), k = s.k + 1;
  return {...n, swings, k, amp, pushed: false, per: periodOf(s, amp, k)};
}

export function result(s) {
  if (!s || !s.over) return null;
  if (s.amp >= s.target) return {won: true, score: r2(0.4 + 0.6 * clamp01((s.amp - s.target) / (1 - s.target)))};          // the higher, the more it pays
  return {won: false, score: r2(0.3 * clamp01(s.amp / s.target))};
}
