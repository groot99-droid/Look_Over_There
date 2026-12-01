// Your own apartment (the owner, 2026-11-28: "each player gets their own room number"). Two players of a room on the hotel's floor 3: each has their own room number,
// their own door opens and the other's says it is locked; inside, neither sees the other; out of the apartment, each comes back at their own door; Go to a friend in their
// apartment is refused. The server is in this process, so the checks wait on the server's own view of a player.
// Usage: node tools/apartment_mp_test.mjs      (needs Playwright + Chromium and internet for three.js from unpkg)
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {APARTMENT_UNITS} from "../shared/farway.scenes.js";
import {APARTMENT} from "../shared/city.js";
const {chromium} = createRequire(import.meta.url)("playwright");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; return !!ok; };
const CODE = "APTS", srv = await createServer({port: 0, countdownMs: 400});
const room = () => srv.rooms.get(CODE), playerOf = id => room()?.players.get(id);
const serverUntil = async (name, fn, why = () => "", ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return check(name, true); await sleep(50); } return check(name, false, why()); };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const errors = [];
async function open(name, char) {
  const ctx = await browser.newContext({viewport: {width: 320, height: 200}});
  await ctx.addInitScript(() => { try { localStorage.setItem("original_complete", "1"); } catch (e) {} });          // both have finished the Original: the City and the hotel are open to them
  const page = await ctx.newPage(); page.on("pageerror", e => { errors.push(`${name}: ${e.message}`); console.log(`[${name} pageerror]`, e.message); });
  await page.goto(`http://localhost:${srv.port}/?room=${CODE}&name=${name}&char=${char}&auto=1&ready=1`);
  return page;
}
const inGame = p => p.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
const settled = (page, id) => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000});
const at = (page, p) => page.evaluate(p => { const g = window.__game; g.teleport(p); g.P.v.set(0, 0, 0); }, p);
const prompt = page => page.evaluate(() => window.__game.sceneLinkPrompt());
const where = page => page.evaluate(() => { const g = window.__game; return {id: g.S.id, p: g.P.p.toArray().map(v => +v.toFixed(2)), yaw: +g.P.yaw.toFixed(3)}; });
try {
  const a = await open("Ann", 0), b = await open("Bob", 3);
  await Promise.all([inGame(a), inGame(b)]);
  await serverUntil("both are in the room", () => room() && room().players.size === 2);
  const [ua, ub] = await Promise.all([a, b].map(p => p.evaluate(() => window.__game.net.unit)));
  check("each has their own room number on floor 3", ua !== ub && APARTMENT_UNITS[ua] && APARTMENT_UNITS[ub], `${ua}, ${ub}`);
  const [idA, idB] = await Promise.all([a, b].map(p => p.evaluate(() => window.__game.net.id)));
  for (const p of [a, b]) { await p.evaluate(() => { window.__game.net.sendFlags(); window.__game.loadScene("floor_3", null); }); await settled(p, "floor_3"); }
  await serverUntil("the server has both on floor 3", () => playerOf(idA)?.scene === "floor_3" && playerOf(idB)?.scene === "floor_3", () => `${playerOf(idA)?.scene}, ${playerOf(idB)?.scene}`);
  // Ann at Bob's door, then at her own
  await at(a, APARTMENT_UNITS[ub].at); check(`Ann at room ${ub}: it is locked to her`, new RegExp(`Room ${ub} is locked`).test(await prompt(a)), await prompt(a));
  await a.evaluate(() => window.__game.doAction()); await sleep(800); check("and pressing F there leaves her in the corridor", (await where(a)).id === "floor_3");
  for (const [p, u, n] of [[a, ua, "Ann"], [b, ub, "Bob"]]) {
    await at(p, APARTMENT_UNITS[u].at); check(`${n} at room ${u}, their own: it opens`, /Press F/.test(await prompt(p)), await prompt(p));
    await p.evaluate(() => window.__game.doAction()); check(`${n} is in the apartment`, await settled(p, "apartment").then(() => true, () => false));
  }
  await serverUntil("the server has both in the apartment", () => playerOf(idA)?.scene === "apartment" && playerOf(idB)?.scene === "apartment");
  await sleep(1500);
  const seen = await Promise.all([[a, idB], [b, idA]].map(([p, id]) => p.evaluate(id => { const q = window.__game.net.peers.get(id); return q ? {scene: q.scene, visible: q.obj.visible} : null; }, id)));
  check("both know the other is in an apartment, and neither is drawn in the other's", seen.every(s => s && s.scene === "apartment" && !s.visible), JSON.stringify(seen));
  // Go to a friend in their apartment: refused
  await b.evaluate(() => { window.__game.loadScene("floor_3", null); }); await settled(b, "floor_3");
  await serverUntil("Bob is back in the corridor", () => playerOf(idB)?.scene === "floor_3");
  await b.evaluate(id => window.__game.goToFriend(id), idA); await sleep(1500);
  check("Bob's Go to Ann in her apartment is refused: he stays in the corridor", (await where(b)).id === "floor_3");
  // each leaves by the apartment's front door and comes out at their own door (Bob's is not 301, the solo default)
  await at(b, APARTMENT_UNITS[ub].at); await b.evaluate(() => window.__game.doAction()); await settled(b, "apartment");
  for (const [p, u, n] of [[a, ua, "Ann"], [b, ub, "Bob"]]) {
    await at(p, [APARTMENT.door.at[0], 0, APARTMENT.door.at[1]]); await p.evaluate(() => window.__game.doAction()); await settled(p, "floor_3");
    const w = await where(p), d = APARTMENT_UNITS[u], face = Math.atan2(-d.face[0], -d.face[1]);
    check(`${n} comes out at their own door (${u}), facing the corridor`, Math.hypot(w.p[0] - d.arrive[0], w.p[2] - d.arrive[2]) < 0.6 && Math.abs(Math.atan2(Math.sin(w.yaw - face), Math.cos(w.yaw - face))) < 0.05, JSON.stringify(w));
  }
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
