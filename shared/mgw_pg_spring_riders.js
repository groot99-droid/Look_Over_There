// The spring riders in the world: the geometry of mg/w_pg_spring_riders.js, kept pure so node can test it. The rules (shared/mg_pg_spring_riders.js) stay the source of truth:
// a bounce is a phase 0..1, the buck shows from `cue`, the lean is the first one of the bounce, the rivals bounce at a rate of their own. This file only says how far each toy
// leans and hops for a state, and where a rider's eyes are on its toy. No physics.
import {shown, buck, bounceTime, HOLDS} from "./mg_pg_spring_riders.js";
export const FACE = [0, 1];               // the rider faces +z: the three toys are turned to face the way you came in, side by side, like a race line
export const PITCH = -0.3;                // the head looks down a little, at the toy's head, your hands and knees (the world gives a free head from there: mg/world.js)
export const RIVAL_SIDE = 1.3, RIVAL_AHEAD = 1.7;      // the two rivals' toys are drawn this far to either side of yours and this far ahead, so they are in view; the scene's are 2 m to each side, level
export const EYE_UP = 1.35;               // the rider's eye over the toy's pivot (the base of the spring), m
export const SEAT_UP = 0.72;              // the seat's height over the pivot: where the figure the others see has its feet, m
export const TILT_BUCK = 0.3, TILT_LEAN = 0.36;      // radians: how far the toy tips toward the buck it shows, and toward the lean you made
export const REDUCED = 0.35;              // the share of the tilt and the hop kept with reduced motion
export const HOP = 0.16;                  // how high a bounce lifts the toy, m
export const SHOW = 0.3;                  // how much of the bounce the buck takes to tip the toy over, as a share of it
export const DECAY = 1.8;                 // the toys running down after the race, s (the view's own, after the rules are over: it pays nothing)
export const SAY = {rode: "", wrong: "Wrong way. ", late: "Too late. "};
// a direction as a tip about the world axes: [about x (+ tips the top forward, toward the face), about z (+ tips the top toward -x, which is to the right of one facing +z)]
export const VEC = {left: [0, -1], right: [0, 1], up: [1, 0], down: [-1, 0]};
export const ARROW = {left: "←", right: "→", up: "↑", down: "↓"};
export const WORD = {left: "LEFT", right: "RIGHT", up: "FORWARD", down: "BACK"};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
// how far the buck has tipped the toy, 0..1: nothing before it is shown, then it eases over SHOW of the bounce
export const ramp = s => shown(s) ? smooth((s.phase - s.cue) / SHOW) : 0;
// the toy's tip for a state: toward your lean when you have made one, else toward the buck it shows. [about x, about z], radians
export function tiltOf(s, reduced = false) {
  const k = reduced ? REDUCED : 1;
  if (!s) return [0, 0];
  if (s.lean) { const v = VEC[s.lean]; return [v[0] * TILT_LEAN * k, v[1] * TILT_LEAN * k]; }
  const v = VEC[buck(s).dir], r = ramp(s) * TILT_BUCK * k;
  return [v[0] * r, v[1] * r];
}
export const hopOf = (phase, reduced = false) => HOP * (reduced ? REDUCED : 1) * Math.sin(Math.PI * clamp(phase, 0, 1));
// a rival's place in its own bounce at time t (the rules keep only its count)
export const rivalPhase = (rate, t) => { const x = rate * t; return x - Math.floor(x); };
// the toy's tip and hop for a rival: it rocks forward and back as it bounces, never sideways
export const rivalTilt = (phase, reduced = false) => [0.14 * Math.sin(2 * Math.PI * phase) * (reduced ? REDUCED : 1), 0];
// the run-down after the rules are over: the same bounce, shrinking
export const tailHop = (t, per, reduced = false) => hopOf(((t / per) % 1 + 1) % 1, reduced) * Math.exp(-t / DECAY);

// where the eyes are: EYE_UP above the pivot, carried round by the toy's tip (about z, then about x) and lifted by the hop
export function eyeAt(pivot, tilt, hop = 0) {
  const [rx, rz] = tilt, y = EYE_UP * Math.cos(rz);
  return [pivot[0] - EYE_UP * Math.sin(rz), pivot[1] + y * Math.cos(rx) + hop, pivot[2] + y * Math.sin(rx)];
}
export const feetAt = (pivot, hop = 0) => [pivot[0], pivot[1] + SEAT_UP + hop, pivot[2]];
// the head tips with the toy: forward looks down, back looks up; left tips the head to the left shoulder, which is a positive roll
export const pitchOf = (look, tilt) => (look === 0 ? PITCH : look) - tilt[0] * 0.5;          // look is 0 only while boarding: the world hands the head over at the pitch it ended on
// where a rival's toy is drawn: toward yours and ahead of it, on its own side
export const rivalPivot = (mine, base) => [mine[0] + Math.sign(base[0] - mine[0] || 1) * RIVAL_SIDE, base[1], mine[2] + RIVAL_AHEAD];
export const rollOf = tilt => -tilt[1] * 0.55;

export function cueOf(s) {
  if (!s || s.over || s.lean || !shown(s)) return {cue: "", cueDim: false};
  const b = buck(s), d = b.dir;
  return b.against ? {cue: "AGAINST " + ARROW[d], cueDim: true} : {cue: ARROW[d] + " " + WORD[d], cueDim: false};
}
export function hud(s) {
  const any = s.bucks.some(b => b.against), four = s.bucks.some(b => b.dir === "up" || b.dir === "down");
  const goal = (four ? "Lean the way the toy tips before the bounce lands. Up is forward." : "Lean left or right, the way the toy tips, before the bounce lands.") + (any ? " AGAINST: lean the other way." : "");
  const out = s.rivals.map(r => r.count).join(" / ");
  return {...cueOf(s), goal, left: `BOUNCES ${s.count} / ${s.goal}`, right: `HOLDS ${s.holds} / ${HOLDS}   RIVALS ${out}`};
}
export const endLine = (r, s) => r && r.won ? "First to the line. The other two keep bouncing, as if it were still going on." : s && s.over === "thrown" ? "Thrown. It is not far to the ground." : "Beaten by a spring with a horse's head.";
export const bounceSeconds = bounceTime;
