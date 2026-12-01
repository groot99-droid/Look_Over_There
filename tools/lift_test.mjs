// The lifts (blender/kit/README.md, shared/rooms.js liftPlacement): every lift door has the kit's elevator drawn behind it, with its car and colliders. F at the lift
// rides it: the leaves slide open, you step into the car and turn round, they close, the car runs, and the next scene opens with you in its car, facing out, its leaves
// opening. Nobody opens a lift's leaves by hand. Rides: floor 3 to the atrium's top gallery, and the atrium's floor-1 lift down to floor 1.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/lift_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {REGISTRY} from "../shared/registry.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const settled = (page, id) => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
try {
  const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(e.message));
  await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
  await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  for (const [scene, door] of [["floor_3", "lift"], ["atrium", "lift_L4"]]) {
    const link = REGISTRY.linkFrom(scene, door);
    await page.evaluate(s => window.__game.loadScene(s, null), scene); check(`${scene}: loads`, await settled(page, scene));
    const info = await page.evaluate(() => window.__game.S.lifts.map(dr => { let meshes = 0; dr.lift.g.traverse(o => { if (o.isMesh) meshes++; }); return {door: dr.d.name, meshes, leaves: !!(dr.lift.L && dr.lift.R), car: !!dr.lift.g.getObjectByName("elevator_car")}; }));
    check(`${scene}: each lift door has the kit drawn, with its car and two leaves`, info.length > 0 && info.every(l => l.meshes > 0 && l.leaves && l.car), JSON.stringify(info));
    const byHand = await page.evaluate(n => { const g = window.__game, dr = g.S.lifts.find(d => d.d.name === "DoorLeaf_" + n); g.openDoor(dr, true); return dr.target; }, door);
    check(`${scene}: a lift's leaves do not open by hand`, byHand === 0);
    // F at the lift's spot
    const spot = (await page.evaluate(() => window.__game.S.sceneLinks)).find(x => x.door === door).at;
    await page.evaluate(p => { const g = window.__game; g.teleport(p); g.P.v.set(0, 0, 0); }, spot);
    check(`${scene}: at the lift you are offered the ride`, /Press F to take/.test(await page.evaluate(() => window.__game.sceneLinkPrompt())), await page.evaluate(() => window.__game.sceneLinkPrompt()));
    await page.evaluate(() => window.__game.doAction());
    const opened = await page.waitForFunction(n => { const dr = window.__game.S.lifts.find(d => d.d.name === "DoorLeaf_" + n); return dr.p >= 1 && Math.abs(dr.lift.L.position.x - dr.lift.L0) > 0.5; }, door, {timeout: 10000, polling: 50}).then(() => true, () => false);
    check(`${scene}: the leaves slide apart`, opened);
    const inCar = await page.waitForFunction(() => window.__game.RIDE.on && window.__game.RIDE.phase === "ride", null, {timeout: 15000, polling: 50}).then(() => true, () => false);
    const st = await page.evaluate(n => { const g = window.__game, dr = g.S.lifts.find(d => d.d.name === "DoorLeaf_" + n); return {p: g.P.p.toArray(), car: dr.lift.car, doorP: dr.p, leafOff: Math.abs(dr.lift.L.position.x - dr.lift.L0)}; }, door);
    check(`${scene}: you step into the car and the leaves close behind you`, inCar && Math.hypot(st.p[0] - st.car[0], st.p[2] - st.car[2]) < 0.1 && st.doorP === 0 && st.leafOff < 0.01, JSON.stringify(st));
    check(`${scene} → ${link.to.scene}: the next scene loads`, await settled(page, link.to.scene));
    const arr = await page.evaluate(() => { const g = window.__game; let best = null, bd = 1e9; for (const dr of g.S.lifts) { const d = Math.hypot(dr.lift.car[0] - g.P.p.x, dr.lift.car[2] - g.P.p.z); if (d < bd) { bd = d; best = dr; } } return {d: bd, face: best && best.lift.face, yaw: g.P.yaw, p: g.P.p.toArray()}; });
    const want = Math.atan2(-arr.face[0], -arr.face[1]);
    check(`${link.to.scene}: you arrive in its lift's car, facing out`, arr.d < 0.1 && Math.abs(Math.atan2(Math.sin(arr.yaw - want), Math.cos(arr.yaw - want))) < 0.05, JSON.stringify(arr));
    const out = await page.waitForFunction(() => window.__game.S.lifts.some(dr => dr.p >= 1), null, {timeout: 10000, polling: 50}).then(() => true, () => false);
    check(`${link.to.scene}: its leaves open`, out);
    // walk out: two metres straight ahead puts you out of the car, past the doorway (gravity first each step, as a frame does: it stands you on the floor)
    const walked = await page.evaluate(() => { const g = window.__game, f = [-Math.sin(g.P.yaw), -Math.cos(g.P.yaw)], p0 = g.P.p.clone(); for (let i = 0; i < 25; i++) { g.move(0, -0.02, 0); g.move(f[0] * 0.1, 0, f[1] * 0.1); } return Math.hypot(g.P.p.x - p0.x, g.P.p.z - p0.z); });
    check(`${link.to.scene}: you can walk out of the car`, walked > 2.0, walked.toFixed(2));
  }
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
