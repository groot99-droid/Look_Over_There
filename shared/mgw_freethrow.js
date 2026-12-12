// Free throws in the world: the geometry of mg/w_freethrow.js, kept pure so node can test it. The rules (shared/mg_freethrow.js) stay the source of truth (the arc is worked out
// there, by a formula: `need`, `power`, `judge`, `apex`); this file only says where that puts the shooter, the ball and the meter in the world. No physics: the ball is drawn
// along the same parabola the rules use, in the plane between the shooter and the hoop, and a miss is drawn where the rules said it missed.
import {power, need, apex, judge, FLIGHT, SHOTS, ANGLES} from "./mg_freethrow.js";
export {result} from "./mg_freethrow.js";
export const HAND = 2;                        // the hand's height when the ball leaves it (the rules' own HAND; the test reads it back from apex)
export const RISE = 1.05;                     // the hoop over the hand (the rules' RISE)
export const HOOP_Y = HAND + RISE;            // 3.05 m: the rim's height, as in the scene's Hoop_Orange (3.0 to 3.06)
export const RIM_R = 0.225;
export const BALL_R = 0.12;
export const EYE = 1.7;                       // the shooter's eye
export const PLANE = 0.78;                    // the share of the flight at which the ball is over the hoop's plane (the rest is the ball falling, or bouncing off)
export const G = 9.8;
export const SAY = {in: "In.", short: "Short.", long: "Long. Off the back.", ceiling: "It meets the ceiling."};

// the unit vector from a to b on the ground, [x, z]
export function dirTo(a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
// where the shooter stands for a shot of this distance: `dist` back from the hoop along `dir` (the way the shooter faces)
export const shooterAt = (hoop, dir, dist) => [hoop[0] - dir[0] * dist, hoop[1] - dir[1] * dist];
// a point of the vertical plane between the shooter and the hoop: `d` along the way the shooter faces, `y` up
export const worldPoint = (shooter, dir, d, y) => [shooter[0] + dir[0] * d, y, shooter[1] + dir[1] * d];

// the ball at fraction f (0..1) of the FLIGHT, as {d, y}: metres along from the shooter, and height. Drawn from the rules' own numbers:
//  "in": the speed that needs exactly this angle and distance (the player's reading is within the window, so it is the same throw), through the hoop and down the net;
//  "short"/"long": the player's own power, so it lands where it lands, and a short ball is turned back by the rim;
//  "ceiling": the arc stops at the ceiling and drops.
export function ballAt(shot, angle, p, out, f) {
  const a = angle * Math.PI / 180, v = out === "in" ? power(need(angle, shot.dist)) : power(p), vx = v * Math.cos(a), vy = v * Math.sin(a), tp = shot.dist / vx;
  const t = Math.max(0, Math.min(1, f)) * tp / PLANE, y0 = tt => HAND + vy * tt - G * tt * tt / 2;
  let d = vx * t, y = y0(t);
  if (out === "ceiling") {
    const cap = shot.ceiling - BALL_R, disc = vy * vy - 2 * G * (cap - HAND);
    const tc = disc >= 0 ? (vy - Math.sqrt(disc)) / G : Infinity;
    if (t > tc) { const u = t - tc; d = vx * tc - 0.2 * vx * u; y = cap - G * u * u / 2; }
  } else if (t > tp) {
    if (out === "in") d = shot.dist;                                                            // through the ring and down the net
    else if (out === "short") d = shot.dist - 0.25 * vx * (t - tp);                          // off the front of the rim and back
  }
  return {d, y: Math.max(BALL_R, y)};
}
// the part of the meter that drops the ball in from this angle (the ceiling can cut the top off it): the rules' judge, scanned
export function windowOf(s) {
  const shot = s.shots[s.n]; let lo = -1, hi = -1;
  for (let i = 0; i <= 200; i++) if (judge(shot, s.base, s.angle, i / 200) === "in") { if (lo < 0) lo = i / 200; hi = i / 200; }
  return {lo, hi};
}
// does the arc at this angle clear the ceiling with the power it needs?
export const clears = s => { const shot = s.shots[s.n]; return judge(shot, s.base, s.angle, need(s.angle, shot.dist)) === "in"; };
// the dots of the arc's first metres, in the vertical plane: from just in front of the chest along the launch angle
export const GUIDE = {d: 1.0, y: 1.5, gap: 0.5};            // where the dots start (just in front of the shooter's chest) and how far apart they are
export const guide = (angle, n = 6, gap = GUIDE.gap) => Array.from({length: n}, (_, i) => ({d: GUIDE.d + Math.cos(angle * Math.PI / 180) * gap * i, y: GUIDE.y + Math.sin(angle * Math.PI / 180) * gap * i}));
export function hud(s) {
  const w = windowOf(s), on = s.phase === "power" && s.meter >= w.lo && s.meter <= w.hi && w.lo >= 0;
  const cue = s.phase === "power" ? (on ? "NOW" : "") : s.phase === "aim" && !clears(s) ? "TOO STEEP" : "";
  return {cue, cueDim: cue === "TOO STEEP", goal: `Sink ${s.goal} of ${SHOTS}. Up and down set the arc, A starts the power, A again throws.`,
    left: `SHOT ${Math.min(SHOTS, s.n + 1)}/${SHOTS}   ARC ${s.angle}°` + (s.phase === "power" ? `   POWER ${Math.round(s.meter * 100)}%` : ""), right: `MADE ${s.made}/${s.goal}`};
}
export const endLine = r => r && r.won ? "Enough of them went in." : "Not enough went in. The ball is somebody else's problem now.";
export {ANGLES, FLIGHT, SHOTS};
