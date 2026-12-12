// The endless hills' in-world games (docs/MINIGAMES.md, "In-world activities"): stones, ring, doorframe and hopscotch, each played in the 3D world through the dev hook
// (?mg=<id>&level=1&seed=S) with real key presses, to a win and a pay; an Esc mid-game pays nothing and the equipment is taken down; ?mgui=1 is still the overlay; reduced motion starts too.
// With MG_SHOTS=<folder> each game's mid-action view is written there as a PNG (deviceScaleFactor 1) to look at.
// Needs Playwright + Chromium and internet for three.js from unpkg (set NODE_PATH to the folder that holds playwright if it is not installed here). Usage: node tools/world_hills_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {NAME as STONES} from "../mg/w_stones.js";
import {NAME as RING} from "../mg/w_ring.js";
import {NAME as FRAME} from "../mg/w_doorframe.js";
import {NAME as HOP} from "../mg/w_hopscotch.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000, log: () => {}});
const shots = process.env.MG_SHOTS, errs = [];
const slow = {timeout: 240000, polling: "raf"};
const KEY = {up: "ArrowUp", left: "ArrowLeft", right: "ArrowRight", down: "ArrowDown", a: "Space", x: "KeyX"};

async function open(id, seed, extra = "", opts = {}) {
  const cx = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1, ...opts});
  const pg = await cx.newPage(); pg.on("pageerror", e => errs.push(id + ": " + e.message));
  await pg.goto(`http://localhost:${srv.port}/?mg=${id}&level=1&seed=${seed}${extra}`);
  return pg;
}
const api = pg => ({
  W: (fn, arg) => pg.evaluate(fn, arg),
  shot: async name => { if (shots) await pg.screenshot({path: `${shots}/${name}.png`}); },
  info: () => pg.evaluate(() => { const g = window.__game, w = g.MG.w; return {active: w.active, phase: w.phase, id: w.id, scene: g.S.id, overlay: g.MG.host.isOpen, hudShown: getComputedStyle(document.getElementById("mgw")).display, ovShown: getComputedStyle(document.getElementById("mg")).display,
    st: w.state ? JSON.parse(JSON.stringify(w.state)) : null, cam: g.camera.position.toArray(), p: g.P.p.toArray(), goal: document.getElementById("mgw-goal").textContent, keys: document.getElementById("mgw-keys").textContent,
    say: document.getElementById("mgw-say").textContent, cue: document.getElementById("mgw-cue").textContent, left: document.getElementById("mgw-l").textContent, right: document.getElementById("mgw-r").textContent,
    money: g.NEEDS.money, plays: g.MG.st.plays, earned: g.MG.st.earned, prompt: document.getElementById("prompt") ? document.getElementById("prompt").textContent : ""}; }),
  card: () => pg.evaluate(() => ({head: document.getElementById("mgw-head").textContent, pay: document.getElementById("mgw-pay").textContent, shown: getComputedStyle(document.getElementById("mgw-card")).display, last: window.__game.MG.w.last, money: window.__game.NEEDS.money})),
  start: async () => { await pg.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: 240000}); await pg.waitForFunction(() => window.__game.MG.w.phase === "play", null, {timeout: 120000}); },
  press: k => pg.keyboard.press(KEY[k] || k),
  until: (fn, arg) => pg.waitForFunction(fn, arg, slow),
});
const ONLY = process.env.ONLY || "", want = id => !ONLY || ONLY.split(",").includes(id);
// what every game must show on starting, and on finishing
async function begins(id, a, expectGoal) {
  await a.start(); const i = await a.info();
  check(`?mg=${id} starts it in the world: the hills are the scene, the overlay stays shut, the activity HUD is up`, i.active && i.id === id && i.scene === "endless_hills" && !i.overlay && i.ovShown === "none" && i.hudShown === "block", JSON.stringify({a: i.active, s: i.scene, o: i.overlay, h: i.hudShown}));
  check(`${id}: the HUD says the goal and the keys, and the page's own prompt is not there`, expectGoal.test(i.goal) && /Esc or B: leave/.test(i.keys) && i.prompt === "", i.goal + " | " + i.keys);
  const spot = await a.W(id => window.__game.MG.list.find(p => p.game === id).at, id), d = Math.hypot(i.cam[0] - spot[0], i.cam[2] - spot[2]);
  check(`${id}: you were carried from the placement to the equipment: the camera is ${d.toFixed(1)} m from where you stood, at head height`, d > 3 && i.cam[1] > spot[1] + 1 && i.cam[1] < spot[1] + 2.2, JSON.stringify({spot, cam: i.cam}));
  return i;
}
async function ends(id, a, before, won = true) {
  await a.until(() => window.__game.MG.w.phase === "result"); const c = await a.card(), i = await a.info(), pay = Number((c.pay.match(/\d+/) || [0])[0]);
  check(`${id}: the rules ended it ${won ? "won" : "lost"}, the card is up, and it paid what settle says (${c.pay})`, c.shown === "flex" && c.head === (won ? "Done." : "Not this time.") && (won ? pay > 0 : pay === 0) && c.last && c.last.result.won === won && i.money === before.money + pay && i.plays[id] === (before.plays[id] || 0) + 1, JSON.stringify({c, m: i.money, b: before.money}));
  return {c, i, pay};
}
async function leaves(id, a, afterWin, name) {
  await a.press("a"); await a.until(() => window.__game.MG.w.phase === "play" && document.getElementById("mgw-card").style.display !== "flex" && getComputedStyle(document.getElementById("mgw-card")).display === "none");
  check(`${id}: A on the card plays again, a new run, the card gone`, (await a.info()).phase === "play");
  await a.press("Escape"); await a.until(() => !window.__game.MG.w.active);
  const i = await a.info();
  const left = await a.W(n => !!window.__game.S.root.getObjectByName(n), name);
  check(`${id}: Esc mid-game leaves and pays nothing, the player is the page's again, the equipment is taken down`, !i.active && i.money === afterWin.money && i.plays[id] === afterWin.plays[id] && i.earned[id] === afterWin.earned[id] && !left && Math.hypot(i.p[0] - afterWin.p[0], i.p[2] - afterWin.p[2]) < 25, JSON.stringify({m: i.money, w: afterWin.money, left}));
}

