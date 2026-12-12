// The med kit's rules (docs/ITEMS.md 6.1).
import test from "node:test";
import assert from "node:assert/strict";
import {HOLD_S, HEAL, REFUSE_AT, LIFT_S, LIFT_HP, MAX, PRICE, TAP_S, canHeal, healed, holdDone, liftedWithKit} from "./medkit.js";
import {REGEN_DELAY, regen} from "./health.js";
import {newKit, useMed, lost, addPack, MAX as KIT_MAX} from "./consumables.js";
import {newLoot, takeMed, medsIn} from "./loot.js";
import {REGISTRY} from "./registry.js";
import {SHOP, STASH_IDS} from "./safehouse.js";

test("the numbers are the document's", () => {
  assert.deepEqual([HOLD_S, HEAL, REFUSE_AT, LIFT_S, LIFT_HP, MAX, PRICE], [2.5, 60, 95, 1.5, 100, 2, 12]);
  assert.ok(TAP_S > 0 && TAP_S < HOLD_S);
});
test("on yourself: +60 at once, never above 100, regeneration starts straight away; refused at 95 or more, when down, or with none", () => {
  assert.deepEqual(canHeal({hp: 40, hurtAt: 5}, 1), {ok: true});
  assert.equal(canHeal({hp: 95, hurtAt: 5}, 1).why, "full");
  assert.equal(canHeal({hp: 94.9, hurtAt: 5}, 1).ok, true);
  assert.equal(canHeal({hp: 0, hurtAt: 5}, 1).why, "down");
  assert.equal(canHeal({hp: 40, hurtAt: 5}, 0).why, "none");
  const h = healed({hp: 30, hurtAt: 99}, 100); assert.equal(h.hp, 90);
  assert.equal(healed({hp: 70, hurtAt: 99}, 100).hp, 100);
  assert.ok(regen(h, 100, 1).hp > h.hp, "no 10 s wait after the kit");
  assert.equal(h.hurtAt, 100 - REGEN_DELAY);
});
test("the hold: done at 2.5 s, not before; a hold that never started is never done", () => {
  assert.equal(holdDone(10, 12.49), false); assert.equal(holdDone(10, 12.5), true);
  assert.equal(holdDone(10, 12.2, 0.4), true, "the server's slack for the trip");
  assert.equal(holdDone(null, 99), false); assert.equal(holdDone(undefined, 99), false);
});
test("a lift with a kit stands them at 100", () => assert.deepEqual(liftedWithKit(7), {hp: 100, hurtAt: 7}));
test("it is a consumable: none at the start, two at most, never in a pack, lost on death", () => {
  const k = newKit(); assert.equal(k.n.med, 0); assert.equal(KIT_MAX.med, MAX);
  assert.equal(useMed(k), null);
  const one = {...k, n: {...k.n, med: 1}}; assert.equal(useMed(one).n.med, 0);
  assert.equal(addPack(one).n.med, 1, "a pack adds none");
  assert.equal(lost({...k, n: {...k.n, med: 2}}).n.med, 0);
});
test("one lies in the first chamber of each Going back in floor, taken once; none elsewhere", () => {
  const firsts = Object.keys(REGISTRY.scenes || {}).filter(id => REGISTRY.chamber(id)?.index === 1);
  const all = ["gbi_B1_1", "gbi_L1_1", "gbi_L2_1", "gbi_L3_1", "gbi_L4_1"];
  for (const id of all) { assert.equal(medsIn(id), 1, id); assert.deepEqual(newLoot(id).meds, [0], id); }
  for (const id of ["gbi_L4_2", "gbi_B1_4", "B1", "L2"]) assert.equal(medsIn(id), 0, id);
  if (firsts.length) assert.equal(firsts.length, 5);
  const st = newLoot("gbi_L2_1"), a = takeMed(st, 0, 7, 0, MAX);
  assert.deepEqual(a.meds, [7]); assert.equal(takeMed(a, 0, 8, 0, MAX), null, "taken once");
  assert.equal(takeMed(st, 0, 7, MAX, MAX), null, "refused with two carried");
  assert.equal(takeMed(st, 1, 7, 0, MAX), null);
});
test("the safe house sells it for $12 and the stash keeps it", () => {
  assert.equal(SHOP.find(i => i.id === "med").price, PRICE); assert.ok(STASH_IDS.includes("med"));
});
