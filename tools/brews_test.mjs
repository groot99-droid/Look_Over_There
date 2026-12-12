// Going back in's two brews, solo (docs/ITEMS.md 6.2 Spicy Brew and 7.5 Old Brew; the owner, 2026-12-06 and 2026-12-07). In L4's safe house the shop sells
// Old Brew for $5 and Spicy Brew for $7, five of each at most; holding Q opens the support ring, where a brew is chosen; a tap drinks it, which takes a second.
// A Spicy Brew makes you 8% faster and drains hunger; an Old Brew takes 5% off a hit; both make your walk sway; the fifth Old Brew running blacks the screen
// out, and when it ends every drink is gone; starving with a Spicy Brew running is a death, and you come back at 25 hunger; a death clears the drinks.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/brews_test.mjs
import {createRequire} from "node:module";
import fs from "node:fs";
import {createServer} from "../server/server.js";
import {safeHouseOf, STASH_KEY} from "../shared/safehouse.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; return !!ok; };
const FIRST = "gbi_L4_1", SAFE = "gbi_L4_2", house = safeHouseOf(JSON.parse(fs.readFileSync(`world/${SAFE}.json`, "utf8")));
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const ctx = await browser.newContext({viewport: {width: 900, height: 640}});
const page = await ctx.newPage(); page.on("pageerror", e => errors.push(e.message));
const settled = id => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
const away = () => page.evaluate(() => { const g = window.__game; g.P.imm = 1e6; g.monsters.forEach(m => { m.cfg = {...m.cfg, patrol: 0, alert: 0, chase: 0}; m.path = []; m.wait = 1e9; m.pos.set(900, m.fy, 900); }); });
const st = () => page.evaluate(() => { const g = window.__game, now = performance.now() / 1000, live = k => g.GB.fx.drinks.filter(d => d.until > now && d.kind === k).length;
  return {old: g.GB.kit.n.old, spicy: g.GB.kit.n.spicy, money: g.NEEDS.money, hunger: Math.round(g.NEEDS.hunger * 100) / 100, runOld: live("old"), runSpicy: live("spicy"), black: g.GB.fx.blackUntil ? Math.round(g.GB.fx.blackUntil - now) : 0, sel: g.GB.qSel}; });