// ---------------------------------------------------------------- stacking stones
if (want("stones")) {
  const pg = await open("stones", 7), a = api(pg), start = {};
  const i0 = await begins("stones", a, /Stack all \d stones/); Object.assign(start, i0);
  const before = {money: i0.money, plays: {...i0.plays}};
  check("stones: the table is built in the world, off to the side of the scene's own tower", await a.W(n => !!window.__game.S.root.getObjectByName(n), STONES));
  const st0 = i0.st; check("stones: it is the rules' own game: level 1 is three stones in the rules' piles", st0.n === 3 && st0.piles.flat().length === 3 && st0.held === null && st0.steady === 3);
  // a wobble first: the top of the middle place onto a place whose top is smaller
  const top = p => p.length ? p[p.length - 1] : Infinity;
  const wob = [[1, 0], [0, 1], [0, 2], [1, 2], [2, 0], [2, 1]].find(([f, t]) => st0.piles[f].length && st0.piles[t].length && top(st0.piles[f]) > top(st0.piles[t]));
  let cursor = 1;
  const go = async to => { const d = (to - cursor + 3) % 3; if (d) await a.press(d === 1 ? "right" : "left"); cursor = to; };
  if (wob) {
    await go(wob[0]); await a.press("a"); await go(wob[1]); await a.press("a");
    const w = await a.info(); check("stones: stacking a stone on a smaller one wobbles: a steady hand is gone, the stone is back, the HUD and the line say so", w.st.last === "wobble" && w.st.steady === 2 && w.st.held === null && /wobbles/.test(w.say) && /STEADY ●●○/.test(w.right), JSON.stringify({l: w.st.last, s: w.st.steady, say: w.say, r: w.right}));
    check("stones: and the pile is shaking in the view (a view-side motion, the rules know nothing of it)", await a.W(() => window.__game.MG.w.view.shaking));
  }
  const plan = await a.W(async () => { const m = await import("/shared/mg_stones.js"); return m.plan(window.__game.MG.w.state); });
  let k = 0;
  for (const [f, t] of plan) {
    await go(f); await a.press("a");
    if (k === 1) { const h = await a.info(); check("stones: a lifted stone is in the hand (the rules say so) over the cursor's plate", !!h.st.held, JSON.stringify(h.st.held)); await a.shot("stones_held"); }
    await go(t); await a.press("a"); k++;
  }
  const r = await ends("stones", a, before);
  check("stones: every stone is on the marked place, biggest at the bottom, in no more than the limit", r.i.st.over === "done" && r.i.st.piles[r.i.st.goal].length === r.i.st.n && r.i.st.moves <= r.i.st.limit, JSON.stringify(r.i.st));
  await a.shot("stones_done");
  await leaves("stones", a, {money: r.i.money, plays: {...r.i.plays}, earned: {...r.i.earned}, p: r.i.p}, STONES);
  // the pile that comes down: three wobbles and the third topples it
  await pg.context().close();
}
if (want("stones")) {
  const pg = await open("stones", 11), a = api(pg); await a.start();
  const s0 = (await a.info()).st, top = p => p.length ? p[p.length - 1] : Infinity;
  const bad = [[0, 1], [1, 0], [0, 2], [2, 0], [1, 2], [2, 1]].find(([f, t]) => s0.piles[f].length && s0.piles[t].length && top(s0.piles[f]) > top(s0.piles[t]));
  let cursor = 1; const go = async to => { const d = (to - cursor + 3) % 3; if (d) await a.press(d === 1 ? "right" : "left"); cursor = to; };
  for (let k = 0; k < 3 && bad; k++) { await go(bad[0]); await a.press("a"); await go(bad[1]); await a.press("a"); }
  await a.until(() => window.__game.MG.w.phase === "result"); await pg.waitForTimeout(1200);
  const i = await a.info(), c = await a.card();
  check("stones: the third wobble topples the pile: the rules are over (toppled), nothing is paid, and the view lets the stones fall", i.st.over === "toppled" && c.pay === "$0" && await a.W(() => window.__game.MG.w.view.fallen) && /comes down/.test(i.say), JSON.stringify({o: i.st.over, pay: c.pay, say: i.say}));
  await a.shot("stones_toppled"); await pg.context().close();
}

