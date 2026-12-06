// Discord sign-in in the page (session 5, step 3), against the fake Discord the server tests use (never the real one): the lobby offers it, a click goes to
// "Discord" and comes back signed in (after the 18+ box), a second browser that signs in as the same user gets the Original's flag the first one earned, Sign out works, and so does Delete my account.
// Usage: node tools/signin_test.mjs     (needs Playwright + Chromium; run from the repo root)
import {createRequire} from "node:module";
import http from "node:http";
import {createServer} from "../server/server.js";
import {createFakeDiscord} from "../server/auth/testing/fake_discord.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0; const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const port = await new Promise(r => { const s = http.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const fake = await createFakeDiscord();
const srv = await createServer({port, countdownMs: 300, sessionSecret: "test-secret-not-a-real-one-0123456789abcdef", log: () => {},
  discord: {clientId: fake.clientId, clientSecret: fake.clientSecret, endpoints: fake.endpoints, redirectUri: `http://localhost:${port}/auth/discord/callback`}});
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]}), errors = [], base = `http://localhost:${port}`;
const open = async name => { const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(`${name}: ${e.message}`)); await page.goto(base + "/"); await page.waitForSelector("#lobby", {state: "visible", timeout: 120000}); return page; };
// the lobby's account line; with `want`, once it says that (the line shows "Continue with Discord" until the page has asked the server who you are, so a check of a
// signed-in state waits for it, not just for any text)
const account = (page, want) => page.waitForFunction(w => { const t = document.getElementById("l-account").textContent; return w ? new RegExp(w).test(t) : t.length > 0; }, want ? want.source : null, {timeout: 20000}).then(() => page.evaluate(() => document.getElementById("l-account").textContent), () => page.evaluate(() => document.getElementById("l-account").textContent));
const held = page => page.evaluate(() => localStorage.getItem("original_complete"));
try {
  const a = await open("first");
  check("the lobby offers Discord", /Continue with Discord/.test(await account(a)));
  check("the first browser holds no flag yet", await held(a) === null);
  // the first browser plays the Original to its end in a room of one, with the server watching (a solo game is not seen by the server): through the page's own socket
  const done = await a.evaluate(() => new Promise(resolve => { const ws = new WebSocket(`ws://${location.host}/ws`); ws.onopen = () => ws.send(JSON.stringify({t: "join", room: "SIGN1", name: "Ann"}));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === "welcome") ws.send(JSON.stringify({t: "ready", ready: true})); if (m.t === "start") { ws.send(JSON.stringify({t: "s", scene: "L4"})); ws.send(JSON.stringify({t: "power"})); } if (m.t === "power") ws.send(JSON.stringify({t: "exit"})); if (m.t === "results") { ws.close(); resolve(m.rows.length); } }; }));
  check("the server saw the first browser finish the Original", done === 1);
  await a.click("#l-signin");
  check("Discord is not reached before the 18+ box is ticked, and the lobby says why", /18 or older first/.test(await a.evaluate(() => document.getElementById("l-err").textContent)) && fake.log.length === 0 && a.url() === base + "/", fake.log.join());
  await a.check("#l-adult"); await a.click("#l-signin"); await a.waitForURL(base + "/", {timeout: 60000}); await a.waitForSelector("#lobby", {state: "visible", timeout: 120000});
  { const t = await account(a, /Signed in as Ann/); check("after the click the first browser is signed in under its Discord name", /Signed in as Ann/.test(t), t); }
  check("and holds the flag the server stored", await held(a) === "1");
  const b = await open("second");
  check("a second browser starts with nothing", /Continue with Discord/.test(await account(b)) && await held(b) === null);
  await b.check("#l-adult"); await b.click("#l-signin"); await b.waitForURL(base + "/", {timeout: 60000}); await b.waitForSelector("#lobby", {state: "visible", timeout: 120000});
  { const t = await account(b, /Signed in as Ann/); await b.waitForFunction(() => localStorage.getItem("original_complete") === "1", null, {timeout: 20000}).catch(() => {});
    check("signed in as the same Discord user, it has the Original's flag", /Signed in as Ann/.test(t) && await held(b) === "1", `${t} / ${await held(b)}`); }
  await b.click("#l-signout"); await b.waitForSelector("#l-signin", {timeout: 60000});
  check("Sign out: the lobby offers Discord again", /Continue with Discord/.test(await account(b)));
  fake.deny = true; await b.check("#l-adult"); await b.click("#l-signin"); await b.waitForURL(base + "/?signin=failed", {timeout: 60000}); await b.waitForSelector("#lobby", {state: "visible", timeout: 120000}); await account(b);
  check("saying no at Discord comes back with a plain message and not signed in", /did not work/.test(await b.evaluate(() => document.getElementById("l-err").textContent)) && /Continue with Discord/.test(await account(b)));
  // delete my account, from the first browser: the lobby is back to the start, and signing in again as the same Discord user holds nothing
  check("the 18+ box stays ticked for an account that confirmed", await b.evaluate(() => document.getElementById("l-adult").checked));
  a.once("dialog", d => d.accept()); await a.click("#l-delete"); await a.waitForSelector("#l-signin", {timeout: 60000});
  check("Delete my account: not signed in any more, and the 18+ box is clear again", /Continue with Discord/.test(await account(a)) && await a.evaluate(() => !document.getElementById("l-adult").checked && !document.getElementById("l-delete")));
  const me = await a.evaluate(async () => (await fetch("/me")).json());
  check("the server holds no account for this browser now", me.account === false && me.flags.length === 0, JSON.stringify(me));
  fake.deny = false; await a.check("#l-adult"); await a.click("#l-signin"); await a.waitForURL(base + "/", {timeout: 60000}); await a.waitForSelector("#lobby", {state: "visible", timeout: 120000}); await account(a);
  check("signing in again as the same Discord user starts from nothing on the server", (await a.evaluate(async () => (await fetch("/me")).json())).flags.length === 0);
  await a.click("#l-privacy"); await a.waitForURL(base + "/privacy", {timeout: 30000});
  check("the Privacy link opens the privacy page", /DRAFT/.test(await a.textContent("body")) && /Delete your data/.test(await a.textContent("body")));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { console.log("ERROR", e.message); failed++; }
await browser.close(); await srv.close(); await fake.close(); console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
