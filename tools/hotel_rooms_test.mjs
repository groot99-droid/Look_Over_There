// The hotel's rooms behind their doors (shared/rooms.js): on a corridor of floors 1 and 2, every room door has its room drawn behind it, with its colliders. Open a door,
// step through the doorway: the floor holds you and the room's walls stop you. Floor 3's doors (apartments, the scene `apartment`) get none.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/hotel_rooms_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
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
  for (const [scene, layouts] of [["floor_1_lower", ["motel_a", "motel_b"]], ["floor_2_lower", ["green_room"]], ["floor_2_upper", ["green_room"]]]) {
    await page.evaluate(s => window.__game.loadScene(s, null), scene); check(`${scene}: loads`, await settled(page, scene));
    const info = await page.evaluate(() => { const g = window.__game; return g.S.rooms.map(r => { const o = g.S.root.getObjectByName("Room_" + r.room); let meshes = 0; o && o.traverse(m => { if (m.isMesh) meshes++; }); return {room: r.room, layout: r.layout, meshes}; }); });
    check(`${scene}: ten rooms drawn behind their doors (${layouts.join(", ")})`, info.length === 10 && info.every(r => r.meshes > 0 && layouts.includes(r.layout)), JSON.stringify(info.slice(0, 3)));
    for (const k of [0, 9]) {                                       // one room on each side of the corridor
      const r = await page.evaluate(async k => {
        const g = window.__game, room = g.S.rooms[k], dr = g.doors.find(d => d.d.name === room.door);
        g.openDoor(dr, true); await new Promise(res => setTimeout(res, 900));
        // walk in: a step past the doorway, into the room (its middle may hold the bed, which nobody stands inside)
        const fl = room.colliders.find(c => /Room_Floor/.test(c.s)), into = Math.sign((fl.min[2] + fl.max[2]) / 2 - dr.cz), cx = dr.cx, cz = dr.cz + into * 1.0;
        g.teleport([cx, fl.max[1] + 0.05, cz]); g.P.v.set(0, 0, 0);
        await new Promise(res => setTimeout(res, 1200));
        const stood = {y: g.P.p.y, floor: fl.max[1]};
        // walk at the room's east and west walls: they stop you
        const walls = room.colliders.filter(c => /Room_Wall_[EW]/.test(c.s)), out = [];
        for (const dir of [1, -1]) {
          g.teleport([cx, fl.max[1] + 0.05, cz]); g.P.v.set(0, 0, 0);
          for (let i = 0; i < 80; i++) g.move(dir * 0.1, 0, 0);
          out.push(g.P.p.x);
        }
        const xmin = Math.min(...walls.map(c => c.min[0])), xmax = Math.max(...walls.map(c => c.max[0]));
        return {room: room.room, stood, out, xmin, xmax};
      }, k);
      check(`${scene}: room ${r.room}: its floor holds you`, Math.abs(r.stood.y - r.stood.floor) < 0.15, JSON.stringify(r.stood));
      check(`${scene}: room ${r.room}: its walls stop you`, r.out[0] < r.xmax && r.out[1] > r.xmin, JSON.stringify(r));
    }
  }
  await page.evaluate(() => window.__game.loadScene("floor_3", null)); check("floor_3: loads", await settled(page, "floor_3"));
  check("floor_3: no room is drawn behind the apartment doors", await page.evaluate(() => window.__game.S.rooms.length === 0));
  check("no page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