// ---------------------------------------------------------------- mushroom ring
if (want("ring")) {
  const pg = await open("ring", 7), a = api(pg);
  const i0 = await begins("ring", a, /Watch the mushrooms light/); const before = {money: i0.money, plays: {...i0.plays}};
  check("ring: the ring is built round the spot and you stand outside it by mushroom 0, in the show phase with the rules' own rounds", await a.W(n => !!window.__game.S.root.getObjectByName(n), RING) && i0.st.phase === "show" && i0.st.cur === 0 && i0.st.seqs.length === 4);
  // watch: a mushroom glows while the rules light it
  await a.until(() => window.__game.MG.w.view.glows.some(g => g > 0.6)); await a.shot("ring_lit");
  const lit = await a.W(async () => { const m = await import("/shared/mg_ring.js"), w = window.__game.MG.w, g = w.view.glows, on = m.lit(w.state); return {on, glows: g}; });
  check("ring: what glows is what the rules light (the lit mushroom is the brightest)", lit.on < 0 || lit.glows.indexOf(Math.max(...lit.glows)) === lit.on || Math.max(...lit.glows) < 0.9, JSON.stringify(lit));
  check("ring: while they light the HUD says WATCH", (await a.info()).cue === "WATCH" || (await a.W(() => document.getElementById("mgw-cue").textContent)) === "WATCH");
  await a.until(() => window.__game.MG.w.state.phase === "step" && document.getElementById("mgw-cue").textContent === "YOUR TURN");
  check("ring: then YOUR TURN", true);
  const walkTo = async i => {
    const {cur, n} = await a.W(() => ({cur: window.__game.MG.w.state.cur, n: window.__game.MG.w.state.n})), d = (i - cur + n) % n;
    if (d === 0) { await a.until(i => window.__game.MG.w.view.arrived && window.__game.MG.w.state.cur === i, i); return; }
    for (let k = 0; k < (d <= n / 2 ? d : n - d); k++) await a.press(d <= n / 2 ? "right" : "left");
    await a.until(i => window.__game.MG.w.view.arrived && window.__game.MG.w.state.cur === i, i);
  };
  // step before you have got there: nothing happens (you are still walking)
  const seq0 = await a.W(() => window.__game.MG.w.state.seqs[0]);
  await a.press("right"); await a.press("a");
  const early = await a.info(); check("ring: A while you are still walking round does nothing (you have not got to the mushroom)", early.st.at === 0 && early.st.tries === 3 && early.st.last === "", JSON.stringify(early.st));
  // a wrong step costs a try and the same round is shown again
  const wrong = (seq0[0] + 1) % 5; await walkTo(wrong); await a.press("a");
  const wr = await a.info(); check("ring: stepping on the wrong mushroom: a try is gone, the ring goes dark and shows the round again, and the line says so", wr.st.tries === 2 && wr.st.last === "wrong" && wr.st.phase === "show" && /Not that one/.test(wr.say) && /TRIES ●●○/.test(wr.right), JSON.stringify({t: wr.st.tries, say: wr.say}));
  await a.shot("ring_wrong");
  for (let round = 0; round < 4; round++) {
    await a.until(() => window.__game.MG.w.state.phase === "step" || window.__game.MG.w.phase !== "play");
    const seq = await a.W(() => { const s = window.__game.MG.w.state; return s.seqs[s.round]; });
    for (const m of seq) { await walkTo(m); await a.press("a"); }
    if (round === 1) await a.shot("ring_stepping");
  }
  const r = await ends("ring", a, before); check("ring: the whole ring was walked and the rules say won, one try spent", r.i.st.over === "won" && r.i.st.tries === 2, JSON.stringify({o: r.i.st.over, t: r.i.st.tries}));
  await a.shot("ring_done");
  await leaves("ring", a, {money: r.i.money, plays: {...r.i.plays}, earned: {...r.i.earned}, p: r.i.p}, RING);
  await pg.context().close();
}

