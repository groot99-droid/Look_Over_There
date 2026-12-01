// Privacy (docs/BACKEND.md, build step 5): the 18+ confirmation, delete my account, and the privacy and terms pages. Against the fake Discord, never the real one.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {createMemoryStore} from "./store/index.js";
import {createSessions, COOKIE} from "./auth/session.js";
import {createFakeDiscord} from "./auth/testing/fake_discord.js";
const SECRET = "test-secret-not-a-real-one-0123456789abcdef";          // made-up values: tests never hold a real secret

// a "browser": a cookie jar for one server
function browser(w) {
  const jar = new Map(), b = {jar, cookie: () => [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
    req: (method, url, headers = {}, body) => new Promise((resolve, reject) => { const u = new URL(url, w.base), mine = u.port === String(w.srv.port);
      const r = http.request({method, hostname: u.hostname, port: u.port, path: u.pathname + u.search, headers: {...(mine && jar.size ? {cookie: b.cookie()} : {}), ...headers}}, res => { let s = ""; res.on("data", d => s += d); res.on("end", () => {
        if (mine) for (const c of res.headers["set-cookie"] || []) { const [kv, ...attrs] = c.split("; "), i = kv.indexOf("="); if (attrs.includes("Max-Age=0")) jar.delete(kv.slice(0, i)); else jar.set(kv.slice(0, i), kv.slice(i + 1)); }
        resolve({status: res.statusCode, headers: res.headers, body: s, json: () => JSON.parse(s)}); }); }); r.on("error", reject); r.end(body); }),
    get: url => b.req("GET", url), post: (url, body, headers = {}) => b.req("POST", url, {origin: w.base, ...(body ? {"content-type": "application/json"} : {}), ...headers}, body && JSON.stringify(body)),
    async walk(url) { const hops = []; for (let i = 0; i < 6; i++) { const r = await b.get(url); hops.push({url, ...r}); if (r.status !== 302) break; url = new URL(r.headers.location, new URL(url, w.base)).toString(); } return hops; },
    me: async () => (await b.get("/me")).json()};
  return b;
}
async function world(opts = {}) {
  const port = await new Promise(r => { const s = http.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  const fake = await createFakeDiscord(), store = opts.store || createMemoryStore(), lines = [];
  const srv = await createServer({port, countdownMs: 30, store, sessionSecret: SECRET, log: l => lines.push(l),
    discord: {clientId: fake.clientId, clientSecret: fake.clientSecret, endpoints: fake.endpoints, redirectUri: `http://localhost:${port}/auth/discord/callback`}});
  const w = {fake, store, srv, lines, base: `http://localhost:${port}`, close: async () => { await srv.close(); await fake.close(); }};
  w.open = async () => { const b = browser(w); await b.get("/"); return b; };
  return w;
}
// join a room as this browser and play the Original to the point just before walking out; finish() walks out and returns the results rows
async function inRound(w, b, room, name = "Ann") {
  const ws = new WebSocket(`ws://localhost:${w.srv.port}/ws`, {headers: {cookie: b.cookie()}}), inbox = [];
  ws.on("message", d => inbox.push(JSON.parse(d))); await new Promise(r => ws.on("open", r));
  const next = async t => { for (let i = 0; i < 300; i++) { const k = inbox.findIndex(m => m.t === t); if (k >= 0) return inbox.splice(k, 1)[0]; await new Promise(r => setTimeout(r, 10)); } throw new Error("timed out waiting for " + t); };
  ws.send(JSON.stringify({t: "join", room, name})); await next("welcome");
  ws.send(JSON.stringify({t: "ready", ready: true})); await next("start");
  ws.send(JSON.stringify({t: "s", scene: "L4"})); ws.send(JSON.stringify({t: "power"})); await next("power");
  return {finish: async () => { ws.send(JSON.stringify({t: "exit"})); const rows = (await next("results")).rows; ws.close(); await new Promise(r => setTimeout(r, 40)); return rows; }};
}
const play = async (w, b, room, name) => (await inRound(w, b, room, name)).finish();
const board = async (w, b) => (await b.get("/leaderboard?mode=original&players=solo&by=time")).json();

test("the privacy and terms pages are there, and say the game is for adults and what is kept", async () => {
  const w = await world(), b = await w.open();
  const privacy = await b.get("/privacy"), terms = await b.get("/terms");
  assert.deepEqual([privacy.status, terms.status], [200, 200]); assert.match(privacy.headers["content-type"], /text\/html/);
  assert.match(terms.body, /18/); assert.match(privacy.body, /Discord/); assert.match(privacy.body, /delete/i);
  assert.match(privacy.body, /DRAFT/, "a stub for the owner to finish, and it says so");
  await w.close();
});
test("the 18+ confirmation: stored for your account when you give it, and only from the game's own page", async () => {
  const w = await world(), b = await w.open();
  assert.equal((await b.me()).adult, false);
  assert.equal((await b.post("/account/adult", null, {origin: "http://evil.example"})).status, 403);
  assert.equal((await b.me()).adult, false);
  assert.equal((await b.post("/account/adult")).status, 204);
  const me = await b.me(); assert.deepEqual([me.account, me.adult, me.linked], [true, true, false], "it is kept on your (still anonymous) account");
  const id = await w.store.peekSession(createSessions({secret: SECRET}).read(b.cookie()));
  assert.ok(Date.now() - (await w.store.getAccount(id)).adultConfirmedAt < 5000, "with the time it was given");
  assert.equal((await browser(w).post("/account/adult")).status, 401, "no session, nothing to confirm for");
  assert.equal((await b.req("GET", "/account/adult")).status, 405);
  await w.close();
});
test("Discord sign-in asks for the 18+ confirmation first: without it you are sent back, and Discord is never reached", async () => {
  const w = await world(), b = await w.open();
  const r = await b.get("/auth/discord");
  assert.deepEqual([r.status, r.headers.location], [302, "/?signin=adult"]);
  assert.deepEqual(w.fake.log, []);
  await b.post("/account/adult");
  const hops = await b.walk("/auth/discord");
  assert.equal(hops.at(-1).status, 200); assert.deepEqual([(await b.me()).linked, (await b.me()).adult], [true, true]);
  await w.close();
});
test("delete my account: the account, the sign-in and the flag are gone, the run stays without you, and you are anonymous again", async () => {
  const w = await world(), b = await w.open(), other = await w.open();
  await b.post("/account/adult"); await b.walk("/auth/discord"); await play(w, b, "P1", "Ann"); await play(w, other, "P2", "Bob");
  assert.deepEqual((await b.me()).flags, ["original_complete"]);
  assert.deepEqual((await board(w, b)).rows.map(r => r.name).sort(), ["Ann", "Bob"]);
  const before = b.jar.get(COOKIE), id = await w.store.peekSession(createSessions({secret: SECRET}).read(b.cookie()));
  assert.equal((await b.post("/account/delete", {confirm: "delete"}, {origin: "http://evil.example"})).status, 403, "another site's page cannot delete you");
  assert.equal((await b.post("/account/delete")).status, 400, "and it must be said in so many words");
  assert.equal((await b.post("/account/delete", {confirm: "yes"})).status, 400);
  assert.equal((await b.me()).linked, true, "nothing happened yet");
  assert.equal((await b.post("/account/delete", {confirm: "delete"})).status, 204);
  assert.notEqual(b.jar.get(COOKIE), before, "a new cookie");
  assert.deepEqual(await b.me(), {account: false, linked: false, adult: false, name: null, flags: [], discord: true});
  assert.equal(await w.store.getAccount(id), null); assert.equal(await w.store.identityOf(id, "discord"), null);
  assert.deepEqual((await board(w, other)).rows.map(r => r.name), ["Bob"], "off the board");
  await b.post("/account/adult"); await b.walk("/auth/discord");
  assert.deepEqual([(await b.me()).linked, (await b.me()).flags], [true, []], "the same Discord user signing in again starts from nothing");
  assert.equal((await browser(w).post("/account/delete", {confirm: "delete"})).status, 401, "no session, nothing to delete");
  const all = w.lines.join("\n"); assert.ok(/"event":"account_deleted"/.test(all) && !all.includes(id) && !all.includes(w.fake.user.id), "the log says an account was deleted, not whose");
  await w.close();
});
test("deleting your account while you are in a round: the round goes on, your result is shown, and its record is tied to nobody", async () => {
  const w = await world(), b = await w.open(), saved = [], save = w.store.saveRun.bind(w.store);
  w.store.saveRun = async r => { const id = await save(r); saved.push(id); return id; };
  const round = await inRound(w, b, "P3", "Ann");
  assert.equal((await b.post("/account/delete", {confirm: "delete"})).status, 204);
  const rows = await round.finish();
  assert.deepEqual(rows.map(r => r.name), ["Ann"], "the players of the round still see the name typed for it");
  assert.equal(saved.length, 1); assert.deepEqual((await w.store.getRun(saved[0])).players.map(p => p.accountId), [null], "the record has no account for you");
  assert.deepEqual((await board(w, b)).rows, []);
  assert.ok(!w.lines.some(l => l.includes("store_error")), w.lines.filter(l => l.includes("store_error")).join(" "));
  await w.close();
});
if (process.env.TEST_DATABASE_URL) test("the same on PostgreSQL: delete my account leaves no row that names you", async () => {
  const {default: pg} = await import("pg"), {createPgStore, migrate} = await import("./store/index.js");
  const pool = new pg.Pool({connectionString: process.env.TEST_DATABASE_URL}); await pool.query("drop schema public cascade; create schema public"); await migrate(pool);
  const store = createPgStore(pool), w = await world({store}), b = await w.open();
  await b.post("/account/adult"); await b.walk("/auth/discord"); await play(w, b, "P9", "Ann");
  assert.equal((await b.post("/account/delete", {confirm: "delete"})).status, 204);
  const n = async t => (await pool.query(`select count(*)::int as n from ${t}`)).rows[0].n;
  assert.deepEqual([await n("accounts"), await n("identities"), await n("sessions"), await n("flags")], [0, 0, 0, 0]);
  assert.deepEqual((await pool.query("select account_id, name from run_players")).rows, [{account_id: null, name: "Deleted player"}]);
  await w.close(); await store.close();
});
