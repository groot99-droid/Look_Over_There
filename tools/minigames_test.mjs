// Mini-games (docs/MINIGAMES.md): the host, the reference game and the glue in the page, driven in a real browser.
// 1. ?mg=lockpick opens the game with no walking; it is played to a win with real key presses and the pay lands in the money.
// 2. every game of the catalog opens the overlay and either mounts its view or says "not built yet", with no page error.
// 3. in the world: a placement has its sign and its prompt, F opens its game, a first clear pays more and is remembered; a dealer asks for a stake;
//    the computer has its GAMES page; the bed's save carries the state.
// 4. the on-screen buttons and an Xbox controller send the same actions as the keyboard.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/minigames_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {GAMES, isWager, game} from "../shared/minigames.js";
import {APARTMENT} from "../shared/city.js";
import {SAVE_KEY} from "../shared/save.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000, log: () => {}}), errors = [];
try {
  const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(e.message));
  const host = () => page.evaluate(() => { const h = window.__game.MG.host; return {open: h.isOpen, phase: h.phase, id: h.id, last: h.last, shown: getComputedStyle(document.getElementById("mg")).display, title: document.getElementById("mg-title").textContent, panel: document.getElementById("mg-panel").textContent, say: document.getElementById("mg-say").textContent}; });
  const phase = (...want) => page.waitForFunction(w => w.includes(window.__game.MG.host.phase), want, {timeout: 30000});
  const money = () => page.evaluate(() => window.__game.NEEDS.money);
  const state = () => page.evaluate(() => { const v = window.__game.MG.host.view; return v ? JSON.parse(JSON.stringify(v.state())) : null; });
  const settled = id => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000});
  const frames = n => page.evaluate(n => { for (let i = 0; i < n; i++) window.__game.sim(0.05, i); }, n);
  // pick the lock the way a player does: tap up until the pin binds, wait for the needle to be well inside the band, press Space
  async function pickLock() {
    for (let guard = 0; guard < 40; guard++) {
      let s = await state(); if (!s || s.over) break;
      for (let k = 0; k < 80 && Math.abs(s.lift - s.pins[s.cur].at) > s.tol * 0.5; k++) { await page.keyboard.press(s.lift < s.pins[s.cur].at ? "ArrowUp" : "ArrowDown"); s = await state(); }
      await page.waitForFunction(() => { const v = window.__game.MG.host.view; let s, m, ok = false; for (let i = 0; i < 120 && !ok; i++) { v.tick(0.04); s = v.state(); m = (s.band.hi - s.band.lo) * 0.25; ok = s.tension > s.band.lo + m && s.tension < s.band.hi - m; } return ok; }, null, {timeout: 20000, polling: 30});          // the page's frames can be slow under software rendering: the wait moves the needle on itself (up to 4.8 s of game time per poll), which is all it is for
      await page.keyboard.press("Space");
      if ((await host()).phase !== "play") break;
    }
  }

  // ---- 1. the dev hook: no click on the lobby, no walking
  await page.goto(`http://localhost:${srv.port}/?mg=lockpick&level=1&seed=7`);
  await page.waitForFunction(() => window.__game && window.__game.MG.host.phase === "play", null, {timeout: 240000});
  let h = await host(), s0 = await state();
  check("?mg=lockpick&level=1 opens the lock pick straight away: past the lobby, the overlay up, three pins", h.open && h.shown === "flex" && h.title === "Lock pick" && h.id === "lockpick" && s0.pins.length === 3 && s0.level === 1 && !(await page.$("#lobby")), JSON.stringify(h));
  check("the stage holds the game's canvas and the page says it is paused", await page.evaluate(() => !!document.querySelector("#mg-stage canvas") && window.__game.MG.open === true));
  const before = await page.evaluate(() => { const g = window.__game; return {x: g.P.p.x, z: g.P.p.z, money: g.NEEDS.money}; });
  await page.keyboard.down("KeyW"); await new Promise(r => setTimeout(r, 400)); await page.keyboard.up("KeyW");          // W is "up" in the game and nothing in the world
  const moved = await page.evaluate(() => { const g = window.__game; return {x: g.P.p.x, z: g.P.p.z, w: !!g.keys.KeyW}; }), sW = await state();
  check("while the overlay is up the keyboard is the game's: W lifts the pin and the player does not walk", moved.x === before.x && moved.z === before.z && !moved.w && sW.lift > 0, JSON.stringify({moved, lift: sW.lift}));
  await page.keyboard.press("ArrowRight"); const sR = await state(); await page.keyboard.press("ArrowLeft"); const sL = await state();
  check("left and right move the pick between the pins", sR.cur === 1 && sR.lift === 0 && sL.cur === 0, JSON.stringify({r: sR.cur, l: sL.cur}));
  await pickLock(); await phase("result");
  h = await host(); const after = await money(), payText = await page.evaluate(() => document.getElementById("mg-pay").textContent);
  check("played to a win with real key presses: the result card shows the pay", h.phase === "result" && h.last.result.won === true && h.last.pay >= 3 && h.last.pay <= 10 && payText === "+$" + h.last.pay && /Done\./.test(h.panel), JSON.stringify(h));
  check("the pay lands in the money: $20 + the pay, and the bank's last pay names the game", after === before.money + h.last.pay && await page.evaluate(() => window.__game.NEEDS.lastNote === "Lock pick" && document.getElementById("mg-money").textContent === "$" + window.__game.NEEDS.money), `${before.money} -> ${after}`);
  check("today's count and pay are kept", await page.evaluate(p => { const st = window.__game.MG.st; return st.plays.lockpick === 1 && st.earned.lockpick === p; }, h.last.pay));
  await page.keyboard.press("Enter"); await phase("play");
  const s2 = await state();
  check("confirm on the result card plays again: a new lock", s2.t < 1 && s2.pins.every(p => !p.set) && JSON.stringify(s2.pins) !== JSON.stringify(s0.pins));
  await page.keyboard.press("Escape");
  h = await host();
  check("Esc leaves: the overlay is gone, the page runs again, and leaving a skill game costs nothing", !h.open && h.shown === "none" && await page.evaluate(() => !window.__game.MG.open) && await money() === after, JSON.stringify(h));

  // on to a quiet room (the key room has no monsters; B1's would find a player who stands still for the rest of this test)
  await page.evaluate(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await settled("key_room"); await frames(3);

  // ---- 2. every game of the catalog: the overlay opens and the view mounts, or the card says it is not built yet
  const built = [], missing = [];
  for (const g of GAMES) {
    const opened = await page.evaluate(id => window.__game.mgOpen(id, {level: 2, seed: 11}), g.id);
    if (isWager(g)) { await phase("stake"); await page.keyboard.press("Space"); }
    await phase("play", "missing", "error");
    h = await host();
    const ok = opened && h.open && h.shown === "flex" && h.title === g.title && (h.phase === "play" ? await page.evaluate(() => document.getElementById("mg-stage").childElementCount > 0) : h.phase === "missing" && /not built yet/.test(h.panel) && await page.evaluate(() => !!document.getElementById("mg-missing")));
    if (!ok) check(`${g.id}: the overlay opens and mounts or says "not built yet"`, false, JSON.stringify(h));
    (h.phase === "play" ? built : missing).push(g.id);
    await page.keyboard.press("Escape"); if ((await host()).open) await page.keyboard.press("Escape");          // a wager mid-hand asks twice
    if ((await host()).open) check(`${g.id}: Esc closes it`, false);
  }
  check(`all ${GAMES.length} games open the overlay: ${built.length} built (${built.join(", ")}), ${missing.length} not built yet`, built.length + missing.length === GAMES.length && built.includes("lockpick"), missing.join(", "));
  check("an unknown game opens nothing", await page.evaluate(() => window.__game.mgOpen("nope") === false && !window.__game.MG.host.isOpen));

  // ---- 3. in the world: the key room's lock
  const m0 = await money(); await frames(3);
  const kr = await page.evaluate(() => { const g = window.__game, signs = g.S.root.getObjectByName("MiniGameSigns"); return {list: g.MG.list, signs: signs ? signs.children.map(c => ({y: c.position.y, sprite: !!c.isSprite, map: !!c.material.map})) : [], prompt: document.getElementById("prompt").textContent, dead: g.dead, d: Math.hypot(g.P.p.x - g.MG.list[0].at[0], g.P.p.z - g.MG.list[0].at[2])}; });
  check("the key room has one placement (the lock pick) with a lit sign over it, and near it the prompt says so", kr.list.length === 1 && kr.list[0].game === "lockpick" && kr.list[0].spot === "key_room/Spot_puzzle_1" && kr.signs.length === 1 && kr.signs[0].sprite && kr.signs[0].map && kr.signs[0].y > 1.8 && kr.prompt === "Press F to pick the lock", JSON.stringify(kr));
  await page.keyboard.press("KeyF"); await phase("play");
  h = await host(); const sk = await state();
  check("F at the placement opens its game at the placement's level, and that F is not a press inside it", h.id === "lockpick" && sk.level === kr.list[0].level && sk.last === "" && !sk.bent, JSON.stringify({h, level: sk.level}));
  await pickLock(); await phase("result"); h = await host();
  check("the first clear of a spot pays $15 and is remembered", h.last.pay === 15 && h.last.first && await money() === m0 + 15 && await page.evaluate(() => window.__game.MG.st.cleared["key_room/Spot_puzzle_1"] === true) && /First time here/.test(h.panel), JSON.stringify(h));
  await page.keyboard.press("Enter"); await phase("play"); await pickLock(); await phase("result"); h = await host();
  check("a second clear the same day pays by score, not the first-clear pay", h.last.pay >= 3 && h.last.pay <= 10 && !h.last.first, JSON.stringify(h.last));
  await page.keyboard.press("Escape");
  await page.evaluate(() => { const g = window.__game; g.P.p.set(6, g.P.p.y, 6); }); await frames(2);
  check("away from the placement there is no prompt and F opens nothing", await page.evaluate(() => window.__game.mgPrompt() === "" && window.__game.tryMinigame() === false && !window.__game.MG.open));

  // a dealer in the lobby: a wager asks for a stake first (the table itself is not built yet, so nothing is staked)
  await page.evaluate(() => window.__game.loadScene("lobby", {pos: [-19, 0, -23.5], face: [-1, 0]})); await settled("lobby"); await frames(3);
  const lb = await page.evaluate(() => ({n: window.__game.MG.list.length, cards: window.__game.MG.list.filter(p => p.game === "cards").length, prompt: document.getElementById("prompt").textContent}));
  check("the lobby has its three dealers and two puzzles, and at a dealer the prompt is the table's", lb.n === 5 && lb.cards === 3 && lb.prompt === "Press F to sit at the dealer's table", JSON.stringify(lb));
  const m1 = await money();
  await page.keyboard.press("KeyF"); await phase("stake");
  let stakes = await page.evaluate(() => [...document.querySelectorAll("#mg-panel button[data-stake]")].map(b => ({s: +b.dataset.stake, on: b.classList.contains("on")})));
  check("the stake picker offers $1, $2, $5 and $10 (you can afford them), the lowest chosen", JSON.stringify(stakes.map(x => x.s)) === "[1,2,5,10]" && stakes[0].on && m1 >= 10, JSON.stringify(stakes));
  await page.keyboard.press("ArrowRight"); stakes = await page.evaluate(() => [...document.querySelectorAll("#mg-panel button[data-stake]")].map(b => b.classList.contains("on")));
  await page.keyboard.press("Space"); await phase("play", "missing", "error"); h = await host();
  check("right moves the choice, confirm takes it", stakes[1] && !stakes[0] && await page.evaluate(() => window.__game.MG.host.stake === 2) && (h.phase === "play" || h.phase === "missing"), JSON.stringify(h));
  await page.keyboard.press("Escape"); if ((await host()).open) await page.keyboard.press("Escape");
  if (h.phase === "missing") check("a table that is not built yet takes no stake", await money() === m1);
  await page.evaluate(() => { window.__game.NEEDS = {...window.__game.NEEDS, money: 0}; }); await page.keyboard.press("KeyF"); await phase("refused"); h = await host();
  check("with no money the table says you need a stake, and takes nothing", /at least \$1/.test(h.panel) && await money() === 0, h.panel);
  await page.keyboard.press("Escape"); await page.evaluate(m => { window.__game.NEEDS = {...window.__game.NEEDS, money: m}; }, m1);

  // the computer's GAMES page, and the save
  await page.evaluate(() => window.__game.loadScene("apartment", {pos: [1.5, 0, 1.4], face: [0, -1]})); await settled("apartment");
  await page.evaluate(([x, z]) => { const g = window.__game; g.P.p.set(x, 0.02, z); g.P.v.set(0, 0, 0); }, APARTMENT.computer.at); await frames(3);
  await page.keyboard.press("KeyF"); await page.keyboard.press("Digit8");
  const pc = await page.evaluate(() => ({title: document.getElementById("pc-title").textContent, body: document.getElementById("pc-body").textContent, btns: [...document.querySelectorAll("#pc-actions button")].map(b => b.dataset.mg)}));
  check("key 8 on the computer is GAMES: the three arcade games, each with a button", pc.title === "GAMES" && JSON.stringify(pc.btns) === JSON.stringify(["arcade_corridor", "arcade_sweep", "arcade_filing"]) && /Anomaly sweep: .*today \$0 of \$20/.test(pc.body), JSON.stringify(pc));
  await page.click('#pc-actions button[data-mg="arcade_sweep"]'); await phase("play", "missing", "error"); h = await host();
  check("a game's button closes the computer and opens the game", h.id === "arcade_sweep" && h.title === game("arcade_sweep").title && await page.evaluate(() => !window.__game.PC.open) && (h.phase === "play" || h.phase === "missing"), JSON.stringify(h));
  await page.keyboard.press("Escape");
  check("leaving it brings the computer back on the GAMES page", await page.evaluate(() => window.__game.PC.open && window.__game.PC.page === "games" && !window.__game.MG.open && document.getElementById("pc-title").textContent === "GAMES"));
  await page.keyboard.press("Escape");
  const saved = await page.evaluate(k => { window.__game.saveCity(); return JSON.parse(localStorage.getItem(k)).mg; }, SAVE_KEY);
  check("the save carries the mini-game state: today's plays and pay, and the lock that was opened", saved.plays.lockpick >= 3 && saved.earned.lockpick > 15 && saved.cleared["key_room/Spot_puzzle_1"] === true, JSON.stringify(saved));
  await page.evaluate(() => { window.__game.MG.st = {day: 1, plays: {}, earned: {}, cleared: {}, flags: {}}; window.__game.restoreCity(); });
  check("and reading the save brings it back", await page.evaluate(() => window.__game.MG.st.cleared["key_room/Spot_puzzle_1"] === true && window.__game.MG.st.plays.lockpick >= 3));
  check("no page errors", errors.length === 0, errors.join(" | "));

  // ---- 4. touch buttons and a controller, with reduced motion asked for
  const errors2 = [], ctx = await browser.newContext({viewport: {width: 420, height: 820}, hasTouch: true, reducedMotion: "reduce"});
  await ctx.addInitScript(() => {                                  // a fake Xbox controller the test presses
    const pad = {connected: true, index: 0, id: "test pad", mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))};
    window.__pad = pad; navigator.getGamepads = () => [pad];
  });
  const p2 = await ctx.newPage(); p2.on("pageerror", e => errors2.push(e.message));
  await p2.goto(`http://localhost:${srv.port}/?mg=lockpick&level=3&seed=5`);
  await p2.waitForFunction(() => window.__game && window.__game.MG.host.phase === "play", null, {timeout: 240000});
  const st2 = () => p2.evaluate(() => JSON.parse(JSON.stringify(window.__game.MG.host.view.state())));
  const t0 = await p2.evaluate(() => { const el = document.getElementById("mg"), b = el.querySelector('#mg-touch [data-a="up"]').getBoundingClientRect(), s = document.getElementById("mg-stage").getBoundingClientRect(); return {touch: el.classList.contains("touch"), shown: getComputedStyle(document.getElementById("mg-touch")).display, btn: b.width, inside: b.bottom <= innerHeight && s.width >= 280, n: el.querySelectorAll("#mg-touch button").length}; });
  check("on a touch screen the eight on-screen buttons are shown and fit a phone", t0.touch && t0.shown === "flex" && t0.n === 8 && t0.btn >= 44 && t0.inside && (await st2()).pins.length === 5, JSON.stringify(t0));
  await p2.tap('#mg-touch [data-a="up"]'); const a1 = await st2(); await p2.tap('#mg-touch [data-a="right"]'); const a2 = await st2();
  check("tapping up lifts the pin and tapping right moves the pick", a1.lift > 0 && a1.hold === 0 && a2.cur === 1, JSON.stringify({lift: a1.lift, hold: a1.hold, cur: a2.cur}));
  const pressPad = async (i, on) => { await p2.evaluate(([i, on]) => { window.__pad.buttons[i] = {pressed: on, value: on ? 1 : 0}; }, [i, on]); await p2.waitForFunction(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))); };
  await pressPad(12, true); await new Promise(r => setTimeout(r, 250)); const g1 = await st2(); await pressPad(12, false); const g2 = await st2();
  check("the controller's D-pad up lifts while it is held and stops on release", g1.lift > 0 && g1.hold === 1 && g2.hold === 0, JSON.stringify({lift: g1.lift, h1: g1.hold, h2: g2.hold}));
  await pressPad(0, true); await pressPad(0, false); const g3 = await st2();
  check("the controller's A is confirm: it tries to set the pin", g3.last !== "" || g3.bent || g3.picks < 3 || g3.pins.some(p => p.set), JSON.stringify({last: g3.last, bent: g3.bent}));
  await pressPad(1, true); await pressPad(1, false);
  check("the controller's B leaves", await p2.evaluate(() => !window.__game.MG.host.isOpen && !window.__game.MG.open));
  check("no page errors (touch, controller, reduced motion)", errors2.length === 0, errors2.join(" | "));
  // ---- 5. the lock base: the padlock, the vent grille and the cell door are the Lock pick's rules and controls with their own lock and skin (docs/MINIGAMES.md, "The lock base")
  const LOCKS = [["padlock", 2], ["vent_grille", 2], ["cell_door", 3]], paint = () => page.evaluate(() => { const c = document.querySelector("#mg-stage canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return Math.round(n / (d.length / 4) * 1000) / 1000; });
  await page.evaluate(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await settled("key_room"); await frames(3);
  await page.evaluate(() => window.__game.mgOpen("lockpick", {level: 2, seed: 3})); await phase("play"); const doorPaint = await paint(); await page.keyboard.press("Escape");
  const seen = new Set([doorPaint]);
  for (const [id, level] of LOCKS) {
    const g = game(id), spot = "lockvariants/" + id;
    await page.evaluate(([id, level, spot]) => window.__game.mgOpen(id, {level, seed: 3, spot}), [id, level, spot]); await phase("play"); h = await host();
    const s = await state(), cfg = await page.evaluate(async ([id, level]) => (await import("/shared/mg_" + id + ".js")).config(level), [id, level]), pt = await paint(); seen.add(pt);
    check(`${id}: opens with its own title and its own lock: ${cfg.pins} pins, ${s.picks} picks, ${cfg.time} s, drawn in its skin`, h.title === g.title && h.id === id && s.lock === id && s.pins.length === cfg.pins && s.picks === s.maxPicks && s.time === cfg.time && pt !== doorPaint, JSON.stringify({title: h.title, pins: s.pins.length, picks: s.picks, paint: pt, door: doorPaint}));
    await page.keyboard.press("ArrowRight"); const r1 = await state(); await page.keyboard.press("ArrowUp"); const u1 = await state(); await page.keyboard.press("ArrowLeft");
    check(`${id}: the Lock pick's controls: right moves the pick, up lifts the pin`, r1.cur === 1 && u1.lift > 0, JSON.stringify({cur: r1.cur, lift: u1.lift}));
    await page.keyboard.press("Escape");
    // won with real key presses: the pay is the game's own, the first clear at a spot pays its first-clear pay once
    const m = await money();
    await page.evaluate(([id, level, spot]) => window.__game.mgOpen(id, {level, seed: 5, spot}), [id, level, spot]); await phase("play");
    await pickLock(); await phase("result"); h = await host();
    check(`${id}: played to a win with real key presses; the first clear pays $${g.pay.first}, and the lock is remembered by its spot`, h.last.result.won === true && h.last.first === true && h.last.pay === g.pay.first && await money() === m + g.pay.first && await page.evaluate(s => window.__game.MG.st.cleared[s] === true, spot), JSON.stringify(h.last));
    await page.keyboard.press("Enter"); await phase("play"); await pickLock(); await phase("result"); h = await host();
    check(`${id}: a repeat pays $${g.pay.min} to $${g.pay.max} by score`, h.last.result.won && !h.last.first && h.last.pay >= g.pay.min && h.last.pay <= g.pay.max, JSON.stringify(h.last));
    await page.keyboard.press("Enter"); await phase("play");
    let n = 0; while ((await host()).phase === "play" && n++ < 40) await page.keyboard.press("Space");          // set with nothing binding: it bends, then it snaps, until the picks run out
    h = await host(); const sl = await state();
    check(`${id}: pressing set on a pin that is not binding loses once the picks are gone, and a loss pays nothing`, h.phase === "result" && h.last.result.won === false && sl.over === "picks" && sl.picks === 0 && h.last.pay === 0, JSON.stringify({phase: h.phase, over: sl.over, pay: h.last && h.last.pay}));
    await page.keyboard.press("Escape");
  }
  check("every lock has its own look: the door lock and the three skins paint four different amounts of the canvas", seen.size === 4, [...seen].join(", "));

  // in the world: the vent grille where the vents are, the padlock on the shed, the cell door in the cell
  const vents = await page.evaluate(async () => { const out = [], m = await import("/shared/minigames.js"); for (const sc of ["gbi_B1_3", "gbi_L1_3", "gbi_L2_2", "gbi_L4_1"]) { const doc = await (await fetch("/world/" + sc + ".json")).json(); out.push(...m.placements(sc, doc).filter(p => /Spot_vent/.test(p.spot)).map(p => p.game)); } return out; });
  check("the four vents of Going back in are vent grilles", JSON.stringify(vents) === JSON.stringify(Array(4).fill("vent_grille")), JSON.stringify(vents));
  await page.evaluate(() => { window.__game.MG.st.earned = {}; });          // a fresh day for the pay checks below
  await page.evaluate(() => window.__game.loadScene("meadow", {pos: [-11, 0, -25.4], face: [0, -1]})); await settled("meadow"); await frames(3);
  const md = await page.evaluate(() => ({list: window.__game.MG.list.map(p => p.game), prompt: window.__game.mgPrompt(), signs: window.__game.S.root.getObjectByName("MiniGameSigns")?.children.length}));
  check("the meadow's shed has its padlock, with a sign, and near it the prompt says so", JSON.stringify(md.list) === '["padlock"]' && md.prompt === "Press F to pick the padlock" && md.signs === 1, JSON.stringify(md));
  await page.evaluate(() => { const g = window.__game; g.P.p.set(-11, g.P.p.y, -30); }); await frames(2);
  check("at the shed's door itself the padlock is out of reach and the shed says it is locked", await page.evaluate(() => window.__game.mgPrompt() === "" && /shed is locked/.test(document.getElementById("prompt").textContent)), await page.evaluate(() => document.getElementById("prompt").textContent));
  await page.evaluate(() => { const g = window.__game; g.P.p.set(-11, g.P.p.y, -27.2); }); await frames(2);
  await page.keyboard.press("KeyF"); await phase("play"); h = await host(); const sp = await state();
  check("F at the padlock opens the padlock at the placement's level", h.id === "padlock" && sp.level === 2 && sp.lock === "padlock", JSON.stringify({id: h.id, level: sp.level}));
  const mp = await money(); await pickLock(); await phase("result"); h = await host();
  check("the first clear of the shed's padlock pays $12 and is remembered by its spot", h.last.pay === 12 && h.last.first && await money() === mp + 12 && await page.evaluate(() => window.__game.MG.st.cleared["meadow/Shed_padlock"] === true), JSON.stringify(h.last));
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__game.loadScene("control_room", {pos: [8.4, 0, 0.5], face: [-1, 0]})); await settled("control_room"); await frames(3);
  const cr = await page.evaluate(() => ({list: window.__game.MG.list.map(p => p.game + "@" + p.spot), prompt: window.__game.mgPrompt()}));
  check("the control room lists the cell door first, then its hack spots", cr.list[0] === "cell_door@control_room/DoorLeaf_cell" && cr.list.length === 5 && cr.list.filter(x => x.startsWith("hack@")).length === 3, JSON.stringify(cr));
  await page.evaluate(() => { const g = window.__game; g.P.p.set(6.9, g.P.p.y, 0.5); g.P.v.set(0, 0, 0); }); await frames(2);
  check("standing at the cell door, the prompt is the cell door's", await page.evaluate(() => window.__game.mgPrompt()) === "Press F to pick the cell door");
  await page.keyboard.press("KeyF"); await phase("play"); h = await host(); const sc3 = await state();
  check("F there opens the cell door at level 3", h.id === "cell_door" && sc3.level === 3 && sc3.pins.length === 5, JSON.stringify(h.id));
  await page.keyboard.press("Escape");
  check("no page errors (the lock base)", errors.length === 0, errors.join(" | "));

  // the dev hook for a lock variant, at desktop size with the keyboard and at a phone's size with touch, and a controller at both: the same game
  for (const [vp, touch] of [[{width: 1280, height: 800}, false], [{width: 390, height: 844}, true]]) {
    const errs = [], cx = await browser.newContext({viewport: vp, hasTouch: touch});
    await cx.addInitScript(() => { const pad = {connected: true, index: 0, id: "test pad", mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))}; window.__pad = pad; navigator.getGamepads = () => [pad]; });
    const pg = await cx.newPage(); pg.on("pageerror", e => errs.push(e.message));
    await pg.goto(`http://localhost:${srv.port}/?mg=vent_grille&level=2&seed=4`);
    await pg.waitForFunction(() => window.__game && window.__game.MG.host.phase === "play", null, {timeout: 240000});
    const st = () => pg.evaluate(() => JSON.parse(JSON.stringify(window.__game.MG.host.view.state())));
    const fit = await pg.evaluate(() => { const s = document.getElementById("mg-stage").getBoundingClientRect(), c = document.querySelector("#mg-stage canvas").getBoundingClientRect(); return {w: Math.round(s.width), c: Math.round(c.width), ok: document.documentElement.scrollWidth <= innerWidth}; });
    check(`?mg=vent_grille opens the vent grille at ${vp.width}x${vp.height} and the canvas fits the stage`, (await st()).lock === "vent_grille" && fit.c <= fit.w + 1 && fit.ok, JSON.stringify(fit));
    if (touch) { await pg.tap('#mg-touch [data-a="right"]'); await pg.tap('#mg-touch [data-a="up"]'); const a = await st(); check("touch: up lifts the pin, right moves the pick", a.lift > 0 && a.cur === 1, JSON.stringify({lift: a.lift, cur: a.cur})); }
    else { await pg.keyboard.press("ArrowRight"); await pg.keyboard.press("ArrowUp"); const a = await st(); check("keyboard: up lifts the pin, right moves the pick", a.lift > 0 && a.cur === 1, JSON.stringify({lift: a.lift, cur: a.cur})); }
    await pg.evaluate(() => { window.__pad.buttons[12] = {pressed: true, value: 1}; }); await new Promise(r => setTimeout(r, 300)); const gp = await st(); await pg.evaluate(() => { window.__pad.buttons[12] = {pressed: false, value: 0}; });
    check("a controller's D-pad up lifts while it is held", gp.hold === 1 || gp.lift > 0.05, JSON.stringify({hold: gp.hold, lift: gp.lift}));
    check(`no page errors (the vent grille at ${vp.width}x${vp.height})`, errs.length === 0, errs.join(" | "));
    await cx.close();
  }
} finally { await browser.close(); await srv.close(); }
process.exit(failed ? 1 : 0);
