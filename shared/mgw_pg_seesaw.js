// The seesaw in the world: the geometry of mg/w_pg_seesaw.js, kept pure so node can test it. The rules (shared/mg_pg_seesaw.js) stay the source of truth: the plank's tilt is
// th (-1 your end on the ground .. 1 his end on the ground), you sit `p` of the way out your half and he sits `w` of the way out his. This file only says where that puts the plank,
// the rider's eyes and the groundskeeper. No physics.
import {level, BUMPS, TIME, result} from "./mg_pg_seesaw.js";
export const FACE = [1, 0];               // the rider faces +x, along the plank, at the groundskeeper: you sit on the -x end (the scene's plank runs along x, tilts about z)
export const TILT_MAX = 0.26;             // the plank's angle with an end on the ground, rad (15 degrees: the scene's own range_deg for Play_seesaw_plank)
export const HALF = 2;                    // half the plank, m (length_m 4)
export const TOP = 0.05;                  // the plank's top over its pivot, m
export const EYE_UP = 0.68;               // a seated rider's eye over the plank's top, m
export const TILT = 0.6, TILT_REDUCED = 0.2;      // how much of the plank's tilt the head follows
export const AHEAD = 0.42;                // the handle in front of you, m
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// how far from the pivot someone sits, for `v` 0..1 (the overlay's own: 0.24 to 0.92 of the half)
export const dist = v => (0.24 + 0.68 * clamp(Number(v) || 0, 0, 1)) * HALF;
// the plank's rotation about z for a tilt: the +x end (his) down is a negative turn
export const rotOf = th => -clamp(Number(th) || 0, -1, 1) * TILT_MAX;
// a point of the plank's frame (x along it from the pivot, y up from it) in the world, the plank turned `rot` about z
export function onPlank(pivot, rot, x, y) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [pivot[0] + x * c - y * s, pivot[1] + x * s + y * c, pivot[2]];
}
export const seatAt = (pivot, rot, p) => onPlank(pivot, rot, -dist(p), TOP);
export const eyeAt = (pivot, rot, p) => onPlank(pivot, rot, -dist(p), TOP + EYE_UP);
export const keeperAt = (pivot, rot, w) => onPlank(pivot, rot, dist(w), TOP);
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
export const pitchOf = (rot, look = 0, reduced = false) => look + rot * (reduced ? TILT_REDUCED : TILT);

// the word in the middle of the screen: which way to slide. The plank turns towards whoever sits further out and has weight, so level is you sitting where he sits (p = w), eased by
// how far it has tipped and how fast it is turning. OUT when you should be further out than you are, IN when further in. Bright when the plank is out of level now, dim when it is
// only heading there. (A hint for the eye: the rules never read it.)
export const AIM = {th: 0.1, om: 0.2, dead: 0.05};
export function cueOf(s) {
  if (!s || s.over) return {cue: "", cueDim: false};
  const e = s.w + AIM.th * s.th + AIM.om * s.om - s.p, dim = Math.abs(s.th) <= s.zone;
  if (e > AIM.dead && s.p < 0.999) return {cue: "OUT", cueDim: dim};
  if (e < -AIM.dead && s.p > 0.001) return {cue: "IN", cueDim: dim};
  return {cue: "", cueDim: false};
}
export function hud(s) {
  const left = Math.max(0, Math.ceil(s.time - s.t));
  return {...cueOf(s), goal: `Keep the plank level for ${s.need} s. Slide out when his end is down, in when yours is. ${BUMPS} bumps end it.`,
    left: `LEVEL ${Math.min(s.held, s.need).toFixed(1)} / ${s.need} s${level(s) ? "  LEVEL" : ""}`, right: `BUMPS ${s.bumps}/${BUMPS}   ${left} s`};
}
export const endLine = r => r && r.won ? "Level long enough. The groundskeeper nods, once." : "Not level for long enough. The groundskeeper has other equipment to sit on.";
export {result, TIME};
