// The two brews (docs/ITEMS.md 6.2 and 7.5).
import test from "node:test";
import assert from "node:assert/strict";
import {newEffects, drink, tick, count, blackedOut, damageTaken, speedMul, wobble, hungerDrain, DRINK_S, BLACKOUT_S, CARRY, PRICE} from "./effects.js";
const many = (kind, n, now = 0, e = newEffects()) => { for (let i = 0; i < n; i++) e = drink(e, kind, now).e; return e; };

test("the numbers are the document's", () => {
  assert.equal(DRINK_S, 90); assert.equal(BLACKOUT_S, 15); assert.equal(CARRY, 5); assert.deepEqual(PRICE, {old: 5, spicy: 7});
});
test("a drink runs 90 s, and drinks stack", () => {
  let e = drink(newEffects(), "old", 0).e; e = drink(e, "spicy", 30).e;
  assert.equal(count(e, 60), 2); assert.equal(count(e, 95), 1); assert.equal(count(e, 125), 0);
  assert.equal(tick(e, 125).drinks.length, 0);
  assert.equal(drink(newEffects(), "nope", 0).e.drinks.length, 0);
});
test("Old Brew: 5% less of a hit a drink (35 to 28 with four)", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(n => +damageTaken(many("old", n), 1, 35).toFixed(2)), [35, 33.25, 31.5, 29.75, 28]);
  assert.equal(damageTaken(many("spicy", 4), 1, 35), 35, "Spicy Brew takes nothing off");
});
test("the fifth Old Brew running blacks you out for 15 s, then every drink is cleared; Spicy Brews never count", () => {
  let e = many("old", 4); assert.equal(blackedOut(e, 1), false);
  e = many("spicy", 3, 0, e); assert.equal(blackedOut(e, 1), false, "Spicy Brews do not count toward the five");
  const r = drink(e, "old", 2); assert.equal(r.blackout, true); e = r.e;
  assert.equal(blackedOut(e, 3), true); assert.equal(blackedOut(e, 16.9), true);
  e = tick(e, 17); assert.equal(blackedOut(e, 17), false); assert.equal(count(e, 17), 0, "cleared");
  assert.equal(many("old", 4, 0, many("old", 1, -100)).blackUntil, 0, "an Old Brew that ran out does not count");
});
test("Spicy Brew: +8% speed a drink up to five, capped at 1.6 with anything else", () => {
  assert.deepEqual([0, 1, 3, 5, 6].map(n => +speedMul(many("spicy", n), 1).toFixed(2)), [1, 1.08, 1.24, 1.4, 1.4]);
  assert.equal(speedMul(many("spicy", 5), 1, 1.25), 1.6, "with a trip the total is capped");
  assert.equal(speedMul(many("old", 3), 1), 1, "Old Brew adds no speed");
});
test("the wobble grows with every drink of either brew", () => {
  assert.deepEqual(wobble(newEffects(), 0), {sway: 0, drift: 0});
  assert.deepEqual(wobble(many("spicy", 2, 0, many("old", 1)), 1), {sway: 0.75, drift: 3});
});
test("Spicy Brew's hunger: 8 a minute a drink, 12 over a drink's 90 s; four or more drain double", () => {
  assert.equal(hungerDrain(many("spicy", 1), 1, 90), 12);
  assert.equal(hungerDrain(many("spicy", 3), 1, 60), 24);
  assert.equal(hungerDrain(many("spicy", 4), 1, 60), 64, "four at once: the City's 80 gone in 75 s");
  assert.equal(hungerDrain(many("old", 4), 1, 60), 0, "Old Brew costs no hunger");
});