const run = s => page.evaluate(s => { const g = window.__game; for (let t = 0; t < s; t += 0.05) g.sim(0.05, t); }, s);
// hold Q to open the ring, move to `kind`, let go: chosen, nothing used
const choose = kind => page.evaluate(kind => { const g = window.__game; g.qDown(); g.QR.at -= 0.4; g.qTick(); const open = g.QR.ring && document.getElementById("qring").style.display === "flex"; for (let i = 0; i < 8 && g.qRing()[g.QR.sel] !== kind; i++) g.qMove(1); g.qUp(); return {open, ring: g.qRing(), sel: g.GB.qSel}; }, kind);
const drink = async () => { await page.evaluate(() => { const g = window.__game; g.qDown(); g.qUp(); }); await run(1.1); };
try {
  await page.goto(`http://localhost:${srv.port}/`); await page.evaluate(k => { try { localStorage.removeItem(k); } catch (e) {} }, STASH_KEY);
  await page.click("#l-solo"); await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  await page.evaluate(() => window.__game.startGoingBackIn());
  check("a run starts in L4's first chamber", await settled(FIRST));
  check("you start with no brews", (await st()).old === 0 && (await st()).spicy === 0, JSON.stringify(await st()));
  await page.evaluate(id => window.__game.loadScene(id, null), SAFE); check("L4's second chamber (the safe house) loads", await settled(SAFE)); await away();
  // the shop: $5 and $7, five of each at most
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, money: 200, hunger: 80}; });
  await page.evaluate(([x, y, z]) => { const g = window.__game; g.teleport([x, y + 0.02, z + 0.4]); g.P.v.set(0, 0, 0); g.openSafePanel("shop"); }, house.spots.shop);
  await page.click('[data-buy="old"]');
  check("an Old Brew costs $5", (await st()).old === 1 && (await st()).money === 195, JSON.stringify(await st()));
  await page.click('[data-buy="spicy"]');
  check("a Spicy Brew costs $7", (await st()).spicy === 1 && (await st()).money === 188, JSON.stringify(await st()));
  for (let i = 0; i < 5; i++) await page.click('[data-buy="old"]').catch(() => {});
  await page.click('[data-buy="spicy"]');
  check("five Old Brews at most: a sixth is refused and costs nothing", (await st()).old === 5 && (await st()).money === 161, JSON.stringify(await st()));
  await page.evaluate(() => window.__game.closeSafePanel()); await away();
  // the ring
  const r = await choose("spicy");
  check("holding Q opens the ring (flash-vial, Old Brew, Spicy Brew), and letting go on a brew chooses it", r.open && r.ring.join() === "flash,old,spicy" && r.sel === "spicy", JSON.stringify(r));
  check("choosing drinks nothing", (await st()).spicy === 2 && (await st()).runSpicy === 0);
  // walking speed before, along the same line (away from the counter)
  const start = await page.evaluate(() => [window.__game.P.p.x, window.__game.P.p.z]);
  const walk = () => page.evaluate(([sx, sz]) => { const g = window.__game; g.P.p.set(sx, g.S.floor + 0.02, sz); g.P.v.set(0, 0, 0); g.P.yaw = Math.PI; g.P.pitch = 0; g.P.stam = 1; g.keys.KeyW = true; for (let i = 0; i < 5; i++) g.sim(0.05, i); g.keys.KeyW = false; return [g.P.p.x - sx, g.P.p.z - sz]; }, start);
  const before = await walk();
  // a tap drinks it, in a second
  await page.evaluate(() => { const g = window.__game; g.qDown(); g.qUp(); }); await run(0.5);
  check("a tap starts drinking: half a second in, not yet", (await st()).runSpicy === 0 && await page.evaluate(() => window.__game.DRK.kind === "spicy"));
  await run(0.7);
  check("a second later it is drunk: one fewer, one running", (await st()).spicy === 1 && (await st()).runSpicy === 1, JSON.stringify(await st()));
  const after = await walk(), len = Math.hypot(...before), along = (after[0] * before[0] + after[1] * before[1]) / len;
  check("a Spicy Brew: 8% faster", len > 0.3 && along / len > 1.05 && along / len < 1.11, JSON.stringify({before: len, after: along, ratio: along / len}));
  check("and the walk sways to the side", Math.abs((after[0] * before[1] - after[1] * before[0]) / len) > 0.005, JSON.stringify({after, before}));
  const h0 = (await st()).hunger; await run(3);
  const h1 = (await st()).hunger;
  check("a Spicy Brew drains hunger (8 a minute)", h0 - h1 > 0.3 && h0 - h1 < 0.5, JSON.stringify({h0, h1}));
  // an Old Brew: 5% off a hit
  await choose("old"); await drink();
  const hit = await page.evaluate(() => { const g = window.__game; g.HP.h = {hp: 100, hurtAt: performance.now() / 1000 - 5}; g.P.imm = 0; g.applyHit(35); g.P.imm = 1e6; return g.HP.h.hp; });
  check("an Old Brew: a 35 hit costs 33.25", Math.abs(hit - 66.75) < 0.01, String(hit));
  // the fifth Old Brew running: black for 15 s, then every drink is gone
  for (let i = 0; i < 4; i++) await drink();
  const b = await st();
  check("the fifth Old Brew blacks you out for 15 s", b.runOld === 5 && b.old === 0 && b.black >= 13 && b.black <= 15 && await page.$eval("#blackout", e => e.style.display === "block"), JSON.stringify(b));
  check("with none left, the ring's choice goes back to the flash-vial", b.sel === "flash");
  await page.evaluate(() => { const g = window.__game; g.GB.fx = {...g.GB.fx, blackUntil: performance.now() / 1000 - 0.01}; }); await run(0.1);       // the 15 s are up
  const c = await st();
  check("when it ends every drink is gone, the Spicy Brew too", c.runOld === 0 && c.runSpicy === 0 && c.black === 0 && await page.$eval("#blackout", e => e.style.display === "none"), JSON.stringify(c));
  // starving with a Spicy Brew running: a death, and you come back at 25
  await choose("spicy"); await drink();
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, hunger: 0.01}; }); await run(0.2);
  const s = await st();
  check("starving with a Spicy Brew running is a death", await page.evaluate(() => window.__game.dead || window.__game.HP.h.hp <= 0) && s.hunger === 25, JSON.stringify(s));
  check("a death clears the drinks", s.runOld === 0 && s.runSpicy === 0, JSON.stringify(s));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("test crashed: " + e.message, false); }
await browser.close(); await srv.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
