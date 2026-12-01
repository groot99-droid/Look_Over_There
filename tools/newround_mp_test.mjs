// The store's doors in a room (the owner, 2026-11-28: "solo and party rooms"; the host picks and everyone goes). Two players of an Original room, both past the Original,
// in the parking lot: Bob's screen waits for Ann, the host; Ann picks Going back in, and both land in a fresh Going back in room under the same code, its round started
// in the first chamber. The server is in this process, so the checks wait on the server's own view.
// Usage: node tools/newround_mp_test.mjs      (needs Playwright + Chromium and internet for three.js from unpkg)
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {REGISTRY} from "../shared/registry.js";
const {chromium} = createRequire(import.meta.url)("playwright");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; return !!ok; };
const CODE = "NEWRND", srv = await createServer({port: 0, countdownMs: 400});
const serverUntil = async (name, fn, why = () => "", ms = 120000) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return check(name, true); await sleep(50); } return check(name, false, why()); };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const errors = [];
async function open(name, char) {
  const ctx = await browser.newContext({viewport: {width: 320, height: 200}});
  await ctx.addInitScript(() => { try { localStorage.setItem("original_complete", "1"); } catch (e) {} });          // both have finished the Original once: the lot is open to them
  const page = await ctx.newPage(); page.on("pageerror", e => { errors.push(`${name}: ${e.message}`); console.log(`[${name} pageerror]`, e.message); });
  await page.goto(`http://localhost:${srv.port}/?room=${CODE}&name=${name}&char=${char}&auto=1&ready=1`);
  return page;
}
const inGame = p => p.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
const settled = (page, id) => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000}).then(() => true, () => false);
const screen = page => page.evaluate(() => ({open: window.__game.OW.open, orig: document.getElementById("o-original").disabled, back: document.getElementById("o-back").disabled, note: document.getElementById("o-note").textContent}));
try {
  const a = await open("Ann", 0); await inGame(a);
  const b = await open("Bob", 3); await inGame(b);
  await serverUntil("both are in the Original's room, playing", () => srv.rooms.get(CODE)?.players.size === 2 && srv.rooms.get(CODE).phase === "playing");
  const [idA, hostA, hostB] = await Promise.all([a.evaluate(() => window.__game.net.id), a.evaluate(() => window.__game.net.hostId), b.evaluate(() => window.__game.net.hostId)]);
  check("Ann came in first: both pages know she is the host", hostA === idA && hostB === idA, `${idA} ${hostA} ${hostB}`);
  for (const p of [a, b]) { await p.evaluate(() => { const g = window.__game; g.net.sendFlags(); g.loadScene("parking_lot", null); }); await settled(p, "parking_lot"); }
  await serverUntil("the server has both in the parking lot", () => [...srv.rooms.get(CODE).players.values()].every(p => p.scene === "parking_lot"));
  for (const p of [a, b]) await p.evaluate(() => window.__game.openOptions());
  const sb = await screen(b);
  check("Bob's store-doors screen waits for Ann: he cannot choose", sb.open && sb.orig && sb.back && /Waiting for Ann/.test(sb.note), JSON.stringify(sb));
  const sa = await screen(a);
  check("Ann's screen lets her choose for the whole room", sa.open && !sa.orig && !sa.back && /whole room/.test(sa.note), JSON.stringify(sa));
  // Bob's page asks anyway: the server refuses, and the room stays
  await b.evaluate(() => window.__game.net.send({t: "newround", mode: "going_back_in"})); await sleep(500);
  check("a page that is not the host's is refused by the server", srv.rooms.get(CODE) && !srv.rooms.get(CODE).closed);
  // Ann picks Going back in: both go
  const nav = Promise.all([a, b].map(p => p.waitForURL(u => /mode=going_back_in/.test(u.search), {timeout: 30000}).then(() => true, () => false)));
  await a.click("#o-back", {force: true});
  check("both pages head for the new round", (await nav).every(Boolean));
  const key = `going_back_in:${CODE}`, start = REGISTRY.modes.going_back_in.startChamber;
  await serverUntil("a fresh Going back in room under the same code has both, and its round has started", () => srv.rooms.get(key)?.players.size === 2 && srv.rooms.get(key).phase === "playing", () => JSON.stringify({rooms: [...srv.rooms.keys()]}));
  check("the Original's room is gone", !srv.rooms.has(CODE));
  for (const [p, n] of [[a, "Ann"], [b, "Bob"]]) { await inGame(p); check(`${n} is in the first chamber, ${start}`, await settled(p, start)); }
  check("both pages are in the Going back in room", (await Promise.all([a, b].map(p => p.evaluate(() => window.__game.net.mode)))).every(m => m === "going_back_in"));
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
