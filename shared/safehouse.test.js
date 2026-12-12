import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {PAY, chamberPay, safeHouseOf, inSafe, SAFE_KINDS, SHOP, shopItem, canBuy, newStash, readStash, stashPut, stashTake, STASH_IDS} from "./safehouse.js";
import {REGISTRY} from "./registry.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const doc = id => JSON.parse(fs.readFileSync(path.join(ROOT, "world", `${id}.json`), "utf8"));

test("the pay the owner set: $1 a kill, $2 a revive, $5 a chamber, and $10 more for a floor's fourth", () => {
  assert.deepEqual(PAY, {kill: 1, revive: 2, chamber: 5, floorEnd: 10});
  assert.equal(chamberPay(REGISTRY.chamber("gbi_L4_1")), 5);
  assert.equal(chamberPay(REGISTRY.chamber("gbi_L4_4")), 15);
  assert.equal(chamberPay(REGISTRY.chamber("gbi_B1_4")), 15);
  // a full run of 20 chambers: 20 × $5, and $10 more on each floor's fourth
  assert.equal(REGISTRY.chambers.map(id => chamberPay(REGISTRY.chamber(id))).reduce((a, b) => a + b, 0), 20 * 5 + 5 * 10);
});

test("every floor's second chamber has a safe house with all six things in its zone; the others have none", () => {
  for (const id of REGISTRY.chambers) {
    const h = safeHouseOf(doc(id)), second = REGISTRY.chamber(id).index === 2;
    assert.equal(!!h.zone, second, `${id}: a safe house exactly in a floor's second chamber`);
    if (second) assert.deepEqual(Object.keys(h.spots).sort(), [...SAFE_KINDS].sort(), `${id}: ${Object.keys(h.spots)}`);
    if (second) assert.ok(h.lockers.some(l => l.safe) && h.lockers.some(l => !l.safe), `${id}: the safe house's locker and the chamber's own`);
  }
});

test("standing in the safe house's zone, and not outside it", () => {
  const h = safeHouseOf(doc("gbi_L4_2")), [x, y, z] = h.spots.respawn;
  assert.ok(inSafe(h, {x, y, z}));
  assert.ok(!inSafe(h, {x: x + 20, y, z}));
  assert.ok(!inSafe(safeHouseOf(doc("gbi_L4_1")), {x, y, z}), "no safe house in the first chamber");
});

test("the shop: ammo and consumables at the Market's prices; ammo needs its weapon, a full pocket and an empty wallet refuse", () => {
  assert.deepEqual(SHOP.map(i => [i.id, i.price]), [["rounds", 2], ["bolts", 1], ["nails", 1], ["darts", 3], ["propane", 4], ["battery_pack", 5], ["hydraulic", 3], ["car_battery", 4], ["rocket", 8], ["flash", 5], ["mine", 6], ["wire", 10], ["beacon", 6], ["med", 12], ["old", 5], ["spicy", 7], ["leaf", 10], ["paper", 12], ["mush", 8], ["sugar", 15]]);
  assert.deepEqual(canBuy(shopItem("bolts"), 10, w => w === "crossbow"), {ok: true});
  assert.deepEqual(canBuy(shopItem("nails"), 10, w => w === "crossbow"), {ok: false, why: "weapon"});
  assert.deepEqual(canBuy(shopItem("flash"), 4), {ok: false, why: "money"});
  assert.deepEqual(canBuy(shopItem("flash"), 50, () => true, () => 0), {ok: false, why: "full"});
  assert.equal(canBuy(null, 50).ok, false);
});

test("the stash keeps counts of the shop's things, survives being written and read back, and refuses what is not there", () => {
  let s = newStash();
  s = stashPut(s, "bolts", 4); s = stashPut(s, "flash"); s = stashPut(s, "not_a_thing", 3);
  assert.deepEqual(s.n, {bolts: 4, flash: 1});
  const r = readStash(JSON.stringify(s)); assert.deepEqual(r, s);
  let t = stashTake(r, "bolts", 3); assert.equal(t.took, 3); assert.deepEqual(t.s.n, {bolts: 1, flash: 1});
  t = stashTake(t.s, "bolts", 2); assert.equal(t.took, 0, "not that many");
  t = stashTake(t.s, "flash"); assert.deepEqual(t.s.n, {bolts: 1});
  assert.deepEqual(readStash("not json"), newStash()); assert.deepEqual(readStash(JSON.stringify({v: 1, n: {bolts: -2, rocket: 2.5, gun: 1}})), newStash());
  assert.ok(STASH_IDS.every(id => shopItem(id)));
});
