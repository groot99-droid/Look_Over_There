// The City, v0: from the Overworld's parking lot you take the bus to Hallam Row, the 15-minute game day starts at 08:00 and advances only while you are in the City, and the
// stores close at 20:00. Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/city_test.mjs   (SHOTS=dir saves screenshots)
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {REGISTRY} from "../shared/registry.js";
import {secondsAt, DAY_S, APARTMENT, TOWER_FRONT, bedUse, STALKER, BUS_LOT} from "../shared/city.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
// since the hotel (the owner, 2026-11-28: "Lobby only"): the tower's door opens the lobby, your apartment is room 301 on floor 3, and its door leads back to that corridor
const intoTower = REGISTRY.linkFrom("street", "tower"), lobbyOut = REGISTRY.linkFrom("lobby", "street"), intoApt = REGISTRY.linkFrom("floor_3", "room_301"), outApt = REGISTRY.linkFrom("apartment", "front_door");
const there = REGISTRY.linkFrom("parking_lot", "bus_stop"), back = REGISTRY.linkFrom("street", "bus_stop");
check("the manifest has the bus there and back", !!there && !!back && there.to.scene === "street" && back.to.scene === "parking_lot");
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(e.message));
await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
const settled = id => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000});
const frames = n => page.evaluate(n => { for (let i = 0; i < n; i++) window.__game.sim(0.05, i); }, n);
const st = () => page.evaluate(() => { const g = window.__game, s = g.cityState(); return {...s, clockText: document.getElementById("clock").firstChild.textContent, sub: document.getElementById("clock").lastChild.textContent, shown: getComputedStyle(document.getElementById("clock")).display}; });
const shots = process.env.SHOTS, shot = n => shots && page.screenshot({path: `${shots}/${n}.png`});
const prompt = () => page.evaluate(() => { const e = document.getElementById("prompt"); return e.style.display === "none" ? "" : e.textContent; });
const stand = (x, y, z, yaw = 0) => page.evaluate(([x, y, z, yaw]) => { const g = window.__game; g.P.p.set(x, y, z); g.P.v.set(0, 0, 0); g.P.yaw = yaw; g.P.pitch = 0; }, [x, y, z, yaw]);
const closedDoors = () => page.evaluate(() => window.__game.CITY.doors.filter(c => c.shutter.visible).map(c => c.d.id));
try {
  // the clock is not running outside the City
  await page.evaluate(() => window.__game.loadScene("parking_lot")); await settled("parking_lot");
  await frames(40);
  await page.evaluate(() => window.__game.closeOptions());                 // the first spawn can be at the store doors, which opens the Original/Going back in screen
  check("before the bus the City's clock has not started and is not on screen", await page.evaluate(() => window.__game.CITY.t === 0 && getComputedStyle(document.getElementById("clock")).display === "none"));

  // the bus stop in the lot: stand by the shelter, the prompt shows, F rides
  const stop = [BUS_LOT.at[0], 9.75, BUS_LOT.at[1]];          // on the bus station's platform (#137)
  await stand(stop[0], stop[1] + 0.02, stop[2], 0); await frames(10);
  check("on the bus station's platform you are offered the bus", /bus to Hallam Row/.test(await prompt()), await prompt());
  await stand(0, 9.62, 33, 0); await frames(5);
  check("away from the shelter you are not", !/bus/.test(await prompt()));
  await stand(stop[0], stop[1] + 0.02, stop[2], 0); await frames(5);
  await page.evaluate(() => window.__game.openOptions());                  // the store-doors screen is up as you ride: it must not follow you
  await page.keyboard.press("KeyF"); await settled("street");
  const at = await page.evaluate(() => { const g = window.__game; return {p: g.P.p.toArray(), yaw: g.P.yaw}; });
  await frames(10);
  const land = await page.evaluate(() => { const g = window.__game; return {y: g.P.p.y, ground: g.P.ground, monsters: g.monsters.length}; });
  check("the bus brings you to Hallam Row at the bus stop, facing up the street, on the ground", Math.abs(at.p[0] - there.to.arrive[0]) < 0.01 && Math.abs(at.p[2] - there.to.arrive[2]) < 0.01 && Math.abs(at.yaw) < 0.01 && land.ground && Math.abs(land.y) < 0.05 && land.monsters === 0, JSON.stringify({at, land}));

  // the clock: starts at 08:00 on day 1 and advances; a game day is 15 real minutes
  let s = await st();
  check("the store-doors screen does not follow you onto the street", await page.evaluate(() => !window.__game.OW.open && getComputedStyle(document.getElementById("options")).display === "none"));
  check("the clock starts at 08:00 on day 1, with stores open", s.clockText === "08:00" && s.day === 1 && s.open && s.shown === "block" && /STORES OPEN/.test(s.sub), JSON.stringify(s));
  const t0 = s.t; await frames(400);            // 20 s of play
  s = await st();
  check("20 s later it is about 08:32 (24 hours pass in 15 minutes)", Math.abs((s.t - t0) - 20) < 1 && Math.abs(s.hour - (8 + s.t / 900 * 24)) < 1e-9 && s.hour > 8.5 && s.hour < 8.56 && /^08:3[23]$/.test(s.clockText), JSON.stringify(s));
  check("by day the sky is bright and no shutter is down", (await closedDoors()).length === 0);
  await page.evaluate(() => { window.__game.CITY.t = 4 * 37.5 + 1; }); await frames(6);                  // 12:00
  const noon = await page.evaluate(() => ({light: window.__game.HEMI.intensity, bg: window.__game.S && window.__game.HEMI.color.getHex()}));
  await shot("street_noon");

  // leaving pauses it
  await stand(3.6, 0.02, 4.0, 0); await frames(5);
  check("by the bus stop on the street you are offered the ride back", /bus back/.test(await prompt()), await prompt());
  const tAway = (await st()).t;
  await page.keyboard.press("KeyF"); await settled("parking_lot");
  const tIn = await page.evaluate(() => window.__game.CITY.t); await frames(200);
  check("the clock is paused while you are away (10 s of play, no time passes), and the lot has its own light back", await page.evaluate(t => window.__game.CITY.t === t && getComputedStyle(document.getElementById("clock")).display === "none" && window.__game.HEMI.intensity === 1.25, tIn) && Math.abs(tIn - tAway) < 1);
  const lotP = await page.evaluate(() => { const g = window.__game; return {p: g.P.p.toArray(), ground: g.P.ground}; });
  check("the ride back leaves you at the lot's bus stop", Math.abs(lotP.p[0] - back.to.arrive[0]) < 0.01 && Math.abs(lotP.p[2] - back.to.arrive[2]) < 0.01, JSON.stringify(lotP));
  await frames(5); await page.keyboard.press("KeyF"); await settled("street");
  check("riding again resumes the clock where it stopped", Math.abs((await st()).t - tIn) < 1);

  // the street is solid and has doors
  const solid = await page.evaluate(() => { const g = window.__game, c = (x, z) => !!g.collide({x, y: 0.02, z}); return {tower: c(-15, -19), grocery: c(15, -17), road: c(0, -30), sidewalk: c(6.5, -30), edge: c(61, -20)}; });
  check("buildings and the edge of the world are solid; road and sidewalk are clear", solid.tower && solid.grocery && solid.edge && !solid.road && !solid.sidewalk, JSON.stringify(solid));

  // slice 2, and the hotel since 2026-11-28: the tower's door opens the hotel's lobby; your apartment is room 301 on floor 3; the clock keeps running inside; the computer; the door back out
  await stand(-6.4, 0.02, -19, Math.PI / 2); await frames(5);
  check("at the tower's door you are offered the tower", /go into the tower/.test(await prompt()), await prompt());
  const tStreet = (await st()).t;
  await page.keyboard.press("KeyF"); check("the tower's door opens the hotel's lobby", await settled("lobby"));
  await page.evaluate(p => window.__game.loadScene("floor_3", {pos: p, face: [0, -1]}), intoApt.from.at); await settled("floor_3"); await frames(5);
  check("on floor 3, at room 301's door you are offered your apartment", /Press F/.test(await page.evaluate(() => window.__game.sceneLinkPrompt())), await page.evaluate(() => window.__game.sceneLinkPrompt()));
  await page.keyboard.press("KeyF"); await settled("apartment");
  const inside = await page.evaluate(() => { const g = window.__game; return {p: g.P.p.toArray(), yaw: g.P.yaw, id: g.S.id}; });
  await frames(10);
  const rl = await page.evaluate(() => { const g = window.__game; return {y: g.P.p.y, ground: g.P.ground, monsters: g.monsters.length, clock: getComputedStyle(document.getElementById("clock")).display, pr: document.getElementById("prompt").textContent}; });
  check("you arrive inside, at the door, facing the room, on the floor", Math.abs(inside.p[0] - APARTMENT.arrive[0]) < 0.01 && Math.abs(inside.p[2] - APARTMENT.arrive[2]) < 0.01 && Math.abs(inside.yaw) < 0.01 && rl.ground && Math.abs(rl.y) < 0.05 && rl.monsters === 0, JSON.stringify({inside, rl}));
  check("the City's clock is on screen and keeps running inside", rl.clock === "block" && (await st()).t > tStreet);
  const tApt = (await st()).t; await frames(100);
  check("5 s of play in the apartment is 5 s on the clock", Math.abs((await st()).t - tApt - 5) < 1);
  const apt = await page.evaluate(() => { const g = window.__game, c = (x, z) => !!g.collide({x, y: 0.02, z}); return {bed: c(-1.8, -1.4), desk: c(1.8, -2.0), wall: c(3.1, 0), middle: c(0, 0), door: c(1.5, 2.1)}; });
  check("the bed, the desk and the walls are solid; the middle of the room and the spot by the door are clear", apt.bed && apt.desk && apt.wall && !apt.middle && !apt.door, JSON.stringify(apt));
  const art = await page.evaluate(() => { const g = window.__game, S = g.S; let baked = 0, lights = 0, screen = false, uv1 = true; S.root.traverse(o => { if (o.isLight) lights++; if (!o.isMesh) return; if (o.material === g.CITY.mats.screen) screen = true; if (o.material.userData && o.material.userData.baked) { baked++; if (!o.material.lightMap || o.material.lightMap.channel !== 1 || !o.geometry.attributes.uv1) uv1 = false; } }); return {n: S.baked, baked, lights, screen, uv1}; });
  check("the apartment is the Blender build: its materials carry the baked light on the second UV set, the page adds no lamp of its own, and the computer's screen is still the page's", art.n >= 20 && art.baked >= 20 && art.uv1 && art.lights === 0 && art.screen, JSON.stringify(art));
  await shot("apartment");
  await stand(APARTMENT.computer.at[0], 0.02, APARTMENT.computer.at[1], 0); await frames(5);
  check("at the desk you are offered the computer", /use the computer/.test(await prompt()), await prompt());
  await page.keyboard.press("KeyF");
  const pc = await page.evaluate(() => ({open: window.__game.PC.open, shown: getComputedStyle(document.getElementById("pc")).display, title: document.getElementById("pc-title").textContent, body: document.getElementById("pc-body").textContent, tabs: document.querySelectorAll("#pc-tabs button").length}));
  check("F opens the computer on the news, which says the day and time", pc.open && pc.shown === "flex" && pc.title === "NEWS" && /Day 1, \d\d:\d\d\./.test(pc.body) && pc.tabs === 7, JSON.stringify(pc));
  await shot("computer");
  const tPc = (await st()).t, pPc = await page.evaluate(() => window.__game.P.p.toArray());
  await page.evaluate(() => { window.__game.keys.KeyW = true; }); await frames(60); await page.evaluate(() => { window.__game.keys.KeyW = false; });
  check("while you read, you do not walk and the clock waits", Math.abs((await st()).t - tPc) < 0.5 && (await page.evaluate(() => window.__game.P.p.toArray())).every((v, i) => Math.abs(v - pPc[i]) < 1e-6));
  await page.keyboard.press("Digit3");
  const jobs = await page.evaluate(() => ({title: document.getElementById("pc-title").textContent, body: document.getElementById("pc-body").textContent}));
  check("key 3 shows the job search: the five Hallam Row jobs, all hiring (the Intern from slice 3, the other four from slice 6)", jobs.title === "JOB SEARCH" && /666 HALLAM ROW: The Intern/.test(jobs.body) && /41 HALLAM ROW: Trash truck worker/.test(jobs.body) && (jobs.body.match(/hiring: apply below/g) || []).length === 5 && !/not hiring yet/.test(jobs.body), jobs.body);
  await page.click('#pc-tabs button[data-p="mail"]');
  check("the tabs can be clicked", await page.evaluate(() => document.getElementById("pc-title").textContent === "MAIL"));
  await page.keyboard.press("Escape");
  check("Escape closes it and you can walk again", await page.evaluate(() => !window.__game.PC.open && getComputedStyle(document.getElementById("pc")).display === "none"));
  await frames(20); check("the clock runs again", (await st()).t > tPc + 0.5);
  await page.evaluate(([a]) => { window.__game.CITY.t = a; }, [secondsAt(23)]); await frames(10); await page.keyboard.press("KeyF"); await page.keyboard.press("Digit2");
  check("at 23:00 the news says the stores are shut for the night", await page.evaluate(() => /closed for the night/.test(document.getElementById("pc-body").textContent)));
  await page.keyboard.press("Escape");
  await page.evaluate(([a]) => { window.__game.CITY.t = a; }, [secondsAt(12)]);
  await stand(APARTMENT.door.at[0], 0.02, APARTMENT.door.at[1] - 0.4, Math.PI); await frames(5);
  check("by the door you are offered the corridor", /go out to the corridor/.test(await prompt()), await prompt());
  await page.keyboard.press("KeyF"); await settled("floor_3");
  const corr = await page.evaluate(() => window.__game.P.p.toArray());
  check("the door leads back to floor 3's corridor, by room 301", Math.hypot(corr[0] - outApt.to.arrive[0], corr[2] - outApt.to.arrive[2]) < 0.05, JSON.stringify(corr));
  const lobbyAt = (await page.evaluate(() => fetch("world/lobby.json").then(r => r.json()))).links.find(l => l.door === "street").at;
  await page.evaluate(p => window.__game.loadScene("lobby", {pos: p, face: [1, 0]}), lobbyAt); await settled("lobby"); await frames(5);
  await page.keyboard.press("KeyF"); await settled("street");
  const out = await page.evaluate(() => { const g = window.__game; return {p: g.P.p.toArray(), yaw: g.P.yaw, opts: getComputedStyle(document.getElementById("pc")).display}; });
  check("the lobby's front doors lead back to the tower's front on the street, and the computer is gone", Math.abs(out.p[0] - TOWER_FRONT.arrive[0]) < 0.01 && Math.abs(out.p[2] - TOWER_FRONT.arrive[2]) < 0.01 && out.opts === "none", JSON.stringify(out));
  check("the tower's links are the manifest's", !!intoTower && intoTower.to.scene === "lobby" && lobbyOut.to.scene === "street" && intoApt.to.scene === "apartment" && outApt.to.scene === "floor_3");

  // the night rule, first half: at 20:00 the stores close
  await stand(6.4, 0.02, -41, -Math.PI / 2);
  await page.evaluate(([a]) => { window.__game.CITY.t = a; }, [secondsAt(19.97)]); await frames(10);
  s = await st();
  check("at 19:58 the stores are open and a door tells you what is behind it", s.open && /^19:5/.test(s.clockText) && (await closedDoors()).length === 0 && /108 HALLAM ROW: press F/.test(await prompt()), JSON.stringify(s) + await prompt());
  await frames(40);                              // 2 s: past 20:00
  s = await st();
  const shut = await closedDoors();
  check("at 20:00 the stores close: shutters down, clock says so, doors refuse", !s.open && s.phase === "evening" && /STORES CLOSED/.test(s.sub) && shut.length === 7 && !shut.includes("tower"), JSON.stringify({s, shut}));
  check("the closed door says closed, and F gives the reason", /closed/.test(await prompt()) && (await (async () => { await page.keyboard.press("KeyF"); return page.evaluate(() => document.getElementById("toast").textContent); })()).includes("closed"));
  const dusk = await page.evaluate(() => window.__game.HEMI.intensity);
  await page.evaluate(([a]) => { window.__game.CITY.t = a; }, [secondsAt(23)]); await frames(10); await shot("street_night");
  const late = await page.evaluate(() => ({light: window.__game.HEMI.intensity, sub: document.getElementById("clock").lastChild.textContent}));
  check("by night the sky is dark, the apartment tower stays open and the stores stay shut", noon.light > late.light * 4 && dusk < noon.light && /STORES CLOSED/.test(late.sub), JSON.stringify({noon, dusk, late}));
  await page.evaluate(([a]) => { window.__game.CITY.t = a; }, [secondsAt(9.02, 2)]); await frames(10);
  check("the next morning at 09:00 they open again, on day 2", (await closedDoors()).length === 0 && (await st()).day === 2, JSON.stringify(await st()));
  // slice 2b, the night danger: from midnight the stalker walks the street. It freezes when you look at it, creeps when you do not, cannot be killed, and a blackout wakes you at 06:00.
  const stk = () => page.evaluate(() => { const g = window.__game, s = g.CITY.st; return {active: s.active, x: s.x, z: s.z, d: Math.hypot(s.x - g.P.p.x, s.z - g.P.p.z), id: g.S.id, mon: g.monsters.length, mesh: !!(g.CITY.mesh && g.CITY.mesh.visible)}; });
  const setT = h => page.evaluate(([a]) => { window.__game.CITY.t = a; }, [secondsAt(h, 2)]);
  await setT(12); await stand(0, 0.02, -60, Math.PI); await frames(250);
  check("by day there is no stalker", !(await stk()).active);
  await setT(23); await frames(250);
  check("in the grace period (23:00) there is still no stalker", !(await stk()).active);
  await setT(0.05); await stand(0, 0.02, -60, Math.PI); await frames(10);
  check("at midnight the warning shows and the clock says to get home", /GET HOME/.test((await st()).sub) && /Midnight/.test(await page.evaluate(() => document.getElementById("toast").textContent)), (await st()).sub);
  check("it does not appear at once", !(await stk()).active);
  await frames(140);                                                                                   // 7 s: past its 6 s wait
  let k = await stk();
  check("after a few seconds it appears up the street behind you, out of your sight, and it is not one of the floor's monsters", k.active && k.id === "street" && k.z < -60 && k.d >= 14 && k.d <= 30 && k.mon === 0 && k.mesh, JSON.stringify(k));
  const d0 = k.d; await frames(20);                                                                    // 1 s with your back to it
  k = await stk();
  check("with your back to it, it creeps closer (about 5.5 m a second)", d0 - k.d > 4 && d0 - k.d < 6.5, `${d0} -> ${k.d}`);
  await page.evaluate(() => { const g = window.__game; g.P.yaw = Math.atan2(-(g.CITY.st.x - g.P.p.x), -(g.CITY.st.z - g.P.p.z)); });   // turn and face it
  await new Promise(r => setTimeout(r, 400)); await shot("stalker");
  const dSeen = (await stk()).d; await frames(60);
  check("while you look at it, it does not move", Math.abs((await stk()).d - dSeen) < 1e-6, `${dSeen} -> ${(await stk()).d}`);
  await page.evaluate(() => { window.__game.P.yaw += Math.PI; });                                       // look away
  await frames(20);
  check("look away and it moves again", dSeen - (await stk()).d > 3);
  // night: no bus, apartment safe, bed
  await stand(3.6, 0.02, 4.0, 0); await page.evaluate(() => { const g = window.__game; g.CITY.st = {active: false, x: 0, z: 0, wait: 99}; }); await frames(5);
  check("by the bus stop at night: the bus does not run", /does not run at night/.test(await prompt()), await prompt());
  await page.keyboard.press("KeyF"); await frames(5);
  check("F does not ride it", (await stk()).id === "street" && /does not run at night/.test(await page.evaluate(() => document.getElementById("toast").textContent)));
  // caught: put it next to you with your back turned
  await stand(0, 0.02, -60, Math.PI); await frames(2);
  await page.evaluate(() => { const g = window.__game; g.CITY.st = {active: true, x: 0, z: -62, wait: 0}; });
  await frames(12);
  await settled("apartment");
  const woke = await page.evaluate(() => { const g = window.__game, s = g.cityState(); return {id: g.S.id, hour: s.hour, day: s.day, p: g.P.p.toArray(), active: g.CITY.st.active}; });
  check("caught: you wake in your apartment at 06:00 on the same day, and it is gone", woke.id === "apartment" && Math.abs(woke.hour - 6) < 0.05 && woke.day === 2 && !woke.active && Math.abs(woke.p[0] - APARTMENT.arrive[0]) < 0.01, JSON.stringify(woke));
  await page.waitForFunction(() => /dark|Dawn/.test(document.getElementById("toast").textContent));
  await setT(1); await frames(250);
  check("in the apartment at 01:00 you are safe: nothing appears, and the clock says so", !(await stk()).active && /SAFE INSIDE/.test((await st()).sub));
  // the bed
  await stand(bedUse.at[0], 0.02, bedUse.at[1], 0); await frames(5);
  check("by the bed you are offered sleep", /sleep until morning/.test(await prompt()), await prompt());
  await page.keyboard.press("KeyF"); await frames(5);
  s = await st();
  check("at 01:00 the bed skips to 06:00, still day 2", Math.abs(s.hour - 6) < 0.1 && s.day === 2, JSON.stringify(s));
  await setT(12); await frames(5); await page.keyboard.press("KeyF");
  check("by day you are not tired, and the clock did not move", /not tired/.test(await page.evaluate(() => document.getElementById("toast").textContent)) && Math.abs((await st()).hour - 12) < 0.1);
  await setT(22); await frames(5); await page.keyboard.press("KeyF"); await frames(5);
  s = await st();
  check("at 22:00 on day 2 the bed skips to 06:00 on day 3", Math.abs(s.hour - 6) < 0.1 && s.day === 3, JSON.stringify(s));
  // the viaduct's gate at the street's north end (#140): F there takes you through to the street of jobs, and its way back brings you out in front of the gate
  const via = REGISTRY.linkFrom("street", "viaduct"), viaBack = REGISTRY.linkFrom("street_of_jobs", "street");
  await page.evaluate(() => window.__game.loadScene("street", {pos: [0, 0, -140], face: [0, 1]})); await settled("street");
  await stand(via.from.at[0], 0.02, via.from.at[2], 0); await frames(5);
  check("at the viaduct's gate you are offered the way on north", /Hallam Row goes on north/.test(await prompt()), await prompt());
  await page.keyboard.press("KeyF"); await settled("street_of_jobs");
  const sj = await page.evaluate(() => window.__game.P.p.toArray());
  check("the gate takes you to the street of jobs, at its arrival", Math.hypot(sj[0] - via.to.arrive[0], sj[2] - via.to.arrive[2]) < 0.05, JSON.stringify(sj));
  const viaOut = (await page.evaluate(() => window.__game.S.sceneLinks)).find(x => x.door === "street");
  await page.evaluate(p => { const g = window.__game; g.teleport(p); g.P.v.set(0, 0, 0); }, viaOut.at); await page.evaluate(() => window.__game.doAction()); await settled("street");
  const sb = await page.evaluate(() => window.__game.P.p.toArray());
  check("and its way back brings you out in front of the gate", Math.hypot(sb[0] - viaBack.to.arrive[0], sb[2] - viaBack.to.arrive[2]) < 0.05, JSON.stringify(sb));
  check("no page errors", errors.length === 0, errors.join(" | "));
} finally { await browser.close(); await srv.close(); }
process.exit(failed ? 1 : 0);
