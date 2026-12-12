// The endless hills' in-world games (stones, ring, doorframe, hopscotch): what they share, pure (docs/MINIGAMES.md, "In-world activities"). No DOM, no three.js, no clock.
// A game's equipment stands in a local frame: `o` is where its origin is on the ground, `f` the unit way "forward" (x, z) and u / v / y the metres to the right, forward and up.
// The page's convention: yaw 0 looks down -z and a positive yaw turns left, so a world direction (dx, dz) is yaw atan2(-dx, -dz).
import {clamp, wrapPi} from "./mg_world.js";

export const FWD = [0, -1];                                           // every hills view looks down -z when it starts (yaw 0)
export const dirYaw = (dx, dz) => Math.atan2(-dx + 0, -dz);
export const rightOf = f => [-f[1] + 0, f[0] + 0];                    // the player's right when looking along f: f = [0, -1] -> [1, 0]
export const toWorld = (o, f, u, v, y = 0) => { const r = rightOf(f); return [o[0] + r[0] * u + f[0] * v, o[1] + y, o[2] + r[1] * u + f[1] * v]; };
// move `cur` toward `target` by an exponential approach (k per second); frame-rate independent, never overshoots
export const approach = (cur, target, dt, k = 12) => cur + (target - cur) * (1 - Math.exp(-Math.max(0, dt) * k));
// the angle `cur` toward `target` by the short way, at most `speed` radians per second; returns the new angle
export function turnToward(cur, target, dt, speed) {
  const d = wrapPi(target - cur), step = Math.max(0, speed) * Math.max(0, dt);
  return Math.abs(d) <= step ? target : cur + Math.sign(d) * step;
}
export const bar = (n, of, on = "●", off = "○") => on.repeat(clamp(Math.round(n), 0, of)) + off.repeat(of - clamp(Math.round(n), 0, of));
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// The pitch to draw: mg/world.js passes a level head (pitch exactly 0) while you are carried to the equipment and the head you then keep (the page's own pitch, which starts as
// the pose the view last gave) in play, so the view's own tilt is used on the way in and the head's after that.
export const pitchFor = (look, base) => Math.abs(look.pitch) < 1e-9 ? base : look.pitch;
