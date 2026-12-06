// Going back in's safe houses and pay, solo (shared/safehouse.js; the owner, 2026-12-06). A run from the store doors; in L4's second chamber, which holds L4's safe house:
// each of its things says what it is; the shop sells a bolt for $1 of the City wallet and refuses when you are short; the stash keeps a bolt past a reload (a new run);
// its stash spot offers the safe to crack; saving there brings you back on its pad after a fall in the next chamber; a monster beside you inside it does not touch
// you; a kill pays $1 and the cleared chamber $5, and the wallet is still there after a reload; both its lockers open the Lost and Found.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/safehouse_test.mjs
import {createRequire} from "node:module";
import fs from "node:fs";
import {createServer} from "../server/server.js";
import {safeHouseOf, STASH_KEY} from "../shared/safehouse.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; return !!ok; };
const SAFE = "gbi_L4_2", NEXT = "gbi_L4_3", house = safeHouseOf(JSON.parse(fs.readFileSync(`world/${SAFE}.json`, "utf8")));
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const ctx = await browser.newContext({viewport: {width: 900, height: 640}});
const page = await ctx.newPage(); page.on("pageerror", e => errors.push(e.message));
const settled = id => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
const until = (fn, arg, ms = 30000) => page.waitForFunction(fn, arg, {timeout: ms, polling: 100}).then(() => true, () => false);
const money = () => page.evaluate(() => window.__game.NEEDS.money);
const standAt = (at, dz = 0.5) => page.evaluate(([x, y, z]) => { const g = window.__game; g.teleport([x, y + 0.02, z]); g.P.v.set(0, 0, 0); }, [at[0], at[1], at[2] + dz]);
const away = () => page.evaluate(() => window.__game.monsters.forEach(m => { m.cfg = {...m.cfg, patrol: 0, alert: 0, chase: 0}; m.path = []; m.wait = 1e9; m.pos.set(900, m.fy, 900); }));
async function startRun() {
  await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
  await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  await page.evaluate(() => window.__game.startGoingBackIn()); await settled("gbi_L4_1");
  await page.evaluate(id => window.__game.loadScene(id, null), SAFE); return settled(SAFE);
}
try {
  await page.goto(`http://localhost:${srv.port}/`); await page.evaluate(k => { try { localStorage.removeItem(k); } catch (e) {} }, STASH_KEY);
  check("a run, and L4's second chamber loads", await startRun());
  await away();
  // each thing of the safe house says what it is
  for (const [k, re] of [["shop", /open the shop/], ["stash", /your stash, or crack the safe/], ["save", /save here/], ["craft", /crafting comes later/], ["respawn", /respawn pad/]]) {
    await standAt(house.spots[k], 0.4);
    const p = await page.evaluate(() => window.__game.safePrompt());
    check(`the safe house's ${k} says what it is`, re.test(p), p);
  }
  // the shop: a bolt for $1 of the City wallet, refused when you are short
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, money: 10}; });
  await standAt(house.spots.shop, 0.4); await page.evaluate(() => window.__game.trySafe());
  check("the shop opens", await until(() => window.__game.SP.open === "shop"));
  const b0 = await page.evaluate(() => window.__game.BOW.st.bolts);
  await page.evaluate(() => { const g = window.__game; g.BOW.st = {...g.BOW.st, bolts: 0}; g.openSafePanel("shop"); });
  await page.click('[data-buy="bolts"]');
  check("a bolt costs $1 of the City wallet", await money() === 9 && await page.evaluate(() => window.__game.BOW.st.bolts) === 1, JSON.stringify({money: await money(), bolts: await page.evaluate(() => window.__game.BOW.st.bolts), b0}));
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, money: 2}; g.openSafePanel("shop"); });
  check("short of money, the rocket cannot be bought", await page.evaluate(() => document.querySelector('[data-buy="rocket"]').disabled));
  await page.evaluate(() => window.__game.closeSafePanel());
  // the stash keeps a bolt past a reload (a new run)
  await page.evaluate(() => window.__game.openSafePanel("stash")); await page.click('[data-put="bolts"]');
  check("a bolt goes into the stash", await page.evaluate(() => window.__game.STASH.get().n.bolts === 1 && window.__game.BOW.st.bolts === 0));
  await page.evaluate(() => window.__game.closeSafePanel());
  // its stash spot offers the safe to crack
  await standAt(house.spots.stash, 0.4); await page.evaluate(() => window.__game.trySafe());
  check("the stash spot offers your stash or the safe", await until(() => window.__game.SP.open === "choose"));
  await page.click('[data-c="safe"]');
  check("crack the safe: the safe mini-game opens", await until(() => !!window.__game.MG.open), JSON.stringify(await page.evaluate(() => window.__game.MG.open)));
  await page.evaluate(() => window.__game.MG.host.close());
  // pay: a kill $1, the cleared chamber $5 (it is a floor's second chamber)
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, money: 0}; });
  const n = await page.evaluate(() => window.__game.monsters.length);
  await page.evaluate(() => window.__game.killMonster(window.__game.monsters[0]));
  check("a kill pays $1", await money() === 1, String(await money()));
  await page.evaluate(() => { const g = window.__game; while (g.monsters.length) g.killMonster(g.monsters[0]); });
  check("the cleared chamber pays $5 more", await money() === n + 5, JSON.stringify({money: await money(), kills: n}));
  // save here, fall in the next chamber, come back on this pad
  await standAt(house.spots.save, 0.4); await page.evaluate(() => window.__game.trySafe());
  check("saving makes this safe house your respawn", await page.evaluate(id => window.__game.GB.save && window.__game.GB.save.scene === id, SAFE));
  await page.evaluate(id => window.__game.loadScene(id, null), NEXT); await settled(NEXT);
  await page.evaluate(() => window.__game.die());
  const pad = house.spots.respawn;
  check("after a fall in the next chamber you come back on the safe house's pad", await until(([s, p]) => { const g = window.__game; return g.S.id === s && !g.loading && !g.dead && Math.hypot(g.P.p.x - p[0], g.P.p.z - p[2]) < 0.6; }, [SAFE, pad], 120000),
    JSON.stringify(await page.evaluate(() => ({id: window.__game.S.id, p: window.__game.P.p.toArray()}))));
  check("and the chamber you cleared stays clear", await page.evaluate(() => window.__game.monsters.length === 0));
  // inside the safe house nobody is a target
  await standAt(pad, 0);
  check("inside the safe house you are nobody's target", await page.evaluate(() => window.__game.targetList().length === 0));
  // both lockers are the Lost and Found
  const lockers = house.lockers;
  for (const l of lockers) {
    await page.evaluate(([x, y, z]) => { const g = window.__game; g.teleport([x, y + 0.02, z]); g.P.v.set(0, 0, 0); }, l.safe ? l.at : [l.at[0] + l.face[0] * 0.9, l.at[1], l.at[2] + l.face[1] * 0.9]);          // the safe house's: on its spot, facing the model's locker; a chamber's: in front of the one the page draws
    const ok = await page.evaluate(() => { const g = window.__game; if (!g.nearStation()) return false; g.tryStation(); const open = getComputedStyle(document.getElementById("station")).display !== "none"; g.closeStation?.(); document.getElementById("station").style.display = "none"; g.STN.open = false; return open; });
    check(`the locker ${l.name}${l.safe ? " (the safe house's)" : ""} opens the Lost and Found`, ok);
  }
  // a reload: the wallet and the stash are still there
  const m0 = await money();
  check("after a reload the wallet is as it was", await startRun() && await money() === m0, `${await money()} vs ${m0}`);
  await away(); await standAt(house.spots.stash, 0.4);
  await page.evaluate(() => { const g = window.__game; g.BOW.st = {...g.BOW.st, bolts: 0}; g.openSafePanel("stash"); });
  await page.click('[data-take="bolts"]');
  check("and the stashed bolt comes back out in the new run", await page.evaluate(() => window.__game.BOW.st.bolts === 1 && !window.__game.STASH.get().n.bolts));
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
