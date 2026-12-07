import test from "node:test";
import assert from "node:assert/strict";
import {start, act, plan, PLACES} from "./mg_stones.js";
import {rngFrom} from "./minigames.js";
import {TABLE, PLATE_R, TOP, HOVER, DISC_T, radiusOf, placeU, levelY, targets, wobbleOffset, toppleAt, hud, endLine, SAY} from "./mgw_stones.js";

test("every stone is somewhere, once, and a pile stacks upward in the rules' own order", () => {
  for (let lv = 1; lv <= 5; lv++) {
    const s = start(rngFrom(lv), lv), tg = targets(s, 0.3);
    assert.equal(tg.length, s.n); assert.ok(tg.every(Boolean));
    s.piles.forEach((pile, i) => pile.forEach((size, j) => { assert.equal(tg[size - 1].u, placeU(i)); assert.ok(Math.abs(tg[size - 1].y - levelY(j)) < 1e-12); if (j) assert.ok(tg[size - 1].y > tg[pile[j - 1] - 1].y, "a stone higher in a pile is drawn higher"); }));
  }
});
test("the stone in the hand hangs over the hand, above every pile, and leaves its pile empty of it", () => {
  let s = start(rngFrom(4), 5); const from = s.piles.findIndex(p => p.length); s = act(s, {t: "place", i: from});
  const tg = targets(s, 0.77), h = tg[s.held.size - 1];
  assert.ok(h.held && h.u === 0.77 && h.y === HOVER);
  for (let k = 0; k < s.n; k++) if (k !== s.held.size - 1) assert.ok(!tg[k].held && tg[k].y < HOVER, "nothing else is in the hand and nothing is above it");
  assert.ok(HOVER > levelY(4) + DISC_T, "a pile of five fits under the hand");
});
test("stones are narrower than a plate whatever the level, and the biggest is always the same size", () => {
  for (const n of [3, 4, 5]) { assert.ok(Math.abs(radiusOf(n, n) - 0.5) < 1e-12 && radiusOf(n, n) < PLATE_R); for (let k = 1; k < n; k++) assert.ok(radiusOf(k, n) < radiusOf(k + 1, n)); }
  assert.ok(placeU(0) < placeU(1) && placeU(1) < placeU(2) && placeU(2) + PLATE_R < TABLE.w / 2, "three plates fit on the table");
});
test("a played game ends with every stone in the goal pile's targets, biggest lowest", () => {
  let s = start(rngFrom(9), 3); for (const [a, b] of plan(s)) { s = act(s, {t: "place", i: a}); s = act(s, {t: "place", i: b}); }
  assert.equal(s.over, "done"); const tg = targets(s, 0);
  for (let size = 1; size <= s.n; size++) { assert.equal(tg[size - 1].u, placeU(s.goal)); assert.ok(near(tg[size - 1].y, levelY(s.n - size))); }
});
const near = (a, b) => Math.abs(a - b) < 1e-12;
test("a wobble shakes and settles; a pile that comes down lands on the table or the ground, deterministically", () => {
  assert.equal(wobbleOffset(-1), 0); assert.ok(Math.abs(wobbleOffset(0.02)) > 0 && Math.abs(wobbleOffset(1.2)) < Math.abs(wobbleOffset(0.02)) + 0.0001 && Math.abs(wobbleOffset(3)) < 0.001);
  const a = toppleAt({u: 0, y: levelY(2)}, 3, 0.4), b = toppleAt({u: 0, y: levelY(2)}, 3, 0.4); assert.deepEqual(a, b);
  const t0 = toppleAt({u: 0, y: levelY(2)}, 3, 0); assert.ok(Math.abs(t0.u) < 1e-9 && Math.abs(t0.y - levelY(2)) < 1e-9 && t0.z === 0, "it starts where it stood");
  for (let size = 1; size <= 5; size++) { const e = toppleAt({u: placeU(size % 3), y: levelY(size)}, size, 4); assert.ok(near(e.y, DISC_T / 2) || near(e.y, TOP + DISC_T / 2), `stone ${size} is at rest: ${e.y}`); }
});
test("the HUD says the goal, the moves and the steady hands, and the end line says why it ended", () => {
  const s = start(rngFrom(2), 1), h = hud(s);
  assert.match(h.goal, new RegExp(`${s.n} stones`)); assert.match(h.goal, new RegExp(`${s.limit} moves`)); assert.equal(h.left, `MOVES 0 / ${s.limit}`); assert.match(h.right, /STEADY ●●●/);
  assert.match(hud({...s, steady: 1}).right, /STEADY ●○○/); assert.match(hud({...s, moves: s.limit - 2}).right, /2 LEFT/);
  assert.match(endLine({won: true}, s), /Every stone/); assert.equal(endLine({won: false}, {over: "toppled"}), SAY.down); assert.equal(endLine({won: false}, {over: "dark"}), SAY.dark); assert.ok(endLine(null, null));
  assert.equal(PLACES, 3);
});
