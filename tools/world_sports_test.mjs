// The sports group in the world (docs/MINIGAMES.md, "In-world activities"): the free throws on the basketball court, the rally on the tennis court (both in the `sports` scene)
// and the timed lap at the racetrack's start line, each started from ?mg=<id>&level=N&seed=S, played to a win with real key presses, and left with Esc to check it pays nothing.
// With MG_SHOTS=<folder> each game's view mid-action is written there as PNGs (deviceScaleFactor 1) to look at. ONLY=freethrow|rally|lap runs one.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/world_sports_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const only = process.env.ONLY || "", want = id => !only || only === id, shots = process.env.MG_SHOTS;
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000, log: () => {}});
const url = (id, level = 1, seed = 7) => `http://localhost:${srv.port}/?mg=${id}&level=${level}&seed=${seed}`;
const T = 240000;
try {
  async function session(id, {level = 1, seed = 7, reducedMotion} = {}) {
    const cx = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1, ...(reducedMotion ? {reducedMotion: "reduce"} : {})});
    const pg = await cx.newPage(), errs = []; pg.on("pageerror", e => errs.push(e.message)); pg.on("console", m => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push("console: " + m.text()); });
    await pg.goto(url(id, level, seed));
    await pg.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: T});
    const shot = async name => { if (shots) await pg.screenshot({path: `${shots}/${name}.png`}); };
    const info = () => pg.evaluate(() => { const g = window.__game, w = g.MG.w, v = w.view; return {active: w.active, phase: w.phase, id: w.id, scene: g.S.id, overlay: g.MG.host.isOpen, hudShown: getComputedStyle(document.getElementById("mgw")).display,
      st: w.state ? JSON.parse(JSON.stringify(w.state)) : null, cam: g.camera.position.toArray(), camYaw: g.camera.rotation.y, p: g.P.p.toArray(), yaw: g.P.yaw, money: g.NEEDS.money, last: w.last,
      goal: document.getElementById("mgw-goal").textContent, keys: document.getElementById("mgw-keys").textContent, cue: document.getElementById("mgw-cue").textContent, left: document.getElementById("mgw-l").textContent, right: document.getElementById("mgw-r").textContent,
      plays: (g.MG.st.plays || {})[w.id], card: getComputedStyle(document.getElementById("mgw-card")).display, pay: document.getElementById("mgw-pay").textContent}; });
    const wphase = (...p) => pg.waitForFunction(w => w.includes(window.__game.MG.w.phase), p, {timeout: T, polling: "raf"});
    return {cx, pg, errs, shot, info, wphase};
  }
  const leave = async S => { await S.pg.keyboard.press("Escape"); await S.pg.waitForFunction(() => !window.__game.MG.w.active, null, {timeout: 30000}); return S.info(); };

  // ======================================================== free throws
  if (want("freethrow")) {
    const S = await session("freethrow"), {pg, info, wphase, shot} = S;
    let i0 = await info();
    check("?mg=freethrow starts in the world: the sports scene, the overlay shut, the activity HUD up", i0.active && i0.id === "freethrow" && i0.scene === "sports" && !i0.overlay && i0.hudShown === "block", JSON.stringify({s: i0.scene, o: i0.overlay, h: i0.hudShown}));
    await wphase("play"); i0 = await info(); await shot("freethrow_1_aim");
    const g0 = await pg.evaluate(() => { const v = window.__game.MG.w.view; return {hoop: v.hoop, dir: v.dir, fb: v.fallback, sh: v.shooter}; });
    check("it finds the real hoop (Hoop_Orange: the rim at the north end of the court, x 14, z -12.57) and faces it from the spot", !g0.fb && Math.abs(g0.hoop[0] - 14) < 0.1 && Math.abs(g0.hoop[1] + 12.57) < 0.1 && g0.dir[1] < -0.99, JSON.stringify(g0));
    check("the camera is the shooter's: 1.7 m up, in line with the hoop, 4.6 m back at level 1, facing it (the view's facing is 0)", Math.abs(i0.cam[1] - 1.7) < 0.01 && Math.abs(i0.cam[0] - 14) < 0.05 && Math.abs(i0.cam[2] - (-12.565 + 4.6)) < 0.1 && Math.abs(await pg.evaluate(() => window.__game.MG.w.view.facing)) < 1e-3, JSON.stringify(i0.cam));
    check("the HUD names the goal, the arc and the keys; no page prompt", /Sink 2 of 5/.test(i0.goal) && /ARC 50/.test(i0.left) && /Esc or B: leave/.test(i0.keys) && /Up\/Down/.test(i0.keys), JSON.stringify({g: i0.goal, l: i0.left, k: i0.keys}));
    // Up and Down move the arc by real key presses
    await pg.keyboard.press("ArrowUp"); const iU = await info(); await pg.keyboard.press("ArrowDown"); await pg.keyboard.press("ArrowDown"); const iD = await info();
    check("Up steepens the arc and Down flattens it, two degrees a press, and the ball's dots follow", iU.st.angle === 52 && iD.st.angle === 48, JSON.stringify({u: iU.st.angle, d: iD.st.angle}));
    const money0 = (await info()).money;
    // play: a shot is: choose the steepest arc that clears, press A, stop the meter in the green with A
    const playShot = async () => {
      await pg.waitForFunction(() => { const w = window.__game.MG.w; return w.phase !== "play" || w.state.phase === "aim"; }, null, {timeout: T, polling: "raf"});
      let s = (await info()).st; if ((await info()).phase !== "play") return false;
      const pick = await pg.evaluate(async () => { const r = await import("/shared/mg_freethrow.js"), s = window.__game.MG.w.state, shot = s.shots[s.n]; let best = 50;
        for (let a = r.ANGLES.max; a >= r.ANGLES.min; a -= r.ANGLES.step) if (r.judge(shot, s.base, a, r.need(a, shot.dist)) === "in") { best = a; break; }
        return {angle: best, need: r.need(best, shot.dist), tol: r.tolOf(best, s.base)}; });
      for (let k = 0; k < 20 && s.angle !== pick.angle; k++) { await pg.keyboard.press(s.angle < pick.angle ? "ArrowUp" : "ArrowDown"); s = (await info()).st; }
      await pg.keyboard.press("Space");
      await pg.waitForFunction(p => { const w = window.__game.MG.w; return w.phase !== "play" || (w.state.phase === "power" && Math.abs(w.state.meter - p.need) <= p.tol * 0.3); }, pick, {timeout: T, polling: "raf"});
      if ((await info()).phase !== "play") return false;
      await pg.keyboard.press("Space"); return true;
    };
    let shotShown = false;
    for (let run = 0; run < 4; run++) {
      for (let n = 0; n < 5; n++) {
        if (!await playShot()) break;
        if (!shotShown && n === 0) { await pg.waitForFunction(() => window.__game.MG.w.state.phase === "flight" && window.__game.MG.w.state.ft > 0.45, null, {timeout: T, polling: "raf"}); await shot("freethrow_2_flight"); const f = await info(); shotShown = true;
          check("the ball flies: it is off the hand and between the shooter and the hoop", await pg.evaluate(() => { const v = window.__game.MG.w.view, b = v.ball, w = new b.position.constructor(); b.getWorldPosition(w); return w.y > 1.9 && w.z < -8 && Math.abs(w.x - 14) < 0.05; })); }
        await pg.waitForFunction(() => window.__game.MG.w.phase !== "play" || window.__game.MG.w.state.phase === "aim", null, {timeout: T, polling: "raf"});
        if ((await info()).phase !== "play") break;
      }
      await wphase("result"); const r = await info();
      if (r.last.result.won) break;
      await pg.keyboard.press("Space"); await wphase("play");
    }
    const iR = await info();
    check("played with real key presses to a win: the card is up and pays $3 to $10", iR.card === "flex" && iR.last.result.won === true && iR.last.pay >= 3 && iR.last.pay <= 10 && iR.pay === "+$" + iR.last.pay, JSON.stringify({last: iR.last, pay: iR.pay}));
    check("the pay landed once, through the page's pay", iR.money === money0 + iR.last.pay && iR.plays >= 1, JSON.stringify({money0, money: iR.money, plays: iR.plays}));
    await shot("freethrow_3_result");
    check("no page errors (free throws)", S.errs.length === 0, S.errs.join(" | "));
    await S.cx.close();
    // Esc leaves and pays nothing
    const E = await session("freethrow", {seed: 9}); await E.wphase("play"); const e0 = await E.info();
    await E.pg.keyboard.press("Space"); await new Promise(r => setTimeout(r, 300)); const eL = await leave(E);
    check("Esc mid-game leaves: the player is the page's again, back at the spot, and nothing was paid", !eL.active && eL.money === e0.money && Math.abs(eL.p[0] - 14) < 0.05 && Math.abs(eL.p[2] + 7.6) < 0.05 && !eL.plays, JSON.stringify({m: [e0.money, eL.money], p: eL.p, plays: eL.plays}));
    check("the shooter's frame, ceiling and meter are taken out of the scene on leaving", await E.pg.evaluate(() => !window.__game.S.root.getObjectByName("Freethrow_frame")));
    check("no page errors (free throws, Esc)", E.errs.length === 0, E.errs.join(" | ")); await E.cx.close();
  }

  // ======================================================== rally
  if (want("rally")) {
    const S = await session("rally"), {pg, info, wphase, shot} = S;
    let i0 = await info();
    check("?mg=rally starts in the world: the sports scene, the overlay shut, the activity HUD up", i0.active && i0.id === "rally" && i0.scene === "sports" && !i0.overlay && i0.hudShown === "block", JSON.stringify({s: i0.scene, o: i0.overlay, h: i0.hudShown}));
    await wphase("play"); i0 = await info(); await shot("rally_1_serve");
    const c = await pg.evaluate(() => { const v = window.__game.MG.w.view; return {court: v.court, fb: v.fallback}; });
    check("it finds the real net (Net_Tennis: x -20.35 to -7.65 at z 0): three lanes 3.2 m apart centred on x -14, the practice wall 5 m past the net, you behind the baseline at z 12.485", !c.fb && Math.abs(c.court.cx + 14) < 0.05 && Math.abs(c.court.wallZ + 5) < 0.05 && Math.abs(c.court.baseZ - 12.485) < 0.01 && c.court.dirZ === -1 && Math.abs(c.court.lanes[0] + 17.2) < 0.05, JSON.stringify(c.court));
    check("the camera is the player's: 1.62 m up, in the middle lane, over the baseline, facing the net", Math.abs(i0.cam[1] - 1.62) < 0.01 && Math.abs(i0.cam[0] + 14) < 0.05 && Math.abs(i0.cam[2] - 12.485) < 0.05 && Math.abs(await pg.evaluate(() => window.__game.MG.w.view.facing)) < 1e-3, JSON.stringify(i0.cam));
    check("the HUD names the goal, the returns, the balls and the keys; the lane starts as the middle one", /Return 10 balls/.test(i0.goal) && /RETURNS 0\/10/.test(i0.left) && /BALLS 3/.test(i0.right) && /LANE 2/.test(i0.right) && /Left\/Right/.test(i0.keys) && /Esc or B: leave/.test(i0.keys), JSON.stringify({g: i0.goal, l: i0.left, r: i0.right, k: i0.keys}));
    const money0 = i0.money;
    await pg.keyboard.press("ArrowLeft"); await pg.waitForFunction(() => window.__game.MG.w.view.eyeX < -16, null, {timeout: T, polling: "raf"}); const iL = await info();
    check("Left slides you into the left lane: the state's lane is 0 and the camera moved with you", iL.st.lane === 0 && iL.cam[0] < -16, JSON.stringify({lane: iL.st.lane, x: iL.cam[0]}));
    await pg.keyboard.press("ArrowRight"); await pg.keyboard.press("ArrowRight"); await pg.waitForFunction(() => window.__game.MG.w.view.eyeX > -11.5, null, {timeout: T, polling: "raf"}); const iR0 = await info();
    check("Right twice: the right lane (2), and the camera is over it", iR0.st.lane === 2 && iR0.cam[0] > -11.5, JSON.stringify({lane: iR0.st.lane, x: iR0.cam[0]}));
    // serve, and look at the ball on its way to the wall: 60% of the way out (t = u / leg, shared/mgw_rally.js ballAt) is about 2 m past the net
    await pg.keyboard.press("Space"); await pg.waitForFunction(() => window.__game.MG.w.state.phase === "out" && window.__game.MG.w.state.u / window.__game.MG.w.state.leg > 0.6, null, {timeout: T, polling: "raf"}); await shot("rally_2_out");
    const bo = await pg.evaluate(() => { const v = window.__game.MG.w.view, w = new v.ball.position.constructor(); v.ball.getWorldPosition(w); return w.toArray(); });
    check("A serves: the ball is out over the net on its way to the wall", bo[2] < 5 && bo[2] > -5, JSON.stringify(bo));
    // play: hold the lane the rules chose and swing when the ball is due; every key a real press
    const lane = async () => { const s = (await info()).st; return s; };
    const playBall = async () => {
      const s = (await info()).st; if ((await info()).phase !== "play") return false;
      if (s.phase === "serve") { await pg.keyboard.press("Space"); return true; }
      const want = s.lanes[s.k];
      for (let k = 0; k < 4; k++) { const cur = (await info()).st; if (cur.lane === want) break; await pg.keyboard.press(cur.lane < want ? "ArrowRight" : "ArrowLeft"); }
      await pg.waitForFunction(() => { const w = window.__game.MG.w; if (w.phase !== "play") return true; const s = w.state; return s.phase !== "in" ? s.phase === "serve" : (s.leg - s.u) < s.win * 0.25 && (s.leg - s.u) > -s.win * 0.1; }, null, {timeout: T, polling: "raf"});
      if ((await info()).phase !== "play") return false;
      const cur = (await info()).st; if (cur.phase === "in" && Math.abs(cur.leg - cur.u) <= cur.win) await pg.keyboard.press("Space");
      return true;
    };
    let shotDone = false, guard = 0, won = false;
    for (let run = 0; run < 3 && !won; run++) {
      while ((await info()).phase === "play" && guard++ < 400) {
        await playBall();
        const st = (await info()).st; if (!shotDone && st && st.hits >= 2) { await shot("rally_3_mid"); shotDone = true; }
      }
      await wphase("result"); const r = await info(); won = r.last.result.won;
      if (!won) { await pg.keyboard.press("Space"); await wphase("play"); }
    }
    const iR = await info();
    check("played with real key presses to a win: the card is up and pays $3 to $10", iR.card === "flex" && iR.last.result.won === true && iR.last.pay >= 3 && iR.last.pay <= 10 && iR.pay === "+$" + iR.last.pay, JSON.stringify({last: iR.last, pay: iR.pay}));
    check("the pay landed once, through the page's pay", iR.money === money0 + iR.last.pay && iR.plays >= 1, JSON.stringify({money0, money: iR.money, plays: iR.plays}));
    await shot("rally_4_result");
    check("no page errors (rally)", S.errs.length === 0, S.errs.join(" | "));
    await S.cx.close();
    const E = await session("rally", {seed: 9}); await E.wphase("play"); const e0 = await E.info();
    await E.pg.keyboard.press("Space"); await new Promise(r => setTimeout(r, 300)); const eL = await leave(E);
    check("Esc mid-game leaves: the player is the page's again, back at the spot, and nothing was paid", !eL.active && eL.money === e0.money && Math.abs(eL.p[0] + 14) < 0.05 && Math.abs(eL.p[2] - 12.485) < 0.05 && !eL.plays, JSON.stringify({m: [e0.money, eL.money], p: eL.p, plays: eL.plays}));
    check("the wall, the lanes, the ball and the racket are taken out of the scene on leaving", await E.pg.evaluate(() => !window.__game.S.root.getObjectByName("Rally_world")));
    check("no page errors (rally, Esc)", E.errs.length === 0, E.errs.join(" | ")); await E.cx.close();
  }

  // ======================================================== timed lap
  if (want("lap")) {
    const S = await session("lap"), {pg, info, wphase, shot} = S;
    let i0 = await info();
    check("?mg=lap starts in the world: the racetrack scene, the overlay shut, the activity HUD up", i0.active && i0.id === "lap" && i0.scene === "racetrack" && !i0.overlay && i0.hudShown === "block", JSON.stringify({s: i0.scene, o: i0.overlay, h: i0.hudShown}));
    await wphase("play"); i0 = await info(); await shot("lap_1_start");
    const g0 = await pg.evaluate(() => { const v = window.__game.MG.w.view, L = v.layout; return {start: v.start, fb: v.fallback, k: L.k, n: L.xs.length, total: window.__game.MG.w.state.total, xs: [Math.min(...L.xs), Math.max(...L.xs)], zs: [Math.min(...L.zs), Math.max(...L.zs)], yaw0: L.yaws[0]}; });
    check("it finds the real start line (Paint_Black at x 6, z -33) and lays the rules' strip out from it, facing +x, inside the asphalt", !g0.fb && Math.abs(g0.start[0] - 6) < 0.1 && Math.abs(g0.start[1] + 33) < 0.1 && Math.abs(g0.yaw0 + Math.PI / 2) < 1e-6 && g0.n === g0.total + 1 && g0.xs[0] > -62 && g0.xs[1] < 62 && g0.zs[0] > -35 && g0.zs[1] < 32, JSON.stringify(g0));
    check("the camera is the kart's: 0.95 m up, on the line, facing +x", Math.abs(i0.cam[1] - 0.95) < 0.02 && Math.abs(i0.cam[0] - 6) < 0.1 && Math.abs(i0.cam[2] + 33) < 0.1 && Math.abs(await pg.evaluate(() => window.__game.MG.w.view.facing) + Math.PI / 2) < 1e-9, JSON.stringify({cam: i0.cam, yaw: i0.camYaw}));
    check("the HUD names the target, the clock, the speed and the first bend, and the keys", /Beat \d+\.\d s/.test(i0.goal) && /0\.0 \/ \d+\.\d s/.test(i0.left) && /NEXT \d+ km\/h in \d+ m/.test(i0.right) && /Hold Up/.test(i0.keys) && /Esc or B: leave/.test(i0.keys), JSON.stringify({g: i0.goal, l: i0.left, r: i0.right, k: i0.keys}));
    const money0 = i0.money;
    // drive it: the careful driver of the rules (their own `bot`) decides the pedal each frame; the key presses are real
    await pg.evaluate(async () => { window.__lapBot = (await import("/shared/mg_lap.js")).bot; });
    let held = null, shotsTaken = {};
    const press = async d => { if (held === d) return; if (held === 1) await pg.keyboard.up("ArrowUp"); if (held === -1) await pg.keyboard.up("ArrowDown"); held = d; if (d === 1) await pg.keyboard.down("ArrowUp"); if (d === -1) await pg.keyboard.down("ArrowDown"); };
    for (let guard = 0; guard < 20000; guard++) {
      await pg.waitForFunction(() => { const w = window.__game.MG.w; return w.phase !== "play" || w.state.pedal !== window.__lapBot(w.state); }, null, {timeout: T, polling: "raf"});
      const cur = await info(); if (cur.phase !== "play") break;
      const d = await pg.evaluate(() => window.__lapBot(window.__game.MG.w.state)); await press(d);
      const s = cur.st; if (!shotsTaken.run && s.pos > s.track[0].len + 25) { shotsTaken.run = 1; await shot("lap_2_run"); }
      if (!shotsTaken.brake && d === -1 && s.v > 25) { shotsTaken.brake = 1; await shot("lap_3_brake"); }
    }
    if (held === 1) await pg.keyboard.up("ArrowUp"); if (held === -1) await pg.keyboard.up("ArrowDown");
    await wphase("result"); const iR = await info();
    check("played with real key presses to a win: the card is up and pays $3 to $10", iR.card === "flex" && iR.last.result.won === true && iR.last.pay >= 3 && iR.last.pay <= 10 && iR.pay === "+$" + iR.last.pay, JSON.stringify({last: iR.last, pay: iR.pay, st: {t: iR.st.t, target: iR.st.target, offs: iR.st.offs}}));
    check("the pay landed once, through the page's pay", iR.money === money0 + iR.last.pay && iR.plays >= 1, JSON.stringify({money0, money: iR.money, plays: iR.plays}));
    check("the kart reached the finish gate, and the run was under the target", iR.st.pos === iR.st.total && iR.st.t <= iR.st.target, JSON.stringify({pos: iR.st.pos, total: iR.st.total, t: iR.st.t}));
    await shot("lap_4_result");
    await pg.keyboard.press("Space"); await wphase("play"); const iA = await info();
    check("A on the result card plays again: a new lap from the line, with the road laid again", iA.phase === "play" && iA.st.pos === 0 && iA.st.t < 2 && iA.st.offs === 0 && await pg.evaluate(() => window.__game.S.root.getObjectByName("Lap_world").children.filter(c => c.name === "Lap_road").length === 1));
    check("no page errors (lap)", S.errs.length === 0, S.errs.join(" | "));
    await S.cx.close();
    const E = await session("lap", {seed: 9}); await E.wphase("play"); const e0 = await E.info();
    await E.pg.keyboard.down("ArrowUp"); await new Promise(r => setTimeout(r, 600)); const eMid = await E.info(); await E.pg.keyboard.up("ArrowUp"); const eL = await leave(E);
    check("Esc mid-lap leaves: the car had moved, the player is the page's again at the spot, and nothing was paid", eMid.st.pos > 0 && !eL.active && eL.money === e0.money && Math.abs(eL.p[0] - 3) < 0.05 && Math.abs(eL.p[2] + 33) < 0.05 && !eL.plays, JSON.stringify({pos: eMid.st.pos, m: [e0.money, eL.money], p: eL.p, plays: eL.plays}));
    check("the road, the boards and the kart are taken out of the scene on leaving", await E.pg.evaluate(() => !window.__game.S.root.getObjectByName("Lap_world")));
    check("no page errors (lap, Esc)", E.errs.length === 0, E.errs.join(" | ")); await E.cx.close();
  }
} finally { await browser.close(); srv.close && srv.close(); }
console.log(failed ? `${failed} FAILED` : "all passed"); process.exit(failed ? 1 : 0);
