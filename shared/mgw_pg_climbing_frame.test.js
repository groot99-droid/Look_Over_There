import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, holdAt, result, HANG, REACH} from "./mg_pg_climbing_frame.js";
import {rngFrom} from "./minigames.js";
import {FACE, ROW_H, COL_W, BASE, GAP, EYE_UP, DROOP, wallOf, holdXYZ, poleZ, wallHeight, eyeAt, feetAt, droopOf, swayOf, stuck, wheelOf, cueOf, hud, endLine, yawOf} from "./mgw_pg_climbing_frame.js";

const AT = [32.4, 0, 20], near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
// the way up on firm holds, as the rules guarantee one
function climb(s, max = 400) {
  for (let i = 0; i < max && !s.over; i++) {
    s = tick(s, 0.2);
    for (const d of [0, -1, 1]) if (holdAt(s, s.row + 1, s.col + d) === "firm") { const n = act(s, {t: "up", d}); if (n !== s) { s = n; break; } }
  }
  return s;
}

test("the wall is west of the placement and the rider faces -x, a quarter turn left of north", () => {
  const w = wallOf(AT, 5, 16); assert.ok(near(w.x, 28.4) && w.z === 20 && near(yawOf(FACE), Math.PI / 2));
});
test("a hold is where the rules' row and column put it: rows climb ROW_H, a column to the right is a smaller z", () => {
  const w = wallOf(AT, 5, 16);
  assert.deepEqual(holdXYZ(w, 0, 2), [w.x, BASE, 20]);
  assert.ok(near(holdXYZ(w, 3, 2)[1] - holdXYZ(w, 2, 2)[1], ROW_H) && near(holdXYZ(w, 1, 3)[2] - holdXYZ(w, 1, 2)[2], -COL_W) && near(holdXYZ(w, 1, 0)[2], 20 + 2 * COL_W));
  assert.ok(near(wallHeight(w), BASE + 16 * ROW_H));
  for (const [c, r] of [[5, 16], [7, 32]]) { const x = wallOf(AT, c, r); assert.ok(poleZ(x) < holdXYZ(x, 0, c - 1)[2], "the pole is outside the wall, on the right"); }
});
test("the eyes are over the hands, off the wall, and follow the hold; a loose one drops them and swings them", () => {
  const w = wallOf(AT, 5, 16), e = eyeAt(w, 4, 2), h = holdXYZ(w, 4, 2);
  assert.ok(near(e[0], w.x + GAP) && near(e[1], h[1] + EYE_UP) && near(e[2], h[2]));
  assert.ok(eyeAt(w, 5, 2)[1] > e[1] && eyeAt(w, 4, 3)[2] < e[2]);
  assert.ok(near(eyeAt(w, 4, 2, DROOP, 0.1)[1], e[1] - DROOP) && near(eyeAt(w, 4, 2, 0, 0.1)[2], e[2] + 0.1));
  assert.ok(feetAt(w, 0, 2)[1] === 0 && feetAt(w, 8, 2)[1] > 0);
});
test("a loose hold drops you while you hang and puts you back as the wait runs out; nothing else does", () => {
  let s = start(rngFrom(2), 1); assert.equal(droopOf(s), 0);
  const loose = {...s, last: "loose", wait: HANG};
  assert.ok(near(droopOf(loose), DROOP) && droopOf({...loose, wait: 0.2}) < DROOP && droopOf({...loose, wait: 0}) === 0 && droopOf({...s, last: "up", wait: 0.1}) === 0);
  assert.ok(Math.abs(swayOf(loose, 0.3)) <= 0.07 && swayOf({...s, last: "up", wait: 0.1}, 1) === 0);
});
test("the cue says HANG ON while you hang, and NO WAY UP when every hold above is missing", () => {
  let s = start(rngFrom(2), 1);
  assert.equal(cueOf(s).cue, "");
  assert.deepEqual(cueOf({...s, last: "loose", wait: 0.6}), {cue: "HANG ON", cueDim: true});
  const g = s.grid.map((row, r) => r === 1 ? "nnnnn" : row), blocked = {...s, grid: g};
  assert.ok(stuck(blocked) && !stuck(s)); assert.equal(cueOf(blocked).cue, "NO WAY UP: DOWN");
  assert.equal(cueOf({...blocked, over: "deck"}).cue, "");
});
test("the ship's wheel turns with your column and your height", () => {
  const s = start(rngFrom(2), 1); assert.equal(wheelOf({...s, col: 2, row: 0}), 0);
  assert.ok(wheelOf({...s, col: 3, row: 0}) < 0 && wheelOf({...s, col: 1, row: 0}) > 0 && wheelOf({...s, col: 2, row: 4}) > 0);
});
test("the HUD reads the race: your row, the other climber's, the slips", () => {
  const s = start(rngFrom(2), 1), h = hud({...s, row: 3, rival: 4.7, slips: 1});
  assert.equal(h.left, "ROW 3 / 16"); assert.match(h.right, /OTHER CLIMBER 4 \/ 16\s+SLIPS 1/); assert.match(h.goal, /loose/);
  assert.match(endLine({won: true}), /deck/); assert.match(endLine({won: false}), /on the deck/);
});
test("a climb through the rules stays on the wall: every row and column the view sees is a place on it", () => {
  const w = wallOf(AT, 5, 16); let s = start(rngFrom(11), 1);
  s = climb(s); assert.equal(s.over, "deck");
  assert.ok(result(s).won);
  const top = eyeAt(w, s.row, s.col); assert.ok(top[1] > wallHeight(w) - 0.1 && Math.abs(top[2] - 20) <= 2 * COL_W + 1e-9);
  assert.ok(REACH > 0);
});
