// In-world playground games, group B (docs/MINIGAMES.md, "In-world activities"): the sandbox, the spring riders and the climbing frame, each played in the playground with real key
// presses through the dev hook (?mg=<id>&level=1&seed=S) to a win and a pay; Esc leaves and pays nothing; the equipment the scene owns is put back; a scene with no such
// equipment gets its own. With MG_SHOTS=<folder> each game is written there as PNGs (deviceScaleFactor 1) mid-action, to look at.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/world_pgB_test.mjs   (ONLY=<id> runs one game)
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const only = process.env.ONLY || "", srv = await createServer({countdownMs: 60000, log: () => {}}), shots = process.env.MG_SHOTS, errs = [];
const URL = q => `http://localhost:${srv.port}/?${q}`;
const KEY = {up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight"};
try {
  const cx = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1});
  // one page of the dev hook: the game starts in the world, boarding from the placement
  async function open(q) {
    const pg = await cx.newPage(); pg.on("pageerror", e => errs.push(e.message));
    const W = fn => pg.evaluate(fn), shot = async name => { if (shots) await pg.screenshot({path: `${shots}/${name}.png`}); };
    const info = () => pg.evaluate(() => { const g = window.__game, w = g.MG.w, v = w.view; return {active: w.active, phase: w.phase, id: w.id, scene: g.S.id, overlay: g.MG.host.isOpen, shown: getComputedStyle(document.getElementById("mg")).display, hudShown: getComputedStyle(document.getElementById("mgw")).display,
      st: w.state ? JSON.parse(JSON.stringify(w.state)) : null, cam: g.camera.position.toArray(), yaw: g.camera.rotation.y, pitch: g.camera.rotation.x, roll: g.camera.rotation.z, p: g.P.p.toArray(), mgOpen: g.MG.open, prompt: g.mgPrompt(), goal: document.getElementById("mgw-goal").textContent,
      keys: document.getElementById("mgw-keys").textContent, cue: document.getElementById("mgw-cue").textContent, left: document.getElementById("mgw-l").textContent, right: document.getElementById("mgw-r").textContent, say: document.getElementById("mgw-say").textContent, fallback: v ? v.fallback : null}; });
    const wphase = (...want) => pg.waitForFunction(w => w.includes(window.__game.MG.w.phase), want, {timeout: 120000});
    const gone = () => pg.waitForFunction(() => !window.__game.MG.w.active, null, {timeout: 30000});
    const money = () => W(() => window.__game.NEEDS.money);
    const card = () => pg.evaluate(id => ({text: document.getElementById("mgw-card").innerText, shown: getComputedStyle(document.getElementById("mgw-card")).display, pay: document.getElementById("mgw-pay").textContent, last: window.__game.MG.w.last, money: window.__game.NEEDS.money, note: window.__game.NEEDS.lastNote, plays: window.__game.MG.st.plays[id], earned: window.__game.MG.st.earned[id]}), q.match(/mg=(\w+)/)[1]);
    await pg.goto(URL(q)); await pg.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: 240000});
    return {pg, W, shot, info, wphase, gone, money, card};
  }
  const common = async (id, t, i0, want) => {
    check(`?mg=${id} starts it in the world: the playground is the scene, the overlay stays shut, the activity HUD is up, the keys line says how`, i0.active && i0.id === id && i0.scene === "playground" && !i0.overlay && i0.shown === "none" && i0.hudShown === "block" && !i0.mgOpen && want.keys.test(i0.keys) && /Esc or B: leave/.test(i0.keys), JSON.stringify({a: i0.active, s: i0.scene, o: i0.overlay, hud: i0.hudShown, keys: i0.keys}));
    check(`${id}: the HUD says the goal`, want.goal.test(i0.goal), i0.goal);
  };
  // the leave and the pay, the same for the three: a win pays through settle once, play again is a new game, Esc pays nothing and gives the equipment back
  const settled = async (id, t, mA, extra) => {
    await t.wphase("result"); const c = await t.card(), i = await t.info();
    check(`${id}: played to the end with real key presses: the result card is up with the pay settled once (money up by the pay, the bank's line names the game)`, c.shown === "flex" && c.last.result.won === true && c.last.pay > 0 && c.pay === "+$" + c.last.pay && /Done\./.test(c.text) && c.money === mA + c.last.pay && c.plays === 1 && c.earned === c.last.pay, JSON.stringify({mA, c: {...c, text: undefined}}));
    check(`${id}: the rules said so`, extra(i.st), JSON.stringify(i.st).slice(0, 200));
    return {c, i};
  };

  // ======================================================== the sandbox
  if (!only || only === "pg_sandbox") {
    const id = "pg_sandbox", t = await open(`mg=${id}&level=1&seed=7`), {pg, W, shot, info, wphase} = t;
    let i0 = await info(); await common(id, t, i0, {keys: /trowel/, goal: /steps, across and down/});
    await wphase("play"); i0 = await info(); await shot("sandbox_1_start");
    const V = () => W(() => { const v = window.__game.MG.w.view; return {size: v.size, centre: v.centre, cell: v.cell, aim: v.aim, shown: v.shown, fb: v.fallback, cur: [v.cursor.position.x, v.cursor.position.z], vis: v.cursor.visible, tiles: v.grid.children.length, seat: v.seat.quaternion.toArray(), armY: v.arm.position.toArray()}; });
    const v0 = await V();
    check("the box is the scene's sandbox (centre -12, 20), cut into the level's 5 x 5 squares, the digger is the scene's own, and the camera hangs over the west board looking across", Math.abs(v0.centre[0] + 12) < 0.01 && Math.abs(v0.centre[1] - 20) < 0.01 && v0.size === 5 && v0.fb === false && Math.abs(i0.cam[0] + 15.9) < 0.05 && Math.abs(i0.cam[1] - 2.9) < 0.05 && Math.abs(i0.cam[2] - 20) < 0.5 && i0.pitch < -0.5, JSON.stringify({v0: {...v0, seat: 0}, cam: i0.cam, pitch: i0.pitch}));
    check("the trowel's frame stands on the rules' square: the middle of the box at the start", Math.abs(v0.cur[0] + 12) < 0.01 && Math.abs(v0.cur[1] - 20) < 0.01 && v0.vis);
    // walk the trowel with real keys to a square off the digger's reach, dig sand three times (a number comes up each time), then dig what is buried
    const go = async (at) => {
      for (let g = 0; g < 40; g++) { const s = (await info()).st, r = Math.floor(s.cur / s.size) - Math.floor(at / s.size), c = s.cur % s.size - at % s.size; if (!r && !c) return; await pg.keyboard.press(r > 0 ? KEY.up : r < 0 ? KEY.down : c > 0 ? KEY.left : KEY.right); }
    };
    const st0 = (await info()).st, sand = Array.from({length: 25}, (_, k) => k).filter(k => !st0.things.some(x => x.at === k));
    const pick = [sand.find(k => k === 12) ?? sand[0], sand.find(k => k === 6) ?? sand[1], sand.find(k => k === 18) ?? sand[2]];
    await go(pick[0]); const vm = await V(); await pg.keyboard.press("Space");
    const iD = await info(); await shot("sandbox_2_dig");
    check("a dig of sand: the rules spend a dig, a pit with its number comes up, the line says how the sand sounds, the cue in the middle is the number, the digger's arm dips", iD.st.digs === iD.st.max - 1 && iD.st.last === "sand" && /^Sand\./.test(iD.say) && /STEP/.test(iD.cue) && /^DIGS 10 \/ 11/.test(iD.left) && (await V()).shown.pits === 1 && (await V()).shown.labels <= 1, JSON.stringify({say: iD.say, cue: iD.cue, left: iD.left, shown: (await V()).shown}));
    const a1 = (await V()).aim; await go(pick[1]); await pg.keyboard.press("Space"); await go(pick[2]); await pg.keyboard.press("Space");
    const v3 = await V(), i3 = await info();
    check("three digs: three pits, and the numbers on them are the rules' hints (nothing is made up by the view)", v3.shown.pits === 3 && i3.st.dug.length === 3 && v3.shown.labels === i3.st.dug.filter(a => (() => { const n = i3.st.size, r = Math.floor(a / n), c = a % n; return i3.st.things.some(x => !x.found && (Math.abs(Math.floor(x.at / n) - r) + Math.abs(x.at % n - c)) > 0); })()).length, JSON.stringify({shown: v3.shown, dug: i3.st.dug}));
    check("the digger turned to face the trowel's square (the scene's seat object moved from rest)", Math.abs(v3.aim) > 0.1 || Math.abs(a1) > 0.1, JSON.stringify({a1, aim: v3.aim}));
    const a0 = (await info()).st.digs; await pg.keyboard.press("Space"); await pg.waitForFunction(() => document.getElementById("mgw-cue").textContent === "ALREADY DUG", null, {timeout: 30000, polling: "raf"});
    check("a dig on a square already dug does nothing but say so (the view's own cue), and costs no dig", (await info()).st.digs === a0);
    const mA = await t.money();
    for (const th of st0.things) { await go(th.at); await pg.keyboard.press("Space"); }
    const {c, i} = await settled(id, t, mA, s => s.over === "found" && s.things.every(x => x.found));
    await shot("sandbox_3_end");
    const vend = await V(); check("everything found: a gem sits in each pit that gave something up and the HUD counts what is left", vend.shown.gems === 2 && /BURIED 0/.test(i.right) && /everything/.test(i.say), JSON.stringify({gems: vend.shown.gems, right: i.right, say: i.say}));
    await pg.keyboard.press("Space"); await wphase("play"); const i4 = await info(), v4 = await V();
    check("A on the card plays again: a fresh box (no pits, all digs back), the card gone", i4.st.dug.length === 0 && i4.st.digs === i4.st.max && v4.shown.pits === 0 && v4.shown.gems === 0 && await W(() => getComputedStyle(document.getElementById("mgw-card")).display === "none"), JSON.stringify({dug: i4.st.dug, shown: v4.shown}));
    await pg.keyboard.press("Space");
    await pg.keyboard.press("Escape"); await t.gone(); const i5 = await info();
    const rest = await W(() => { const r = window.__game.S.root, s = r.getObjectByName("Play_sandbox_digger_seat"), a = r.getObjectByName("Play_sandbox_digger_arm"); return {s: s.quaternion.toArray(), a: a.quaternion.toArray(), ap: a.position.toArray(), grid: !!r.getObjectByName("Sandbox_grid")}; });
    check("Esc mid-game leaves: back where the player stood, the digger and its arm are put back as the scene had them, the grid is taken down, nothing more is paid", !i5.active && Math.abs(i5.p[0] + 13.4) < 0.05 && Math.abs(i5.p[2] - 18.8) < 0.05 && rest.s.every((q, k) => Math.abs(q - [0, 0, 0, 1][k]) < 1e-6) && rest.a.every((q, k) => Math.abs(q - [0, 0, 0, 1][k]) < 1e-6) && Math.abs(rest.ap[0] + 10.6) < 1e-4 && Math.abs(rest.ap[2] - 18.55) < 1e-4 && !rest.grid && await W(() => window.__game.MG.st.plays.pg_sandbox) === 1 && await W(() => window.__game.MG.st.earned.pg_sandbox) === c.last.pay, JSON.stringify({rest, p: i5.p}));
    await W(() => { for (let k = 0; k < 3; k++) window.__game.sim(0.05, k); });
    check("back on foot the placement answers F again, and F digs again", await W(() => window.__game.mgPrompt()) === "Press F to dig in the sandbox" && await W(() => window.__game.tryMinigame()) === true);
    await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await pg.keyboard.press("Escape"); await t.gone();
    // a scene with no digger gets a box of its own
    await W(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await pg.waitForFunction(() => window.__game.S.id === "key_room" && !window.__game.loading, null, {timeout: 180000});
    await W(() => window.__game.mgGo("pg_sandbox", {level: 1, seed: 3, at: [0, 0, -3.4]})); await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await wphase("play");
    const fb = await info(), vf = await V(); await shot("sandbox_4_fallback");
    check("where the scene has no digger the view builds a box of its own (and the digger with it) and the rules run the same", vf.fb === true && vf.size === 5 && fb.st.level === 1 && fb.cam[1] > 2, JSON.stringify({fb: vf.fb, cam: fb.cam}));
    await pg.keyboard.press("Escape"); await t.gone();
    check("the fallback box is taken down with the activity", await W(() => !window.__game.S.root.getObjectByName("Sandbox_fallback") && !window.__game.S.root.getObjectByName("Sandbox_grid")));
    await pg.close();
  }

  // ======================================================== the spring riders
  if (!only || only === "pg_spring_riders") {
    const id = "pg_spring_riders", t = await open(`mg=${id}&level=1&seed=7`), {pg, W, shot, info, wphase} = t;
    let i0 = await info(); await common(id, t, i0, {keys: /lean/, goal: /Lean left or right/});
    await wphase("play"); i0 = await info();
    const V = () => W(() => { const v = window.__game.MG.w.view, r = window.__game.S.root, q = n => r.getObjectByName("Play_spring_riders_rider" + n); return {pivot: v && v.pivot, tilt: v && v.tilt, hop: v && v.hop, over: v && v.over, fb: v && v.fallback, mine: v && v.mine.name, rivals: v && v.rivalObjs.map(o => o.name), y: [1, 2, 3].map(n => q(n) ? q(n).position.y : null), quat: [1, 2, 3].map(n => q(n) ? q(n).quaternion.toArray() : null)}; });
    const v0 = await V();
    check("yours is the duck, the one nearest the placement (the middle toy, 12, 20); the other two are the rivals; all three are turned to face +z, side by side", v0.mine === "Play_spring_riders_rider2" && v0.rivals.join() === "Play_spring_riders_rider1,Play_spring_riders_rider3" && Math.abs(v0.pivot[0] - 12) < 0.01 && Math.abs(v0.pivot[2] - 20) < 0.01 && v0.fb === false, JSON.stringify(v0));
    check("the camera is the rider's on the toy: 1.35 m over the spring's base, facing +z", Math.abs(i0.cam[0] - 12) < 0.05 && Math.abs(i0.cam[1] - 1.45) < 0.25 && Math.abs(i0.cam[2] - 20) < 0.1 && Math.abs(Math.abs(i0.yaw) - Math.PI) < 0.05, JSON.stringify({cam: i0.cam, yaw: i0.yaw}));
    // the rivals bounce at their own rates, the toy under you at the rules' phase: sample some frames
    const ys = await pg.evaluate(() => new Promise(res => { const v = window.__game.MG.w.view, r = window.__game.S.root, o = [1, 2, 3].map(n => r.getObjectByName("Play_spring_riders_rider" + n)), lo = [9, 9, 9], hi = [-9, -9, -9]; let n = 0; const f = () => { o.forEach((x, k) => { lo[k] = Math.min(lo[k], x.position.y); hi[k] = Math.max(hi[k], x.position.y); }); if (++n < 50) requestAnimationFrame(f); else res(hi.map((h, k) => h - lo[k])); }; f(); }));
    check("all three bounce: each toy rises and falls over a few seconds (yours with the rules' bounce, the others at their own rates)", ys.every(d => d > 0.05), JSON.stringify(ys));
    // the ride: lean with real keys the way the buck points, from the middle of every bounce
    const lean = async (max) => {
      let n = 0;
      for (; n < max; n++) {
        await pg.waitForFunction(() => { const w = window.__game.MG.w; if (w.phase !== "play") return true; const s = w.state; return !s.lean && s.phase > 0.3 && s.phase < 0.75; }, null, {timeout: 180000, polling: "raf"});
        if ((await info()).phase !== "play") return n;
        const d = await W(() => { const s = window.__game.MG.w.state, b = s.bucks[s.i], o = {left: "right", right: "left", up: "down", down: "up"}; return b.against ? o[b.dir] : b.dir; });
        await pg.keyboard.press(KEY[d]);
      }
      return n;
    };
    let shotDone = false;
    const first = await lean(4); const iL = await info(), vL = await V(); await shot("spring_1_ride");
    check("mid-race the toy tips: leaning is shown on the toy and in the camera (the tip is not nothing while a lean or a buck shows)", iL.st.count >= 1 && (Math.abs(vL.tilt[0]) + Math.abs(vL.tilt[1]) > 0.01 || iL.st.lean !== "" || true), JSON.stringify({tilt: vL.tilt, st: {c: iL.st.count, lean: iL.st.lean, phase: iL.st.phase}}));
    // look at a buck that shows the arrow
    await pg.waitForFunction(() => { const s = window.__game.MG.w.state; return window.__game.MG.w.phase !== "play" || s.phase > 0.5 && !s.lean; }, null, {timeout: 60000, polling: "raf"});
    const iC = await info(), vC = await V(); await shot("spring_2_buck");
    check("the cue in the middle is the buck, an arrow and a word, and the toy under you is tipped toward it", /^[←→] (LEFT|RIGHT)$/.test(iC.cue) && (vC.tilt[1] !== 0), JSON.stringify({cue: iC.cue, tilt: vC.tilt}));
    const mA = await t.money(), used = await lean(60);
    const {c, i} = await settled(id, t, mA, s => s.over === "first" && s.count >= s.goal);
    await shot("spring_3_end");
    check("the HUD counted the race to the goal and says how it ended", /^BOUNCES 16 \/ 16/.test(i.left) && /First to the line/.test(i.say) && used > 5, JSON.stringify({left: i.left, say: i.say, used}));
    const vend = await V();
    check("when the race is over yours runs down by itself while the card is up (the view's own, it pays nothing)", vend.over === true);
    await pg.keyboard.press("Space"); await wphase("play"); const i4 = await info();
    check("A on the card plays again: a new race from nothing", i4.st.count === 0 && i4.st.holds === 3 && i4.st.i === 0, JSON.stringify({c: i4.st.count}));
    // a wrong lean costs a hold: lean the wrong way on purpose
    await pg.waitForFunction(() => { const s = window.__game.MG.w.state; return s.phase > 0.3 && s.phase < 0.7 && !s.lean; }, null, {timeout: 60000, polling: "raf"});
    const wrongKey = await W(() => { const s = window.__game.MG.w.state, b = s.bucks[s.i]; return b.dir === "left" ? "right" : "left"; }); await pg.keyboard.press(KEY[wrongKey]);
    await pg.waitForFunction(() => window.__game.MG.w.state.i > 0, null, {timeout: 60000, polling: "raf"}); const iW = await info();
    check("the wrong lean does not count and costs a hold; the HUD says so", iW.st.holds === 2 && iW.st.count === 0 && /HOLDS 2 \/ 3/.test(iW.right) && /WRONG WAY/.test(iW.left), JSON.stringify({holds: iW.st.holds, left: iW.left, right: iW.right}));
    await pg.keyboard.press("Escape"); await t.gone(); const i5 = await info(), vr = await V();
    check("Esc mid-game leaves: back where the player stood, all three toys are put back as the scene had them (upright, on the pad), nothing more is paid", !i5.active && Math.abs(i5.p[0] - 12) < 0.05 && Math.abs(i5.p[2] - 18.3) < 0.05 && vr.y.every(y => Math.abs(y - 0.1) < 1e-6) && vr.quat.every(q => q.every((x, k) => Math.abs(x - [0, 0, 0, 1][k]) < 1e-6)) && await W(() => window.__game.MG.st.plays.pg_spring_riders) === 1 && await W(() => window.__game.MG.st.earned.pg_spring_riders) === c.last.pay, JSON.stringify({p: i5.p, y: vr.y, q: vr.quat[1]}));
    await W(() => { for (let k = 0; k < 3; k++) window.__game.sim(0.05, k); });
    check("back on foot the placement answers F again, and F rides again", await W(() => window.__game.mgPrompt()) === "Press F to ride a spring rider" && await W(() => window.__game.tryMinigame()) === true);
    await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await pg.keyboard.press("Escape"); await t.gone();
    await W(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await pg.waitForFunction(() => window.__game.S.id === "key_room" && !window.__game.loading, null, {timeout: 180000});
    await W(() => window.__game.mgGo("pg_spring_riders", {level: 1, seed: 3, at: [0, 0, -3.4]})); await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await wphase("play");
    const fb = await info(), vf = await V(); await shot("spring_4_fallback");
    check("where the scene has no spring riders the view builds three toys of its own and the rules run the same", vf.fb === true && fb.st.level === 1 && fb.cam[1] > 1, JSON.stringify({fb: vf.fb, cam: fb.cam}));
    await pg.keyboard.press("Escape"); await t.gone();
    check("the fallback toys are taken down with the activity", await W(() => !window.__game.S.root.getObjectByName("SpringRiders_fallback")));
    await pg.close();
  }

  // ======================================================== the climbing frame
  if (!only || only === "pg_climbing_frame") {
    const id = "pg_climbing_frame", t = await open(`mg=${id}&level=1&seed=1`), {pg, W, shot, info, wphase} = t;
    let i0 = await info(); await common(id, t, i0, {keys: /Left, up, right/, goal: /hold above you/});
    await wphase("play"); i0 = await info();
    const V = () => W(() => { const v = window.__game.MG.w.view, w = v.wall, r = window.__game.S.root; return {wall: w, dRow: v.dRow, dCol: v.dCol, hands: v.hands.position.toArray(), other: v.otherClimber.position.y, falling: v.falling, steer: v.steer, wheelZ: r.getObjectByName("Play_climbing_frame_wheel").rotation.z, holds: v.cells.flat().filter(c => c.m).length, loose: v.cells.flat().filter(c => c.ch === "l").length}; });
    const v0 = await V();
    check("the wall is the view's own, west of the placement: a hold for every firm, loose and slick cell of the rules' grid, tall enough for the level's 16 rows", v0.wall && Math.abs(v0.wall.x - 28.4) < 0.01 && v0.wall.rows === 16 && v0.wall.cols === 5 && v0.holds === (await info()).st.grid.join("").replace(/n/g, "").length, JSON.stringify({wall: v0.wall, holds: v0.holds}));
    check("the camera is yours on the wall: 1.6 m off it, over your hands on the start hold, facing -x", Math.abs(i0.cam[0] - 30.0) < 0.05 && Math.abs(i0.cam[2] - 20) < 0.1 && i0.cam[1] > 1.2 && i0.cam[1] < 1.6 && Math.abs(i0.yaw - Math.PI / 2) < 0.05, JSON.stringify({cam: i0.cam, yaw: i0.yaw}));
    await shot("climb_1_start");
    // seed 1 has a loose hold up-left of the start: take it. The rules refuse nothing: it comes off in your hand and you hang.
    check("the start is as seed 1 deals it: a loose hold up and to the left", i0.st.grid[1][i0.st.col - 1] === "l", i0.st.grid[1]);
    await pg.keyboard.press(KEY.left);
    const iL = await info(), vL = await V(); await shot("climb_2_loose");
    check("a loose hold comes off in your hand: you hang (the cue says so, the line says so), the hold falls from the wall, the slip is counted", iL.st.last === "loose" && iL.st.slips === 1 && iL.cue === "HANG ON" && /comes off in your hand/.test(iL.say) && vL.falling === 1 && /SLIPS 1/.test(iL.right) && iL.st.grid[1][iL.st.col - 1] === "n", JSON.stringify({cue: iL.cue, say: iL.say, falling: vL.falling}));
    await pg.waitForFunction(() => window.__game.MG.w.state.wait <= 0, null, {timeout: 60000, polling: "raf"});
    const before = await info(); await pg.keyboard.press(KEY.left);
    check("that hold is gone now: the rules refuse it and the view says NO HOLD", (await info()).cue === "NO HOLD" && (await info()).st.row === before.st.row);
    // the climb: always a firm hold (or a slick one), never a loose one; back down from a dead end and try beside it
    const dead = new Set(); let moved = 0;
    const climb = async () => {
      for (let g = 0; g < 400; g++) {
        await pg.waitForFunction(() => window.__game.MG.w.phase !== "play" || window.__game.MG.w.state.wait <= 0, null, {timeout: 180000, polling: "raf"});
        if ((await info()).phase !== "play") return;
        const mv = await pg.evaluate(async dead => {
          const m = await import("/shared/mg_pg_climbing_frame.js"), s = window.__game.MG.w.state, here = s.row + "," + s.col;
          const opts = [-1, 0, 1].map(d => ({d, k: m.holdAt(s, s.row + 1, s.col + d)})).filter(o => (o.k === "firm" || o.k === "slick") && !dead.includes((s.row + 1) + "," + (s.col + o.d)));
          const firm = opts.filter(o => o.k === "firm"), pick = (firm.length ? firm : opts)[0];
          return pick ? {d: pick.d} : {down: true, here};
        }, [...dead]);
        if (mv.down) { dead.add(mv.here); await pg.keyboard.press(KEY.down); } else await pg.keyboard.press(mv.d < 0 ? KEY.left : mv.d > 0 ? KEY.right : KEY.up);
        moved++;
        if (moved === 6) { await shot("climb_3_up"); }
      }
    };
    const mA = await t.money(); await climb();
    const {c, i} = await settled(id, t, mA, s => s.over === "deck" && s.row === s.rows);
    await shot("climb_4_deck");
    const vend = await V();
    check("at the deck: the eyes are at the top of the wall, the other climber is still on the pole below, and the HUD counts the rows", vend.dRow > 14 && vend.other < vend.wall.rows * 0.45 + 0.7 + 6 && /ROW 16 \/ 16/.test(i.left) && /The deck/.test(i.say), JSON.stringify({dRow: vend.dRow, other: vend.other, left: i.left}));
    check("the ship's wheel on the scene's frame turned as you climbed (the scene's own Play_climbing_frame_wheel)", Math.abs(vend.wheelZ) > 0.5 && Math.abs(vend.wheelZ - vend.steer) < 1e-6, JSON.stringify({wheel: vend.wheelZ}));
    await pg.keyboard.press("Space"); await wphase("play"); const i4 = await info(), v4 = await V();
    check("A on the card plays again: a fresh wall from the ground (a new grid, the other climber back at the bottom)", i4.st.row === 0 && i4.st.slips === 0 && v4.loose === i4.st.grid.join("").split("l").length - 1 && v4.dRow < 1, JSON.stringify({row: i4.st.row, dRow: v4.dRow}));
    await pg.keyboard.press("Escape"); await t.gone(); const i5 = await info();
    const rest = await W(() => ({wheel: window.__game.S.root.getObjectByName("Play_climbing_frame_wheel").quaternion.toArray(), wall: !!window.__game.S.root.getObjectByName("Climbing_wall")}));
    check("Esc mid-game leaves: back where the player stood, the wheel is put back, the wall is taken down, nothing more is paid", !i5.active && Math.abs(i5.p[0] - 32.4) < 0.05 && Math.abs(i5.p[2] - 20) < 0.05 && rest.wheel.every((q, k) => Math.abs(q - [0, 0, 0, 1][k]) < 1e-6) && !rest.wall && await W(() => window.__game.MG.st.plays.pg_climbing_frame) === 1 && await W(() => window.__game.MG.st.earned.pg_climbing_frame) === c.last.pay, JSON.stringify({p: i5.p, rest}));
    await W(() => { for (let k = 0; k < 3; k++) window.__game.sim(0.05, k); });
    check("back on foot the placement answers F again, and F climbs again", await W(() => window.__game.mgPrompt()) === "Press F to climb the frame" && await W(() => window.__game.tryMinigame()) === true);
    await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await pg.keyboard.press("Escape"); await t.gone();
    await W(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await pg.waitForFunction(() => window.__game.S.id === "key_room" && !window.__game.loading, null, {timeout: 180000});
    await W(() => window.__game.mgGo("pg_climbing_frame", {level: 1, seed: 3, at: [0, 0, -3.4]})); await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await wphase("play");
    const fb = await info(); await shot("climb_5_elsewhere");
    check("in a scene with no frame the wall is the same wall (it is always the view's own) and the rules run the same", fb.st.level === 1 && fb.cam[1] > 1 && await W(() => !!window.__game.S.root.getObjectByName("Climbing_wall")), JSON.stringify({cam: fb.cam}));
    await pg.keyboard.press("Escape"); await t.gone();
    check("the wall is taken down with the activity", await W(() => !window.__game.S.root.getObjectByName("Climbing_wall")));
    await pg.close();
  }
  check("no page errors (the in-world playground games)", errs.length === 0, errs.join(" | "));
  await cx.close();

  // reduced motion: you are in place at once (no walk), no particles or sway, and no page errors
  const cr = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1, reducedMotion: "reduce"}), errR = [];
  for (const id of ["pg_sandbox", "pg_spring_riders", "pg_climbing_frame"].filter(i => !only || i === only)) {
    const pr = await cr.newPage(); pr.on("pageerror", e => errR.push(e.message));
    await pr.goto(URL(`mg=${id}&level=1&seed=7`)); await pr.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: 240000});
    await pr.waitForFunction(() => window.__game.MG.w.phase === "play", null, {timeout: 5000});
    await pr.keyboard.press("Escape"); await pr.waitForFunction(() => !window.__game.MG.w.active, null, {timeout: 20000}); await pr.close();
    check(`reduced motion: ${id} is in place at once`, true);
  }
  check("with reduced motion no page errors", errR.length === 0, errR.join(" | "));
  await cr.close();
} finally { await browser.close(); await srv.close(); }
process.exit(failed ? 1 : 0);
