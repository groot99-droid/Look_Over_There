import test from "node:test";
import assert from "node:assert/strict";
import {start, act, hint, result} from "./mg_pg_sandbox.js";
import {rngFrom} from "./minigames.js";
import {FACE, SAND, HALF, BACK, UP, PITCH, cellSize, centreFromSpot, centreFromDigger, cellAt, eyeAt, feetAt, yawOf, aimOf, cueOf, hud, digLine, endLine, stepsWord} from "./mgw_pg_sandbox.js";

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const SPOT = [-13.4, 0, 18.8], DIGGER = [-10.6, 0.5, 18.8], CENTRE = [-12, 20];

test("the box is found from where the player stood or from the scene's digger, and they agree (the playground's sandbox is at -12, 20)", () => {
  assert.deepEqual(centreFromSpot(SPOT).map(v => Math.round(v * 1e6) / 1e6), CENTRE);
  assert.deepEqual(centreFromDigger(DIGGER).map(v => Math.round(v * 1e6) / 1e6), CENTRE);
});
test("the squares tile the sand exactly: n x n of them, every one inside it, row 0 at the far edge, column 0 on the left", () => {
  for (const n of [5, 6, 7, 8]) {
    const cs = cellSize(n); assert.ok(near(cs * n, SAND));
    const xs = [], zs = [];
    for (let at = 0; at < n * n; at++) { const [x, z] = cellAt(CENTRE, n, at); xs.push(x); zs.push(z); assert.ok(Math.abs(x - CENTRE[0]) < HALF && Math.abs(z - CENTRE[1]) < HALF); }
    assert.ok(near(Math.max(...xs), CENTRE[0] + HALF - cs / 2) && near(Math.min(...xs), CENTRE[0] - HALF + cs / 2));
    assert.ok(cellAt(CENTRE, n, 0)[0] > cellAt(CENTRE, n, n * (n - 1))[0], "row 0 is farther (+x)");
    assert.ok(cellAt(CENTRE, n, 0)[1] < cellAt(CENTRE, n, n - 1)[1], "column n-1 is to the rider's right (+z when facing +x)");
    assert.equal(new Set(xs.map((x, i) => x.toFixed(6) + zs[i].toFixed(6))).size, n * n, "no two squares share a place");
  }
});
test("the camera hangs over the west board, above the sand and looking down across it; the figure stands off the board", () => {
  const e = eyeAt(CENTRE), f = feetAt(CENTRE);
  assert.ok(near(e[0], CENTRE[0] - BACK) && near(e[1], UP) && near(e[2], CENTRE[1]));
  assert.ok(f[0] < CENTRE[0] - 3.0 && f[1] === 0 && PITCH < 0 && near(Math.abs(yawOf(FACE)), Math.PI / 2));
  assert.ok(near(eyeAt(CENTRE, [CENTRE[0], CENTRE[1] + 2])[2], CENTRE[1] + 0.5), "the camera follows the trowel a quarter of the way");
});
test("the whole box is in frame: the near and far edges fall inside a 75 degree view tipped by PITCH", () => {
  const e = eyeAt(CENTRE), ang = x => Math.atan2(-e[1], x - e[0]);
  for (const x of [CENTRE[0] - HALF, CENTRE[0] + HALF]) assert.ok(Math.abs(ang(x) - PITCH) < (37.5 * Math.PI) / 180, `x ${x}`);
});
test("the digger's arm points at the square, within its half turn", () => {
  const seat = DIGGER; // the arm is local -z: north
  assert.ok(near(aimOf(seat, [seat[0], seat[2] - 3]), 0), "north is no turn");
  assert.ok(near(aimOf(seat, [seat[0] + 3, seat[2]]), -Math.PI / 2), "east");
  assert.ok(near(aimOf(seat, [seat[0] - 3, seat[2]]), Math.PI / 2), "west");
  assert.ok(Math.abs(aimOf(seat, [seat[0], seat[2] + 3])) <= Math.PI / 2, "south is out of its reach: it stops at the side");
});
test("the number in the middle is the rules' hint on the square under the trowel, once it is dug", () => {
  let s = start(rngFrom(6), 1); assert.equal(cueOf(s).cue, "", "an undug square says nothing");
  const sand = Array.from({length: 25}, (_, i) => i).find(i => !s.things.some(t => t.at === i));
  s = act(s, {t: "dig", at: sand});
  assert.deepEqual(cueOf(s), {cue: stepsWord(hint(s, sand)), cueDim: false});
  assert.equal(stepsWord(1), "1 STEP"); assert.equal(stepsWord(3), "3 STEPS");
  const t = s.things[0]; s = act(s, {t: "dig", at: t.at}); assert.equal(cueOf(s).cue, "", "what came out has no number");
});
test("the HUD and the lines are the overlay's", () => {
  const s = start(rngFrom(6), 1), h = hud(s);
  assert.equal(h.left, "DIGS 11 / 11"); assert.equal(h.right, "BURIED 2"); assert.match(h.goal, /steps, across and down/);
  const sand = Array.from({length: 25}, (_, i) => i).find(i => !s.things.some(t => t.at === i)), n = act(s, {t: "dig", at: sand});
  assert.match(digLine(s, n), /^Sand\./);
  const f = act(s, {t: "dig", at: s.things[0].at}); assert.match(digLine(s, f), /^You find .+ 1 still buried: the numbers have changed\.$/);
  assert.equal(digLine(s, s), "", "an input that digs nothing says nothing");
  assert.match(endLine({won: true}), /everything/); assert.match(endLine({won: false}), /keeps the rest/);
});
test("digging everything through the rules wins, in the same score as the overlay", () => {
  let s = start(rngFrom(8), 1); for (const t of s.things) s = act(s, {t: "dig", at: t.at});
  assert.equal(s.over, "found"); assert.ok(result(s).won && result(s).score > 0.9);
});
