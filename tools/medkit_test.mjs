// Going back in's med kit, solo (docs/ITEMS.md 6.1; the owner, 2026-12-06). A run from the store doors; in L4's first chamber its own med kit lies on the floor and
// is taken once; a tap of Q still throws a flash-vial; holding Q opens the support ring, where the med kit is chosen; then a tap starts it, and 2.5 s later it gives
// +60 HP and starts regeneration at once, at a crouch's pace and with nothing used from your hands; a second press of Q, or a hit, stops it and keeps it; it is
// refused at 95 HP or more; the safe house sells it for $12, the stash keeps it, two at most; a death takes it. (The ring is the owner's choice, 2026-12-07.)
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/medkit_test.mjs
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
const until = (fn, arg, ms = 30000) => page.waitForFunction(fn, arg, {timeout: ms, polling: 100}).then(() => true, () => false);
const away = () => page.evaluate(() => { const g = window.__game; g.P.imm = 1e6; g.monsters.forEach(m => { m.cfg = {...m.cfg, patrol: 0, alert: 0, chase: 0}; m.path = []; m.wait = 1e9; m.pos.set(900, m.fy, 900); }); });          // the wave kept off, and you out of its reach
const st = () => page.evaluate(() => { const g = window.__game; return {hp: Math.round(g.HP.h.hp), med: g.GB.kit.n.med || 0, flash: g.GB.kit.n.flash, on: g.MED.on, money: g.NEEDS.money}; });
const hurtTo = hp => page.evaluate(hp => { const g = window.__game; g.HP.h = {hp, hurtAt: performance.now() / 1000}; }, hp);
// the page's own clock runs the kit: simulate the frames (sim ticks update(), which ticks it). A tap is a press and a release.
const tap = () => page.evaluate(() => { const g = window.__game; g.qDown(); g.qUp(); });
const run = s => page.evaluate(s => { const g = window.__game; for (let t = 0; t < s; t += 0.05) g.sim(0.05, t); }, s);
try {
  await page.goto(`http://localhost:${srv.port}/`); await page.evaluate(k => { try { localStorage.removeItem(k); } catch (e) {} }, STASH_KEY);
  await page.click("#l-solo"); await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  await page.evaluate(() => window.__game.startGoingBackIn());
  check("a run starts in L4's first chamber", await settled(FIRST)); await away();
  // the floor's med kit: one, taken once
  const spot = await page.evaluate(() => (window.__game.LT.vis.meds || []).map(m => m.home));          // where it is drawn
  check("L4's first chamber has one med kit on its floor", spot.length === 1, JSON.stringify(spot));
  check("you start with none", (await st()).med === 0);
  await page.evaluate(([x, z]) => { const g = window.__game; g.P.p.set(x + 0.3, g.S.floor + 0.02, z); g.P.v.set(0, 0, 0); g.doAction(); }, spot[0]);
  check("taking it gives you one", (await st()).med === 1, JSON.stringify(await st()));
  await page.evaluate(() => window.__game.doAction());
  check("it is taken once", (await st()).med === 1 && await page.evaluate(() => window.__game.LT.st[window.__game.S.id].meds[0] !== 0));
  // a tap of Q still throws a flash-vial
  await away();
  const f0 = (await st()).flash;
  await page.keyboard.down("KeyQ"); await page.keyboard.up("KeyQ"); await page.waitForTimeout(100);
  check("a tap of Q throws a flash-vial (and keeps the kit)", (await st()).flash === f0 - 1 && (await st()).med === 1, JSON.stringify(await st()));
  // the ring: hold Q, move to the med kit, let go
  await away();
  const ring = await page.evaluate(() => { const g = window.__game; g.qDown(); g.QR.at -= 0.4; g.qTick(); const open = g.QR.ring, items = g.qRing(); while (g.qRing()[g.QR.sel] !== "med") g.qMove(1); g.qUp(); return {open, items, sel: g.GB.qSel, f: g.GB.kit.n.flash}; });
  check("holding Q opens the ring (flash-vial, med kit); letting go on the med kit chooses it and uses nothing", ring.open && ring.items.join() === "flash,med" && ring.sel === "med" && ring.f === f0 - 1, JSON.stringify(ring));
  // refused at 95 or more
  await hurtTo(97); await tap();
  check("at 97 HP it is refused, and kept", (await st()).med === 1 && !(await st()).on);
  // a second press stops it: kept
  await away();
  await hurtTo(30); await tap(); await run(1.0);
  const mid = await st(), pace = await page.evaluate(() => { const g = window.__game; g.HELD.item = "gun"; const r0 = g.LT.rounds; return g.usePrimary() === false && g.LT.rounds === r0; });
  check("a tap starts it: the bar is on, partway", mid.on && mid.hp === 30, JSON.stringify(mid));
  check("and what you hold does nothing meanwhile (the ray keeps its rounds)", pace);
  await page.evaluate(() => window.__game.qDown());
  check("a second press of Q stops it: kept, and nothing healed", (await st()).med === 1 && (await st()).hp === 30 && !(await st()).on, JSON.stringify(await st()));
  await page.evaluate(() => window.__game.qUp());
  // a hit stops it too
  await tap(); await run(0.5); await page.evaluate(() => { const g = window.__game; g.P.imm = 0; g.applyHit(10); g.P.imm = 1e6; });
  check("a hit stops it: kept", (await st()).med === 1 && !(await st()).on && (await st()).hp === 20, JSON.stringify(await st()));
  // you move at a crouch's pace while you use it
  await away();
  const start = await page.evaluate(() => [window.__game.P.p.x, window.__game.P.p.z]);          // both walks from the same spot, a quarter-second each
  const walked = on => page.evaluate(([on, [sx, sz]]) => { const g = window.__game; g.P.p.set(sx, g.S.floor + 0.02, sz); g.P.v.set(0, 0, 0); if (on) { g.qDown(); g.qUp(); g.sim(0.05, 0); g.P.p.set(sx, g.S.floor + 0.02, sz); } const x0 = g.P.p.x, z0 = g.P.p.z; g.keys.KeyW = true; for (let i = 0; i < 5; i++) g.sim(0.05, i); g.keys.KeyW = false; const d = Math.hypot(g.P.p.x - x0, g.P.p.z - z0); if (on) { g.qDown(); g.qUp(); } return d; }, [on, start]);
  const slow = await walked(true), quick = await walked(false);
  check("you move at a crouch's pace while you use it", slow > 0.1 && slow < quick * 0.7, JSON.stringify({slow, quick, s: await st()}));
  // a 2.5 s hold: +60, and regeneration starts at once
  await away();
  await hurtTo(30); await tap(); await run(2.7);
  const done = await st();
  check("held 2.5 s: +60 HP and the kit is used", done.med === 0 && done.hp >= 90 && done.hp <= 92 && !done.on, JSON.stringify(done));
  const r0 = await page.evaluate(() => window.__game.HP.h.hp); await page.evaluate(() => { for (let t = 0; t < 2; t += 0.05) window.__game.sim(0.05, t); });
  check("regeneration starts straight away", (await page.evaluate(() => window.__game.HP.h.hp)) > r0);
  // the safe house sells it for $12, two at most; the stash keeps it
  await page.evaluate(id => window.__game.loadScene(id, null), SAFE); check("L4's second chamber (the safe house) loads", await settled(SAFE)); await away();
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, money: 40}; });
  await page.evaluate(([x, y, z]) => { const g = window.__game; g.teleport([x, y + 0.02, z + 0.4]); g.P.v.set(0, 0, 0); g.openSafePanel("shop"); }, house.spots.shop);
  await page.click('[data-buy="med"]');
  check("a med kit costs $12", (await st()).med === 1 && (await st()).money === 28, JSON.stringify(await st()));
  await page.click('[data-buy="med"]'); await page.click('[data-buy="med"]').catch(() => {});
  check("two at most", (await st()).med === 2 && (await st()).money === 16, JSON.stringify(await st()));
  await page.evaluate(() => window.__game.openSafePanel("stash")); await page.click('[data-put="med"]');
  check("the stash keeps one", await page.evaluate(() => window.__game.STASH.get().n.med === 1) && (await st()).med === 1);
  await page.evaluate(() => window.__game.closeSafePanel());
  // a death takes the one you carry
  await page.evaluate(() => window.__game.die()); await page.waitForTimeout(200);
  check("a death takes it", (await st()).med === 0, JSON.stringify(await st()));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("test crashed: " + e.message, false); }
await browser.close(); await srv.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
