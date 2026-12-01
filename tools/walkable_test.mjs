// The Blender areas are walkable (shared/farway.scenes.js, made by tools/blender/wire_scenes.py): every scene they add loads on the page with its model and its
// colliders and no page error, and every built link between them is followed. For each link: stand at its F spot (the scene file's `at`, or the link's own `from.at`),
// press F (or, for a `walk` link, step onto it; for a store floor's stairwell door, open it and walk in), and arrive in the scene it names, where it says, facing the way it says. A planned link says it is shut.
// Also the joins onto the older scenes: the apartment tower's door into the hotel's lobby, your apartment as room 301 on floor 3, the mall's wings off its entrance,
// the grocery's aisles off its main floor, the lab's B2 door into Secret Operations, the museum's side wing, and the lot's walks to the Overworld's scenes.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/walkable_test.mjs [area ...]   (no area: all of them)
import {createRequire} from "node:module";
import fs from "node:fs";
import {createServer} from "../server/server.js";
import {BLENDER_SCENES, BLENDER_LINKS} from "../shared/farway.scenes.js";
import {secondsAt} from "../shared/city.js";
import {FOREST_ROAD_LOT} from "../shared/forest.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const only = process.argv.slice(2);
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const wait = (page, fn, arg, ms = 60000) => page.waitForFunction(fn, arg, {timeout: ms, polling: 100}).then(() => true, () => false);
const settled = (page, id) => wait(page, i => window.__game.S.id === i && !window.__game.loading, id, 180000);
const where = page => page.evaluate(() => { const g = window.__game; return {id: g.S.id, p: g.P.p.toArray().map(v => +v.toFixed(2)), yaw: +g.P.yaw.toFixed(3)}; });
const at = (page, p) => page.evaluate(p => { const g = window.__game; g.teleport(p); g.P.v.set(0, 0, 0); }, p);
const doc = id => JSON.parse(fs.readFileSync(new URL(`../world/${id}.json`, import.meta.url), "utf8"));
const atOf = l => l.from.at || (doc(l.from.scene).links || []).find(k => k.door === l.from.door)?.at;
// a scene whose way in is drawn by the page's own code, not a scene file (the street, the apartment, the forest): loaded straight, its links checked by the manifest test
const CODE = ["street", "apartment", "forest", "meadow"];
try {
  const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(e.message));
  await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
  await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  // the City at noon, fed and rested, before every link: the stores and the mall are open, nothing locks you in, and nobody faints and wakes at home over a long run
  const noon = () => page.evaluate(t => { const g = window.__game; g.CITY.t = t; g.NEEDS = {...g.NEEDS, hunger: 100, rest: 100}; }, secondsAt(12, 1));

  const areas = Object.entries(BLENDER_SCENES).filter(([a]) => !only.length || only.includes(a));
  for (const [area, scenes] of areas) {
    for (const s of scenes) {
      const e0 = errors.length;
      await page.evaluate(s => window.__game.loadScene(s.id, null), s);
      const ok = await settled(page, s.id);
      const info = ok ? await page.evaluate(() => { const g = window.__game; let meshes = 0; g.S.root.traverse(o => { if (o.isMesh) meshes++; }); return {meshes, boxes: g.boxes.length, floor: g.S.floor, links: (g.S.sceneLinks || []).length}; }) : null;
      check(`${area}/${s.id}: loads with its model and colliders, no page error`, ok && info.meshes > 0 && info.boxes > 0 && Math.abs(info.floor - s.floorY) < 1e-6 && errors.length === e0,
        JSON.stringify(info) + (errors.length > e0 ? " " + errors.slice(e0).join(" | ") : ""));
    }
    const mine = new Set(scenes.map(s => s.id));
    for (const l of BLENDER_LINKS.filter(l => mine.has(l.from.scene) || mine.has(l.to.scene))) {
      if (CODE.includes(l.from.scene)) continue;
      // the lot's signpost is the page's own code (F at FOREST_ROAD_LOT), not a scene link
      const code = l.from.scene === "parking_lot" && l.from.door === "forest_road";
      const spot = code ? [FOREST_ROAD_LOT.at[0], 9.6, FOREST_ROAD_LOT.at[1]] : atOf(l);
      if (!spot && l.connector === "stair_door" && l.status === "built") {          // a stairwell door in a floor of the store: open it and walk into the stairwell, as a player does
        await noon(); await page.evaluate(id => window.__game.loadScene(id, null), l.from.scene); await settled(page, l.from.scene); await noon();
        const has = await page.evaluate(n => { const g = window.__game, dr = g.doors.find(d => d.d.name === n); if (!dr) return false; g.P.p.set(dr.cx, g.S.floor + 0.02, dr.cz + 1.2); g.P.v.set(0, 0, 0); g.openDoor(dr, true); return true; }, l.from.door);
        if (!has) { check(`${l.id}: its stairwell door is in ${l.from.scene}`, false); continue; }
        await wait(page, n => { const dr = window.__game.doors.find(d => d.d.name === n); return dr && dr.hallN && dr.p >= 0.6; }, l.from.door);
        await page.evaluate(n => { const g = window.__game, dr = g.doors.find(d => d.d.name === n); g.P.p.set(dr.hallC[0] + dr.hallN[0] * 0.3, g.S.floor + 0.02, dr.hallC[1] + dr.hallN[1] * 0.3); g.P.v.set(0, 0, 0); }, l.from.door);
        const ok = await settled(page, l.to.scene), w = await where(page);
        check(`${l.id}: through its stairwell door to ${l.to.scene}, at its arrival`, ok && Math.hypot(w.p[0] - l.to.arrive[0], w.p[2] - l.to.arrive[2]) < 0.6, JSON.stringify(w));
        continue;
      }
      if (!spot) { check(`${l.id}: has an F spot`, false); continue; }
      await noon(); await page.evaluate(id => window.__game.loadScene(id, null), l.from.scene); await settled(page, l.from.scene); await noon();
      if (l.connector !== "walk" || code) await at(page, [spot[0], spot[1], spot[2]]);          // a walk link is stepped onto below, from away (standing on it would fire it now)
      if (Number.isInteger(l.unit) && l.unit !== 301) {          // floor 3: solo, your room is 301; the other nine are locked to you (tools/apartment_mp_test.mjs opens them in a room)
        const p = await page.evaluate(() => window.__game.sceneLinkPrompt());
        check(`${l.id}: someone else's room, so it says it is locked`, /Room \d+ is locked/.test(p), p); continue;
      }
      if (l.status !== "built") {
        const p = await page.evaluate(() => window.__game.sceneLinkPrompt());
        check(`${l.id}: planned, so it says it is shut`, /shut/.test(p), p); continue;
      }
      if (l.connector !== "walk" || code) {
        const p = await page.evaluate(() => window.__game.sceneLinkPrompt() || window.__game.cityPrompt());
        check(`${l.id}: at its F spot you are offered the way`, /Press F/.test(p), p);
        await page.evaluate(() => window.__game.doAction());
      } else {
        await at(page, [spot[0] + 3, spot[1], spot[2]]); await page.waitForTimeout(150); await at(page, [spot[0], spot[1], spot[2]]);          // arrive away from it, then step onto it
      }
      const ok = await settled(page, l.to.scene), w = await where(page);
      // a lift (tools/lift_test.mjs) brings you out in its car, facing out: the link's arrival is the spot just outside it
      const car = await page.evaluate(() => { const g = window.__game; let best = null; for (const dr of g.S.lifts || []) { const d = Math.hypot(dr.lift.car[0] - g.P.p.x, dr.lift.car[2] - g.P.p.z); if (d < 0.1) best = {face: dr.lift.face}; } return best; });
      if (car) { const want = Math.atan2(-car.face[0], -car.face[1]); check(`${l.id}: leads to ${l.to.scene}, in its lift's car, facing out`, ok && Math.abs(Math.atan2(Math.sin(w.yaw - want), Math.cos(w.yaw - want))) < 0.05, JSON.stringify(w)); continue; }
      const face = l.to.face ? Math.abs(((w.yaw - Math.atan2(-l.to.face[0], -l.to.face[1])) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) < 0.05 : true;
      check(`${l.id}: leads to ${l.to.scene}, at its arrival, facing its way`, ok && Math.hypot(w.p[0] - l.to.arrive[0], w.p[2] - l.to.arrive[2]) < 0.6 && face, JSON.stringify(w));
    }
  }
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