// ---------------------------------------------------------------- lone door frame
if (want("doorframe")) {
  const pg = await open("doorframe", 7), a = api(pg);
  const i0 = await begins("doorframe", a, /Each mark means left, right or through/); const before = {money: i0.money, plays: {...i0.plays}};
  const g0 = await a.W(() => ({frame: window.__game.MG.w.state.frame, key: window.__game.MG.w.state.key, walks: window.__game.MG.w.state.walks}));
  check("doorframe: the frame stands on the spot with its row of marks, and you start in front of it", await a.W(n => !!window.__game.S.root.getObjectByName(n), FRAME) && g0.frame.length === 3 && i0.left === "WALK 1 / 5" && i0.right === "MARK 1 / 3", JSON.stringify(g0));
  await a.shot("doorframe_start");
  const camBefore = (await a.info()).cam;
  // a wrong walk first (all through): the frame answers, the walk is on the board
  for (let k = 0; k < 3; k++) await a.press("up");
  await a.until(() => window.__game.MG.w.view.walking);
  await pg.waitForTimeout(400); await a.shot("doorframe_walking");
  const mid = (await a.info()).cam; check("doorframe: giving a move walks you: the camera moves (the rules took it at once, the walking catches up)", Math.hypot(mid[0] - camBefore[0], mid[2] - camBefore[2]) > 0.2, JSON.stringify({mid, camBefore}));
  await a.until(() => !window.__game.MG.w.view.walking && window.__game.MG.w.view.shown === 1);
  const w1 = await a.info(); check("doorframe: the frame answers: the first walk is in the log and the line says how many were right", w1.st.log.length === 1 && w1.st.log[0].moves.join("") === "TTT" && /of 3 right\. 4 walks left\./.test(w1.say) && w1.right === "MARK 1 / 3", JSON.stringify({log: w1.st.log, say: w1.say}));
  check("doorframe: three moves is an odd number, so you finished on the far side, looking back at the frame", await a.W(() => window.__game.MG.w.view.side) === -1);
  await a.shot("doorframe_answered");
  // take a move back
  await a.press("left"); await a.press("x");
  const u = await a.info(); check("doorframe: X takes the last move back (the rules' undo), and you walk back", u.st.now.length === 0 && u.st.last === "undo", JSON.stringify(u.st));
  await a.until(() => !window.__game.MG.w.view.walking);
  check("doorframe: and you are on the far side again, as before the move", await a.W(() => window.__game.MG.w.view.side) === -1);
  // now the right walk, by the rules' key (read for the test: a player would work it out from the frame's answers)
  const moves = g0.frame.map(m => g0.key[m]); for (const m of moves) await a.press(m === "L" ? "left" : m === "R" ? "right" : "up");
  await a.until(() => !window.__game.MG.w.view.walking);
  const r = await ends("doorframe", a, before); check("doorframe: the rules say the frame is open, on the second walk", r.i.st.over === "open" && r.i.st.log.length === 2, JSON.stringify({o: r.i.st.over, n: r.i.st.log.length}));
  await a.shot("doorframe_done");
  await leaves("doorframe", a, {money: r.i.money, plays: {...r.i.plays}, earned: {...r.i.earned}, p: r.i.p}, FRAME);
  await pg.context().close();
}

