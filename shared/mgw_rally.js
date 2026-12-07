// The rally in the world: the geometry of mg/w_rally.js, kept pure so node can test it. The rules (shared/mg_rally.js) stay the source of truth (the lane the ball comes back down is
// `lanes[k]`, the ball is at the racket when `u` reaches `leg`); this file says where that puts the ball, the lanes and the wall on a court. No physics: the ball is drawn on straight
// lines from you to the wall and back, with a bounce on the court on the way back, timed by the rules' own clock.
import {LANES, due} from "./mg_rally.js";
export {result} from "./mg_rally.js";
export const LANE_W = 3.2;                  // metres between the lanes' middles (the singles court is 8.2 m wide: three lanes of 3.2 m fit)
export const EYE = 1.62;
export const WALL_GAP = 5;                  // the rebound wall stands this far past the net (the net is where the court's two halves meet)
export const WALL_Y = 1.5;                  // the height the ball meets the wall
export const HIT_Y = 1.0;                   // the height of the racket's sweet spot
export const BOUNCE = 0.62;                 // the share of the way back at which the ball touches the court
export const BALL_R = 0.12;
export const SAY = {serve: "", clean: "Clean.", hit: "Returned.", whiff: "A swing at nothing.", miss: "It goes past."};
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);

// the lanes of a court: x of each lane's middle, for a court centred on `cx`
export const laneXs = cx => Array.from({length: LANES}, (_, i) => cx + (i - (LANES - 1) / 2) * LANE_W);
// the court as the view uses it: {cx (the court's middle), baseZ (where you stand), wallZ, dirZ (+1 or -1: the way you face along z)}
export function courtOf(net, at) {                       // net: {minX, maxX, z}; at: [x, y, z] the placement
  const dirZ = net.z < at[2] ? -1 : 1;
  return {cx: (net.minX + net.maxX) / 2, baseZ: at[2], wallZ: net.z + dirZ * WALL_GAP, dirZ, lanes: laneXs((net.minX + net.maxX) / 2)};
}
const lerp = (a, b, t) => a + (b - a) * t;
// where the ball is: {x, y, z}, from the rules' state and a court. In the hand while you wait to serve; out to the wall along a rising line; back down the lane `lanes[k]` with a bounce.
export function ballAt(s, c) {
  const x1 = c.lanes[s.lanes[Math.min(s.k, s.lanes.length - 1)]], z0 = c.baseZ + c.dirZ * 0.5;
  if (s.phase === "serve") return {x: c.lanes[s.lane] + 0.32, y: 0.95, z: c.baseZ + c.dirZ * 0.55};
  if (s.phase === "out") { const t = Math.min(1, s.u / s.leg); return {x: lerp(c.lanes[s.from], x1, t), y: lerp(HIT_Y, WALL_Y, t) + 0.5 * Math.sin(Math.PI * t), z: lerp(z0, c.wallZ, t)}; }
  const q = s.u / s.leg;                                   // "in": 0 at the wall, 1 at you; past 1 the ball is going by
  const y = q < BOUNCE ? BALL_R + (WALL_Y - BALL_R) * (1 - (q / BOUNCE) ** 2) : q <= 1 ? BALL_R + (HIT_Y - BALL_R) * Math.sin(Math.PI / 2 * (q - BOUNCE) / (1 - BOUNCE)) : Math.max(BALL_R, HIT_Y - (q - 1) * 1.5);
  return {x: x1, y, z: lerp(c.wallZ, c.baseZ + c.dirZ * 0.1, q)};
}
// the lane a ball would be taken in: the swing is a return when you are in this lane and the ball is due; the view's cue
export function cueOf(s) {
  if (!s || s.over) return {cue: "", cueDim: false};
  if (s.phase === "serve") return {cue: "", cueDim: false};
  const lane = s.lanes[Math.min(s.k, s.lanes.length - 1)];
  if (s.lane !== lane) return {cue: s.lane < lane ? "→" : "←", cueDim: true};
  const d = due(s);
  return d !== null && Math.abs(d) <= s.win ? {cue: "SWING", cueDim: false} : {cue: "", cueDim: false};
}
export function hud(s) {
  return {...cueOf(s), goal: `Return ${s.goal} balls. Stand in the lane the ball comes back down, and swing as it reaches you.`,
    left: `RETURNS ${s.hits}/${s.goal}`, right: `BALLS ${s.balls}   LANE ${s.lane + 1}` + (s.phase === "serve" ? "   A: SERVE" : "")};
}
export const endLine = r => r && r.won ? "The wall has had enough." : "The wall wins. It was never going anywhere.";
export {LANES};
