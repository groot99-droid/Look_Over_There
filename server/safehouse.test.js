// Going back in's safe houses in a room (shared/safehouse.js): the monsters lose a player standing in a safe house, and the shop and the stash change what the
// server owns of a player's ammo and consumables (the wallet and the stash are the browser's).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {REGISTRY} from "../shared/registry.js";
import {FLOORS} from "../shared/world.js";
import {safeHouseOf} from "../shared/safehouse.js";
import {MAX_BOLTS} from "../shared/crossbow.js";
import {MAX as KIT_MAX} from "../shared/consumables.js";
import * as PS from "./playerstate.js";

function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), inbox = [], waiters = [];
  ws.on("message", d => { const m = JSON.parse(d); inbox.push(m); waiters.splice(0).forEach(w => w()); });
  return {ws, inbox, send: m => ws.send(JSON.stringify(m)), open: new Promise(r => ws.on("open", r)),
    async next(pred, ms = 3000) { const end = Date.now() + ms; for (;;) { const i = inbox.findIndex(pred); if (i >= 0) return inbox.splice(i, 1)[0]; if (Date.now() > end) throw new Error("timed out"); await new Promise(r => { waiters.push(r); setTimeout(r, 50); }); } }};
}
const kind = t => m => m.t === t, sleep = ms => new Promise(r => setTimeout(r, ms));
const MODE = "going_back_in", SAFE = "gbi_L4_2";
const at = (c, scene, x, z) => c.send({t: "s", scene, x, y: FLOORS[scene] + 0.02, z, yaw: 0, crouch: 0, moving: 0, run: 0, carry: 0, dead: 0, imm: 0});
async function party(srv, code) {
  const ps = []; for (const n of ["Ann", "Bob"]) { const c = client(srv.port); await c.open; c.send({t: "join", room: code, name: n, mode: MODE}); const w = await c.next(kind("welcome")); ps.push(Object.assign(c, {id: w.id})); }
  for (const p of ps) p.send({t: "ready", ready: true});
  for (const p of ps) await p.next(kind("start"));
  return {ps, room: srv.rooms.get(`${MODE}:${code}`)};
}
const house = safeHouseOf(JSON.parse(fs.readFileSync(new URL(`../world/${SAFE}.json`, import.meta.url), "utf8")));

test("in a safe house the monsters lose you: a player standing in its zone is no target, one outside it is", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "SH1");
  const [x, , z] = house.spots.respawn;
  at(a, SAFE, x, z); at(b, SAFE, x + 25, z); await a.next(kind("wave")); await sleep(150);
  const floor = room.floors[SAFE]; for (const p of room.players.values()) p.ps.immUntil = 0;
  const ids = floor.targets().map(t => t.id);
  assert.ok(!ids.includes(a.id), "Ann, in the safe house, is nobody's target"); assert.ok(ids.includes(b.id), "Bob, outside it, is");
  a.ws.close(); b.ws.close(); await srv.close();
});

test("the shop and the stash in a room: what the server owns of your ammo changes, within its caps, and only for a weapon you carry", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "SH2");
  at(a, SAFE, ...[house.spots.shop[0], house.spots.shop[2]]); await sleep(150);
  const ps = room.players.get(a.id).ps, bolts0 = ps.gbi.bow.bolts, flash0 = ps.gbi.kit.n.flash;
  a.send({t: "buy", id: "bolts"}); await a.next(m => m.t === "me" && m.bolts === bolts0 + 1);
  assert.equal(ps.gbi.bow.bolts, bolts0 + 1, "a bolt bought");
  for (let i = 0; i < 10; i++) a.send({t: "buy", id: "bolts"}); await sleep(200);
  assert.equal(ps.gbi.bow.bolts, MAX_BOLTS, "never past the quiver's cap");
  a.send({t: "buy", id: "nails"}); a.send({t: "buy", id: "nothing"}); await sleep(150);
  assert.equal(ps.gbi.bow.bolts, MAX_BOLTS, "the server owns no nails here: nothing changes");
  a.send({t: "stash", op: "put", id: "flash"}); await sleep(150); assert.equal(ps.gbi.kit.n.flash, flash0 - 1, "a flash-vial put away");
  a.send({t: "stash", op: "take", id: "flash"}); await sleep(150); assert.equal(ps.gbi.kit.n.flash, flash0, "and taken back");
  for (let i = 0; i < 6; i++) a.send({t: "stash", op: "take", id: "flash"}); await sleep(200); assert.equal(ps.gbi.kit.n.flash, KIT_MAX.flash, "within the kit's cap");
  // without the crossbow, its bolts are not for sale
  a.send({t: "gear", a: "leave", g: "crossbow"}); await sleep(150); const b0 = ps.gbi.bow.bolts;
  a.send({t: "buy", id: "bolts"}); await sleep(150); assert.equal(ps.gbi.bow.bolts, b0, "no crossbow, no bolts");
  a.ws.close(); b.ws.close(); await srv.close();
});

