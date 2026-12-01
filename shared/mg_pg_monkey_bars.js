// Monkey bars: the rules (docs/MINIGAMES.md has the contract; shared/mg_lockpick.js is the model).
//
// The game. You hang from the first rung of a row of 18 to 30 and swing: `swing` goes from -1 (all the way back) to 1 (all the way forward) and back, like a
// pendulum, with simple maths (a sine), no physics. Reach while the swing is far enough forward (at or past the rung's `need`) and you take the next rung, and the
// swing starts again from the back: so a crossing has a beat. Reach at the very top of the swing (PERFECT) and the hand lands well: a little grip comes back.
// Reach too early or too late and the hand closes on nothing: that costs grip and a moment before you can reach again.
// Grip is the clock: it drains while you hang, faster on a slick rung, and at 0 you drop. A far rung needs a bigger swing. Higher levels: more rungs, a faster
// swing, a narrower reach, more far and slick rungs, and from level 3 a swing whose beat changes a little from rung to rung.
export const PERFECT = 0.95;            // a reach at or past this swing is a perfect one
export const STUN = 0.4;                // seconds after a miss before a hand can reach again
const LEVELS = [
  {rungs: 18, period: 1.7, need: 0.45, drain: 0.030, miss: 0.20, far: 0.10, slick: 0.00, jitter: 0},
  {rungs: 21, period: 1.5, need: 0.55, drain: 0.040, miss: 0.21, far: 0.15, slick: 0.08, jitter: 0},
  {rungs: 24, period: 1.4, need: 0.60, drain: 0.048, miss: 0.22, far: 0.20, slick: 0.12, jitter: 0.12},
  {rungs: 27, period: 1.3, need: 0.65, drain: 0.055, miss: 0.23, far: 0.25, slick: 0.16, jitter: 0.18},
  {rungs: 30, period: 1.2, need: 0.70, drain: 0.062, miss: 0.24, far: 0.30, slick: 0.20, jitter: 0.24},
];
export const FAR = 0.12;                // how much more swing a far rung needs
export const GAIN = 0.03, GAIN_PERFECT = 0.07;          // grip back for a rung taken, and for one taken at the top of the swing
const lv = level => { const n = Math.round(Number(level)); return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1; };
export const config = level => ({...LEVELS[lv(level) - 1]});
const clamp01 = v => Math.min(1, Math.max(0, v));
const r3 = v => Math.round(v * 1000) / 1000;

export function start(rng, level) {
  const L = lv(level), c = LEVELS[L - 1];
  // rung 0 is the one you start on. Each rung after it: how far the swing must be to reach it, how fast you swing while hanging before it, and whether it is slick.
  const rungs = [{kind: "plain", need: 0, period: c.period}];
  for (let i = 1; i < c.rungs; i++) {
    const a = rng(), b = rng(), kind = i > 1 && i < c.rungs - 1 && a < c.far ? "far" : i < c.rungs - 1 && a < c.far + c.slick ? "slick" : "plain";
    rungs.push({kind, need: r3(c.need + (kind === "far" ? FAR : 0)), period: r3(c.period * (1 + (b * 2 - 1) * c.jitter))});
  }
  return {
    level: L, rungs,
    at: 0,                              // the rung you hang from
    phase: 0, swing: -1,                // where in the swing you are: phase 0 is all the way back, 0.5 all the way forward, 1 back again
    grip: 1, drain: c.drain, miss: c.miss,
    stun: 0,                            // seconds until a hand can reach again after a miss
    perfect: 0, misses: 0,
    t: 0,
    last: "",                           // what the last reach did, for the view: "grab" | "perfect" | "early" | ""
    over: null,                         // null while playing, then "across" | "drop"
  };
}

// the swing a reach needs from where you hang now (0 when there is no next rung)
export const need = s => s.at + 1 < s.rungs.length ? s.rungs[s.at + 1].need : 0;
export const canReach = s => !s.over && s.stun <= 0 && s.swing >= need(s);

export function act(s, input) {
  if (!s || s.over || !input || typeof input !== "object") return s;
  if (input.t !== "reach" || s.stun > 0) return s;
  if (s.swing < need(s)) {                                                // the hand closes on nothing
    const grip = r3(Math.max(0, s.grip - s.miss));
    return {...s, grip, stun: STUN, misses: s.misses + 1, last: "early", over: grip <= 0 ? "drop" : null};
  }
  const perfect = s.swing >= PERFECT, at = s.at + 1, across = at >= s.rungs.length - 1;
  return {...s, at, phase: 0, swing: -1, grip: r3(Math.min(1, s.grip + (perfect ? GAIN_PERFECT : GAIN))), perfect: s.perfect + (perfect ? 1 : 0),
    last: perfect ? "perfect" : "grab", over: across ? "across" : null};
}

export function tick(s, dt) {
  if (!s || s.over || !(dt > 0)) return s;
  const d = Math.min(dt, 0.25), next = s.rungs[Math.min(s.at + 1, s.rungs.length - 1)];          // a stalled tab does not drop you in one step
  let phase = s.phase + d / next.period; phase -= Math.floor(phase);
  const grip = Math.max(0, s.grip - s.drain * (s.rungs[s.at].kind === "slick" ? 2 : 1) * d);
  return {...s, t: s.t + d, phase, swing: -Math.cos(phase * 2 * Math.PI), grip, stun: Math.max(0, s.stun - d), over: grip <= 0 ? "drop" : null};
}

export function result(s) {
  if (!s || !s.over) return null;
  const n = s.rungs.length - 1;
  if (s.over !== "across") return {won: false, score: Math.round(0.3 * s.at / n * 100) / 100};
  return {won: true, score: Math.round(clamp01(0.3 + 0.35 * s.grip + 0.35 * s.perfect / n) * 100) / 100};          // the grip you kept and the reaches you timed
}
