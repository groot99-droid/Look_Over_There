// The sandbox in the world: the geometry of mg/w_pg_sandbox.js, kept pure so node can test it. The rules (shared/mg_pg_sandbox.js) stay the source of truth: a grid of squares,
// the trowel's square, the dug ones and what they said. This file only says where a square is on the sand, where the camera hangs over it, and what the HUD says. No physics.
import {hint, left, THINGS} from "./mg_pg_sandbox.js";
export const FACE = [1, 0];               // the rider faces +x, across the box from its west board (the spot stands on that side)
export const SAND = 5.6, HALF = SAND / 2; // the sand of the box is 5.6 m square (the scene's Sandbox_Sand), however many squares the level cuts it into
export const FROM_SPOT = [1.4, 1.2];      // the box's centre from the spot (where the player stood), m: the spot is 1.4 m in from the west board and 1.2 m north of the middle
export const DIGGER_FROM_CENTRE = [1.4, -1.2];   // the scene's digger seat from the centre of the box
export const BACK = 3.9, UP = 2.9;        // the camera hangs 3.9 m west of the middle of the box and 2.9 m up, looking down across it
export const PITCH = -0.6;                // and looks down this much (the near edge and the far edge both in frame at 75 degrees; the most the head's own pitch allows, mg/world.js)
export const STAND = 3.45;                // the figure the others see stands this far west of the middle, off the board
export const LIFT = 0.036;                // the grid lies this far over the sand, m
export const SAY = {sand: "Sand.", found: "You find "};

export const cellSize = n => SAND / n;
export const centreFromSpot = at => [at[0] + FROM_SPOT[0], at[2] + FROM_SPOT[1]];
export const centreFromDigger = p => [p[0] - DIGGER_FROM_CENTRE[0], p[2] - DIGGER_FROM_CENTRE[1]];
// the world x and z of the middle of a square. Row 0 is the far edge (+x, the top of the screen), so up is up; column 0 is on the left (facing +x, the rider's right is +z)
export function cellAt(centre, n, at) {
  const cs = cellSize(n), r = Math.floor(at / n), c = at % n;
  return [centre[0] + HALF - (r + 0.5) * cs, centre[1] - HALF + (c + 0.5) * cs];
}
export const eyeAt = (centre, curXZ) => [centre[0] - BACK, UP, centre[1] + ((curXZ ? curXZ[1] : centre[1]) - centre[1]) * 0.25];
export const feetAt = centre => [centre[0] - STAND, 0.0, centre[1]];
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);
// the digger turns its arm toward a point on the sand: the seat's spin about y that points its arm (local -z) at it, kept inside the seat's half turn either side of north
export function aimOf(seat, target) {
  const a = Math.atan2(-(target[0] - seat[0]), -(target[1] - seat[2]));
  return Math.max(-Math.PI / 2, Math.min(Math.PI / 2, a));
}

export const stepsWord = d => d + (d === 1 ? " STEP" : " STEPS");
// the number in the middle of the screen: how the sand sounds under the trowel, once that square is dug
export function cueOf(s) {
  if (!s || s.over || !s.dug.includes(s.cur)) return {cue: "", cueDim: false};
  if (s.things.some(t => t.at === s.cur)) return {cue: "", cueDim: false};
  const d = hint(s, s.cur); return d > 0 ? {cue: stepsWord(d), cueDim: false} : {cue: "", cueDim: false};
}
export function hud(s) {
  return {...cueOf(s), goal: "Dig (A). A number is the steps, across and down, to the nearest thing still buried.", left: "DIGS " + s.digs + " / " + s.max, right: "BURIED " + left(s)};
}
export function digLine(prev, next) {
  if (!next.dug || next.dug.length === prev.dug.length) return "";
  if (next.last === "found") { const more = left(next); return `You find ${THINGS[next.things[next.found].name]}.` + (more ? ` ${more} still buried: the numbers have changed.` : ""); }
  const d = hint(next, next.cur); return d === 1 ? "Sand. It sounds hollow right beside you." : `Sand. Something is ${d} steps off.`;
}
export const endLine = r => r && r.won ? "That is everything. You leave it all on the edge of the box." : "No digs left. The sand keeps the rest.";