// ---------------------------------------------------------------- hopscotch
if (want("hopscotch")) {
  const pg = await open("hopscotch", 7), a = api(pg);
  const i0 = await begins("hopscotch", a, /One square, one foot/); const before = {money: i0.money, plays: {...i0.plays}};
  check("hopscotch: the court is chalked on the grass with its rows, you stand at the start line, no beat yet", await a.W(n => !!window.__game.S.root.getObjectByName(n), HOP) && i0.st.pos === 0 && i0.st.courts.length === 3 && /READ IT, THEN HOP/.test(i0.left), JSON.stringify({pos: i0.st.pos, l: i0.left}));
  await a.shot("hopscotch_start");
  // a wrong landing first: row 1 is a single square, so both feet is wrong
  await a.press("a");
  const w = await a.info(); check("hopscotch: both feet on a single square is a wobble: the line says so, the HUD counts it, you stay where you were", w.st.wobbles === 1 && w.st.pos === 0 && /Wrong landing/.test(w.say) && /WOBBLES ●○○/.test(w.right), JSON.stringify({w: w.st.wobbles, say: w.say}));
  let n = 0, shotTaken = false;
  while (n++ < 120) {
    const s = await a.W(async () => { const m = await import("/shared/mg_hopscotch.js"), w = window.__game.MG.w; return w.phase === "play" && w.state && !w.state.over ? {need: m.need(w.state), dir: w.state.dir, pos: w.state.pos, round: w.state.round} : null; });
    if (!s) break;
    const key = s.need === "C" ? "up" : s.need === "B" ? "a" : s.need === "P" ? "x" : (s.need === "L") === (s.dir > 0) ? "left" : "right";
    await a.press(key);
    if (!shotTaken && s.round === 0 && s.pos === 3) { shotTaken = true; await pg.waitForTimeout(300); await a.shot("hopscotch_mid"); const e = await a.info(); check("hopscotch: mid-court the camera is low over the court and the rules' row is the one you stand on", e.cam[1] > 0 && e.st.pos === 4, JSON.stringify({pos: e.st.pos})); }
  }
  const r = await ends("hopscotch", a, before); check("hopscotch: three courts hopped, one wobble, the rules say won", r.i.st.over === "won" && r.i.st.wobbles === 1 && r.i.st.round === 2, JSON.stringify({o: r.i.st.over, w: r.i.st.wobbles, round: r.i.st.round}));
  await a.shot("hopscotch_done");
  await leaves("hopscotch", a, {money: r.i.money, plays: {...r.i.plays}, earned: {...r.i.earned}, p: r.i.p}, HOP);
  await pg.context().close();
}

// ---------------------------------------------------------------- the overlay is still there, and reduced motion starts
if (want("extras")) {
  const pu = await open("ring", 7, "&mgui=1"); await pu.waitForFunction(() => window.__game && window.__game.MG.host.isOpen, null, {timeout: 240000});
  await pu.waitForFunction(() => !!document.querySelector("#mg-stage canvas"), null, {timeout: 60000}).catch(() => {});
  check("?mgui=1 still forces the 2D overlay for the ring: the #mg overlay is up with its canvas and the in-world activity is not", await pu.evaluate(() => window.__game.MG.host.isOpen && !window.__game.MG.w.active && !!document.querySelector("#mg-stage canvas")));
  await pu.context().close();
  for (const id of ["stones", "ring", "doorframe", "hopscotch"]) {
    const pr = await open(id, 3, "", {reducedMotion: "reduce"}), a = api(pr); await a.start();
    const i = await a.info(); await a.press("right"); await a.press("a"); await pr.waitForTimeout(300);
    const j = await a.info(); check(`${id}: with reduced motion it starts at once (no walk in), and a key still plays`, i.phase === "play" && j.active && Number.isFinite(j.cam[0]), JSON.stringify({p: i.phase}));
    await pr.context().close();
  }
}
check("no page errors (the hills in-world games)", errs.length === 0, errs.join(" | "));
await browser.close(); srv.close && srv.close();
console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED"); process.exit(failed ? 1 : 0);
