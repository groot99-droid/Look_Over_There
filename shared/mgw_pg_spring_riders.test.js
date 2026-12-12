import test from "node:test";
import assert from "node:assert/strict";
import {start, act, tick, result, shown, wanted} from "./mg_pg_spring_riders.js";
import {rngFrom} from "./minigames.js";
import {FACE, EYE_UP, HOP, TILT_BUCK, TILT_LEAN, REDUCED, VEC, ramp, tiltOf, hopOf, rivalPhase, rivalTilt, tailHop, eyeAt, feetAt, pitchOf, rollOf, yawOf, cueOf, hud, endLine} from "./mgw_pg_spring_riders.js";

const PIV = [12, 0.1, 20];
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const at = (s, phase) => ({...s, phase});

test("the rider faces +z: the yaw is a half turn, like the swing's", () => {
  assert.ok(near(Math.abs(yawOf(FACE)), Math.PI));
});
test("at rest the toy is upright, the eyes are straight over the pivot and the buck has not tipped it", () => {
  const s = start(rngFrom(3), 1), e = eyeAt(PIV, tiltOf(s), hopOf(0));
  assert.deepEqual(tiltOf(s), [0, 0]);
  assert.ok(near(e[0], PIV[0]) && near(e[1], PIV[1] + EYE_UP) && near(e[2], PIV[2]));
});
test("the buck tips the toy toward it from `cue` on, and only then", () => {
  let s = start(rngFrom(5), 3);                             // cue 0.10 at level 3
  assert.equal(ramp(at(s, 0.05)), 0);
  assert.ok(ramp(at(s, 0.2)) > 0 && ramp(at(s, 0.6)) === 1);
  const d = s.bucks[0].dir, v = VEC[d], t = tiltOf(at(s, 0.8));
  assert.ok(near(t[0], v[0] * TILT_BUCK) && near(t[1], v[1] * TILT_BUCK), "tipped to the buck's own direction, by the buck's amount");
  assert.deepEqual(tiltOf(at(s, 0.05)), [0, 0]);
});
test("your lean tips it your way, whichever the buck: the toy shows what the rules took", () => {
  let s = start(rngFrom(5), 1); s = act(at(s, 0.5), {t: "lean", d: "right"});
  const t = tiltOf(s); assert.ok(near(t[1], TILT_LEAN) && t[0] === 0, "right is a positive tip about z (the top toward -x, to the right of one facing +z)");
  s = start(rngFrom(5), 4); s = act(at(s, 0.5), {t: "lean", d: "up"}); assert.ok(near(tiltOf(s)[0], TILT_LEAN), "up is forward: the top tips toward +z");
});
test("the eyes ride the tip: right of the toy is -x, forward is +z, and the height barely drops", () => {
  const r = eyeAt(PIV, [0, TILT_LEAN]), l = eyeAt(PIV, [0, -TILT_LEAN]), f = eyeAt(PIV, [TILT_LEAN, 0]), b = eyeAt(PIV, [-TILT_LEAN, 0]);
  assert.ok(r[0] < PIV[0] && l[0] > PIV[0] && f[2] > PIV[2] && b[2] < PIV[2]);
  for (const e of [r, l, f, b]) assert.ok(e[1] < PIV[1] + EYE_UP && e[1] > PIV[1] + EYE_UP * 0.9);
});
test("the head tips with the toy: left rolls the head left (positive), forward looks down", () => {
  assert.ok(rollOf(tiltOf({...start(rngFrom(1), 1), lean: "left"})) > 0 && rollOf([0, TILT_LEAN]) < 0);
  assert.ok(pitchOf(0.1, [TILT_LEAN, 0]) < 0.1 && pitchOf(0.1, [-TILT_LEAN, 0]) > 0.1 && pitchOf(0.2, [0, 0]) === 0.2, "free look is kept");
});
test("reduced motion keeps a third of the tip and of the hop", () => {
  const s = act(start(rngFrom(5), 1), {t: "lean", d: "left"});
  assert.ok(near(tiltOf(s, true)[1], -TILT_LEAN * REDUCED) && near(hopOf(0.5, true), HOP * REDUCED) && near(hopOf(0.5), HOP));
  assert.ok(near(hopOf(0), 0) && near(hopOf(1), 0), "the toy is down at both ends of the bounce");
});
test("a rival's bounce is its rate: one bounce every 1/rate seconds, tipping only forward and back", () => {
  assert.ok(near(rivalPhase(0.5, 1), 0.5) && near(rivalPhase(0.5, 2), 0, 1e-9) && near(rivalPhase(0.7, 10), 0, 1e-9));
  for (const p of [0, 0.25, 0.6, 0.9]) assert.equal(rivalTilt(p)[1], 0);
});
test("the run-down after the race shrinks and ends level", () => {
  assert.ok(tailHop(0.8, 1.6) > tailHop(2.4, 1.6) && tailHop(8, 1.6) < 0.01);
});
test("the figure the others see sits on the seat, over the toy", () => {
  const f = feetAt(PIV, 0); assert.ok(f[1] > PIV[1] && f[0] === PIV[0] && f[2] === PIV[2]);
});
test("the cue is the rules' buck: an arrow and a word, and AGAINST in its own style; it goes with the lean", () => {
  let s = start(rngFrom(9), 4);
  s = {...s, bucks: s.bucks.map((b, i) => i === 0 ? {dir: "left", against: false} : b), phase: 0.5, cue: 0.1};
  assert.deepEqual(cueOf(s), {cue: "← LEFT", cueDim: false});
  const ag = {...s, bucks: [{dir: "up", against: true}, ...s.bucks.slice(1)]};
  assert.deepEqual(cueOf(ag), {cue: "AGAINST ↑", cueDim: true});
  assert.equal(cueOf({...s, phase: 0.02}).cue, "", "before the buck shows");
  assert.equal(cueOf(act(s, {t: "lean", d: "left"})).cue, "", "once you have leaned");
  assert.equal(wanted(ag), "down", "and the rules say the other way");
});
test("the HUD reads the race: bounces, holds and the rivals' counts; an AGAINST level says so", () => {
  const s = start(rngFrom(2), 4), h = hud(s);
  assert.equal(h.left, "BOUNCES 0 / 22"); assert.match(h.right, /HOLDS 3 \/ 3\s+RIVALS 0 \/ 0/); assert.match(h.goal, /AGAINST/);
  assert.doesNotMatch(hud(start(rngFrom(2), 1)).goal, /AGAINST|forward/);
});
test("played through the rules, the view's numbers follow the state: a ridden race ends with the goal and a pay", () => {
  let s = start(rngFrom(4), 1);
  for (let i = 0; i < 4000 && !s.over; i++) { s = tick(s, 0.05); if (!s.lean && s.phase > 0.3) s = act(s, {t: "lean", d: wanted(s)}); const t = tiltOf(s); assert.ok(Math.abs(t[0]) <= TILT_LEAN + 1e-9 && Math.abs(t[1]) <= TILT_LEAN + 1e-9); }
  assert.equal(s.over, "first"); assert.ok(result(s).won);
  assert.match(endLine(result(s), s), /First/); assert.match(endLine({won: false}, {over: "thrown"}), /Thrown/);
});
test("the rivals are drawn ahead and to the inside, each on its own side, so they are in view", async () => {
  const {rivalPivot, RIVAL_SIDE, RIVAL_AHEAD, PITCH} = await import("./mgw_pg_spring_riders.js");
  const l = rivalPivot(PIV, [10, 0.1, 20]), r = rivalPivot(PIV, [14, 0.1, 20]);
  assert.ok(near(l[0], PIV[0] - RIVAL_SIDE) && near(r[0], PIV[0] + RIVAL_SIDE) && near(l[2], 20 + RIVAL_AHEAD) && l[1] === 0.1);
  assert.ok(Math.atan(RIVAL_SIDE / RIVAL_AHEAD) < (44 * Math.PI) / 180, "inside half the view at 900 x 700");
  assert.ok(near(pitchOf(0, [0, 0]), PITCH) && near(pitchOf(0.2, [0, 0]), 0.2), "boarding ends at PITCH, and from there the head is free");
});
