// The mushroom ring in the world (docs/MINIGAMES.md, "In-world activities"): the geometry of shared/mg_ring.js played on foot, pure.
// The ring is on the grass and you stand just outside it, by the mushroom you are at, looking in across it (so every mushroom is in front of you). Left and right walk you round the
// outside; stepping on a mushroom is a walk in over it and back. Local frame: origin the ring's middle, +v forward (away from where you start), u to the right.
import {TRIES, LEAD} from "./mg_ring.js";
import {clamp} from "./mg_world.js";

export const RADIUS = 3.1, STAND = 5.0;                      // the mushrooms' circle; the circle you walk round, outside it
export const CAP = {r: 0.46, h: 0.62, stem: 0.13};
export const EYE = {h: 1.6, pitch: -0.36};
export const WALK = 1.7;                                      // radians per second round the ring
export const STOMP_S = 0.55;                                  // seconds to walk in onto a mushroom and back

// mushroom i of n sits at this angle: 0 is the one nearest where you start, and a larger angle is further to your right
export const angleOf = (i, n) => 2 * Math.PI * i / n;
export const at = (a, rad, y = 0) => ({u: rad * Math.sin(a), v: -rad * Math.cos(a), y});
export const mushroomAt = (i, n) => at(angleOf(i, n), RADIUS);
// you at angle a on the circle of radius rad look in at the middle: the page's yaw of that is a itself
export const yawAt = a => a;
// how far in you are `t` seconds into a stomp: STAND at the start and the end, the mushroom's own circle in the middle
export const stompRadius = t => { const k = clamp(t / STOMP_S, 0, 1); return STAND - (STAND - RADIUS) * Math.sin(Math.PI * k); };
// the cap's squash while stomped: 1 when untouched, down to 0.45 as you land on it
export const squash = t => { const k = clamp(t / STOMP_S, 0, 1); return 1 - 0.55 * Math.max(0, Math.sin(Math.PI * k)) ** 3; };
// the eye's dip as the foot comes down
export const dip = t => { const k = clamp(t / STOMP_S, 0, 1); return 0.14 * Math.max(0, Math.sin(Math.PI * k)) ** 3; };

export const SAY = {wrong: "Not that one. The ring goes dark.", right: "", round: ""};
export function sayFor(prev, next) {
  if (next.last === "wrong") return next.tries > 0 ? `${SAY.wrong} ${next.tries} ${next.tries === 1 ? "try" : "tries"} left: watch again.` : "Not that one. The ring stays dark.";
  if (next.last === "round" && !next.over) return `Round ${next.round} done. Watch: one more this time.`;
  if (next.last === "right" && prev.at !== next.at) return `${next.at} of ${next.seqs[next.round].length}.`;
  return "";
}
export function cueOf(s) {
  if (!s || s.over) return {cue: "", cueDim: false};
  if (s.phase === "show") return {cue: s.st >= LEAD ? "WATCH" : "", cueDim: true};
  return s.at === 0 ? {cue: "YOUR TURN", cueDim: false} : {cue: "", cueDim: false};
}
export function hud(s) {
  const len = s.seqs[Math.min(s.round, s.seqs.length - 1)].length;
  return {...cueOf(s), goal: "Watch the mushrooms light, then step on them in the same order. Left and right walk round the ring; A steps in.",
    left: `ROUND ${Math.min(s.round + 1, s.seqs.length)} / ${s.seqs.length}` + (s.phase === "step" && !s.over ? `   STEPPED ${s.at} / ${len}` : ""), right: "TRIES " + "●".repeat(Math.max(0, s.tries)) + "○".repeat(Math.max(0, TRIES - s.tries))};
}
export const endLine = r => r && r.won ? "The ring is lit all the way round." : "The ring stays dark.";
