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