// the med kit in a room (docs/ITEMS.md 6.1): the server owns the count, the hold's clock, the HP and the faster lift
test("the med kit in a room: bought, the floor's own taken once, a 2.5 s hold the server timed heals 60, a short one nothing; a lift with it stands them at 100", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "SH3");
  at(a, SAFE, house.spots.shop[0], house.spots.shop[2]); await sleep(150);
  const A = room.players.get(a.id).ps, B = room.players.get(b.id).ps;
  a.send({t: "buy", id: "med"}); await a.next(m => m.t === "me" && m.kit.n.med === 1);
  a.send({t: "buy", id: "med"}); a.send({t: "buy", id: "med"}); await sleep(200); assert.equal(A.gbi.kit.n.med, 2, "two at most");
  // full health: refused, nothing used
  a.send({t: "med", a: "start"}); await sleep(50); a.send({t: "med", a: "done"}); await sleep(150); assert.equal(A.gbi.kit.n.med, 2, "refused at 95 or more");
  // hurt: a hold the server did not time to 2.5 s heals nothing
  A.hp = {hp: 30, hurtAt: 1e15}; a.send({t: "med", a: "start"}); await sleep(300); a.send({t: "med", a: "done"}); await sleep(150);
  assert.equal(A.hp.hp, 30); assert.equal(A.gbi.kit.n.med, 2, "too short: kept");
  a.send({t: "med", a: "done"}); await sleep(150); assert.equal(A.gbi.kit.n.med, 2, "a done without a start: nothing");
  a.send({t: "med", a: "start"}); await sleep(400); a.send({t: "med", a: "stop"}); await sleep(2300); a.send({t: "med", a: "done"}); await sleep(150);
  assert.equal(A.gbi.kit.n.med, 2, "let go early: cancelled");
  A.hp = {hp: 30, hurtAt: 1e15}; a.send({t: "med", a: "start"}); await sleep(2550); a.send({t: "med", a: "done"});
  await a.next(m => m.t === "me" && m.kit.n.med === 1); assert.ok(A.hp.hp >= 90 && A.hp.hp <= 91, `+60: ${A.hp.hp}`);
  // a lift with the kit: Bob down, Ann beside him
  const [x, , z] = house.spots.shop; at(b, SAFE, x + 0.5, z); await sleep(150);
  B.hp = {hp: 0, hurtAt: Date.now() / 1000}; B.downAt = Date.now() / 1000;          // the server's clock is Date.now() in seconds
  a.send({t: "revive", to: b.id, med: true}); await b.next(kind("revived"));
  assert.equal(B.hp.hp, 100, "they stand at 100"); assert.equal(A.gbi.kit.n.med, 0, "it used the kit");
  B.hp = {hp: 0, hurtAt: Date.now() / 1000}; B.downAt = Date.now() / 1000; a.send({t: "revive", to: b.id, med: true}); await b.next(kind("revived"));
  assert.equal(B.hp.hp, 50, "no kit left: the usual lift");
  a.ws.close(); b.ws.close(); await srv.close();
});

test("the first chamber's med kit in a room: taken once, by one player", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "SH4"), first = "gbi_L4_1";
  at(a, first, 0, 0); at(b, first, 1, 0); await a.next(m => m.t === "loot" && m.scene === first);
  a.send({t: "loot", k: "med", i: 0}); await a.next(m => m.t === "me" && m.kit.n.med === 1);
  b.send({t: "loot", k: "med", i: 0}); await sleep(200);
  assert.equal(room.players.get(b.id).ps.gbi.kit.n.med, 0, "gone once taken"); assert.deepEqual(room.loot[first].meds, [a.id]);
  a.ws.close(); b.ws.close(); await srv.close();
});

