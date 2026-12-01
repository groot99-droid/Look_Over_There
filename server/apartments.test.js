// Your own apartment (the owner, 2026-11-28: "each player gets their own room number"): floor 3 of the hotel has rooms 301 to 310, and each player of a room has one, by
// their colour. Nobody is shown in anyone else's apartment, and the party list's Go does not take you into someone else's.
import test from "node:test";
import assert from "node:assert/strict";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {APARTMENT_UNITS} from "../shared/farway.scenes.js";

function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), inbox = [], waiters = [];
  ws.on("message", d => { const m = JSON.parse(d); inbox.push(m); waiters.splice(0).forEach(w => w()); });
  return {ws, inbox, send: m => ws.send(JSON.stringify(m)), open: new Promise(r => ws.on("open", r)),
    async next(pred, ms = 2000) {
      const end = Date.now() + ms;
      for (;;) {
        const i = inbox.findIndex(pred); if (i >= 0) return inbox.splice(i, 1)[0];
        if (Date.now() > end) throw new Error("timed out waiting for a message");
        await new Promise(r => { waiters.push(r); setTimeout(r, 50); });
      }
    },
    quiet: async ms => { await new Promise(r => setTimeout(r, ms)); return inbox.splice(0); }};
}
async function join(srv, room, name, extra = {}) { const c = client(srv.port); await c.open; c.send({t: "join", room, name, ...extra}); const w = await c.next(m => m.t === "welcome"); return Object.assign(c, {id: w.id, welcome: w}); }
const DONE = ["original_complete"];
const serverSees = async (srv, room, c, scene) => { const end = Date.now() + 2000; while (Date.now() < end) { if (srv.rooms.get(room).players.get(c.id).scene === scene) return true; await new Promise(r => setTimeout(r, 10)); } return false; };

test("floor 3 has a door for each of the ten room numbers", () => {
  assert.deepEqual(Object.keys(APARTMENT_UNITS).map(Number), [301, 302, 303, 304, 305, 306, 307, 308, 309, 310]);
});

test("ten players get ten different room numbers, everyone learns them, and a number is free again when its player leaves", async () => {
  const srv = await createServer(), cs = [];
  for (let i = 0; i < 10; i++) cs.push(await join(srv, "U1", "P" + i));
  const units = cs.map(c => c.welcome.unit);
  assert.deepEqual([...units].sort(), [301, 302, 303, 304, 305, 306, 307, 308, 309, 310]);
  const last = cs[9].welcome.players.find(p => p.id === cs[0].id);
  assert.equal(last.unit, units[0], "the welcome lists the others' room numbers");
  const joined = await cs[0].next(m => m.t === "join" && m.id === cs[9].id);
  assert.equal(joined.unit, units[9], "and a newcomer's comes with the join");
  const freed = units[4]; cs[4].ws.close(); await cs[0].next(m => m.t === "leave" && m.id === cs[4].id);
  const again = await join(srv, "U1", "New");
  assert.equal(again.welcome.unit, freed, "the newcomer gets the free room");
  for (const c of [...cs, again]) c.ws.close();
  await srv.close();
});

test("two players in the apartment are each in their own: nothing is relayed between them, and Go to a friend there is refused", async () => {
  const srv = await createServer();
  const a = await join(srv, "U2", "Ann", {flags: DONE}), b = await join(srv, "U2", "Bob", {flags: DONE});
  assert.notEqual(a.welcome.unit, b.welcome.unit);
  a.send({t: "s", scene: "apartment", x: 1.5, y: 0, z: 1.4, yaw: 0}); b.send({t: "s", scene: "apartment", x: 1.4, y: 0, z: 1.2, yaw: 0});
  assert.ok(await serverSees(srv, "U2", a, "apartment") && await serverSees(srv, "U2", b, "apartment"));
  await Promise.all([a, b].map(x => x.quiet(60)));
  a.send({t: "s", scene: "apartment", x: 1, y: 0, z: 1, yaw: 0.3, moving: 1});
  b.send({t: "s", scene: "apartment", x: 2, y: 0, z: 1, yaw: 0.3, moving: 1});
  const [toA, toB] = await Promise.all([a, b].map(x => x.quiet(200)));
  assert.ok(!toB.some(m => m.t === "s" && m.id === a.id) && !toA.some(m => m.t === "s" && m.id === b.id), "no positions between two apartments");
  b.send({t: "s", scene: "floor_3", x: 0, y: 0, z: 0, yaw: 0}); assert.ok(await serverSees(srv, "U2", b, "floor_3"));
  b.send({t: "goto", to: a.id});
  const r = await b.next(m => m.t === "goto");
  assert.equal(r.refused, "private");
  a.send({t: "s", scene: "floor_3", x: 1, y: 0, z: 0, yaw: 0}); assert.ok(await serverSees(srv, "U2", a, "floor_3")); await b.quiet(60);
  a.send({t: "s", scene: "floor_3", x: 2, y: 0, z: 0, yaw: 0});
  assert.equal((await b.next(m => m.t === "s" && m.id === a.id)).x, 2, "out in the corridor they see each other again");
  b.send({t: "goto", to: a.id}); assert.ok(!(await b.next(m => m.t === "goto")).refused);
  a.ws.close(); b.ws.close(); await srv.close();
});
