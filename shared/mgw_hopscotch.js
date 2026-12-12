// Hopscotch in the world (docs/MINIGAMES.md, "In-world activities"): the geometry of shared/mg_hopscotch.js played on a court chalked on the grass, pure.
// Local frame: origin the start line's middle, +v up the court, u to the right when you face up it. Row r (from 1) is ROW deep and its middle is rowV(r) from the line.
// L and R name the court's own left and right squares (as seen going up it); coming back down the court they are on your right and left, which `hopFor` turns your keys into.
import {WOBBLES} from "./mg_hopscotch.js";
import {clamp} from "./mg_world.js";

export const ROW = 0.86, SQ = 0.84, LINE = 0.05;
export const START = 0.45;                                     // the first row begins this far from the start line
export const EYE = {h: 1.3, pitch: -0.58, back: 0.5};          // eyes this high (a little bent for the hop), looking this far down (the page lets a head look down 0.6), and this far behind the middle of the row you stand on
export const rowV = r => START + ROW * (r - 0.5);
export const topV = rows => START + ROW * rows;
export const squareU = side => side === "L" ? -SQ / 2 : side === "R" ? SQ / 2 : 0;

// the squares of a court: [{row, side: "C" | "L" | "R", u, v}]
export function squares(court) {
  const out = [];
  court.rows.forEach((t, i) => { const row = i + 1; for (const side of t === "S" ? ["C"] : ["L", "R"]) out.push({row, side, u: squareU(side), v: rowV(row)}); });
  return out;
}
// your key -> the rules' hop. `dir` is 1 going up the court, -1 coming back: your left is the court's right then.
export function hopFor(action, dir) {
  switch (action) {
    case "up": return "C";
    case "a": return "B";
    case "left": return dir < 0 ? "R" : "L";
    case "right": return dir < 0 ? "L" : "R";
    default: return null;
  }
}
// the yaw you face: 0 looks down -z, which is up the court in every hills view; coming back you turn round
export const yawOf = dir => dir < 0 ? Math.PI : 0;
// where your eyes are for a state, in the court's frame: on the row `pos` (the line at 0), toward the back of it, and the middle of the squares you stand on
export function eyeV(pos, dir, rows) { const v = pos === 0 ? 0 : pos > rows ? topV(rows) : rowV(pos); return v - dir * EYE.back; }
// the feet you see: the u of each shoe on the row you stand on (the start line for 0): one on a single square, one on the free square of a pair with the stone on it, else one on each.
// `picked` is the rules' own list of stones taken up: a stone that is picked up is no longer on its square.
export function feetOf(court, pos, picked = []) {
  if (pos === 0 || pos > court.rows.length) return [-0.2, 0.2];
  if (court.rows[pos - 1] === "S") return [0];
  const k = court.stones.findIndex((st, i) => st.row === pos && !picked[i]);
  return k < 0 ? [-SQ / 2, SQ / 2] : [squareU(court.stones[k].side === "L" ? "R" : "L")];
}
export const roundTo = (v, k = 1000) => Math.round(v * k) / k;

// the beat's warning word: nothing early on, "hop" a little before it runs out, "HOP" close to the end; none before you are on the court
export function cueOf(s) {
  if (!s || s.over || (s.pos === 0 && s.dir === 1)) return {cue: "", cueDim: false};
  const f = clamp(s.bt / s.beat, 0, 1);
  return f >= 0.8 ? {cue: "HOP", cueDim: false} : f >= 0.55 ? {cue: "hop", cueDim: true} : {cue: "", cueDim: false};
}
export const SAY = {wobble: "Wrong landing: a wobble.", slow: "Too slow: a wobble.", last: " One more and you are out.", turn: "The top. Back down, and mind the stone.", pick: "You have the stone."};
export function sayFor(prev, next) {
  if (next.wobbles > prev.wobbles) return (next.last === "slow" ? SAY.slow : SAY.wobble) + (next.over ? "" : next.wobbles === WOBBLES - 1 ? SAY.last : "");
  if (next.last === "court" && next.round > prev.round && !next.over) return `Court ${next.round} done. A new one: read it, then go.`;
  if (next.last === "turn" && prev.last !== "turn") return SAY.turn;
  if (next.last === "pick" && prev.last !== "pick") return SAY.pick;
  return "";
}
export function hud(s) {
  const run = !(s.pos === 0 && s.dir === 1) && !s.over;
  return {...cueOf(s), goal: "One square, one foot. Two squares, both feet. Never the square with the stone: land beside it, and pick it up coming back.",
    left: `COURT ${Math.min(s.round + 1, s.courts.length)} / ${s.courts.length}${s.over ? "" : s.dir > 0 ? "  UP" : "  BACK"}${run ? "" : s.over ? "" : "  READ IT, THEN HOP"}`, right: "WOBBLES " + "●".repeat(s.wobbles) + "○".repeat(WOBBLES - s.wobbles)};
}
export const endLine = r => r && r.won ? "Three courts, and you never put a foot wrong where it counted." : "You are off the court.";
