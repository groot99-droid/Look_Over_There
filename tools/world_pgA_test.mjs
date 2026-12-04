// In-world playground games, group A: the slide, the seesaw, the merry-go-round and the monkey bars (docs/MINIGAMES.md, "In-world activities"), played in a real browser
// from ?mg=<id>&level=1&seed=S with real key presses, to a win and its pay; Esc mid-game pays nothing and puts the scene back as it was.
// The page's own frame loop runs too; to keep a slow software-GL run short the bots also step the page's own `sim(dt)` (the same update the frame calls), one frame at a time.
// With MG_SHOTS=<folder> the rider's view mid-action is written there as PNGs (deviceScaleFactor 1) to look at.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/world_pgA_test.mjs [slide|seesaw|merry|monkey ...]
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const only = process.argv.slice(2), want = k => !only.length || only.includes(k), shots = process.env.MG_SHOTS;
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000, log: () => {}});
const url = (id, seed = 7, extra = "") => `http://localhost:${srv.port}/?mg=${id}&level=1&seed=${seed}${extra}`;

async function open(id, seed, ctxOpts = {}, extra = "") {
  const cx = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1, ...ctxOpts}), pg = await cx.newPage(), errs = [];
  pg.on("pageerror", e => errs.push(e.message));
  const T = {cx, pg, errs, W: fn => pg.evaluate(fn), A: (fn, arg) => pg.evaluate(fn, arg)};
  T.shot = async name => { if (shots) await pg.screenshot({path: `${shots}/${name}.png`}); };
  T.adv = (n = 1, dt = 0.05) => pg.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.sim(dt, i); }, [n, dt]);
  T.read = () => pg.evaluate(() => { const w = window.__game.MG.w, c = document.getElementById("mgw-cue"); return {active: w.active, phase: w.phase, cue: c.textContent, dim: c.className === "dim", over: w.state ? w.state.over : null}; });
  T.until = async (fn, max = 4000, dt = 0.05) => { for (let n = 0; n < max; n++) { if (await pg.evaluate(fn)) return n; await T.adv(1, dt); } return -1; };
  T.info = () => pg.evaluate(() => { const g = window.__game, w = g.MG.w, v = w.view; return {active: w.active, phase: w.phase, scene: g.S.id, overlay: g.MG.host.isOpen, hud: getComputedStyle(document.getElementById("mgw")).display, goal: document.getElementById("mgw-goal").textContent,
    keys: document.getElementById("mgw-keys").textContent, cam: g.camera.position.toArray(), camYaw: g.camera.rotation.y, camPitch: g.camera.rotation.x, camRoll: g.camera.rotation.z, p: g.P.p.toArray(), st: w.state ? JSON.parse(JSON.stringify(w.state, (k, x) => k === "segs" || k === "rungs" || k === "lurches" || k === "moves" ? undefined : x)) : null, mgOpen: g.MG.open}; });
  T.card = () => pg.evaluate(id => ({shown: getComputedStyle(document.getElementById("mgw-card")).display, text: document.getElementById("mgw-card").innerText, pay: document.getElementById("mgw-pay").textContent, last: window.__game.MG.w.last, money: window.__game.NEEDS.money, plays: window.__game.MG.st.plays[id], earned: window.__game.MG.st.earned[id], note: window.__game.NEEDS.lastNote}), id);
  T.leave = async () => { await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 200); };
  await pg.goto(url(id, seed, extra));
  await pg.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: 240000});
  return T;
}
const near = (a, b, e = 0.02) => Math.abs(a - b) < e;
const nearV = (a, b, e = 0.02) => a.every((x, i) => near(x, b[i], e));

