import test from "node:test";
import assert from "node:assert/strict";
import {PHASES, clamp, smooth, wrapPi, lerpAngle, boardSeconds, LEAVE_S, blendPose, clampLook, LOOK, newActivity, advance, toResult, toLeave, again, progress, inputFor, dist3} from "./mg_world.js";

test("smooth is 0 to 1 with flat ends and survives nonsense", () => {
  assert.equal(smooth(0), 0); assert.equal(smooth(1), 1); assert.equal(smooth(0.5), 0.5); assert.ok(smooth(0.1) < 0.1 && smooth(0.9) > 0.9);
  assert.equal(smooth(-3), 0); assert.equal(smooth(9), 1); assert.equal(smooth(NaN), 0); assert.equal(smooth(undefined), 0);
});
test("angles wrap the short way", () => {
  assert.ok(Math.abs(wrapPi(3 * Math.PI) - Math.PI) < 1e-9 || Math.abs(wrapPi(3 * Math.PI) + Math.PI) < 1e-9);
  assert.ok(Math.abs(lerpAngle(3.0, -3.0, 0.5) - (3.0 + (2 * Math.PI - 6) / 2)) < 1e-9, "from 3.0 to -3.0 is a short way round through pi");
  assert.equal(lerpAngle(1, 2, 0), 1); assert.ok(Math.abs(lerpAngle(1, 2, 1) - 2) < 1e-9);
});
test("boarding takes a walking pace, within 0.6 to 1.8 s, and a hair with reduced motion", () => {
  assert.equal(boardSeconds(0), 0.6); assert.equal(boardSeconds(1.4), 0.6); assert.equal(boardSeconds(2.8 * 1.2), 1.2); assert.equal(boardSeconds(50), 1.8); assert.equal(boardSeconds("x"), 0.6);
  assert.ok(boardSeconds(5, true) < 0.05);
});
test("blendPose runs from one pose to the other and is those poses at the ends", () => {
  const a = {eye: [0, 1.6, 0], yaw: 0, pitch: 0.2, roll: 0}, b = {eye: [2, 1, -4], yaw: Math.PI, pitch: -0.1};
  assert.deepEqual(blendPose(a, b, 0).eye, [0, 1.6, 0]); assert.deepEqual(blendPose(a, b, 1).eye, [2, 1, -4]);
  const m = blendPose(a, b, 0.5); assert.deepEqual(m.eye, [1, 1.3, -2]); assert.ok(Math.abs(Math.abs(m.yaw) - Math.PI / 2) < 1e-9); assert.ok(Math.abs(m.pitch - 0.05) < 1e-9);
});
test("free look stays within the head's turn of the way the equipment faces", () => {
  const base = Math.PI;
  assert.equal(clampLook(base, base, 0).yaw, base);
  assert.ok(Math.abs(clampLook(base + 3, base, 0).yaw - (base + LOOK.yaw)) < 1e-9);
  assert.ok(Math.abs(clampLook(base - 3, base, 0).yaw - (base - LOOK.yaw)) < 1e-9);
  assert.equal(clampLook(base, base, 9).pitch, LOOK.pitchUp); assert.equal(clampLook(base, base, -9).pitch, -LOOK.pitchDown);
  assert.ok(Math.abs(clampLook(-Math.PI + 0.1, base, 0).yaw - (base + 0.1)) < 1e-9, "-pi + 0.1 is 0.1 past pi, not 2 pi away");
});
test("the phases run board, play, result, leave, done; a result can be played again", () => {
  let a = newActivity(1);
  assert.equal(a.phase, "board"); assert.equal(PHASES[0], "board");
  a = advance(advance(a, 0.25), 0.25); assert.equal(a.phase, "board"); assert.equal(progress(a), 0.5);
  for (let i = 0; i < 3; i++) a = advance(a, 0.2); assert.equal(a.phase, "play"); assert.equal(a.t, 0); assert.equal(progress(a), 1);
  assert.equal(advance(a, 5).phase, "play", "play has no length: only the rules end it");
  a = toResult(a); assert.equal(a.phase, "result");
  assert.equal(toResult(a), a, "only a game that is on can end");
  const b = again(a); assert.equal(b.phase, "play"); assert.equal(b.run, 2);
  assert.equal(again(b), b);
  a = toLeave(a); assert.equal(a.phase, "leave"); assert.equal(a.dur, LEAVE_S);
  assert.equal(toLeave(a), a);
  for (let i = 0; i < 10 && a.phase === "leave"; i++) a = advance(a, 0.1);
  assert.equal(a.phase, "done");
});
test("a stalled frame does not skip a phase it should not", () => {
  let a = newActivity(1); a = advance(a, 100); assert.equal(a.t, 0.25); assert.equal(a.phase, "board");
  assert.equal(advance(a, 0), a); assert.equal(advance(a, NaN), a); assert.equal(advance(null, 1), null);
});
test("inputFor maps a press to a fresh rules input, and a release or an unlisted action to nothing", () => {
  const map = {a: {t: "push"}, up: {t: "push"}};
  assert.deepEqual(inputFor(map, "a", true), {t: "push"}); assert.notEqual(inputFor(map, "a", true), map.a);
  assert.equal(inputFor(map, "a", false), null); assert.equal(inputFor(map, "left", true), null); assert.equal(inputFor(map, "toString", true), null);
  assert.equal(inputFor(null, "a", true), null);
});
test("small numeric helpers", () => { assert.equal(clamp(5, 0, 1), 1); assert.equal(dist3([0, 0, 0], [3, 4, 0]), 5); });
