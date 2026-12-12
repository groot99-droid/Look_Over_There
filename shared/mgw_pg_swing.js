// The swing in the world: the geometry of mg/w_pg_swing.js, kept pure so node can test it. The rules (shared/mg_pg_swing.js) stay the source of truth: the seat's place is
// pos(state) = amp x -cos(phase), -1 (back) .. 1 (front), and this file only says where that puts a seat on its chains and a rider's eyes on the seat. No physics.
import {pos, off, result, WIDE} from "./mg_pg_swing.js";
export const FACE = [0, 1];               // the rider faces +z: the swing's pendulum runs along z (docs/renders/playground/README.md: Play_swing_seat1 and 2 swing about x)
export const ANGLE_MAX = 1.1;             // the chains' angle from the vertical at full height (amp 1), in radians (63 degrees): the 2D view's 1.25 would put the seat level with the bar
export const CHAIN = 1.98;                // the pivot to the top of the seat, m (the model's seat is 2 m of chain and a seat 2 cm thick)
export const EYE_UP = 0.62;               // a seated rider's eye over the seat, m
export const EYE_BACK = 0.06;             // and behind the seat's middle
export const SIT = 0.4;                   // the avatar the others see is a standing figure: its feet this far under the seat's top
export const TILT = 0.5, TILT_REDUCED = 0.15;     // how much of the chains' lean the head follows (the eyes stay a little more level than the body)
export const DECAY = 1.8;                 // the swing running down after the last swing, s (the view's own, after the rules are over: it pays nothing)
export const SAY = {clean: "A clean push.", early: "Early: half a push.", late: "Late: half a push.", scuff: "Your feet scuff the ground. You lose height."};

export const angleOf = s => pos(s) * ANGLE_MAX;                                   // + is forward
export const tailAngle = (amp, per, t) => amp * ANGLE_MAX * -Math.cos(2 * Math.PI * (0.5 + t / per)) * Math.exp(-t / DECAY);
// a point of the rider's frame at `ahead` (forward) and `down` (negative: below the pivot), with the chains `phi` radians forward of the vertical
export function hang(pivot, face, phi, ahead, down) {
  const h = ahead * Math.cos(phi) - down * Math.sin(phi), up = ahead * Math.sin(phi) + down * Math.cos(phi);
  return [pivot[0] + face[0] * h, pivot[1] + up, pivot[2] + face[1] * h];
}
export const eyeAt = (pivot, face, phi) => hang(pivot, face, phi, -EYE_BACK, -(CHAIN - EYE_UP));
export const seatAt = (pivot, face, phi) => hang(pivot, face, phi, 0, -CHAIN);
export const feetAt = (pivot, face, phi) => { const p = seatAt(pivot, face, phi); p[1] -= SIT; return p; };
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
export const pitchOf = (phi, look = 0, reduced = false) => look + phi * (reduced ? TILT_REDUCED : TILT);
// the page's own angle for the seat object: Play_swing_* turn about x and a positive turn sends the seat to -z, so facing +z a forward angle is a negative turn
export const turnOf = (phi, face) => face[1] >= 0 ? -phi : phi;

// the word in the middle of the screen: PUSH when the seat is at the top of the back swing and a push is still to be made, a dim "push" a little either side of it
export function cueOf(s) {
  if (!s || s.over || s.pushed) return {cue: "", cueDim: false};
  const e = Math.abs(off(s));
  return e <= s.tol ? {cue: "PUSH", cueDim: false} : e <= s.tol * WIDE ? {cue: "push", cueDim: true} : {cue: "", cueDim: false};
}
export function hud(s) {
  const pct = v => Math.round(v * 100) + "%";
  return {...cueOf(s), goal: `Push at the top of the back swing. Be over the ${pct(s.target)} mark when the swings run out.`, left: "SWINGS " + s.swings, right: "HEIGHT " + pct(s.amp) + (s.amp >= s.target ? "  OVER THE BAR" : "")};
}
export const endLine = r => r && r.won ? "Over the bar. You get off before anyone asks." : "Under the bar. The swing carries on without comment.";
export {result};
