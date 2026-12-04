// Stacking stones in the world (docs/MINIGAMES.md, "In-world activities"): the geometry of shared/mg_stones.js played at a stone table, pure.
// A waist-high table with three round plates; the stones are discs, the biggest at the bottom of a pile. The rules' state is where every stone is; this says where to draw it.
// Local frame: origin on the ground at the middle of the table's front edge's centre line, forward (+v) is away from you. u to the right.
import {PLACES} from "./mg_stones.js";

export const TABLE = {w: 3.7, d: 1.1, h: 0.78};              // the slab: width, depth, top height
export const PLATE_GAP = 1.15, PLATE_R = 0.6, PLATE_T = 0.03;
export const DISC_T = 0.1, GAP = 0.012;
export const TOP = TABLE.h + PLATE_T;                         // where a stone sits on a plate
export const HOVER = TOP + 0.8;                               // how high the stone in your hand is held
export const EYE = {h: 1.65, back: 3.0, pitch: -0.34};         // you stand this far from the table's middle, eyes this high, looking down at it
export const CENTRE_V = 0.55;                                 // the plates are this far forward of the table's edge (the table's middle)
export const STONE_LOOK = [0.34, 0.50, 0.62, 0.74, 0.84];     // a stone's grey-brown by size, lightest the biggest (a lightness)

export const radiusOf = (size, n) => 0.14 + 0.36 * (size - 1) / Math.max(1, n - 1);        // the biggest is always 0.5 across: well inside a plate
export const placeU = i => (i - 1) * PLATE_GAP;
export const levelY = level => TOP + DISC_T / 2 + level * (DISC_T + GAP);                   // centre height of the stone `level` up from the plate

// where every stone is drawn: an array indexed by size - 1: {u, y, held}. `handU` is where the hand is (the held stone hangs over it).
export function targets(s, handU) {
  const out = new Array(s.n);
  s.piles.forEach((pile, i) => pile.forEach((size, j) => { out[size - 1] = {u: placeU(i), y: levelY(j), held: false}; }));
  if (s.held) out[s.held.size - 1] = {u: handU, y: HOVER, held: true};
  return out;
}
// a stone's height when it is over a pile and being put down or lifted: `level` is the number of stones already under it
export const wobbleOffset = (t, amp = 0.045) => t < 0 ? 0 : Math.sin(t * 46) * amp * Math.exp(-t * 4.5);

// the pile comes down: where stone `size` has got to `t` seconds after the topple, from where it stood ({u, y}). Deterministic: no random.
export function toppleAt(from, size, t) {
  const vu = ((size * 37) % 7 - 3) * 0.5 + (from.u === 0 ? 0.3 : 0), vz = 0.7 + ((size * 5) % 4) * 0.35 * (size % 2 ? 1 : -0.6), vy = 0.9 + (size % 3) * 0.3;
  const u = from.u + vu * t, z = vz * t;
  const onTable = Math.abs(u) < TABLE.w / 2 && Math.abs(z) < TABLE.d / 2 - 0.05;
  const floor = onTable ? TOP + DISC_T / 2 : DISC_T / 2;
  const y = Math.max(floor, from.y + vy * t - 4.9 * t * t);
  return {u, z, y, spin: t * (1.5 + size * 0.4)};
}

export const SAY = {wobble: "It wobbles. The stone goes back.", last: "One more and it all comes down.", down: "The pile comes down.", dark: "The light goes before the pile is done."};
export function hud(s) {
  const left = s.limit - s.moves;
  return {goal: `Stack all ${s.n} stones on the lit plate, biggest at the bottom, in ${s.limit} moves. A stone stands only on a bigger one.`,
    left: "MOVES " + s.moves + " / " + s.limit, right: "STEADY " + "●".repeat(Math.max(0, s.steady)) + "○".repeat(Math.max(0, PLACES - s.steady)) + (left <= 3 && !s.over ? "  " + left + " LEFT" : ""), cue: "", cueDim: false};
}
export function endLine(r, s) {
  if (r && r.won) return "Every stone in its place. The pile holds.";
  return s && s.over === "toppled" ? SAY.down : s && s.over === "dark" ? SAY.dark : "The stones stay where they are.";
}
