// Going back in's hazards in a room (shared/hazards.js; the owner, 2026-12-01: they always run, each touch is a monster hit, and they kill monsters too). The server runs
// them on the chamber's clock, which it sends with the wave and now and then with the snapshots, so the pages draw them where they hurt.
import test from "node:test";
import assert from "node:assert/strict";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {REGISTRY} from "../shared/registry.js";
import {FLOORS} from "../shared/world.js";
import {HIT_DMG, HIT_GAP, MAX_HP} from "../shared/health.js";
import {hazardAt, LAVA_ON} from "../shared/hazards.js";

function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), inbox = [], waiters = [];
  ws.on("message", d => { const m = JSON.parse(d); inbox.push(m); waiters.splice(0).forEach(w => w()); });
  return {ws, inbox, send: m => ws.send(JSON.stringify(m)), open: new Promise(r => ws.on("open", r)),
    async next(pred, ms = 3000) { const end = Date.now() + ms; for (;;) { const i = inbox.findIndex(pred); if (i >= 0) return inbox.splice(i, 1)[0]; if (Date.now() > end) throw new Error("timed out"); await new Promise(r => { waiters.push(r); setTimeout(r, 50); }); } }};
}
const kind = t => m => m.t === t, sleep = ms => new Promise(r => setTimeout(r, ms));
const MODE = "going_back_in", START = REGISTRY.modes[MODE].startChamber;          // gbi_L4_1: its floor turns to lava from the west end (x -25.5) east
const at = (c, scene, x, z) => c.send({t: "s", scene, x, y: FLOORS[scene] + 0.02, z, yaw: 0, crouch: 0, moving: 0, run: 0, carry: 0, dead: 0, imm: 0});
const clockOf = () => { let t = 1000; return {now: () => t, adv: s => { t += s; }}; };
async function party(srv, code) {
  const ps = []; for (const n of ["Ann", "Bob"]) { const c = client(srv.port); await c.open; c.send({t: "join", room: code, name: n, mode: MODE}); const w = await c.next(kind("welcome")); ps.push(Object.assign(c, {id: w.id})); }
  for (const p of ps) p.send({t: "ready", ready: true});
  for (const p of ps) await p.next(kind("start"));
  return {ps, room: srv.rooms.get(`${MODE}:${code}`)};
}

test("the wave tells the chamber's clock (hz), so a page runs the hazards in step with the server", async () => {
  const srv = await createServer({countdownMs: 60}), {ps: [a, b], room} = await party(srv, "HZ1");
  at(a, START, 20, -1); const w = await a.next(kind("wave"));
  const floor = room.floors[START];
  assert.equal(floor.hazards.length, 1); assert.equal(floor.hazards[0].kind, "lava");
  assert.ok(Number.isFinite(w.hz) && w.hz >= 0 && w.hz <= floor.t + 0.01, JSON.stringify(w.hz));
  const m = await a.next(x => x.t === "m" && x.hz !== undefined, 5000);
  assert.ok(Math.abs(m.hz - floor.t) < 1, "and again with the snapshots");
  a.ws.close(); b.ws.close(); await srv.close();
});

test("the lava hurts a player standing on it, a monster hit at a time, and leaves the one beyond its front alone; a monster that runs onto it dies, one on its rounds does not", async () => {
  const clk = clockOf(), srv = await createServer({countdownMs: 60, clock: clk.now}), {ps: [a, b], room} = await party(srv, "HZ2");
  at(a, START, 20, -1); await a.next(kind("wave")); at(b, START, 21, -1); await b.next(kind("wave"));
  const floor = room.floors[START], lava = floor.hazards[0], pa = room.players.get(a.id), pb = room.players.get(b.id);
  for (const p of [pa, pb]) p.ps.immUntil = 0;
  floor.monsters.forEach(m => m.pos.set(900, m.fy, 900));                                   // out of the way
  const half = lava.period * LAVA_ON / 2; floor.t = half;                                   // the front is halfway along: x 0
  assert.ok(hazardAt(lava, floor.t).on);
  at(a, START, -20, -1); at(b, START, 20, -1); await sleep(150);                          // Ann on the lava, Bob beyond its front
  floor.t = half; floor.step(0.05);
  assert.equal(pa.ps.hp.hp, MAX_HP - HIT_DMG, "Ann is hit once"); assert.equal(pb.ps.hp.hp, MAX_HP, "Bob is not");
  assert.equal((await a.next(m => m.t === "me" && m.hp < MAX_HP)).hp, MAX_HP - HIT_DMG, "and told");
  clk.adv(HIT_GAP / 2); floor.step(0.05); assert.equal(pa.ps.hp.hp, MAX_HP - HIT_DMG, "not again at once");
  clk.adv(HIT_GAP); floor.t = half + HIT_GAP + 0.1; floor.step(0.05);                          // a monster's pause later, on both clocks (the lava is still on: its front is past Ann)
  assert.equal(pa.ps.hp.hp, MAX_HP - 2 * HIT_DMG, "but again after a monster's pause");
  // a monster on the lava
  const n = floor.monsters.length, [m0, m1] = floor.monsters, wid = m0.wid;
  const hold = m => { m.cfg = {...m.cfg, patrol: 0, alert: 0, chase: 0}; m.path = []; m.wait = 1e9; };          // standing where it is put
  for (const p of [pa, pb]) p.ps.immUntil = 1e15;          // the players are not targets now, so the one on its rounds does not see Ann and give chase
  hold(m0); hold(m1); m0.pos.set(-22, m0.fy, -1); m1.pos.set(-22, m1.fy, 2); m0.state = "chase"; m1.state = "patrol";
  a.inbox.length = 0; floor.t = half; floor.step(0.05);
  assert.ok(!floor.monsters.includes(m0) && floor.monsters.length === n - 1, "the monster chasing across the lava is dead");
  assert.ok(floor.monsters.includes(m1), "one going its rounds steps round it");
  const k = await a.next(kind("kill")); assert.equal(k.id, wid); assert.equal(k.by, 0); assert.equal(k.kills, floor.wave.kills);
  a.ws.close(); b.ws.close(); await srv.close();
});

test("once the lava has cooled, nobody is hurt where it was", async () => {
  const clk = clockOf(), srv = await createServer({countdownMs: 60, clock: clk.now}), {ps: [a, b], room} = await party(srv, "HZ3");
  at(a, START, 20, -1); await a.next(kind("wave"));
  const floor = room.floors[START], lava = floor.hazards[0], pa = room.players.get(a.id); pa.ps.immUntil = 0;
  floor.monsters.forEach(m => m.pos.set(900, m.fy, 900));
  at(a, START, -20, -1); await sleep(150);
  floor.t = lava.period * (LAVA_ON + 0.1); floor.step(0.05);
  assert.equal(pa.ps.hp.hp, MAX_HP);
  a.ws.close(); b.ws.close(); await srv.close();
});
