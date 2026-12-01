// Anonymous sessions (docs/BACKEND.md, build step 2): the page gets a session cookie, a join with it has an account, and what the server sees that account earn
// is kept in the store, so a reload (or another browser tab) still holds it. A join with no cookie plays as before, with nothing kept.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {createMemoryStore} from "./store/index.js";
import {createSessions, COOKIE} from "./auth/session.js";
const SECRET = "test-secret-not-a-real-one-0123456789abcdef";          // a made-up value: tests never hold a real secret

const get = (port, path, headers = {}) => new Promise((resolve, reject) => http.get({port, path, headers}, res => { res.resume(); res.on("end", () => resolve(res)); }).on("error", reject));
const cookieOf = res => { const c = (res.headers["set-cookie"] || []).find(x => x.startsWith(COOKIE + "=")); return c ? c.split(";")[0] : null; };
function client(port, cookie) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`, cookie ? {headers: {cookie}} : {}), inbox = [], waiters = [];
  ws.on("message", d => { inbox.push(JSON.parse(d)); waiters.splice(0).forEach(w => w()); });
  return {ws, inbox, send: m => ws.send(JSON.stringify(m)), open: new Promise(r => ws.on("open", r)),
    async next(pred, ms = 2000) { const end = Date.now() + ms; for (;;) { const i = inbox.findIndex(pred); if (i >= 0) return inbox.splice(i, 1)[0]; if (Date.now() > end) throw new Error("timed out waiting for a message"); await new Promise(r => { waiters.push(r); setTimeout(r, 50); }); } }};
}
const kind = t => m => m.t === t;
async function join(srv, room, name, cookie, extra = {}) { const c = client(srv.port, cookie); await c.open; c.send({t: "join", room, name, ...extra}); const w = await c.next(kind("welcome")); return Object.assign(c, {id: w.id, welcome: w}); }
// one player plays the Original to its end in a room of their own: ready, the countdown, up to L4, power, out
async function finishOriginal(srv, room, cookie) {
  const a = await join(srv, room, "Ann", cookie);
  a.send({t: "ready", ready: true}); await a.next(kind("start"));
  a.send({t: "s", scene: "L4"}); a.send({t: "power"}); await a.next(kind("power"));
  a.send({t: "exit"}); await a.next(kind("results"));
  return a;
}
const inLot = async (srv, room, c) => { c.send({t: "s", scene: "parking_lot", x: 0, y: 0, z: 0, yaw: 0}); const end = Date.now() + 600; while (Date.now() < end) { if (srv.rooms.get(room).players.get(c.id).scene === "parking_lot") return true; await new Promise(r => setTimeout(r, 10)); } return false; };
const make = async (opts = {}) => { const store = createMemoryStore(); return {store, srv: await createServer({countdownMs: 50, store, sessionSecret: SECRET, ...opts})}; };

test("the page comes with a session cookie: HttpOnly, SameSite=Lax, Secure only over https, and not again once you have one", async () => {
  const {srv} = await make();
  const res = await get(srv.port, "/"), set = (res.headers["set-cookie"] || []).find(x => x.startsWith(COOKIE + "="));
  assert.ok(set, "a first visit gets the cookie");
  assert.match(set, /; HttpOnly/); assert.match(set, /; SameSite=Lax/); assert.match(set, /; Path=\//); assert.doesNotMatch(set, /Secure/);
  assert.match((await get(srv.port, "/", {"x-forwarded-proto": "https"})).headers["set-cookie"].find(x => x.startsWith(COOKIE + "=")), /; Secure/);
  assert.equal(cookieOf(await get(srv.port, "/", {cookie: cookieOf(res)})), null, "a visit with the cookie gets no new one");
  assert.ok(cookieOf(await get(srv.port, "/", {cookie: `${COOKIE}=made.up`})), "a cookie this server did not issue is replaced");
  assert.equal(cookieOf(await get(srv.port, "/world/monsters.json")), null, "only the page sets it, not every file");
  await srv.close();
});
test("a reload keeps original_complete: the server saw the finish, and the account holds it for the next join", async () => {
  const {srv, store} = await make(), cookie = cookieOf(await get(srv.port, "/"));
  const first = await join(srv, "S1", "Ann", cookie);
  assert.deepEqual(first.welcome.flags, [], "nothing held yet");
  assert.equal(await inLot(srv, "S1", first), false, "so the lot is shut");
  first.ws.close();
  const a = await finishOriginal(srv, "S2", cookie); a.ws.close();
  const again = await join(srv, "S3", "Ann", cookie);          // the reload: the same cookie, and the page claims nothing
  assert.deepEqual(again.welcome.flags, ["original_complete"]);
  assert.equal(await inLot(srv, "S3", again), true, "the account's flag opens the lot");
  const key = createSessions({secret: SECRET}).read(cookie);
  assert.deepEqual(await store.flagsOf(await store.sessionAccount(key, {ttlMs: 1000})), ["original_complete"]);
  await srv.close();
});
test("another cookie is another account, and a join with no cookie keeps nothing", async () => {
  const {srv} = await make(), c1 = cookieOf(await get(srv.port, "/")), c2 = cookieOf(await get(srv.port, "/"));
  assert.notEqual(c1, c2);
  (await finishOriginal(srv, "S4", c1)).ws.close();
  assert.deepEqual((await join(srv, "S5", "Bob", c2)).welcome.flags, []);
  (await finishOriginal(srv, "S6")).ws.close();          // no cookie: plays as before
  const bare = await join(srv, "S7", "Cy");
  assert.deepEqual(bare.welcome.flags, []); assert.equal(await inLot(srv, "S7", bare), false);
  await srv.close();
});
test("a cookie the server did not issue is a join with no account", async () => {
  const {srv, store} = await make(), forged = createSessions({secret: SECRET + "x"}).issue();
  (await finishOriginal(srv, "S8", `${COOKIE}=${forged.value}`)).ws.close();
  assert.deepEqual((await join(srv, "S9", "Ann", `${COOKIE}=${forged.value}`)).welcome.flags, []);
  assert.deepEqual(await store.flagsOf(await store.sessionAccount(forged.key, {ttlMs: 1000})), [], "nothing was stored for it");
  await srv.close();
});
test("a client cannot put a flag in its account: what the browser claims is not stored", async () => {
  const {srv, store} = await make(), cookie = cookieOf(await get(srv.port, "/"));
  const a = await join(srv, "S10", "Ann", cookie, {flags: ["original_complete"]});
  a.send({t: "flags", flags: ["original_complete", "job_intern"]});
  assert.equal(await inLot(srv, "S10", a), true, "the claim still opens the lot for this join, as before");
  a.ws.close();
  assert.deepEqual((await join(srv, "S11", "Ann", cookie)).welcome.flags, [], "but the next join, claiming nothing, holds nothing");
  assert.deepEqual(await store.flagsOf(await store.sessionAccount(createSessions({secret: SECRET}).read(cookie), {ttlMs: 1000})), []);
  await srv.close();
});
test("a store that fails does not stop the game: the join goes on with no account", async () => {
  const store = {...createMemoryStore(), sessionAccount: async () => { throw new Error("database is down"); }}, lines = [];
  const srv = await createServer({countdownMs: 50, store, sessionSecret: SECRET, log: l => lines.push(l)}), cookie = cookieOf(await get(srv.port, "/"));
  const a = await finishOriginal(srv, "S12", cookie);
  assert.deepEqual(a.welcome.flags, []);
  assert.ok(lines.some(l => /database is down/.test(l)), "and the server says so in its log");
  assert.ok(!lines.some(l => l.includes(cookie.split("=")[1])), "without the cookie in it");
  await srv.close();
});
if (process.env.TEST_DATABASE_URL) test("the same on PostgreSQL: a reload keeps original_complete", async () => {
  const {default: pg} = await import("pg"), {createPgStore, migrate} = await import("./store/index.js");
  const pool = new pg.Pool({connectionString: process.env.TEST_DATABASE_URL}); await pool.query("drop schema public cascade; create schema public"); await migrate(pool);
  const store = createPgStore(pool), srv = await createServer({countdownMs: 50, store, sessionSecret: SECRET}), cookie = cookieOf(await get(srv.port, "/"));
  (await finishOriginal(srv, "S13", cookie)).ws.close();
  assert.deepEqual((await join(srv, "S14", "Ann", cookie)).welcome.flags, ["original_complete"]);
  assert.equal((await pool.query("select count(*)::int as n from flags where flag = 'original_complete'")).rows[0].n, 1);
  await srv.close(); await store.close();
});
