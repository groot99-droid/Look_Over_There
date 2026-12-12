// The slide in the world: the geometry of mg/w_pg_slide.js, kept pure so node can test it. The rules (shared/mg_pg_slide.js) stay the source of truth: the chute is a list of segments
// (a bend left or right, or a straight, each with a length in metres), `d` is how far down the rider is, `lane` is where across the chute (-1 left .. 1 right). This file lays that list
// out as a path in the world, a bend turning the chute by TURN, going down by SLOPE a metre, and says where a rider on it has their eyes. The rules do not know it, and it pays nothing.
import {factor, best} from "./mg_pg_slide.js";
export const FACE = [1, 0];               // the chute leaves the start platform heading +x (the scene's own slide runs that way)
export const TURN = 75 * Math.PI / 180;   // a bend turns the chute this far, rad
export const STEP = 0.5;                  // the path is sampled about this often, m
export const SLOPE = 0.07;                // metres of drop per metre of chute
export const BASE_Y = 0.35;               // the surface at the bottom, m
export const LANE_W = 0.55;               // a lane's width, m (the chute is three lanes)
export const RAIL = 0.45;                 // the side rails' height, m
export const EYE_UP = 0.62;               // a rider's eye over the surface, m
export const BEHIND = 0.3;                // and behind the point of the chute `d` names
export const LOOK_AHEAD = 0.7;            // the camera turns towards the chute this far ahead, m
export const ROLL = 0.9, ROLL_REDUCED = 0.25;     // lean into a bend: rad of roll for each rad a metre
export const SEE = 4;                     // the cue names the next stretch's line when it is this near, rules metres
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
export const rightOf = yaw => [Math.cos(yaw), -Math.sin(yaw)];          // the rider's right on the ground plane: facing -z (yaw 0) it is +x

// the path of a chute: samples d, x, y, z, yaw along it, and for each interval the segment it belongs to. The path starts at start.p = [x, z] heading start.yaw; it surface is
// BASE_Y at the bottom and SLOPE higher for each metre back up.
export function trackOf(segs, start = {p: [0, 0], yaw: yawOf(FACE)}) {
  const total = segs.length ? segs[segs.length - 1].at + segs[segs.length - 1].len : 0, yTop = BASE_Y + SLOPE * total;
  const D = [], X = [], Y = [], Z = [], YAW = [], SEG = [];
  let x = start.p[0], z = start.p[1], yaw0 = start.yaw;
  for (let i = 0; i < segs.length; i++) {
    const sg = segs[i], n = Math.max(1, Math.ceil(sg.len / STEP)), ds = sg.len / n, turn = -sg.dir * TURN;          // a right bend (dir 1) turns the yaw down
    for (let k = 0; k < n; k++) {
      const d = sg.at + k * ds, yaw = yaw0 + turn * (k * ds) / sg.len, ym = yaw0 + turn * ((k + 0.5) * ds) / sg.len;
      D.push(d); X.push(x); Z.push(z); Y.push(yTop - SLOPE * d); YAW.push(yaw); SEG.push(i);
      x += -Math.sin(ym) * ds; z += -Math.cos(ym) * ds;
    }
    yaw0 += turn;
  }
  if (segs.length) { D.push(total); X.push(x); Z.push(z); Y.push(BASE_Y); YAW.push(yaw0); }
  return {d: D, x: X, y: Y, z: Z, yaw: YAW, seg: SEG, total, yTop, n: D.length};
}
// the point at `d` metres down: {p: [x, y, z], yaw, rate (yaw per metre), seg}
export function pointAt(tr, d) {
  if (!tr || tr.n < 2) return {p: [0, 0, 0], yaw: yawOf(FACE), rate: 0, seg: 0};
  const dd = clamp(Number(d) || 0, 0, tr.total);
  let lo = 0, hi = tr.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr.d[m] <= dd) lo = m; else hi = m; }
  const span = tr.d[lo + 1] - tr.d[lo], t = span > 0 ? (dd - tr.d[lo]) / span : 0, L = (a) => a[lo] + (a[lo + 1] - a[lo]) * t;
  return {p: [L(tr.x), L(tr.y), L(tr.z)], yaw: L(tr.yaw), rate: span > 0 ? (tr.yaw[lo + 1] - tr.yaw[lo]) / span : 0, seg: tr.seg[Math.min(lo, tr.seg.length - 1)]};
}
// a point across the chute from the middle: `lane` -1..1, `up` over the surface
export function across(tr, d, lane, up = 0) {
  const pt = pointAt(tr, d), r = rightOf(pt.yaw);
  return [pt.p[0] + r[0] * lane * LANE_W, pt.p[1] + up, pt.p[2] + r[1] * lane * LANE_W];
}
export const eyeAt = (tr, d, lane) => across(tr, d - BEHIND, lane, EYE_UP);
export const feetAt = (tr, d, lane) => across(tr, d, lane, 0);
export const yawAt = (tr, d) => pointAt(tr, d + LOOK_AHEAD).yaw;
export const rollOf = (tr, d, reduced = false) => pointAt(tr, d).rate * (reduced ? ROLL_REDUCED : ROLL);
export const pitchOf = (look = 0) => look - Math.atan(SLOPE) - 0.1;

// the colour of a lane in a segment, as the overlay paints it: the fast line green, the slow one dark red, grit brown, the rest plain
export const COLORS = {fast: 0x3fa04a, mid: 0x8e8e86, slow: 0xa6523f, grit: 0x8a6a3a};
export function laneColor(seg, lane) {
  if (seg.grit === lane) return COLORS.grit;
  const f = factor(seg, lane); return f >= 0.99 ? COLORS.fast : f >= 0.6 ? COLORS.mid : COLORS.slow;
}
// the word in the middle of the screen: which way to lean, to the best line of this stretch, or of the next when it is near. Nothing when you are asking for it already.
export function cueOf(s) {
  if (!s || s.over) return {cue: "", cueDim: false};
  const seg = s.segs[s.i], near = seg.at + seg.len - s.d < SEE && s.i + 1 < s.segs.length, target = near ? s.segs[s.i + 1] : seg, ideal = best(target);
  if (ideal === s.want) return {cue: "", cueDim: false};
  return {cue: ideal < s.want ? "LEFT" : "RIGHT", cueDim: near};
}
export function hud(s) {
  const bend = Math.min(s.bends, Math.ceil(s.i / 2)), left = Math.max(0, s.time - s.t);
  return {...cueOf(s), goal: "Take the green line: the inside of each bend. Reach the bottom before the clock.", left: `BEND ${bend} / ${s.bends}`, right: `${left.toFixed(1)} s   SPEED ${Math.round(clamp(s.v / s.vmax, 0, 1) * 100)}%`};
}
export const endLine = r => r && r.won ? "The bottom, with time in hand. Nobody was timing it." : "Time. You come to rest part of the way down.";
export const bendSay = seg => seg.dir ? (seg.dir < 0 ? "A bend to the left." : "A bend to the right.") : seg.grit !== null ? "Grit on the " + ["left", "middle", "right"][seg.grit + 1] + "." : "";
