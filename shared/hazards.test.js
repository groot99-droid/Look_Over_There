import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {hazardsOf, hazardAt, touches, partAt, hazardKills, BLADE_R, LAVA_ON, GAS_FULL} from "./hazards.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const doc = id => JSON.parse(fs.readFileSync(path.join(ROOT, "world", `${id}.json`), "utf8"));
const one = (id, name) => hazardsOf(doc(id)).find(h => h.name === name);

test("every chamber's hazards are read: 25 in 15 chambers, each with both ends, a cycle and a zone", () => {
  const chambers = fs.readdirSync(path.join(ROOT, "world")).filter(f => /^gbi_.*\.json$/.test(f)).map(f => f.replace(/\.json$/, ""));
  const all = chambers.flatMap(id => hazardsOf(doc(id)).map(h => ({id, ...h})));
  assert.equal(all.length, 25);
  assert.equal(new Set(all.map(h => h.id)).size, 15);
  const zones = chambers.flatMap(id => (doc(id).zones || []).filter(z => z.kind === "hazard").map(z => `${id}:${z.name}`)).sort();
  assert.deepEqual(all.map(h => `${h.id}:${h.name.replace(/^Hazard_/, "Zone_hazard_")}`).sort(), zones, "one hazard per hazard zone");
  for (const h of all) assert.ok(h.period > 0 && h.len >= 0 && [0, 2].includes(h.ax), h.name);
});

test("a chainsaw blade runs a to b and back, and hurts only near where it is", () => {
  const h = one("gbi_L4_2", "Hazard_blade_1");          // a (0, 9.6, 18), b (0, 9.6, -6): 24 m along z, 10 s
  assert.equal(h.len, 24); assert.equal(h.ax, 2);
  assert.equal(hazardAt(h, 0).e, 0); assert.equal(hazardAt(h, h.period / 2).e, 1); assert.equal(hazardAt(h, h.period).e, 0);
  const at = t => partAt(h, t).pos;
  assert.deepEqual(at(0), [0, 9.6, 18]); assert.deepEqual(at(h.period / 2), [0, 9.6, -6]); assert.deepEqual(at(h.period / 4), [0, 9.6, 6]);
  const t = h.period / 4;                                // the blade is at z 6
  assert.ok(touches(h, {x: 0, y: 9.6, z: 6}, t));
  assert.ok(touches(h, {x: 0.5, y: 9.6, z: 6 + BLADE_R - 0.05}, t));
  assert.ok(!touches(h, {x: 0, y: 9.6, z: 6 + BLADE_R + 0.2}, t), "a step ahead of it is safe");
  assert.ok(!touches(h, {x: 3, y: 9.6, z: 6}, t), "beside its lane is safe");
  assert.ok(!touches(h, {x: 0, y: 13, z: 6}, t), "above it is safe");
});

test("crushing walls: at rest they do not hurt; closing, everything they have swept is crushed, and at full close the whole gap", () => {
  const h = one("gbi_L4_3", "Hazard_crush_1");          // a x -1.9, b x -0.05, the zone x -2..0
  assert.ok(!touches(h, {x: -1.8, y: 9.6, z: 3}, 0), "leaning on the wall at rest");
  const shut = h.period / 2;
  assert.equal(hazardAt(h, shut).e, 1);
  assert.ok(touches(h, {x: -0.3, y: 9.6, z: 3}, shut), "in the gap when it shuts");
  const mid = h.period / 4;                              // halfway: the wall face is at about x -0.98
  assert.ok(touches(h, {x: -1.3, y: 9.6, z: 3}, mid)); assert.ok(!touches(h, {x: -0.2, y: 9.6, z: 3}, mid), "ahead of the wall, for now");
  assert.ok(!touches(h, {x: -1, y: 9.6, z: 9}, shut), "outside the zone");
});

test("the floor is lava: it spreads from a toward b, then cools; it burns feet on the floor, not someone above it", () => {
  const h = one("gbi_L3_4", "Hazard_lava_1");          // a x 24, b x -8: it chases you west
  assert.equal(h.dir, -1);
  const half = h.period * LAVA_ON / 2;                   // the front is halfway, at x 8
  assert.ok(touches(h, {x: 20, y: 6.4, z: -4}, half)); assert.ok(!touches(h, {x: 0, y: 6.4, z: -4}, half), "ahead of the front");
  assert.ok(!touches(h, {x: 20, y: 7.4, z: -4}, half), "a metre up, on something");
  assert.ok(!hazardAt(h, h.period * (LAVA_ON + 0.1)).on, "cooled"); assert.ok(!touches(h, {x: 20, y: 6.4, z: -4}, h.period * (LAVA_ON + 0.1)));
  const p = partAt(h, half); assert.ok(p.visible); assert.ok(Math.abs(p.pos[0] - 16) < 1e-9 && Math.abs(p.scale[0] - 80) < 1e-9, JSON.stringify(p));
  assert.equal(partAt(h, h.period * 0.9).visible, false);
});

test("toxic gas: a drifting cloud hurts near it; a filling cloud hurts the whole zone while it is full", () => {
  const d = one("gbi_B1_3", "Hazard_gas_1");             // drift, a x 24, b x -24
  assert.ok(touches(d, {x: 24, y: -3, z: 6}, 0)); assert.ok(!touches(d, {x: 0, y: -3, z: 6}, 0));
  assert.ok(touches(d, {x: 0, y: -3, z: 6}, d.period / 4));
  const f = one("gbi_L1_4", "Hazard_gas_1");             // fill
  assert.equal(f.motion, "fill");
  assert.ok(!touches(f, {x: 5, y: 0, z: 5}, 0)); assert.ok(touches(f, {x: 5, y: 0, z: 5}, f.period * (GAS_FULL[0] + GAS_FULL[1]) / 2));
});

test("the tide rises from y_from to y_to and falls; it drags at you while it is high and you are in it", () => {
  const h = one("gbi_B1_2", "Hazard_tide_1");            // -2.7 to -1.6
  assert.equal(hazardAt(h, 0).level, -2.7); assert.ok(Math.abs(hazardAt(h, h.period / 2).level + 1.6) < 1e-9);
  assert.ok(!touches(h, {x: 0, y: -3, z: 0}, 0), "low water");
  assert.ok(touches(h, {x: 0, y: -3, z: 0}, h.period / 2), "high water");
  assert.ok(!touches(h, {x: 0, y: -1.4, z: 0}, h.period / 2), "standing above it");
  assert.deepEqual(partAt(h, h.period / 2).pos.map(v => +v.toFixed(6)), [0, -1.6, -1]);
});

test("the same moment on every clock: a hazard repeats each period, whatever the time", () => {
  const h = one("gbi_L4_2", "Hazard_blade_2");
  for (const t of [0.3, 2.7, 7.1]) assert.ok(Math.abs(hazardAt(h, t).e - hazardAt(h, t + h.period * 7).e) < 1e-9);
});

test("a hazard kills a monster that is chasing, searching or lured, never one going its rounds", () => {
  assert.deepEqual(["chase", "search", "patrol"].map(state => hazardKills({state})), [true, true, false]);
});
