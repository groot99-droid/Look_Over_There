// The store's doors in a room (the owner, 2026-11-28: "solo and party rooms"; the host picks and everyone goes): the room's host is the player who has been in it longest,
// they pick the next round, and every player of the room is told to come to a fresh room of that mode under the same code.
import test from "node:test";
import assert from "node:assert/strict";
import {WebSocket} from "ws";
import {createServer} from "./server.js";

function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), inbox = [], waiters = [];
  ws.on("message", d => { const m = JSON.parse(d); inbox.push(m); waiters.splice(0).forEach(w => w()); });
  return {ws, inbox, send: m => ws.send(JSON.stringify(m)), open: new Promise(r => ws.on("open", r)), closed: new Promise(r => ws.on("close", r)),
    async next(pred, ms = 2000) {
      const end = Date.now() + ms;
      for (;;) {
        const i = inbox.findIndex(pred); if (i >= 0) return inbox.splice(i, 1)[0];
        if (Date.now() > end) throw new Error("timed out waiting for a message");
        await new Promise(r => { waiters.push(r); setTimeout(r, 50); });
      }
    }};
}
async function join(srv, room, name, extra = {}) { const c = client(srv.port); await c.open; c.send({t: "join", room, name, ...extra}); const w = await c.next(m => m.t === "welcome"); return Object.assign(c, {id: w.id, welcome: w}); }
const DONE = ["original_complete"];

test("the host is the player who has been in the room longest, and passes on when they leave", async () => {
  const srv = await createServer();
  const a = await join(srv, "H1", "Ann", {flags: DONE}), b = await join(srv, "H1", "Bob", {flags: DONE}), c = await join(srv, "H1", "Cy");
  assert.equal(a.welcome.host, a.id); assert.equal(c.welcome.host, a.id);
  assert.equal((await b.next(m => m.t === "lobby" && m.players.length === 3)).host, a.id);
  a.ws.close();
  assert.equal((await b.next(m => m.t === "host")).id, b.id, "Bob joined next: he is the host now");
  b.ws.close(); c.ws.close(); await srv.close();
});

test("only the host picks: someone else is refused, and nothing happens to the room", async () => {
  const srv = await createServer();
  const a = await join(srv, "H2", "Ann", {flags: DONE}), b = await join(srv, "H2", "Bob", {flags: DONE});
  b.send({t: "newround", mode: "going_back_in"});
  const r = await b.next(m => m.t === "newround");
  assert.deepEqual([r.refused, r.host], ["not_host", a.id]);
  assert.ok(srv.rooms.get("H2") && !srv.rooms.get("H2").closed);
  a.send({t: "newround", mode: "nowhere"}); assert.equal((await a.next(m => m.t === "newround")).refused, "unknown_mode");
  a.ws.close(); b.ws.close(); await srv.close();
});

test("the host picks Going back in: everyone is told, the old room is gone, and the code opens a fresh room of that mode", async () => {
  const srv = await createServer();
  const a = await join(srv, "H3", "Ann", {flags: DONE}), b = await join(srv, "H3", "Bob", {flags: DONE});
  a.send({t: "newround", mode: "going_back_in"});
  const [ma, mb] = await Promise.all([a, b].map(c => c.next(m => m.t === "newround")));
  assert.deepEqual([ma.mode, ma.code, mb.mode, mb.code], ["going_back_in", "H3", "going_back_in", "H3"]);
  assert.equal(srv.rooms.get("H3"), undefined, "the Original's room is closed");
  const a2 = await join(srv, "H3", "Ann", {mode: "going_back_in", flags: DONE});
  assert.equal(a2.welcome.mode, "going_back_in"); assert.equal(a2.welcome.phase, "lobby"); assert.equal(a2.welcome.players.length, 1, "a fresh room");
  a.ws.close(); b.ws.close(); a2.ws.close(); await srv.close();
});

test("the host picks the Original again: the new room under the same code survives the old room's players leaving", async () => {
  const srv = await createServer();
  const a = await join(srv, "H4", "Ann", {flags: DONE}), b = await join(srv, "H4", "Bob", {flags: DONE});
  a.send({t: "newround", mode: "original"});
  await Promise.all([a, b].map(c => c.next(m => m.t === "newround")));
  const a2 = await join(srv, "H4", "Ann", {flags: DONE});
  const fresh = srv.rooms.get("H4");
  assert.ok(fresh && fresh.players.size === 1 && fresh.phase === "lobby");
  a.ws.close(); b.ws.close(); await Promise.all([a.closed, b.closed]); await new Promise(r => setTimeout(r, 100));
  assert.equal(srv.rooms.get("H4"), fresh, "the old room's last player leaving does not close the new one");
  const b2 = await join(srv, "H4", "Bob", {flags: DONE});
  assert.equal(b2.welcome.players.length, 2);
  a2.ws.close(); b2.ws.close(); await srv.close();
});
