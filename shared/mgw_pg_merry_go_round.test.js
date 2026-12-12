import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, bar} from "./mg_pg_merry_go_round.js";
import {rngFrom} from "./minigames.js";
import {TAU, RADIUS, PUSH_R, RIDE_R, DEFAULT_U, turnOf, ry, pushDir, pusherAt, riderAt, yawToward, barDir, rightOf, knobAt, litOf, flung, cueOf, hud, endLine, SAY} from "./mgw_pg_merry_go_round.js";
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e, nearV = (a, b, e = 1e-9) => a.every((x, i) => near(x, b[i], e));

test("the deck turns by the rules' turn: a is in turns", () => {
  assert.ok(near(turnOf(0.25), Math.PI / 2) && near(turnOf(1), TAU) && near(turnOf(NaN), 0));
});
test("ry turns a vector the way three.js turns about y: x toward -z", () => {
  assert.ok(nearV(ry([1, 0], Math.PI / 2), [0, -1]) && nearV(ry([0, 1], Math.PI / 2), [1, 0]) && nearV(ry([3, 4], TAU), [3, 4]));
  assert.ok(near(Math.hypot(...ry([3, 4], 0.7)), 5));
});
test("you push from the side you stood on, 2.2 m out; a placement on the pivot or far off uses the default", () => {
  const piv = [36, 0.15, -20], u = pushDir(piv, [32.7, 0, -18]);
  assert.ok(near(Math.hypot(...u), 1) && u[0] < 0 && u[1] > 0, "the spot is west and south of the pivot");
  assert.ok(near(Math.hypot(...[pusherAt(piv, u)[0] - piv[0], pusherAt(piv, u)[1] - piv[2]]), PUSH_R));
  assert.deepEqual(pushDir(piv, [36, 0, -20]), DEFAULT_U); assert.deepEqual(pushDir(piv, [90, 0, -20]), DEFAULT_U);
});
test("the pusher looks at the middle and the rider rides RIDE_R out, turning with the deck, or staying put with a fixed phase", () => {
  const piv = [10, 0.15, 5], u = [0, 1], p = pusherAt(piv, u);
  assert.ok(near(yawToward(p, [piv[0], piv[2]]), 0), "standing south of the pivot, the middle is down -z: yaw 0");
  assert.ok(near(yawToward([0, 0], [-1, 0]), Math.PI / 2), "looking down -x is a left turn from -z");
  const r0 = riderAt(piv, u, 0), r1 = riderAt(piv, u, Math.PI);
  assert.ok(near(Math.hypot(r0[0] - piv[0], r0[1] - piv[2]), RIDE_R) && nearV(r1, [piv[0] - u[0] * RIDE_R, piv[2] - u[1] * RIDE_R]) && nearV(r0, [10, 6.2]));
});
test("a bar is at your place when the rules say a bar is at your place, at every third of a turn", () => {
  const u = [-0.8, 0.6];
  for (const a of [0, 1 / 3, 2 / 3]) {
    const th = turnOf(a), hits = [0, 1, 2].filter(j => nearV(ry(barDir(u, j), th), u, 1e-9));
    assert.equal(hits.length, 1, "a = " + a); assert.ok(near(bar({a, v: 0.3}), 0, 1e-9) || Math.abs(bar({a, v: 0.3})) < 1e-9);
  }
  const th = turnOf(0.1), world = [0, 1, 2].map(j => ry(barDir(u, j), th));
  const angOf = v => Math.atan2(v[1], v[0]), gap = (a, b) => { const g = ((angOf(b) - angOf(a)) % TAU + TAU) % TAU; return Math.min(g, TAU - g); };
  assert.ok(near(gap(world[0], world[1]), TAU / 3, 1e-9) && near(gap(world[1], world[2]), TAU / 3, 1e-9), "three bars, a third of a turn apart");
});
test("a bar that has not reached you yet is before you in the direction of the turn (the rules' bar() is negative)", () => {
  const u = [1, 0], j0 = barDir(u, 0);
  const before = ry(j0, turnOf(-0.02)), after = ry(j0, turnOf(0.02));          // the deck is a little short of / a little past the mark
  assert.ok(Math.abs(Math.atan2(before[1], before[0])) < 0.2 && Math.abs(Math.atan2(after[1], after[0])) < 0.2);
  assert.ok(bar({a: 1 / 3 - 0.02, v: 0}) < 0 && bar({a: 1 / 3 + 0.02, v: 0}) > 0);
});
test("the four handholds lie in front of the rider, up furthest and down nearest, left and right either side", () => {
  const u = [0, 1], r = rightOf(u), rider = [u[0] * RIDE_R, u[1] * RIDE_R], d = (k, v) => (k[0] - rider[0]) * v[0] + (k[1] - rider[1]) * v[1];
  const f = [-u[0], -u[1]], K = Object.fromEntries(["up", "down", "left", "right"].map(k => [k, knobAt(u, k)]));
  assert.ok(near(d(K.up, f), 1) && near(d(K.down, f), 0.45) && d(K.left, f) > 0 && d(K.right, f) > 0, "all ahead of the rider");
  assert.ok(d(K.right, r) > 0.3 && d(K.left, r) < -0.3 && near(d(K.up, r), 0) && near(d(K.down, r), 0), "right is on the rider's right");
  for (const k of Object.values(K)) assert.ok(Math.hypot(k[0], k[1]) < RADIUS, "on the deck");
  assert.ok(nearV(r, [1, 0]) && nearV(rightOf([1, 0]), [0, -1]), "facing -z the right is +x; facing -x the right is -z");
});
test("the lit handhold is the lurch's own while its window is open", () => {
  let s = start(rngFrom(3), 1); assert.equal(litOf(s), "");
  s = {...s, phase: "hold", i: 0, open: 0.5}; assert.equal(litOf(s), s.lurches[0].dir);
  assert.equal(litOf({...s, open: 0}), ""); assert.equal(litOf({...s, over: "thrown"}), ""); assert.equal(litOf(null), "");
});
test("thrown off, the rider goes out and down and the head tips back, then stays", () => {
  assert.deepEqual(flung(0), {out: 0, down: 0, tip: 0}); assert.ok(flung(0.3).out > 0 && flung(0.3).out < flung(5).out && near(flung(5).down, 0.8) && near(flung(9).tip, 0.6));
});
test("the cue says PUSH as a bar reaches you, GET ON once it is fast enough, and the lit handhold while holding", () => {
  let s = start(rngFrom(4), 1), seen = new Set();
  for (let i = 0; i < 1500 && s.phase === "spin" && !s.over; i++) { const c = cueOf(s); seen.add(c.cue); if (c.cue === "PUSH") s = act(s, {t: "push"}); s = tick(s, 0.02); }
  assert.ok(seen.has("PUSH") && seen.has("push") && seen.has("") && seen.has("GET ON (X)"), [...seen].join("|"));
  const h = {...s, phase: "hold", i: 1, open: 0.4, over: null}; assert.equal(cueOf(h).cue, h.lurches[1].dir.toUpperCase()); assert.equal(cueOf({...h, open: 0}).cue, "");
  assert.equal(cueOf(null).cue, ""); assert.equal(cueOf({...h, over: "rode"}).cue, "");
});
test("hud lines say what is asked and where it stands, in both parts", () => {
  const s = start(rngFrom(1), 1), a = hud(s);
  assert.match(a.goal, /Push/); assert.match(a.left, /SPEED 25%\s+NEEDED 45%/); assert.match(a.right, /TIME 24 s/);
  const b = hud({...s, phase: "hold", grip: 2, i: 2}); assert.match(b.goal, /lights up/); assert.equal(b.left, "GRIP ●●○"); assert.equal(b.right, "HOLD 3 / 6");
  assert.match(endLine({won: true}), /rode/); assert.match(endLine({won: false}), /without you/); assert.match(endLine(null), /without you/);
  assert.deepEqual(Object.keys(SAY).sort(), ["fumble", "held", "missed", "on", "wrong"]);
});
