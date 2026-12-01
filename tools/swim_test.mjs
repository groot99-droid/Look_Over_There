// Swimming and the hotel's underwater pool route (shared/swim.js; the owner, 2026-11-28: a breath meter). In the first sub-floor pool: in deep water you swim (you sink
// slowly instead of falling), your breath runs down while your head is under, the water hurts you once it is gone, Space brings you up and your breath back, and you climb
// out over the pool's edge. Then the whole route: each pool's underwater door to the next, sub_pool_01 to sub_pool_11, and from the last down to the store's basement, B1.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/swim_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {REGISTRY} from "../shared/registry.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const settled = (page, id) => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
const state = page => page.evaluate(() => { const g = window.__game; return {id: g.S.id, p: g.P.p.toArray().map(v => +v.toFixed(2)), swim: !!g.P.swim, air: +g.BR.air.toFixed(2), hp: g.HP.h.hp, bar: getComputedStyle(document.getElementById("breath")).opacity}; });
try {
  const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(e.message));
  await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
  await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  // the City at noon and fed, so nothing else happens to you in the hotel
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, hunger: 100, rest: 100}; g.loadScene("sub_pool_01", null); });
  check("sub_pool_01: loads", await settled(page, "sub_pool_01"));
  await page.evaluate(() => { const g = window.__game; g.teleport([0, -1.2, -2]); g.P.v.set(0, 0, 0); g.BR = {air: 4, hurt: 0}; g.P.yaw = 0; });
  await page.waitForTimeout(700); const s1 = await state(page);
  await page.waitForTimeout(700); const s2 = await state(page);
  check("in deep water you swim: you sink slowly instead of falling", s1.swim && s2.swim && s2.p[1] < s1.p[1] && s1.p[1] - s2.p[1] < 0.6, JSON.stringify([s1.p, s2.p]));
  // on the pool's floor your head is under: the game's own clock runs the breath (a slow software renderer runs it slower than the wall clock, so wait on the state, not on time)
  await page.evaluate(() => { const g = window.__game; g.teleport([0, -2.38, -2]); g.P.v.set(0, 0, 0); g.BR = {air: 4, hurt: 0}; });
  const wait = (fn, ms = 120000) => page.waitForFunction(fn, null, {timeout: ms, polling: 100}).then(() => true, () => false);
  check("with your head under, the breath bar shows and runs down", await wait(() => window.__game.BR.air < 3 && window.__game.BR.air > 0 && getComputedStyle(document.getElementById("breath")).opacity === "1"), JSON.stringify(await state(page)));
  check("once your breath is gone the water hurts you", await wait(() => window.__game.BR.air === 0 && window.__game.HP.h.hp < 100), JSON.stringify(await state(page)));
  await page.keyboard.down("Space");
  check("Space brings you up: your head is out and your breath comes back", await wait(() => window.__game.P.p.y > -1.6 && window.__game.BR.air > 0), JSON.stringify(await state(page)));
  check("and it is soon full again", await wait(() => window.__game.BR.air === 30), JSON.stringify(await state(page)));
  await page.keyboard.up("Space");
  // climb out: at the surface by the pool's east edge, swim east onto the deck
  const zone = await page.evaluate(() => window.__game.S.zones.find(z => z.name === "Zone_water_pool"));
  await page.evaluate(z => { const g = window.__game; g.teleport([z.max[0] - 0.6, z.max[1] - 0.4, (z.min[2] + z.max[2]) / 2]); g.P.v.set(0, 0, 0); g.P.yaw = -Math.PI / 2; }, zone);
  await page.keyboard.down("KeyW"); await page.keyboard.down("Space"); await page.waitForTimeout(2500); await page.keyboard.up("Space"); await page.keyboard.up("KeyW"); await page.waitForTimeout(500);
  const s6 = await state(page);
  check("you climb out over the pool's edge onto the deck", !s6.swim && s6.p[0] > zone.max[0] && Math.abs(s6.p[1] - zone.max[1]) < 0.4, JSON.stringify(s6));
  // the route: every pool's underwater door to the next, and the last one's down to B1
  for (let i = 1; i <= 11; i++) {
    const id = `sub_pool_${String(i).padStart(2, "0")}`, door = i < 11 ? "under_next" : "under_b1", l = REGISTRY.linkFrom(id, door);
    if (!l) { check(`${id}: has a built way on by ${door}`, false); continue; }
    if (i > 1) { await page.evaluate(id => window.__game.loadScene(id, null), id); await settled(page, id); }
    const spot = (await page.evaluate(() => window.__game.S.sceneLinks)).find(x => x.door === door).at;
    await page.evaluate(p => { const g = window.__game; g.teleport(p); g.P.v.set(0, 0, 0); g.BR = {air: 30, hurt: 0}; }, spot);
    const p = await page.evaluate(() => window.__game.sceneLinkPrompt());
    check(`${id}: under water at ${door} you are offered to swim on`, /Press F to swim on/.test(p), p);
    await page.evaluate(() => window.__game.doAction());
    const ok = await settled(page, l.to.scene), w = await state(page);
    check(`${id} → ${l.to.scene}: you come out where the link says`, ok && Math.hypot(w.p[0] - l.to.arrive[0], w.p[2] - l.to.arrive[2]) < 0.6, JSON.stringify(w));
  }
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