try {
  // ---- the seesaw ---------------------------------------------------------------------------------------------------------------------------------------------------
  if (want("seesaw")) {
    const T = await open("pg_seesaw", 7), {pg, W} = T;
    const i0 = await T.info();
    check("?mg=pg_seesaw starts the seesaw in the world: the playground is the scene, the overlay stays shut, the activity HUD is up", i0.active && i0.scene === "playground" && !i0.overlay && i0.hud === "block" && !i0.mgOpen, JSON.stringify({a: i0.active, s: i0.scene, o: i0.overlay, h: i0.hud}));
    await T.until(() => window.__game.MG.w.phase === "play", 400);
    const v0 = await T.A(async () => { const m = await import("/shared/mgw_pg_seesaw.js"), g = window.__game, v = g.MG.w.view, s = g.MG.w.state, pl = g.S.root.getObjectByName("Play_seesaw_plank");
      return {pivot: v.pivot, fallback: v.fallback, rot: pl.rotation.z, want: m.rotOf(s.th), eye: m.eyeAt(v.pivot, m.rotOf(s.th), s.p), cam: g.camera.position.toArray(), yaw: g.camera.rotation.y, keeper: pl.getObjectByName("Seesaw_keeper").position.x, kw: m.dist(s.w), me: pl.getObjectByName("Seesaw_rider").position.x, mp: -m.dist(s.p)}; });
    await T.shot("seesaw_1_rest");
    check("the scene's own Play_seesaw_plank is the one that moves (pivot 12, 0.6, -20) and the view builds none of its own", near(v0.pivot[0], 12) && near(v0.pivot[1], 0.6) && near(v0.pivot[2], -20) && v0.fallback === false, JSON.stringify(v0.pivot));
    check("the plank turns with the rules' tilt, you and the groundskeeper sit where p and w put you, and the camera is on your seat looking along the plank (+x)", near(v0.rot, v0.want, 1e-9) && near(v0.keeper, v0.kw, 1e-9) && near(v0.me, v0.mp, 1e-9) && nearV(v0.cam, v0.eye, 0.01) && near(Math.abs(v0.yaw + Math.PI / 2), 0, 0.05), JSON.stringify(v0));
    // real keys slide you: Left (out) raises p, Right (in) lowers it; W and S do the same as Up and Down
    const p0 = (await T.info()).st.p;
    await pg.keyboard.down("ArrowLeft"); await T.adv(8); const pOut = (await T.info()).st.p; await pg.keyboard.up("ArrowLeft");
    await pg.keyboard.down("KeyD"); await T.adv(8); const pIn = (await T.info()).st.p; await pg.keyboard.up("KeyD");
    check("Left slides you out and Right slides you in (the rules' own lean), and letting go stops you", pOut > p0 + 0.1 && pIn < pOut - 0.1 && (await T.info()).st.hold === 0, JSON.stringify({p0, pOut, pIn}));
    // play it with the cue, holding the key it names
    async function bot(max = 3000) {
      let held = null;
      for (let n = 0; n < max; n++) {
        const r = await T.read(); if (!r.active || r.phase === "result") break;
        const k = r.cue === "OUT" ? "ArrowLeft" : r.cue === "IN" ? "ArrowRight" : null;
        if (k !== held) { if (held) await pg.keyboard.up(held); if (k) await pg.keyboard.down(k); held = k; }
        await T.adv(1);
      }
      if (held) await pg.keyboard.up(held);
    }
    const mA = await W(() => window.__game.NEEDS.money);
    await bot(); const c = await T.card();
    check("played with real keys, following the cue: the plank was kept level and the result card is up with the same pay as the overlay (a win pays $2 to $6)", c.shown === "flex" && c.last.result.won === true && c.last.pay >= 2 && c.last.pay <= 6 && c.pay === "+$" + c.last.pay && /Done\./.test(c.text), JSON.stringify(c.last));
    check("the pay is settled once through the page's pay: money up by the pay, the bank's line names the game, one play", c.money === mA + c.last.pay && c.note === "Seesaw" && c.plays === 1 && c.earned === c.last.pay, JSON.stringify({mA, c}));
    // again, then mid-action: wait until the plank is well tipped
    await pg.keyboard.press("Space"); await T.until(() => window.__game.MG.w.phase === "play" && !window.__game.MG.w.state.over, 50);
    const n1 = await T.until(() => Math.abs(window.__game.MG.w.state.th) > 0.4 || window.__game.MG.w.phase !== "play", 600);
    const tip = await T.A(() => { const g = window.__game, pl = g.S.root.getObjectByName("Play_seesaw_plank"); return {th: g.MG.w.state.th, rot: pl.rotation.z, cam: g.camera.position.toArray(), pitch: g.camera.rotation.x}; });
    await T.shot("seesaw_2_tipped");
    check("when it tips, the plank turns and the camera rides it: your end down puts the eye lower, his end down puts it higher, and the head tips with it", n1 >= 0 && Math.abs(tip.rot) > 0.09 && Math.sign(tip.rot) === -Math.sign(tip.th) && Math.abs(tip.pitch) > 0.04, JSON.stringify({n1, ...tip}));
    await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 100);
    const i4 = await T.info(), back = await W(() => { const pl = window.__game.S.root.getObjectByName("Play_seesaw_plank"); return {rot: pl.rotation.z, kids: pl.children.map(o => o.name), n: window.__game.MG.st.plays.pg_seesaw, earned: window.__game.MG.st.earned.pg_seesaw}; });
    check("Esc mid-game leaves with no pay: the plank is put back level without our figures, the player is back at the placement, the page has the keys again", !i4.active && back.rot === 0 && !back.kids.includes("Seesaw_rider") && !back.kids.includes("Seesaw_keeper") && near(i4.p[0], 12, 0.05) && near(i4.p[2], -18.2, 0.05) && back.n === 1 && back.earned === c.last.pay, JSON.stringify({back, p: i4.p}));
    // a scene with no Play_seesaw_plank gets a seesaw of its own
    await W(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await pg.waitForFunction(() => window.__game.S.id === "key_room" && !window.__game.loading, null, {timeout: 180000});
    await W(() => window.__game.mgGo("pg_seesaw", {level: 1, seed: 3, at: [0, 0, -3.4]})); await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await T.until(() => window.__game.MG.w.phase === "play", 400);
    const fb = await W(() => ({fb: window.__game.MG.w.view.fallback, cam: window.__game.camera.position.toArray(), own: !!window.__game.S.root.getObjectByName("Seesaw_fallback")})); await T.shot("seesaw_3_fallback");
    check("where the scene has no Play_seesaw_plank the view builds its own seesaw, and takes it down with the activity", fb.fb === true && fb.own && fb.cam[1] > 0.5 && (await (async () => { await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 100); return W(() => !window.__game.S.root.getObjectByName("Seesaw_fallback")); })()));
    check("no page errors (the seesaw in the world)", T.errs.length === 0, T.errs.join(" | "));
    await T.cx.close();
  }

  // ---- the slide ----------------------------------------------------------------------------------------------------------------------------------------------------
  if (want("slide")) {
    const T = await open("pg_slide", 7), {pg, W} = T;
    const i0 = await T.info();
    check("?mg=pg_slide starts the slide in the world, in the playground, with no overlay", i0.active && i0.scene === "playground" && !i0.overlay && i0.hud === "block" && !i0.mgOpen, JSON.stringify({a: i0.active, s: i0.scene, o: i0.overlay}));
    await T.until(() => window.__game.MG.w.phase === "play", 400);
    const sv = await T.A(async () => { const m = await import("/shared/mgw_pg_slide.js"), g = window.__game, v = g.MG.w.view, s = g.MG.w.state, tr = v.track, ch = g.S.root.getObjectByName("Slide_chute");
      return {tris: ch.geometry.index.count / 3, n: tr.n, total: tr.total, rules: s.total, start: v.start, p0: [tr.x[0], tr.z[0]], eye: m.eyeAt(tr, s.d, s.lane), cam: g.camera.position.toArray(), yaw: g.camera.rotation.y, wantYaw: m.yawAt(tr, s.d), legs: v.legs, top: tr.yTop}; });
    await T.shot("slide_1_start");
    check("the chute is built from this run's bends: a mesh with thousands of triangles, as long as the rules' slide, starting over the scene's own slide platform", sv.tris > 1500 && Math.abs(sv.total - sv.rules) < 1e-6 && near(sv.p0[0], -12.4) && near(sv.p0[1], -20) && sv.top > 5, JSON.stringify({tris: sv.tris, total: sv.total, p0: sv.p0, top: sv.top}));
    check("the camera is the rider's: on the chute's start, over the surface, looking down it (heading +x), with the legs in front", nearV(sv.cam, sv.eye, 0.01) && near(sv.yaw, sv.wantYaw, 0.01) && near(sv.yaw, -Math.PI / 2, 0.15) && sv.legs === 4, JSON.stringify({cam: sv.cam, eye: sv.eye, yaw: sv.yaw}));
    // a real Right press: the rules' line changes and the camera moves across the chute (to the rider's right, +z at the start)
    await pg.keyboard.press("ArrowRight"); await T.adv(6); const lr = await T.info();
    check("Right asks for the next line over and the rider moves across: the rules' lane goes up and the camera goes to the right of where it was", lr.st.want === 1 && lr.st.lane > 0.3 && lr.cam[2] > sv.cam[2] + 0.1, JSON.stringify({want: lr.st.want, lane: lr.st.lane, z: [sv.cam[2], lr.cam[2]]}));
    await pg.keyboard.press("ArrowLeft"); await T.adv(2); await pg.keyboard.press("ArrowLeft");
    // ride it with the cue, one key press at a time, and look at a bend
    let shotBend = false, rolled = 0, minY = 1e9;
    async function bot(max = 5000) {
      for (let n = 0; n < max; n++) {
        const r = await T.read(); if (!r.active || r.phase === "result") break;
        if (r.cue === "LEFT") await pg.keyboard.press("ArrowLeft"); else if (r.cue === "RIGHT") await pg.keyboard.press("ArrowRight");
        await T.adv(1);
        if (n % 20 === 0) { const q = await T.A(() => { const g = window.__game, s = g.MG.w.state; return {roll: g.camera.rotation.z, bend: s ? g.MG.w.state.segs[s.i].dir : 0, d: s ? s.d : 0, y: g.camera.position.y}; }); minY = Math.min(minY, q.y); if (q.bend && Math.abs(q.roll) > Math.abs(rolled)) rolled = q.roll; if (!shotBend && q.bend && q.d > 40) { shotBend = true; await T.shot("slide_2_bend"); } }
      }
    }
    const mA = await W(() => window.__game.NEEDS.money);
    await bot(); const c = await T.card();
    check("rode it to the bottom with real keys, leaning to the line the cue names: the card is up with a pay ($2 to $6 for a win)", c.shown === "flex" && c.last.result.won === true && c.last.pay >= 2 && c.last.pay <= 6 && c.pay === "+$" + c.last.pay, JSON.stringify(c.last));
    check("the pay is settled once through the page's pay: money up by the pay, one play", c.money === mA + c.last.pay && c.note === "Slide" && c.plays === 1 && c.earned === c.last.pay, JSON.stringify({mA, money: c.money, note: c.note}));
    check("the camera really travelled down: lower at the bottom than at the top, and it leaned into the bends (roll seen on a bend)", minY < sv.cam[1] - 4 && Math.abs(rolled) > 0.03, JSON.stringify({top: sv.cam[1], minY, rolled}));
    // again, then leave mid-ride
    await pg.keyboard.press("Space"); await T.until(() => window.__game.MG.w.phase === "play" && !window.__game.MG.w.state.over, 50);
    await T.until(() => window.__game.MG.w.state.d > 25 || window.__game.MG.w.phase !== "play", 800); await T.shot("slide_3_midway");
    const mid = await T.info();
    await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 100);
    const i4 = await T.info(), left = await W(() => ({chute: !!window.__game.S.root.getObjectByName("Slide_own"), n: window.__game.MG.st.plays.pg_slide, earned: window.__game.MG.st.earned.pg_slide}));
    check("Esc mid-ride leaves with no pay: the chute is taken down, the player is back at the placement, one play still", mid.st.d > 25 && !i4.active && !left.chute && near(i4.p[0], -6.6, 0.05) && near(i4.p[2], -18.6, 0.05) && left.n === 1 && left.earned === c.last.pay, JSON.stringify({d: mid.st.d, left, p: i4.p}));
    check("no page errors (the slide in the world)", T.errs.length === 0, T.errs.join(" | "));
    await T.cx.close();
  }

  // ---- the merry-go-round -------------------------------------------------------------------------------------------------------------------------------------------
  if (want("merry")) {
    async function ride(T, tag) {
      const {pg} = T; let sawLit = false, orbit = [], pushes = 0, gotOn = false, held = 0;
      for (let n = 0; n < 6000; n++) {
        const r = await T.read(); if (!r.active || r.phase === "result") break;
        if (r.cue === "PUSH") { await pg.keyboard.press("Space"); pushes++; }
        else if (r.cue.startsWith("GET ON") && !gotOn) { await pg.keyboard.press("KeyX"); gotOn = true; }
        else if (["UP", "DOWN", "LEFT", "RIGHT"].includes(r.cue)) {
          const lit = await T.A(() => { const g = window.__game, h = g.S.root.getObjectByName("MerryGoRound_handholds"), v = g.MG.w.view, ds = ["up", "right", "down", "left"]; return {lit: v.lit, scales: h ? h.children.map(k => k.children[1].scale.x) : [], ds}; });
          if (lit.scales.length === 4 && lit.scales[lit.ds.indexOf(lit.lit)] > 1.5 && lit.scales.filter(x => x > 1.5).length === 1 && lit.lit === r.cue.toLowerCase()) sawLit = true;
          await pg.keyboard.press("Arrow" + r.cue[0] + r.cue.slice(1).toLowerCase()); held++;
        }
        await T.adv(1);
        if (n % 4 === 0) { const q = await T.A(() => ({hold: !!window.__game.MG.w.state && window.__game.MG.w.state.phase === "hold", blend: window.__game.MG.w.view.blend, cam: window.__game.camera.position.toArray()})); if (q.hold && q.blend > 0.99) orbit.push(q.cam); }
      }
      return {sawLit, orbit, pushes, gotOn, held};
    }
    const T = await open("pg_merry_go_round", 7), {pg, W} = T;
    const i0 = await T.info();
    check("?mg=pg_merry_go_round starts it in the world, in the playground, with no overlay", i0.active && i0.scene === "playground" && !i0.overlay && i0.hud === "block" && !i0.mgOpen, JSON.stringify({a: i0.active, s: i0.scene}));
    await T.until(() => window.__game.MG.w.phase === "play", 400);
    const m0 = await T.A(async () => { const m = await import("/shared/mgw_pg_merry_go_round.js"), g = window.__game, v = g.MG.w.view, s = g.MG.w.state, d = v.deck;
      return {pivot: v.pivot, fb: v.fallback, rot: d.rotation.y, turn: m.turnOf(s.a), u: v.dir, bars: d.children.filter(o => /bar/.test(o.name)).length, cam: g.camera.position.toArray(), yaw: g.camera.rotation.y, pusher: m.pusherAt(v.pivot, v.dir), face: m.yawToward(m.pusherAt(v.pivot, v.dir), [v.pivot[0], v.pivot[2]]), phase: s.phase}; });
    await T.shot("merry_1_spin_start");
    check("the scene's own Play_merry_go_round_deck turns (pivot 36, 0.15, -20), with three bars of ours on it", near(m0.pivot[0], 36) && near(m0.pivot[2], -20) && m0.fb === false && m0.bars === 3 && near(m0.rot, m0.turn, 1e-9), JSON.stringify(m0));
    check("spinning it you stand where you stood, 2.2 m out from the pivot, at eye height, looking at the middle", nearV([m0.cam[0], m0.cam[2]], m0.pusher, 0.01) && near(m0.cam[1], 1.5, 0.01) && near(m0.yaw, m0.face, 0.1) && m0.phase === "spin", JSON.stringify({cam: m0.cam, pusher: m0.pusher}));
    // X before it is fast enough does nothing; a push in the cue's window speeds it up; a push between bars fumbles
    await pg.keyboard.press("KeyX"); await T.adv(1); check("X before the deck is fast enough does nothing (the rules' canHold)", (await T.info()).st.phase === "spin");
    const vA = (await T.info()).st.v;
    await T.until(() => document.getElementById("mgw-cue").textContent === "PUSH", 600); await pg.keyboard.press("Space"); await T.adv(1); const iP = await T.info();
    check("Space at the cue is a push: it speeds up and the push is counted", iP.st.pushes === 1 && iP.st.v > vA, JSON.stringify({vA, v: iP.st.v, pushes: iP.st.pushes}));
    await T.shot("merry_2_pushed");
    const mA = await W(() => window.__game.NEEDS.money);
    const out = await ride(T, "a"); const c = await T.card();
    check("pushed on the cue, got on with X, and grabbed each handhold as it lit, all with real keys: the card is up with a win ($2 to $6)", out.gotOn && out.held >= 6 && c.shown === "flex" && c.last.result.won === true && c.last.pay >= 2 && c.last.pay <= 6 && c.pay === "+$" + c.last.pay, JSON.stringify({out: {gotOn: out.gotOn, held: out.held, pushes: out.pushes}, last: c.last}));
    check("while one lurch is open exactly the matching handhold is lit (the rules' own direction), up, right, down or left", out.sawLit === true);
    const rad = out.orbit.map(p => Math.hypot(p[0] - 36, p[2] + 20)), cy = out.orbit.map(p => p[1]);
    check("on the deck the camera turns with it: always 1.2 m from the middle, at the deck's eye height, and it really goes round", rad.length > 3 && rad.every(r => near(r, 1.2, 0.05)) && cy.every(y => near(y, 0.15 + 1.15, 0.02)) && Math.max(...out.orbit.map(p => p[0])) - Math.min(...out.orbit.map(p => p[0])) > 0.5, JSON.stringify({n: rad.length, rad: rad.slice(0, 4)}));
    check("the pay is settled once through the page's pay: money up by the pay, one play", c.money === mA + c.last.pay && c.note === "Merry-go-round" && c.plays === 1 && c.earned === c.last.pay, JSON.stringify({mA, money: c.money, note: c.note}));
    // the hold, from the deck: another run to the hold and a look
    await pg.keyboard.press("Space"); await T.until(() => window.__game.MG.w.phase === "play" && !window.__game.MG.w.state.over, 50);
    for (let n = 0; n < 3000; n++) { const r = await T.read(); if (r.cue === "PUSH") await pg.keyboard.press("Space"); else if (r.cue.startsWith("GET ON")) { await pg.keyboard.press("KeyX"); break; } await T.adv(1); }
    await T.until(() => document.getElementById("mgw-cue").textContent.length > 0 && window.__game.MG.w.state.phase === "hold" && window.__game.MG.w.view.blend > 0.99 && /^(UP|DOWN|LEFT|RIGHT)$/.test(document.getElementById("mgw-cue").textContent), 400);
    await T.shot("merry_3_hold");
    await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 100);
    const i4 = await T.info(), back = await W(() => { const d = window.__game.S.root.getObjectByName("Play_merry_go_round_deck"); return {rot: d.rotation.y, kids: d.children.length, hold: !!window.__game.S.root.getObjectByName("MerryGoRound_handholds"), hands: !!window.__game.S.root.getObjectByName("MerryGoRound_hands"), n: window.__game.MG.st.plays.pg_merry_go_round, earned: window.__game.MG.st.earned.pg_merry_go_round}; });
    check("Esc mid-game leaves with no pay: the deck is back at rest with none of our bars, the handholds and hands are gone, the player is at the placement, one play still", !i4.active && back.rot === 0 && back.kids <= 12 && !back.hold && !back.hands && near(i4.p[0], 32.7, 0.05) && near(i4.p[2], -18, 0.05) && back.n === 1 && back.earned === c.last.pay, JSON.stringify({back, p: i4.p}));
    check("no page errors (the merry-go-round in the world)", T.errs.length === 0, T.errs.join(" | "));
    // the deck of our own where the scene has none
    await W(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await pg.waitForFunction(() => window.__game.S.id === "key_room" && !window.__game.loading, null, {timeout: 180000});
    await W(() => window.__game.mgGo("pg_merry_go_round", {level: 1, seed: 3, at: [0, 0, -3.4]})); await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await T.until(() => window.__game.MG.w.phase === "play", 400);
    const fb = await W(() => ({fb: window.__game.MG.w.view.fallback, own: !!window.__game.S.root.getObjectByName("MerryGoRound_fallback"), cam: window.__game.camera.position.toArray()}));
    await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 100);
    check("where the scene has no deck the view builds its own, and takes it down with the activity", fb.fb === true && fb.own && fb.cam[1] > 1 && await W(() => !window.__game.S.root.getObjectByName("MerryGoRound_fallback") && !window.__game.S.root.getObjectByName("MerryGoRound_handholds")));
    await T.cx.close();
    // reduced motion: the rider stays where they stand and the deck turns under them
    const R = await open("pg_merry_go_round", 7, {reducedMotion: "reduce"}); await R.until(() => window.__game.MG.w.phase === "play", 20);
    const rr = await ride(R, "r"), still = rr.orbit.length > 3 && rr.orbit.every(p => near(p[0], rr.orbit[0][0], 0.01) && near(p[2], rr.orbit[0][2], 0.01));
    check("with reduced motion the rider does not orbit: the camera stays where it was while the deck turns, and it still plays to a win", still && (await R.card()).last.result.won === true && R.errs.length === 0, JSON.stringify({n: rr.orbit.length, first: rr.orbit[0], errs: R.errs}));
    await R.cx.close();
  }

  // ---- the monkey bars ----------------------------------------------------------------------------------------------------------------------------------------------
  if (want("monkey")) {
    const T = await open("pg_monkey_bars", 7), {pg, W} = T;
    const i0 = await T.info();
    check("?mg=pg_monkey_bars starts the bars in the world, in the playground, with no overlay", i0.active && i0.scene === "playground" && !i0.overlay && i0.hud === "block" && !i0.mgOpen, JSON.stringify({a: i0.active, s: i0.scene}));
    await T.until(() => window.__game.MG.w.phase === "play", 400);
    const read = () => T.A(async () => { const m = await import("/shared/mgw_pg_monkey_bars.js"), g = window.__game, v = g.MG.w.view, s = g.MG.w.state, row = g.S.root.getObjectByName("MonkeyBars_row");
      return {rungs: v.rungs, n: s.rungs.length, kids: row ? row.children.length : 0, origin: v.origin, eye: m.eyeAt([0, 0, v.origin[2]], v.origin[0] + m.xAt(v.xs, v.at), s.swing, false), cam: g.camera.position.toArray(), at: s.at, vis: v.at, swing: s.swing, grip: s.grip, stun: s.stun, misses: s.misses, over: s.over, pitch: g.camera.rotation.x, yaw: g.camera.rotation.y}; });
    const b0 = await read(); await T.shot("monkey_1_hang");
    check("the ladder is built from this run's rungs (one mesh each, 18 at level 1) in the open ground behind the scene's own bars, and the camera is the rider's, hanging from the first rung", b0.rungs === 18 && b0.n === 18 && b0.kids > 20 && near(b0.origin[0], -38.4) && near(b0.origin[2], 17.6) && nearV(b0.cam, b0.eye, 0.01), JSON.stringify({rungs: b0.rungs, kids: b0.kids, origin: b0.origin, cam: b0.cam, eye: b0.eye}));
    check("hanging, the eyes are below the rung (2.1 m) by the arm's length and the head is tipped up at the next rung, facing along the row (+x)", b0.cam[1] < 1.5 && b0.cam[1] > 1.2 && b0.pitch > 0.1 && near(b0.yaw, -Math.PI / 2, 0.05), JSON.stringify({y: b0.cam[1], pitch: b0.pitch, yaw: b0.yaw}));
    // a reach too early: the rules cost grip and a moment, the real key goes through the host actions
    await T.until(() => window.__game.MG.w.state.swing < -0.6, 400); await pg.keyboard.press("Space"); await T.adv(1); const e1 = await read();
    check("Space too early closes the hand on nothing: a miss counted, grip lost, the hands stunned and no cue", e1.misses === 1 && e1.grip < 1 && e1.stun > 0 && e1.at === 0, JSON.stringify({misses: e1.misses, grip: e1.grip, stun: e1.stun}));
    // swing: the camera travels forward and back with the pendulum
    let lo = 1e9, hi = -1e9;
    for (let n = 0; n < 60; n++) { await T.adv(1); const q = await T.A(() => window.__game.camera.position.x); lo = Math.min(lo, q); hi = Math.max(hi, q); }
    check("the camera swings like a pendulum about the hands: it goes forward and back along the row by about half a metre", hi - lo > 0.3 && hi - lo < 1.2, JSON.stringify({lo, hi}));
    async function bot(max = 6000) {
      let shot = false;
      for (let n = 0; n < max; n++) {
        const r = await T.read(); if (!r.active || r.phase === "result") break;
        if (r.cue === "REACH") await pg.keyboard.press("Space");
        await T.adv(1);
        if (!shot && (await T.A(() => window.__game.MG.w.state.at)) >= 6 && n % 5 === 0) { const sw = await T.A(() => window.__game.MG.w.state.swing); if (sw > 0.5) { shot = true; await T.shot("monkey_2_reaching"); } }
      }
    }
    await T.until(() => window.__game.MG.w.state.stun === 0, 30);
    const mA = await W(() => window.__game.NEEDS.money);
    await bot(); const c = await T.card(), bE = await read();
    check("crossed with real keys, reaching on the REACH cue: the card is up with a win ($2 to $6), on the last rung", c.shown === "flex" && c.last.result.won === true && c.last.pay >= 2 && c.last.pay <= 6 && c.pay === "+$" + c.last.pay && bE.at === 17 && bE.over === "across", JSON.stringify({last: c.last, at: bE.at, over: bE.over}));
    check("the camera crossed the row with the rules: at the end it is about the length of the ladder further along (+x)", bE.cam[0] - b0.cam[0] > 10, JSON.stringify({x0: b0.cam[0], x1: bE.cam[0]}));
    check("the pay is settled once through the page's pay: money up by the pay, one play", c.money === mA + c.last.pay && c.note === "Monkey bars" && c.plays === 1 && c.earned === c.last.pay, JSON.stringify({mA, money: c.money, note: c.note}));
    // again: let go on purpose (reach early again and again) and drop; it pays nothing
    await pg.keyboard.press("Space"); await T.until(() => window.__game.MG.w.phase === "play" && !window.__game.MG.w.state.over, 50);
    for (let n = 0; n < 800; n++) { const r = await T.read(); if (r.over || r.phase !== "play") break; if (r.cue === "") await pg.keyboard.press("Space"); await T.adv(1); }
    const dr = await read(); await T.adv(20); const dr2 = await T.A(() => ({eye: window.__game.camera.position.toArray(), dropped: window.__game.MG.w.view.dropped})); await T.shot("monkey_3_dropped");
    const c2 = await T.card();
    check("reaching early again and again drops you: the rules say drop, the eyes fall to the floor, and a drop pays nothing", dr.over === "drop" && dr2.dropped && dr2.eye[1] < 0.8 && c2.last.result.won === false && c2.last.pay === 0 && /Not this time/.test(c2.text) && c2.money === c.money, JSON.stringify({over: dr.over, y: dr2.eye[1], last: c2.last}));
    await pg.keyboard.press("Space"); await T.until(() => window.__game.MG.w.phase === "play" && !window.__game.MG.w.state.over, 50);
    await T.until(() => window.__game.MG.w.state.at >= 0, 5);
    await pg.keyboard.press("Escape"); await T.until(() => !window.__game.MG.w.active, 100);
    const i4 = await T.info(), left = await W(() => ({row: !!window.__game.S.root.getObjectByName("MonkeyBars_own"), n: window.__game.MG.st.plays.pg_monkey_bars, earned: window.__game.MG.st.earned.pg_monkey_bars, money: window.__game.NEEDS.money}));
    check("Esc leaves with no pay: the ladder is taken down, the player is back at the placement, and the money is what it was", !i4.active && !left.row && near(i4.p[0], -36, 0.05) && near(i4.p[2], 21.8, 0.05) && left.money === c.money && left.earned === c.last.pay, JSON.stringify({left, p: i4.p}));
    check("no page errors (the monkey bars in the world)", T.errs.length === 0, T.errs.join(" | "));
    await T.cx.close();
  }
} finally { await browser.close(); await srv.close(); }
process.exit(failed ? 1 : 0);
