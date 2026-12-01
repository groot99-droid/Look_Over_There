// Run records and the leaderboard (docs/BACKEND.md, build step 4). The server builds the record when it sees a round end; nothing a client sends is a time or a score (RND-26).
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {createMemoryStore} from "./store/index.js";
import {COOKIE} from "./auth/session.js";
const SECRET = "test-secret-not-a-real-one-0123456789abcdef";          // a made-up value: tests never hold a real secret

const req = (port, method, path, headers = {}, body) => new Promise((resolve, reject) => { const r = http.request({port, method, path, headers}, res => { let s = ""; res.on("data", d => s += d); res.on("end", () => resolve({status: res.statusCode, headers: res.headers, body: s, json: () => JSON.parse(s)})); }); r.on("error", reject); r.end(body); });
const get = (port, path, cookie) => req(port, "GET", path, cookie ? {cookie} : {});
const newCookie = async port => (await get(port, "/")).headers["set-cookie"].find(x => x.startsWith(COOKIE + "=")).split(";")[0];
function client(port, cookie) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`, cookie ? {headers: {cookie}} : {}), inbox = [];
  ws.on("message", d => inbox.push(JSON.parse(d)));
  return {ws, inbox, send: m => ws.send(JSON.stringify(m)), open: new Promise(r => ws.on("open", r)),
    async next(t, ms = 3000) { const end = Date.now() + ms; for (;;) { const i = inbox.findIndex(m => m.t === t); if (i >= 0) return inbox.splice(i, 1)[0]; if (Date.now() > end) throw new Error("timed out waiting for " + t); await new Promise(r => setTimeout(r, 10)); } }};
}
// the named players play one round of the Original in one room and walk out in order; returns the results rows. cookies[i] may be undefined (no account).
async function playRound(srv, room, names, cookies = [], {before = () => {}} = {}) {
  const cs = [];
  for (let i = 0; i < names.length; i++) { const c = client(srv.port, cookies[i]); await c.open; c.send({t: "join", room, name: names[i]}); await c.next("welcome"); cs.push(c); }
  for (const c of cs) c.send({t: "ready", ready: true});
  for (const c of cs) await c.next("start");
  for (const c of cs) c.send({t: "s", scene: "L4"});
  cs[0].send({t: "power"}); await cs[0].next("power");
  await before(cs);
  for (const c of cs) { c.send({t: "exit"}); await cs[0].next("exited"); await new Promise(r => setTimeout(r, 15)); }
  const rows = (await cs[0].next("results")).rows; for (const c of cs) c.ws.close(); return rows;
}
// a store that also notes the id of each run it is given, so a test can wait for the round to be stored and read it back
const noting = store => { const ids = [], save = store.saveRun.bind(store); store.saveRun = async r => { const id = await save(r); ids.push(id); return id; }; return ids; };
const make = async (opts = {}) => { const store = createMemoryStore(), lines = [], ids = noting(store); return {store, lines, ids, srv: await createServer({countdownMs: 30, store, sessionSecret: SECRET, log: l => lines.push(l), ...opts})}; };
const stored = async (w, n = 1) => { for (let i = 0; i < 100; i++) { if (w.ids.length >= n) return w.ids; await new Promise(r => setTimeout(r, 10)); } throw new Error("no run was stored"); };

test("when a round ends the server stores the run: who, in what order, with the server's own times and scores", async () => {
  const w = await make(), ca = await newCookie(w.srv.port), cb = await newCookie(w.srv.port);
  const rows = await playRound(w.srv, "L1", ["Ann", "Bob", "Guest"], [ca, cb, undefined]);
  const run = await w.store.getRun((await stored(w))[0]);
  assert.deepEqual([run.roomCode, run.mode, run.players.length], ["L1", "original", 3]);
  assert.deepEqual(run.players.map(p => [p.place, p.name, p.ms, p.score, p.deaths]), rows.map(r => [r.place, r.name, r.ms, r.score, r.deaths]), "the same rows the players were shown");
  assert.deepEqual(run.players.map(p => !!p.accountId), [true, true, false], "the player with no cookie has no account");
  assert.notEqual(run.players[0].accountId, run.players[1].accountId);
  assert.ok(run.endedAt >= run.startedAt && run.endedAt - Date.now() < 1000);
  await w.srv.close();
});
test("a time or a score a client sends is refused: the record holds what the server measured", async () => {
  const w = await make(), ca = await newCookie(w.srv.port);
  const rows = await playRound(w.srv, "L2", ["Ann"], [ca], {before: async cs => {
    cs[0].send({t: "exit", ms: 1, score: 99999, place: 1}); await cs[0].next("exited");          // a made-up time on the exit itself
    cs[0].send({t: "results", rows: [{id: 1, name: "Ann", place: 1, ms: 1, score: 99999}]});          // made-up results
    cs[0].send({t: "run", ms: 1, score: 99999}); cs[0].send({t: "score", score: 99999});
    cs[0].send({t: "exit"});          // (the helper's own exit: the first one above already counted, so one "exited" must be put back for it)
    cs[0].inbox.push({t: "exited"});
  }});
  const run = await w.store.getRun((await stored(w))[0]);
  assert.ok(run.players[0].ms > 1 && run.players[0].score !== 99999, JSON.stringify(run.players[0]));
  assert.deepEqual([run.players[0].ms, run.players[0].score], [rows[0].ms, rows[0].score]);
  for (const method of ["POST", "PUT", "DELETE"]) assert.equal((await req(w.srv.port, method, "/leaderboard?mode=original&players=solo&by=time", {"content-type": "application/json"}, JSON.stringify({name: "Ann", ms: 1, score: 99999}))).status, 405, method + " is not allowed");
  const b = (await get(w.srv.port, "/leaderboard?mode=original&players=solo&by=time")).json();
  assert.deepEqual(b.rows.map(r => [r.name, r.ms]), [["Ann", rows[0].ms]], "and the board shows only the server's time");
  await w.srv.close();
});
test("GET /leaderboard: by mode, group size and order, in pages, with your own rank", async () => {
  const w = await make({leaderboardPage: 2}), cookies = [];
  for (let i = 0; i < 3; i++) { cookies.push(await newCookie(w.srv.port)); await playRound(w.srv, "S" + i, ["P" + i], [cookies[i]]); }
  await playRound(w.srv, "DUO", ["Ann", "Bob"], [cookies[0], cookies[1]]);
  await stored(w, 4);
  const p1 = (await get(w.srv.port, "/leaderboard?mode=original&players=solo&by=time", cookies[2])).json();
  assert.deepEqual([p1.mode, p1.players, p1.by, p1.page, p1.pages, p1.total], ["original", "solo", "time", 1, 2, 3]);
  assert.equal(p1.rows.length, 2); assert.deepEqual(p1.rows.map(r => r.rank), [1, 2]);
  assert.ok(p1.rows[0].ms <= p1.rows[1].ms);
  const mine = p1.me; assert.ok(mine && mine.name === "P2" && mine.rank >= 1 && mine.rank <= 3, JSON.stringify(mine));
  const p2 = (await get(w.srv.port, "/leaderboard?mode=original&players=solo&by=time&page=2", cookies[2])).json();
  assert.deepEqual(p2.rows.map(r => r.rank), [3]);
  assert.deepEqual([...p1.rows, ...p2.rows].map(r => r.name).sort(), ["P0", "P1", "P2"]);
  assert.equal([...p1.rows, ...p2.rows].filter(r => r.me).length, 1, "your own row is marked");
  const duo = (await get(w.srv.port, "/leaderboard?mode=original&players=2-4&by=score")).json();
  assert.deepEqual(duo.rows.map(r => r.name).sort(), ["Ann", "Bob"]); assert.equal(duo.me, null, "no cookie, no rank of your own");
  assert.ok(duo.rows[0].score >= duo.rows[1].score);
  assert.deepEqual((await get(w.srv.port, "/leaderboard?mode=original&players=5-10&by=time")).json().rows, []);
  assert.deepEqual(Object.keys(p1.rows[0]).sort(), ["date", "deaths", "me", "ms", "name", "players", "rank", "revives", "score"], "no account id leaves the server");
  const res = await get(w.srv.port, "/leaderboard?mode=original&players=solo&by=time"); assert.equal(res.headers["cache-control"], "no-store");
  await w.srv.close();
});
test("GET /leaderboard refuses what it does not know, and has a budget per address", async () => {
  const w = await make();
  for (const q of ["mode=nope&players=solo&by=time", "mode=original&players=11&by=time", "mode=original&players=solo&by=luck", "mode=original&players=solo&by=time&page=0", "mode=original&players=solo&by=time&page=x", "players=solo&by=time"])
    assert.equal((await get(w.srv.port, "/leaderboard?" + q)).status, 400, q);
  assert.deepEqual((await get(w.srv.port, "/leaderboard?mode=original&players=solo&by=time&page=999")).json().rows, [], "a page past the end is empty, not an error");
  const codes = []; for (let i = 0; i < 70; i++) codes.push((await get(w.srv.port, "/leaderboard?mode=original&players=solo&by=time")).status);
  assert.ok(codes.slice(0, 50).every(c => c === 200) && codes.at(-1) === 429, codes.join(" "));
  await w.srv.close();
});
test("a store that fails when the round ends does not stop the results: the players still get them, and the server says so in its log", async () => {
  const store = {...createMemoryStore(), saveRun: async () => { throw new Error("database is down"); }}, lines = [];
  const srv = await createServer({countdownMs: 30, store, sessionSecret: SECRET, log: l => lines.push(l)});
  const rows = await playRound(srv, "L9", ["Ann"], [await newCookie(srv.port)]);
  assert.equal(rows.length, 1);
  await new Promise(r => setTimeout(r, 50));
  assert.ok(lines.some(l => /store_error.*"at":"run".*database is down/.test(l)));
  await srv.close();
});
if (process.env.TEST_DATABASE_URL) test("the same on PostgreSQL: a round is stored and is on the board", async () => {
  const {default: pg} = await import("pg"), {createPgStore, migrate} = await import("./store/index.js");
  const pool = new pg.Pool({connectionString: process.env.TEST_DATABASE_URL}); await pool.query("drop schema public cascade; create schema public"); await migrate(pool);
  const store = createPgStore(pool), ids = noting(store), srv = await createServer({countdownMs: 30, store, sessionSecret: SECRET, log: () => {}}), cookie = await newCookie(srv.port);
  const rows = await playRound(srv, "PG1", ["Ann", "Guest"], [cookie, undefined]);
  await stored({ids});
  const b = (await get(srv.port, "/leaderboard?mode=original&players=2-4&by=time", cookie)).json();
  assert.deepEqual(b.rows.map(r => [r.rank, r.name, r.ms, r.me]), [[1, "Ann", rows[0].ms, true]], "the guest is in the record and not on the board");
  assert.deepEqual((await pool.query("select count(*)::int as n from run_players")).rows[0].n, 2);
  await srv.close(); await store.close();
});
