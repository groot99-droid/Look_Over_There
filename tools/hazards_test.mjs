// Going back in's hazards on the page, solo (shared/hazards.js; the owner, 2026-12-01: they always run, each touch is a monster hit, and they kill monsters too).
// In a chamber with chainsaw blades the blade's part of the model moves along its lane as the rules say; standing where it runs costs a monster hit, and only one per
// monster's pause; the floor of the first chamber turns to lava, and a monster on it dies; the tide in the basement's pool is water you swim in at high water. A room's
// hazards are the server's (server/hazards.test.js).
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/hazards_test.mjs
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {createServer} from "../server/server.js";
import {hazardsOf, hazardAt, partAt, LAVA_ON} from "../shared/hazards.js";
import {MAX_HP, HIT_DMG} from "../shared/health.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const hz = (id, name) => hazardsOf(JSON.parse(readFileSync(`world/${id}.json`, "utf8"))).find(h => h.name === name);
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
try {
  const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(e.message));
  const settled = id => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
  const wait = (fn, arg, ms = 60000) => page.waitForFunction(fn, arg, {timeout: ms, polling: 50}).then(() => true, () => false);
  // set the chamber's clock to t seconds (the page reads it each frame)
  const clockTo = t => page.evaluate(t => { const g = window.__game; g.HZ.t0 = performance.now() - t * 1000; }, t);
  // hold the player still at a spot, unhurt and not immune, with nothing else near
  const standAt = (p, hp = 100) => page.evaluate(([p, hp]) => { const g = window.__game; g.teleport(p); g.P.v.set(0, 0, 0); g.P.imm = 0; g.HP.h = {hp, hurtAt: -1e9}; g.monsters.forEach(m => m.pos.set(900, m.fy, 900)); }, [p, hp]);
  await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
  await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});

  // ---- chainsaw blades (gbi_L4_2): the part moves as the rules say
  await page.evaluate(() => window.__game.loadScene("gbi_L4_2", null)); check("gbi_L4_2 loads, in the mode", await settled("gbi_L4_2") && await page.evaluate(() => window.__game.GB.mode === "going_back_in"));
  const blade = hz("gbi_L4_2", "Hazard_blade_1");
  const hs = await page.evaluate(() => window.__game.S.hazards.map(x => ({name: x.h.name, node: !!x.node})));
  check("its two blades are found, each with its part of the model", hs.length === 2 && hs.every(x => x.node), JSON.stringify(hs));
  await clockTo(blade.period / 4); await page.waitForTimeout(300);
  const seen = await page.evaluate(() => { const g = window.__game, x = g.S.hazards.find(x => x.h.name === "Hazard_blade_1"); return {pos: x.node.position.toArray(), t: g.HZ.t}; });          // the clock of the frame that placed it
  const want = partAt(blade, seen.t).pos;
  check("the blade's part stands where the rules put it", Math.hypot(seen.pos[0] - want[0], seen.pos[2] - want[2]) < 0.05, JSON.stringify({seen, want}));
  // stand ahead of the blade: it comes to you and hits you once, then once more only after a monster's pause
  await clockTo(0); await standAt([0, 9.62, 10]);                          // the blade starts at z 18 and runs toward -6: it reaches z 10 in a third of its half-cycle
  check("standing in the blade's lane, it reaches you and hits you", await wait(() => window.__game.HP.h.hp < 100, null, 30000), JSON.stringify(await page.evaluate(() => ({hp: window.__game.HP.h.hp, t: window.__game.hzClock()}))));
  const hp1 = await page.evaluate(() => window.__game.HP.h.hp);
  check("one monster hit", hp1 === MAX_HP - HIT_DMG, String(hp1));
  // beside its lane: nothing
  await clockTo(0); await standAt([4, 9.62, 10]); await page.waitForTimeout(1500);
  check("beside the lane, the blade passes you by", await page.evaluate(() => window.__game.HP.h.hp) === 100);

  // ---- the floor is lava (gbi_L4_1): a monster on it dies, and so would you
  await page.evaluate(() => window.__game.loadScene("gbi_L4_1", null)); check("gbi_L4_1 loads", await settled("gbi_L4_1"));
  const lava = hz("gbi_L4_1", "Hazard_lava_1"), half = lava.period * LAVA_ON / 2;          // the front is halfway along: x 0
  await standAt([0, 9.62, 20]); await clockTo(half);
  const before = await page.evaluate(() => window.__game.monsters.length);
  await page.evaluate(() => { const g = window.__game; for (const m of g.monsters) { m.cfg = {...m.cfg, patrol: 0, alert: 0, chase: 0}; m.path = []; m.wait = 1e9; }          // they stand where they are put
    const [m0, m1] = g.monsters; m0.pos.set(-15, m0.fy, -1); m0.state = "search"; m1.pos.set(-15, m1.fy, 2); m1.state = "patrol"; });
  check("a monster that comes onto the lava searching dies, and counts toward the wave", await wait(n => window.__game.monsters.length === n - 1 && window.__game.GB.wave.kills === 1, before, 10000),
    JSON.stringify(await page.evaluate(() => ({n: window.__game.monsters.length, wave: window.__game.GB.wave}))));
  check("one going its rounds steps round the lava", await page.evaluate(() => window.__game.monsters.some(m => m.state === "patrol" && Math.abs(m.pos.x + 15) < 0.01)));
  const lv = await page.evaluate(() => { const x = window.__game.S.hazards[0]; return {visible: x.node.visible, sx: x.node.scale.x}; });
  check("the lava's part covers the floor it has reached", lv.visible && lv.sx > 50, JSON.stringify(lv));
  await standAt([-15, 9.62, -1]); await clockTo(half);
  check("so do you: standing on it hurts", await wait(() => window.__game.HP.h.hp < 100, null, 10000));
  await clockTo(lava.period * (LAVA_ON + 0.1)); await standAt([-15, 9.62, -1]); await page.waitForTimeout(1500);
  check("once it has cooled, the floor is safe and its part is gone", await page.evaluate(() => window.__game.HP.h.hp === 100 && !window.__game.S.hazards[0].node.visible));

  // ---- the tide (gbi_B1_2): high water is water you swim in
  await page.evaluate(() => window.__game.loadScene("gbi_B1_2", null)); check("gbi_B1_2 loads", await settled("gbi_B1_2"));
  const tide = hz("gbi_B1_2", "Hazard_tide_1");
  await clockTo(0); await standAt([2, -2.98, 2]); await page.waitForTimeout(800);
  check("at low water you wade", await page.evaluate(() => !window.__game.P.swim));
  await clockTo(tide.period / 2); await standAt([2, -2.98, 2]);
  check("at high water you swim", await wait(() => window.__game.P.swim, null, 10000), JSON.stringify(await page.evaluate(() => ({p: window.__game.P.p.toArray(), z: window.__game.S.zones.filter(z => z.kind === "water").map(z => [z.name, z.max[1]])}))));
  const lvl = await page.evaluate(() => window.__game.S.hazards[0].node.position.y);
  check("the water's surface is at the tide's level", Math.abs(lvl - hazardAt(tide, tide.period / 2).level) < 0.1, String(lvl));
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
