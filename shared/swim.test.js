import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {BREATH_S, REFILL_K, DROWN_EVERY_S, SINK, SWIM_UP, waterZones, waterAt, headUnder, newBreath, breathe, swimVy} from "./swim.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pool = JSON.parse(fs.readFileSync(path.join(ROOT, "world/sub_pool_01.json"), "utf8"));

test("the pool's deep water is swum in; its wet deck is walked through", () => {
  assert.deepEqual(waterZones(pool.zones).map(z => z.name), ["Zone_water_pool"]);
  assert.equal(waterAt(pool.zones, {x: 0, y: 0.01, z: 0}), null, "standing on the deck");
  assert.equal(waterAt(pool.zones, {x: 0, y: -1.5, z: 0})?.name, "Zone_water_pool", "in the pool");
  assert.equal(waterAt(pool.zones, {x: 0, y: -2.4, z: 0})?.name, "Zone_water_pool", "on its floor");
  assert.equal(waterAt(pool.zones, {x: 9, y: -1.5, z: 0}), null, "beside it");
});

test("your head is under when your eyes are below the surface", () => {
  const z = waterZones(pool.zones)[0];
  assert.ok(headUnder(z, {y: -2.4}, 1.55));
  assert.ok(!headUnder(z, {y: -1.2}, 1.55));
  assert.ok(!headUnder(null, {y: -9}, 1.55));
});

test("breath: it runs down under water, a hit every DROWN_EVERY_S once it is gone, and comes back REFILL_K times as fast", () => {
  let b = newBreath(), hits = 0;
  for (let i = 0; i < BREATH_S * 10 - 1; i++) ({b} = breathe(b, true, 0.1));          // a tenth of a second short of empty
  assert.ok(b.air > 0 && b.air < 0.2);
  const marks = [];
  for (let i = 1; i <= Math.round(DROWN_EVERY_S * 3 / 0.1) + 2; i++) { const r = breathe(b, true, 0.1); b = r.b; if (r.hits) { hits += r.hits; marks.push(+(i * 0.1).toFixed(1)); } }
  assert.equal(hits, 3, "three hits in three DROWN_EVERY_S");
  ({b} = breathe(b, false, BREATH_S / REFILL_K));
  assert.equal(b.air, BREATH_S, "full again");
  assert.equal(b.hurt, 0);
  assert.deepEqual(breathe({air: BREATH_S, hurt: 0}, false, 1).b.air, BREATH_S, "never more than full");
});

test("in water you rise with Space, sink with crouch, and otherwise sink slowly", () => {
  let vy = -6;
  for (let i = 0; i < 60; i++) vy = swimVy(vy, {}, 1 / 30);
  assert.ok(Math.abs(vy + SINK) < 0.05);
  for (let i = 0; i < 60; i++) vy = swimVy(vy, {up: true}, 1 / 30);
  assert.ok(Math.abs(vy - SWIM_UP) < 0.05);
});
