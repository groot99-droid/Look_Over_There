// The merry-go-round in the world: the geometry of mg/w_pg_merry_go_round.js, kept pure so node can test it. The rules (shared/mg_pg_merry_go_round.js) stay the source of truth: `a` is how
// far round the deck is (in turns), the three bars pass you as it turns, and holding on is four handholds that light up. This file says where the deck, the bars and the rider are for a
// state, in the plane of the deck (x, z about its pivot). The view turns the deck by the rules' own turn: no physics.
import {bar, canHold, BARS, GRIPS, DIRS} from "./mg_pg_merry_go_round.js";
export const TAU = Math.PI * 2;
export const RADIUS = 1.6;                // the deck, m (the scene's Play_merry_go_round_deck radius_m)
export const PUSH_R = 2.2;                // you push from this far out
export const RIDE_R = 1.2;                // and ride this far from the middle
export const EYE_PUSH = 1.5, EYE_RIDE = 1.15;     // eye heights: over the ground when you push, over the deck pivot when you ride, m
export const PITCH_PUSH = -0.28, PITCH_RIDE = -0.5;
export const BAR_Y = 0.78;                // the bars' height over the deck's pivot, m
export const KNOB_Y = 0.68;               // the handholds'
export const DEFAULT_U = [-1, 0];         // where you push from when the placement is no help
export const SPIN_DOWN = 1.5;             // the deck running down after the rules are over, s (the view's own: it pays nothing)
export const FLING = {out: 1.3, down: 0.8, up: 0.6, s: 0.7};       // thrown off: how far out and down, how far the head tips back, how long

const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));
export const turnOf = a => (Number(a) || 0) * TAU;                                  // the deck's rotation about y, rad
// turn the vector v = [x, z] by theta about y the way three.js does: (x, z) -> (x cos + z sin, -x sin + z cos)
export const ry = (v, th) => [v[0] * Math.cos(th) + v[1] * Math.sin(th), -v[0] * Math.sin(th) + v[1] * Math.cos(th)];
// the unit vector from the pivot out to where you stood (the placement); the default if it is on the pivot or far away
export function pushDir(pivot, at) {
  const dx = at[0] - pivot[0], dz = at[2] - pivot[2], d = Math.hypot(dx, dz);
  return d < 1 || d > 8 ? DEFAULT_U.slice() : [dx / d, dz / d];
}
export const pusherAt = (pivot, u) => [pivot[0] + u[0] * PUSH_R, pivot[2] + u[1] * PUSH_R];
// the rider's place on the ground plane when the deck is `phi` round (0 for a rider who stays put)
export function riderAt(pivot, u, phi) { const v = ry([u[0] * RIDE_R, u[1] * RIDE_R], phi); return [pivot[0] + v[0], pivot[2] + v[1]]; }
// the yaw (the page's: 0 looks down -z, positive turns left) of looking from [x, z] at [tx, tz]
export const yawToward = (from, to) => Math.atan2(-(to[0] - from[0]) + 0, -(to[1] - from[1]) + 0);
// bar j's direction in the deck's own frame. When the deck has turned a whole number of thirds, one of the three is where you stand.
export const barDir = (u, j) => ry(u, TAU * j / BARS);
// the rider's right, facing the middle from RIDE_R along u
export const rightOf = u => [u[1], -u[0]];         // facing f = -u: right = (-fz, fx) = (u[1], -u[0])
// the four handholds, in the deck's frame about the pivot, in front of the rider: up ahead, down near, left and right to the sides
export function knobAt(u, dir) {
  const f = [-u[0], -u[1]], r = rightOf(u), base = [u[0] * RIDE_R, u[1] * RIDE_R], at = (ahead, side) => [base[0] + f[0] * ahead + r[0] * side, base[1] + f[1] * ahead + r[1] * side];
  return dir === "up" ? at(1.0, 0) : dir === "down" ? at(0.45, 0) : dir === "left" ? at(0.7, -0.38) : at(0.7, 0.38);
}
// the handhold that is lit: the lurch's own when its window is open
export const litOf = s => s && s.phase === "hold" && !s.over && s.open > 0 && s.lurches[s.i] ? s.lurches[s.i].dir : "";
// where the rider has gone in the seconds t after being thrown
export function flung(t) { const k = clamp01(t / FLING.s), e = 1 - (1 - k) * (1 - k); return {out: FLING.out * e, down: FLING.down * k * k, tip: FLING.up * e}; }

// the word in the middle of the screen: spinning it, PUSH as a bar reaches you; holding on, the handhold that is lit
export function cueOf(s) {
  if (!s || s.over) return {cue: "", cueDim: false};
  if (s.phase === "spin") {
    const e = Math.abs(bar(s));
    if (!s.pushed && e <= s.tol) return {cue: "PUSH", cueDim: false};
    if (!s.pushed && e <= s.tol * 1.8) return {cue: "push", cueDim: true};
    return canHold(s) ? {cue: "GET ON (X)", cueDim: true} : {cue: "", cueDim: false};
  }
  const d = litOf(s); return d ? {cue: d.toUpperCase(), cueDim: false} : {cue: "", cueDim: false};
}
export function hud(s) {
  const pct = v => Math.round(v * 100) + "%";
  if (s.phase === "spin") return {...cueOf(s), goal: "Push (A) as a bar reaches you. Once it is fast enough, get on (X).", left: `SPEED ${pct(s.v)}  NEEDED ${pct(s.vmin)}`, right: `TIME ${Math.max(0, Math.ceil(s.spin - s.t))} s`};
  return {...cueOf(s), goal: "Hold on. Grab the handhold that lights up before the window shuts.", left: `GRIP ${"●".repeat(Math.max(0, s.grip))}${"○".repeat(Math.max(0, GRIPS - s.grip))}`, right: `HOLD ${Math.min(s.i + 1, s.lurches.length)} / ${s.lurches.length}`};
}
export const SAY = {fumble: "Fumbled between the bars. It slows.", on: "You are on. Grab each handhold as it lights up.", held: "Held.", wrong: "Wrong handhold. You slip.", missed: "Too late. You slip."};
export const endLine = r => r && r.won ? "You rode it out. It lets you off, in its own time." : "It lets you go. The deck turns on without you.";
export {BARS, DIRS};
