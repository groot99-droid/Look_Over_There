// Discord sign-in (docs/BACKEND.md, build step 3), against a fake Discord (auth/testing/fake_discord.js), never the real one. A "browser" here is a cookie jar
// that follows redirects by hand, so each test can look at every step.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {WebSocket} from "ws";
import {createServer} from "./server.js";
import {createMemoryStore} from "./store/index.js";
import {COOKIE} from "./auth/session.js";
import {OAUTH_COOKIE} from "./auth/discord.js";
import {createFakeDiscord} from "./auth/testing/fake_discord.js";
const SECRET = "test-secret-not-a-real-one-0123456789abcdef";          // made-up values: tests never hold a real secret

function browser() {
  const jar = new Map(), b = {jar, cookie: () => [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
    get: (url, headers = {}) => b.req("GET", url, headers), post: (url, headers = {}) => b.req("POST", url, headers),
    req: (method, url, headers) => new Promise((resolve, reject) => { const u = new URL(url);
      http.request({method, hostname: u.hostname, port: u.port, path: u.pathname + u.search, headers: {...(u.port === String(b.port) && jar.size ? {cookie: b.cookie()} : {}), ...headers}}, res => {
        let body = ""; res.on("data", d => body += d); res.on("end", () => {
          if (u.port === String(b.port)) for (const c of res.headers["set-cookie"] || []) { const [kv, ...attrs] = c.split("; "), i = kv.indexOf("="); if (attrs.includes("Max-Age=0")) jar.delete(kv.slice(0, i)); else jar.set(kv.slice(0, i), kv.slice(i + 1)); }
          resolve({status: res.statusCode, headers: res.headers, body, json: () => JSON.parse(body)}); }); }).on("error", reject).end(); }),
    // follow redirects from a first address; returns every hop
    async walk(url) { const hops = []; for (let i = 0; i < 6; i++) { const r = await b.get(url); hops.push({url, ...r}); if (r.status !== 302) break; url = new URL(r.headers.location, url).toString(); } return hops; }};
  return b;
}
async function setup(opts = {}) {
  const fake = await createFakeDiscord(), store = opts.store || createMemoryStore(), lines = [];
  const srv = await createServer({countdownMs: 50, store, sessionSecret: SECRET, log: l => lines.push(l), ...opts.server,
    discord: opts.noDiscord ? null : {clientId: fake.clientId, clientSecret: fake.clientSecret, endpoints: fake.endpoints, redirectUri: "http://localhost:PORT/auth/discord/callback", ...opts.discord}});
  return {fake, store, srv, lines, base: `http://localhost:${srv.port}`, close: async () => { await srv.close(); await fake.close(); }};
}
// the redirect address has to hold the server's port, which is only known once it listens: make the server on a port picked first
async function world(opts = {}) {
  const port = await new Promise(r => { const s = http.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  return setup({...opts, server: {port, ...opts.server}, discord: {redirectUri: `http://localhost:${port}/auth/discord/callback`, ...opts.discord}});
}
const open = (w) => { const b = browser(); b.port = w.srv.port; return b; };
const me = async (w, b) => (await b.get(`${w.base}/me`)).json();
// sign in as the page does it: the 18+ confirmation first (step 5: the server asks for it before Discord), then to Discord and back
const signIn = async (w, b) => { await b.post(`${w.base}/account/adult`, {origin: w.base}); return b.walk(`${w.base}/auth/discord`); };
// play the Original to its end in a room of one, as this browser
async function finishOriginal(w, b, room) {
  const ws = new WebSocket(`ws://localhost:${w.srv.port}/ws`, {headers: {cookie: b.cookie()}}), inbox = [];
  ws.on("message", d => inbox.push(JSON.parse(d))); await new Promise(r => ws.on("open", r));
  const next = async t => { for (let i = 0; i < 200; i++) { const k = inbox.findIndex(m => m.t === t); if (k >= 0) return inbox.splice(k, 1)[0]; await new Promise(r => setTimeout(r, 10)); } throw new Error("timed out waiting for " + t); };
  ws.send(JSON.stringify({t: "join", room, name: "Ann"})); const welcome = await next("welcome");
  ws.send(JSON.stringify({t: "ready", ready: true})); await next("start");
  ws.send(JSON.stringify({t: "s", scene: "L4"})); ws.send(JSON.stringify({t: "power"})); await next("power");
  ws.send(JSON.stringify({t: "exit"})); await next("results"); ws.close(); return welcome;
}

test("before signing in: /me says who you are not, and that Discord is offered; with no Discord configured the routes are not there", async () => {
  const w = await world(), b = open(w);
  assert.deepEqual(await me(w, b), {account: false, linked: false, adult: false, name: null, flags: [], discord: true});
  await b.get(w.base + "/");
  assert.deepEqual(await me(w, b), {account: false, linked: false, adult: false, name: null, flags: [], discord: true}, "a visit makes no account");
  await w.close();
  const off = await world({noDiscord: true}), c = open(off);
  assert.equal((await me(off, c)).discord, false);
  assert.equal((await c.get(off.base + "/auth/discord")).status, 404); assert.equal((await c.get(off.base + "/auth/discord/callback?code=x")).status, 404);
  await off.close();
});
test("signing in: to Discord and back, and you are linked under your Discord name with what you had", async () => {
  const w = await world(), b = open(w);
  await b.get(w.base + "/"); await finishOriginal(w, b, "D1");          // played first, anonymous
  const hops = await signIn(w, b);
  assert.deepEqual(hops.map(h => h.status), [302, 302, 302, 200]);
  const to = new URL(hops[0].headers.location);
  assert.equal(to.origin + to.pathname, w.fake.endpoints.authorizeUrl);
  assert.deepEqual([to.searchParams.get("response_type"), to.searchParams.get("scope"), to.searchParams.get("code_challenge_method")], ["code", "identify", "S256"], "identify only: no email is asked for");
  assert.ok(to.searchParams.get("state").length >= 32 && to.searchParams.get("code_challenge").length === 43);
  assert.equal(new URL(hops[2].headers.location, w.base).pathname, "/", "back to the game");
  assert.ok(!b.jar.has(OAUTH_COOKIE), "the sign-in cookie is gone");
  assert.deepEqual(await me(w, b), {account: true, linked: true, adult: true, name: "Ann", flags: ["original_complete"], discord: true});
  assert.deepEqual(w.fake.log, ["GET /oauth2/authorize", "POST /api/oauth2/token", "GET /api/v10/users/@me", "POST /api/oauth2/token/revoke"]);
  await new Promise(r => setTimeout(r, 50)); assert.equal(w.fake.liveTokens(), 0, "the token was revoked, not kept");
  assert.ok(w.lines.some(l => /"event":"signin".*"created":true/.test(l)));
  await w.close();
});
test("the same Discord user on another browser gets the same account: the flag earned on the first is there, and the second's own is merged in", async () => {
  const w = await world(), first = open(w), second = open(w);
  await first.get(w.base + "/"); await finishOriginal(w, first, "D2"); await signIn(w, first);
  await second.get(w.base + "/");
  assert.deepEqual((await me(w, second)).flags, []);
  await signIn(w, second);
  assert.deepEqual(await me(w, second), {account: true, linked: true, adult: true, name: "Ann", flags: ["original_complete"], discord: true});
  const welcome = await finishOriginal(w, second, "D3");
  assert.deepEqual(welcome.flags, ["original_complete"], "and a join on the second browser holds it");
  assert.ok(w.lines.some(l => /"event":"signin".*"merged":true/.test(l)));
  await w.close();
});
test("another Discord user is another account", async () => {
  const w = await world(), a = open(w), b = open(w);
  await a.get(w.base + "/"); await finishOriginal(w, a, "D4"); await signIn(w, a);
  w.fake.user = {id: "100000000000000002", username: "bob", global_name: null, avatar: null};
  await b.get(w.base + "/"); await signIn(w, b);
  assert.deepEqual(await me(w, b), {account: true, linked: true, adult: true, name: "bob", flags: [], discord: true}, "the username when there is no display name");
  await w.close();
});
test("signing out: anonymous again with a new cookie, and the account is still there to sign back in to", async () => {
  const w = await world(), b = open(w);
  await b.get(w.base + "/"); await finishOriginal(w, b, "D5"); await signIn(w, b);
  const before = b.jar.get(COOKIE);
  assert.equal((await b.post(w.base + "/auth/logout", {origin: "http://evil.example"})).status, 403, "another site's page cannot sign you out");
  assert.equal((await me(w, b)).linked, true);
  assert.equal((await b.post(w.base + "/auth/logout", {origin: w.base})).status, 204);
  assert.notEqual(b.jar.get(COOKIE), before);
  assert.deepEqual(await me(w, b), {account: false, linked: false, adult: false, name: null, flags: [], discord: true});
  await signIn(w, b);
  assert.deepEqual((await me(w, b)).flags, ["original_complete"]);
  await w.close();
});
test("the way back is refused unless this browser started it: no cookie, another browser's cookie, a changed state, a wrong issuer", async () => {
  const w = await world(), b = open(w), thief = open(w);
  await b.get(w.base + "/"); await thief.get(w.base + "/");
  await b.post(`${w.base}/account/adult`, {origin: w.base});          // (the 18+ confirmation, which the start asks for)
  const start = await b.get(w.base + "/auth/discord"), back = (await b.get(start.headers.location)).headers.location;          // the callback address Discord sends the browser to
  const failed = async (br, url) => { const r = await br.get(url); assert.equal(r.status, 302); assert.equal(r.headers.location, "/?signin=failed"); };
  await failed(thief, back);          // the link opened in another browser (a login CSRF): that browser never started it
  thief.jar.set(OAUTH_COOKIE, b.jar.get(OAUTH_COOKIE)); await failed(thief, back);          // even with the sign-in cookie copied: it is tied to the other session
  const u = new URL(back); u.searchParams.set("state", "x".repeat(32)); await failed(b, u.toString());
  assert.deepEqual(w.lines.filter(l => l.includes("signin_failed")).map(l => JSON.parse(l).why), ["no_start", "no_start", "state"]);
  assert.equal((await me(w, thief)).linked, false); assert.equal((await me(w, b)).linked, false);
  w.fake.issuer = "https://not-discord.example";
  await signIn(w, b); assert.equal((await me(w, b)).linked, false, "an answer that does not say it is from Discord is refused");
  assert.equal(JSON.parse(w.lines.filter(l => l.includes("signin_failed")).at(-1)).why, "issuer");
  assert.ok(!w.fake.log.includes("POST /api/oauth2/token") , "and no code was ever sent to the token address");
  await w.close();
});
test("a code is used once; saying no at Discord, or Discord failing, leaves you as you were; nothing secret is logged", async () => {
  const w = await world(), b = open(w);
  await b.get(w.base + "/");
  w.fake.deny = true; let hops = await signIn(w, b); assert.equal(hops.at(-2).headers.location, "/?signin=failed"); w.fake.deny = false;
  w.fake.failToken = true; hops = await signIn(w, b); assert.equal(hops.at(-2).headers.location, "/?signin=failed"); w.fake.failToken = false;
  assert.equal((await me(w, b)).linked, false);
  const start = await b.get(w.base + "/auth/discord"), back = (await b.get(start.headers.location)).headers.location, saved = b.jar.get(OAUTH_COOKIE);
  assert.equal((await b.get(back)).headers.location, "/"); b.jar.set(OAUTH_COOKIE, saved);
  assert.equal((await b.get(back)).headers.location, "/?signin=failed", "the same way back a second time: the code is spent");
  assert.deepEqual(w.lines.filter(l => l.includes("signin_failed")).map(l => JSON.parse(l).why), ["denied", "token", "token"]);
  const all = w.lines.join("\n");
  for (const secret of [w.fake.clientSecret, SECRET, b.jar.get(COOKIE), "token-", "code-", w.fake.user.id]) assert.ok(!all.includes(secret), "the log holds no secret, token, code, cookie or Discord id");
  await w.close();
});
test("the sign-in routes have a budget per address", async () => {
  const w = await world(), b = open(w);
  const codes = []; for (let i = 0; i < 25; i++) codes.push((await b.get(w.base + "/auth/discord")).status);
  assert.deepEqual([codes.slice(0, 20).every(c => c === 302), codes.slice(20).every(c => c === 429)], [true, true], codes.join(" "));
  assert.equal((await b.get(w.base + "/me")).status, 200, "the rest of the site is not held back");
  await w.close();
});
if (process.env.TEST_DATABASE_URL) test("the same on PostgreSQL: sign in on two browsers, one account, the flag on both", async () => {
  const {default: pg} = await import("pg"), {createPgStore, migrate} = await import("./store/index.js");
  const pool = new pg.Pool({connectionString: process.env.TEST_DATABASE_URL}); await pool.query("drop schema public cascade; create schema public"); await migrate(pool);
  const store = createPgStore(pool), w = await world({store}), first = open(w), second = open(w);
  await first.get(w.base + "/"); await finishOriginal(w, first, "D9"); await signIn(w, first);
  await second.get(w.base + "/"); await finishOriginal(w, second, "D10"); await signIn(w, second);
  assert.deepEqual(await me(w, second), {account: true, linked: true, adult: true, name: "Ann", flags: ["original_complete"], discord: true});
  assert.deepEqual((await pool.query("select (select count(*)::int from accounts) a, (select count(*)::int from identities) i, (select count(*)::int from flags) f")).rows[0], {a: 1, i: 1, f: 1});
  assert.deepEqual(Object.keys((await pool.query("select * from identities")).rows[0]).sort(), ["account_id", "avatar_hash", "created_at", "display_name", "id", "provider", "provider_user_id"], "no token and no email column");
  await w.close(); await store.close();
});