// the brews in a room (docs/ITEMS.md 6.2 and 7.5): the server owns the count and the drinks running, so an Old Brew takes its 5% off the hits it decides; a
// starving (the page's hunger, with a Spicy Brew running) is a death by the mode's rule, which ends every drink and takes what you carried
test("the brews in a room: bought, drunk, an Old Brew takes 5% off a hit, a starving is a death that clears the drinks", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "SH5");
  at(a, SAFE, house.spots.shop[0], house.spots.shop[2]); await sleep(150);
  const A = room.players.get(a.id).ps, now = () => Date.now() / 1000;
  a.send({t: "buy", id: "old"}); await a.next(m => m.t === "me" && m.kit.n.old === 1);
  a.send({t: "buy", id: "spicy"}); await a.next(m => m.t === "me" && m.kit.n.spicy === 1);
  for (let i = 0; i < 6; i++) a.send({t: "buy", id: "old"}); await sleep(200); assert.equal(A.gbi.kit.n.old, KIT_MAX.old, "five at most"); a.inbox.length = 0;
  a.send({t: "drink", kind: "nothing"}); await sleep(100); assert.equal(A.gbi.fx.drinks.length, 0, "no such brew: nothing");
  a.send({t: "drink", kind: "old"}); await a.next(m => m.t === "me" && m.kit.n.old === KIT_MAX.old - 1);
  assert.equal(A.gbi.fx.drinks.length, 1, "one running");
  A.hp = {hp: 100, hurtAt: 0}; assert.ok(PS.hit(A, 35, now())); assert.equal(A.hp.hp, 66.75, "a 35 hit costs 33.25");
  a.inbox.length = 0; a.send({t: "drink", kind: "spicy"}); await a.next(m => m.t === "me" && m.kit.n.spicy === 0);
  a.send({t: "drink", kind: "spicy"}); await sleep(150); assert.equal(A.gbi.fx.drinks.length, 2, "none left: nothing drunk");
  a.inbox.length = 0; a.send({t: "starve"}); await a.next(m => m.t === "me" && m.respawn === 1);
  assert.equal(A.gbi.fx.drinks.length, 0, "the death ends every drink"); assert.equal(A.gbi.kit.n.old, 0, "and takes the brews carried");
  a.ws.close(); b.ws.close(); await srv.close();
});

// the trips in a room (docs/ITEMS.md 7.1 to 7.4): the server owns the count and the trip running; under Green Leaf a player is nobody's target until they kill
test("the trips in a room: bought, taken, two at most; Green Leaf makes you nobody's target until you kill; a death ends it", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "SH6");
  const [x, , z] = house.spots.respawn;
  at(a, SAFE, house.spots.shop[0], house.spots.shop[2]); await sleep(150);
  const A = room.players.get(a.id).ps;
  for (let i = 0; i < 3; i++) a.send({t: "buy", id: "leaf"}); await sleep(200); assert.equal(A.gbi.kit.n.leaf, 2, "two at most");
  a.send({t: "trip", kind: "nothing"}); a.send({t: "trip", kind: "paper"}); await sleep(150); assert.equal(A.gbi.trip.kind, null, "none of it carried: nothing");
  a.inbox.length = 0; a.send({t: "trip", kind: "leaf"}); await a.next(m => m.t === "me" && m.kit.n.leaf === 1);
  assert.equal(A.gbi.trip.kind, "leaf");
  // outside the safe house, beside Bob: Ann is no target, Bob is
  at(a, SAFE, x + 25, z); at(b, SAFE, x + 26, z); await sleep(200);
  for (const p of room.players.values()) p.ps.immUntil = 0;
  const floor = room.floors[SAFE], ids = () => floor.targets().map(t => t.id);
  assert.ok(!ids().includes(a.id), "Green Leaf: nobody's target"); assert.ok(ids().includes(b.id), "Bob is");
  if (floor.monsters.length) { floor.kill(floor.monsters[0], a.id); assert.ok(ids().includes(a.id), "a kill ends the calm"); }
  else { A.gbi.calm = false; assert.ok(ids().includes(a.id)); }
  a.inbox.length = 0; a.send({t: "starve"}); await a.next(m => m.t === "me" && m.respawn === 1);
  assert.equal(A.gbi.trip.kind, null, "a death ends the trip"); assert.equal(A.gbi.kit.n.leaf, 0, "and takes the ones carried");
  a.ws.close(); b.ws.close(); await srv.close();
});
