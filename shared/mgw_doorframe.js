// The lone door frame in the world (docs/MINIGAMES.md, "In-world activities"): the geometry of shared/mg_doorframe.js played on foot, pure.
// You stand in front of the frame and walk each mark of the row: round it by the left, round it by the right, or straight through. After a move you are on the far side, looking back at it,
// and the next move goes back the other way. Local frame of one move: origin the frame's middle, +v the way you were facing when it began, u to your right.
import {clamp, smooth} from "./mg_world.js";

export const DIST = 3.8, WIDE = 1.35;                         // how far from the frame you start a move; how far out to the side a walk round it goes
export const FRAME = {open: 1.04, post: 0.16, depth: 0.24, h: 2.2, lintel: 0.5};          // the opening's width; a post's width and depth; the opening's height; the lintel board's height
export const BOARD = {u: 2.55, w: 1.6, h: 1.9, y: 1.25};      // the log board: this far to the right of the frame (as seen from the front), its size, and its centre's height
export const EYE = {h: 1.6, pitch: 0.1};
export const MOVE_S = 1.5;                                    // seconds for one move

export const MOVES = ["L", "R", "T"];
// where you are k (0..1) of the way through move m, and which way you face (a yaw offset: positive turns left), in the move's local frame
export function walkAt(m, k) {
  const e = smooth(k), v = -DIST + 2 * DIST * e;
  if (m === "T") return {u: 0, v, yaw: smooth(clamp((k - 0.6) / 0.4, 0, 1)) * Math.PI};
  const sgn = m === "L" ? -1 : 1;                                                         // L goes out to the left (negative u) and (the frame is on your right) turns right to keep the frame in view; R is the mirror
  return {u: sgn * WIDE * Math.sin(Math.PI * k), v, yaw: sgn * Math.PI * e};
}
export const sideAfter = (side, moves) => moves % 2 ? -side : side;                       // you are on the other side of the frame after an odd number of moves

export const MARKS = ["circle", "triangle", "square", "diamond"];
const ARROW = {L: "←", R: "→", T: "↑"};
export const arrow = m => ARROW[m] || "?";

// what the lintel shows: for each slot its mark and its state: "lit" (right in the walk the frame just answered), "dim" (wrong in it), "now" (the one you do next), "plain"
export function lintelOf(s, answered) {
  const last = s.log.length ? s.log[s.log.length - 1] : null, say = answered && !s.now.length && last && s.tell === "each";
  return s.frame.map((mark, i) => ({mark, state: say ? (last.lit[i] ? "lit" : "dim") : s.now.length === i && !s.over ? "now" : "plain"}));
}
// the board's rows, one per walk made, then the one in progress: [{head, moves: [letter...], lit: [bool...] | null, n}]
export function boardOf(s, shown = s.log.length) {
  const rows = s.log.slice(0, shown).map((w, i) => ({head: "WALK " + (i + 1), moves: w.moves, lit: s.tell === "each" ? w.lit : null, n: w.n, of: w.lit.length}));
  if (!s.over || shown < s.log.length) rows.push({head: shown < s.log.length ? "" : "WALK " + (s.log.length + 1), moves: shown < s.log.length ? [] : s.now, lit: null, n: null, of: s.frame.length, now: true});
  return rows;
}

export function sayFor(prev, next) {
  if (next.log.length > prev.log.length) {
    const w = next.log[next.log.length - 1], left = next.walks - next.log.length;
    return next.over === "open" ? "Every mark glows. The frame is open." : next.tell === "each" ? `${w.n} of ${w.lit.length} right. ${left ? `${left} ${left === 1 ? "walk" : "walks"} left.` : "The marks fade."}` : `The frame hums ${w.n === 1 ? "once" : w.n + " times"}. ${left ? `${left} ${left === 1 ? "walk" : "walks"} left.` : "The marks fade."}`;
  }
  return "";
}
export function hud(s) {
  return {goal: s.tell === "each" ? "Each mark means left, right or through. Walk the row in order: the marks you got right glow." : "Each mark means left, right or through. Walk the row in order: the frame only hums once for each mark you got right.",
    left: `WALK ${Math.min(s.log.length + 1, s.walks)} / ${s.walks}`, right: `MARK ${Math.min(s.now.length + 1, s.frame.length)} / ${s.frame.length}`, cue: "", cueDim: false};
}
export const endLine = r => r && r.won ? "Every mark glows. The frame is open." : "The marks fade. The frame stays shut.";
