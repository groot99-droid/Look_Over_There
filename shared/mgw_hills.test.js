import test from "node:test";
import assert from "node:assert/strict";
import {FWD, dirYaw, rightOf, toWorld, approach, turnToward, bar, pitchFor} from "./mgw_hills.js";

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
test("the hills views look down -z at yaw 0, and a world direction has the page's yaw", () => {
  assert.ok(near(dirYaw(...FWD), 0)); assert.ok(near(dirYaw(0, 1), Math.PI)); assert.ok(near(dirYaw(-1, 0), Math.PI / 2) && near(dirYaw(1, 0), -Math.PI / 2), "turning left from -z faces -x");
  assert.deepEqual(rightOf(FWD), [1, 0]); assert.deepEqual(rightOf([0, 1]), [-1, 0]);
});
test("toWorld puts u on your right, v ahead and y up, from any facing", () => {
  assert.deepEqual(toWorld([10, 2, 20], FWD, 1, 3, 0.5), [11, 2.5, 17]);
  const w = toWorld([0, 0, 0], [0, 1], 1, 3); assert.ok(near(w[0], -1) && near(w[2], 3));
});
test("approach never overshoots and is frame-rate independent; turnToward takes the short way at a set speed", () => {
  assert.ok(approach(0, 10, 0.1, 12) > 0 && approach(0, 10, 0.1, 12) < 10 && approach(0, 10, 100, 12) <= 10);
  assert.ok(near(approach(approach(0, 1, 0.05, 9), 1, 0.05, 9), approach(0, 1, 0.1, 9)));
  assert.equal(approach(3, 3, 1), 3); assert.equal(approach(0, 1, -1), 0);
  assert.ok(near(turnToward(0, 1, 0.1, 2), 0.2)); assert.equal(turnToward(0, 1, 1, 2), 1);
  assert.ok(turnToward(3, -3, 0.1, 1) > 3, "from 3 to -3 the short way is up through pi");
});
test("pitchFor uses the view's own tilt while you are carried in (a level head) and the head's own after", () => {
  assert.equal(pitchFor({pitch: 0}, -0.4), -0.4); assert.equal(pitchFor({pitch: 0.3}, -0.4), 0.3); assert.equal(pitchFor({pitch: -0.4}, -0.4), -0.4);
});
test("bar draws filled then empty dots and clamps", () => {
  assert.equal(bar(2, 3), "●●○"); assert.equal(bar(-1, 3), "○○○"); assert.equal(bar(9, 3), "●●●");
});
