// The monkey bars in the world: the geometry of mg/w_pg_monkey_bars.js, kept pure so node can test it. The rules (shared/mg_pg_monkey_bars.js) stay the source of truth: you hang from
// rung `at`, `swing` runs -1 (all the way back) .. 1 (all the way forward), and a reach takes the next rung when the swing is far enough. This file says where the rungs are along a row
// (a far rung is further on), where a body hanging from a rung and swinging like a pendulum has its eyes, and where the reaching hand is. No physics.
import {PERFECT, canReach, need, result} from "./mg_pg_monkey_bars.js";
export const FACE = [1, 0];               // the rider faces +x, along the row
export const RUNG_Y = 2.1;                // the rungs' height, m (the scene's own bars are 2.1 m up)
export const GAP = {plain: 0.62, slick: 0.62, far: 0.95};          // how far a rung is from the one before it, m (the overlay's far rung is 1.5 times as far)
export const WIDTH = 0.62;                // the ladder's width, m
export const ARM = 0.72;                  // hands to eyes, hanging, m
export const SWING = 0.5, SWING_REDUCED = 0.15;       // the body's angle from the vertical at the end of the swing, rad
export const PITCH = 0.32;                // the head is tipped up to see the next rung
export const FALL = 0.55;                 // a drop takes this long, s
export const EYE_FLOOR = 0.4;             // and the eyes end up this high, m
const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));
const lerp = (a, b, t) => a + (b - a) * t;

// where each rung is along the row (m from the first)
export function rungXs(rungs) {
  const xs = [0];
  for (let i = 1; i < rungs.length; i++) xs.push(xs[i - 1] + (GAP[rungs[i].kind] || GAP.plain));
  return xs;
}
// the position along the row of a fractional rung index (the hand moving from one rung to the next)
export function xAt(xs, f) {
  const n = xs.length - 1, k = Math.min(n, Math.max(0, Number(f) || 0)), i = Math.min(n - 1, Math.floor(k));
  return n <= 0 ? xs[0] || 0 : lerp(xs[i], xs[i + 1], k - i);
}
// the eyes of a body hanging from a point `hang` (x along the row, in the world) with the swing at `swing`
export const swingAngle = (swing, reduced = false) => Math.max(-1, Math.min(1, Number(swing) || 0)) * (reduced ? SWING_REDUCED : SWING);
export function eyeAt(origin, hang, swing, reduced = false) {
  const a = swingAngle(swing, reduced);
  return [origin[0] + hang + ARM * Math.sin(a), RUNG_Y - ARM * Math.cos(a), origin[2]];
}
// the head tips up to the next rung, and follows the body's lean
export const pitchOf = (swing, look = 0, reduced = false) => look + PITCH + swingAngle(swing, reduced) * 0.5;
// how far the reaching hand is on its way to the next rung (0 on the rung you hold, 1 on the next): out as the swing carries you, back when a hand has just closed on nothing
export const reachOf = s => !s || s.over || s.stun > 0 ? 0 : clamp01(s.swing);
// a drop: the eyes fall from where they hung to the floor; t seconds into it
export function fallEye(eye, t) { const k = clamp01(t / FALL), e = k * k; return [eye[0], lerp(eye[1], EYE_FLOOR, e), eye[2]]; }

// the word in the middle of the screen: REACH when a reach would take the rung and the swing is at the top (a clean one), a dim "reach" while it would still take it
export function cueOf(s) {
  if (!s || s.over || !canReach(s)) return {cue: "", cueDim: false};
  return s.swing >= PERFECT ? {cue: "REACH", cueDim: false} : {cue: "reach", cueDim: true};
}
export function hud(s) {
  const last = s.rungs.length - 1, low = s.grip < 0.25;
  return {...cueOf(s), goal: "Reach (A) when the swing carries you forward enough. At the very top is a clean reach. Your grip is the clock.",
    left: `RUNG ${s.at} / ${last}`, right: `GRIP ${Math.round(s.grip * 100)}%${low ? "  GOING" : ""}`};
}
export const SAY = {grab: "", perfect: "A clean reach.", early: "Too soon: your hand closes on nothing."};
export const endLine = r => r && r.won ? "Across. The bars have nothing more to say to you." : "You drop. The pad takes it kindly.";
export {result, need, canReach};
