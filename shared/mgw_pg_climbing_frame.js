// The climbing frame in the world: the geometry of mg/w_pg_climbing_frame.js, kept pure so node can test it. The rules (shared/mg_pg_climbing_frame.js) stay the source of truth:
// a lattice of holds, the one you are on, the wait before the next move, the other climber's height. This file only says where a hold is on the wall, where the rider's eyes are on
// it, and what the HUD says. The wall is the view's own (the scene's frame is 2.5 m; the game's is 16 to 32 rows): no physics.
import {holdAt, canMove, HANG} from "./mg_pg_climbing_frame.js";
export const FACE = [-1, 0];              // the rider faces -x, at a wall west of where it stood (the spot looks east, at the scene's own frame)
export const ROW_H = 0.45, COL_W = 0.55;  // the wall's holds: a row is 0.45 m, a column 0.55 m
export const BASE = 0.7;                  // the ground row's holds are this high, m
export const GAP = 1.15;                  // the eyes are this far off the wall, m
export const EYE_UP = 0.62;               // and this far over the hands
export const PITCH = 0.12;                // the head looks a little up the wall
export const WALL_AT = 4.0;               // the wall's face is this far west of where the player stood (the placement)
export const POLE_OUT = 0.55;            // the other climber's pole is this far outside the wall's edge, m
export const LOOSE_TILT = 0.5;            // a loose hold is drawn tilted this far, radians
export const DROOP = 0.22;                // when a hold comes off in your hand you drop this far, m, and swing
export const SMOOTH = 15;                 // the camera's rate toward the hold you are on, 1/s
export const SAY = {up: "", slick: "A slick hold. The reach after it is slow.", loose: "It comes off in your hand. You hang.", down: ""};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);

// the wall: its face's point at the middle column (x, z), the number of columns and rows
export const wallOf = (at, cols, rows) => ({x: at[0] - WALL_AT, z: at[2], cols, rows});
// a hold's world position. Facing -x the rider's right is -z, so a column to the right is a smaller z.
export const holdXYZ = (w, row, col) => [w.x, BASE + row * ROW_H, w.z - (col - (w.cols - 1) / 2) * COL_W];
export const poleZ = w => w.z - ((w.cols - 1) / 2 + 0.5) * COL_W - POLE_OUT;
export const wallHeight = w => BASE + w.rows * ROW_H;
// the eyes for a (smoothed) row and column, hanging `droop` m lower and swung `sway` m sideways
export function eyeAt(w, row, col, droop = 0, sway = 0) {
  const h = holdXYZ(w, row, col);
  return [w.x + GAP, h[1] + EYE_UP - droop, h[2] + sway];
}
export const feetAt = (w, row, col) => { const h = holdXYZ(w, row, col); return [w.x + GAP, Math.max(0, h[1] - 0.9), h[2]]; };
// how far a loose hold has dropped you, 0..DROOP, and the sideways swing, as the wait runs out
export const droopOf = s => s && s.last === "loose" && s.wait > 0 ? DROOP * clamp(s.wait / 0.45, 0, 1) : 0;
export const swayOf = (s, t) => s && s.last === "loose" && s.wait > 0 ? 0.07 * Math.sin(t * 9) * clamp(s.wait / HANG, 0, 1) : 0;
// no hold above any of the three: the only way is back down
export const stuck = s => !s.over && [-1, 0, 1].every(d => holdAt(s, s.row + 1, s.col + d) === "none");
// the ship's wheel on the scene's frame turns as you steer: a quarter turn for every column off the middle
export const wheelOf = s => (s.col - (s.cols - 1) / 2) * -0.5 + s.row * 0.35;

export function cueOf(s) {
  if (!s || s.over) return {cue: "", cueDim: false};
  if (s.last === "loose" && s.wait > 0) return {cue: "HANG ON", cueDim: true};
  if (stuck(s) && canMove(s)) return {cue: "NO WAY UP: DOWN", cueDim: true};
  return {cue: "", cueDim: false};
}
export function hud(s) {
  return {...cueOf(s), goal: "Left, up, right: take a hold above you. A tilted hold is loose. Down goes back. Beat the other climber to the deck.",
    left: `ROW ${s.row} / ${s.rows}`, right: `OTHER CLIMBER ${Math.floor(s.rival)} / ${s.rows}   SLIPS ${s.slips}`};
}
export const endLine = r => r && r.won ? "The deck. The other climber stops and climbs back down." : "The other climber is on the deck, looking at nothing.";
