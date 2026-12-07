import test from "node:test";
import assert from "node:assert/strict";
import {newTrip, take, tick, phase, speed, canRun, runFree, heard, melee, liftS, passive, hungerMul, outlines, wave, scatter, calmBroken, TRIPS, PRICE, CARRY} from "./trips.js";
import {speedMul, newEffects, drink} from "./effects.js";

test("each trip runs its time, and the two with a crash crash for theirs after it", () => {
  let t = take(newTrip(), "leaf", 0);
  assert.deepEqual(phase(t, 299), {trip: "leaf", crash: null}); assert.deepEqual(phase(t, 300), {trip: null, crash: null});
  t = take(newTrip(), "paper", 0);
  assert.deepEqual(phase(t, 299), {trip: "paper", crash: null}); assert.deepEqual(phase(t, 300), {trip: null, crash: "paper"}); assert.deepEqual(phase(t, 420), {trip: null, crash: null});
  t = take(newTrip(), "sugar", 0);
  assert.deepEqual(phase(t, 59), {trip: "sugar", crash: null}); assert.deepEqual(phase(t, 119), {trip: null, crash: "sugar"}); assert.deepEqual(phase(t, 120), {trip: null, crash: null});
  assert.deepEqual(phase(take(newTrip(), "mush", 0), 180), {trip: null, crash: null});
  assert.equal(tick(t, 30), t, "nothing changed: the same state");
});

test("one at a time: a new trip ends the one running, and that one's crash starts at once, under the new one", () => {
  let t = take(newTrip(), "sugar", 0); t = take(t, "leaf", 20);
  assert.deepEqual(phase(t, 21), {trip: "leaf", crash: "sugar"}); assert.deepEqual(phase(t, 80), {trip: "leaf", crash: null});
  assert.ok(Math.abs(speed(t, 21) - 0.75 * 0.75) < 1e-9, "the crash runs under the new trip: both slow you");
  t = take(take(newTrip(), "mush", 0), "paper", 10); assert.deepEqual(phase(t, 11), {trip: "paper", crash: null}, "no crash to start");
  assert.equal(take(newTrip(), "nothing", 0).kind, null);
});

test("speed: 0.75, 1.25 then 0.7, 1.3 then 0.75; with the Spicy Brew under the 1.6 cap", () => {
  const at = (k, s) => speed(take(newTrip(), k, 0), s);
  assert.equal(at("leaf", 1), 0.75); assert.equal(at("paper", 1), 1.25); assert.equal(at("paper", 301), 0.7); assert.equal(at("sugar", 1), 1.3); assert.equal(at("sugar", 61), 0.75); assert.equal(at("mush", 1), 1);
  let e = newEffects(); for (let i = 0; i < 5; i++) e = drink(e, "spicy", 0).e;
  assert.equal(speedMul(e, 1, at("sugar", 1)), 1.6, "1.3 x 1.4 is capped at 1.6");
});

test("Trippy Paper's crash: no running, and walking heard as running; Sugar Rush's: crouching heard as walking too", () => {
  const p = take(newTrip(), "paper", 0), s = take(newTrip(), "sugar", 0);
  assert.ok(canRun(p, 10)); assert.ok(!canRun(p, 301)); assert.ok(canRun(s, 61));
  assert.deepEqual(heard(p, 301, {crouch: false, moving: true, run: false}), {crouch: false, moving: true, run: true});
  assert.deepEqual(heard(p, 301, {crouch: true, moving: true, run: false}), {crouch: true, moving: true, run: false});
  assert.deepEqual(heard(s, 61, {crouch: true, moving: true, run: false}), {crouch: false, moving: true, run: false});
  assert.deepEqual(heard(s, 61, {crouch: false, moving: false, run: false}), {crouch: false, moving: false, run: false}, "standing still is silent");
  assert.deepEqual(heard(s, 10, {crouch: true, moving: true, run: false}), {crouch: true, moving: true, run: false}, "the boost is not louder");
});

test("Sugar Rush: the run is free, melee 1.5 then half, a lift in 2 s", () => {
  const s = take(newTrip(), "sugar", 0);
  assert.ok(runFree(s, 10)); assert.ok(!runFree(s, 61));
  assert.equal(melee(s, 10), 1.5); assert.equal(melee(s, 61), 0.5); assert.equal(melee(newTrip(), 0), 1);
  assert.equal(liftS(s, 10, 4), 2); assert.equal(liftS(s, 10, 1.5), 1.5, "a med kit's lift is already quicker"); assert.equal(liftS(s, 61, 4), 4);
});

test("Green Leaf: passive, hunger twice, the wave; its calm breaks within 16 m of a hurt monster", () => {
  const l = take(newTrip(), "leaf", 0);
  assert.ok(passive(l, 10)); assert.equal(hungerMul(l, 10), 2); assert.ok(wave(l, 10)); assert.ok(!passive(l, 300)); assert.equal(hungerMul(l, 300), 1);
  const ms = [{pos: {x: 0, z: 0}}, {pos: {x: 10, z: 12}}, {pos: {x: 20, z: 0}}];
  assert.equal(calmBroken(ms, 0, 0).length, 2);
});

test("the mushrooms: outlines and throws up to 15 degrees off and 20% short or long; Trippy Paper has them too", () => {
  const m = take(newTrip(), "mush", 0), p = take(newTrip(), "paper", 0);
  assert.ok(outlines(m, 10) && outlines(p, 10) && !outlines(m, 180) && !outlines(p, 301));
  assert.ok(!wave(m, 10) && wave(p, 10));
  const [a, f] = scatter(m, 10, 0, 1 - 1e-12); assert.ok(Math.abs(a + 15 * Math.PI / 180) < 1e-9); assert.ok(Math.abs(f - 1.2) < 1e-9);
  assert.deepEqual(scatter(m, 10, 0.5, 0.5), [0, 1]); assert.deepEqual(scatter(newTrip(), 10, 0, 0), [0, 1]);
});

test("the shop's numbers: $10, $12, $8, $15, two of each at most", () => {
  assert.deepEqual(TRIPS.map(k => PRICE[k]), [10, 12, 8, 15]); assert.equal(CARRY, 2);
});
