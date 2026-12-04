// Mini-games (docs/MINIGAMES.md): the host, the reference game and the glue in the page, driven in a real browser.
// 1. ?mg=lockpick opens the game with no walking; it is played to a win with real key presses and the pay lands in the money.
// 2. every game of the catalog opens the overlay and either mounts its view or says "not built yet", with no page error.
// 3. in the world: a placement has its sign and its prompt, F opens its game, a first clear pays more and is remembered; a dealer asks for a stake;
//    the computer has its GAMES page; the bed's save carries the state.
// 4. the on-screen buttons and an Xbox controller send the same actions as the keyboard.
// 5. the lock base (padlock, vent grille, cell door).
// 6. in-world activities (docs/MINIGAMES.md, "In-world activities"): ?mg=pg_swing starts the swing in the playground, from the seat, and plays to a pay; ?mgui=1 forces the overlay.
//    With MG_SHOTS=<folder> the rider's view mid-arc is written there as PNGs (deviceScaleFactor 1) to look at.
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

  // ---- 6. in-world activities: the swing, played from the seat in the playground
  {
    const errs = [], shots = process.env.MG_SHOTS, shot = async (pg, name) => { if (shots) await pg.screenshot({path: `${shots}/${name}.png`}); };
    const cx = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1});
    const pg = await cx.newPage(); pg.on("pageerror", e => errs.push(e.message));
    const W = fn => pg.evaluate(fn);
    const info = () => pg.evaluate(() => { const g = window.__game, w = g.MG.w, v = w.view, seat = g.S.root && g.S.root.getObjectByName("Play_swing_seat2"); return {active: w.active, phase: w.phase, id: w.id, scene: g.S.id, overlay: g.MG.host.isOpen, shown: getComputedStyle(document.getElementById("mg")).display, hudShown: getComputedStyle(document.getElementById("mgw")).display,
      angle: v ? v.angle : null, fallback: v ? v.fallback : null, seatRot: seat ? seat.rotation.x : null, st: w.state ? JSON.parse(JSON.stringify(w.state)) : null, cam: g.camera.position.toArray(), p: g.P.p.toArray(), yaw: g.P.yaw, mgOpen: g.MG.open, prompt: g.mgPrompt(), goal: document.getElementById("mgw-goal").textContent, keys: document.getElementById("mgw-keys").textContent}; });
    const wphase = (...want) => pg.waitForFunction(w => w.includes(window.__game.MG.w.phase), want, {timeout: 60000});
    const pump = async (max = 80) => {                           // the cue says PUSH at the top of the back swing: press Space then, with a real key
      for (let n = 0; n < max; n++) {
        await pg.waitForFunction(() => window.__game.MG.w.phase !== "play" || document.getElementById("mgw-cue").textContent === "PUSH", null, {timeout: 180000, polling: "raf"});
        if ((await info()).phase !== "play") return n;
        await pg.keyboard.press("Space");
      }
      return max;
    };
    await pg.goto(`http://localhost:${srv.port}/?mg=pg_swing&level=1&seed=7`);
    await pg.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: 240000});
    let i0 = await info();
    check("?mg=pg_swing starts the swing in the world: the playground is the scene, the overlay stays shut, the activity HUD is up", i0.active && i0.id === "pg_swing" && i0.scene === "playground" && !i0.overlay && i0.shown === "none" && i0.hudShown === "block" && !i0.mgOpen, JSON.stringify({a: i0.active, s: i0.scene, o: i0.overlay, shown: i0.shown, hud: i0.hudShown}));
    check("it starts boarding from the placement (the player stood at the swing's spot)", i0.phase === "board" || i0.phase === "play", i0.phase);
    await wphase("play"); i0 = await info(); await shot(pg, "swing_1_rest");
    const pv = await pg.evaluate(async () => { const m = await import("/shared/mgw_pg_swing.js"), v = window.__game.MG.w.view, s = window.__game.MG.w.state, g = window.__game; return {eye: m.eyeAt(v.pivot, m.FACE, v.angle), yaw: m.yawOf(m.FACE), cam: g.camera.position.toArray(), camYaw: g.camera.rotation.y, pivot: v.pivot, angleOk: Math.abs(v.angle - m.angleOf(s)) < 1e-9}; });
    check("in play the camera is the rider's: on the seat's chains under the bar (the scene's Play_swing_seat2, 2.4 m up), facing across the playground", Math.abs(pv.pivot[0] + 34.8) < 0.01 && Math.abs(pv.pivot[1] - 2.4) < 0.01 && pv.cam.every((c, k) => Math.abs(c - pv.eye[k]) < 0.01) && Math.abs(Math.abs(pv.camYaw) - Math.PI) < 0.05 && pv.angleOk, JSON.stringify(pv));
    check("the seat object turns with the rules' state: its rotation about x is the angle the rules' seat place says", i0.seatRot !== null && Math.abs(i0.seatRot + i0.angle) < 1e-9, JSON.stringify({rot: i0.seatRot, angle: i0.angle}));
    check("the HUD says the goal and the keys; the page's own prompt is not there while riding", /Push at the top of the back swing/.test(i0.goal) && /Esc or B: leave/.test(i0.keys) && i0.prompt === "", i0.goal);
    const before = {p: i0.p, cam: i0.cam};
    await pg.keyboard.down("KeyW"); await new Promise(r => setTimeout(r, 300)); await pg.keyboard.up("KeyW");
    const i1 = await info(), kw = await W(() => !!window.__game.keys.KeyW);
    check("while riding the keyboard is the activity's: W does not walk the player (it stays in the swing's plane on the seat) and is not left held", Math.abs(i1.p[0] - before.p[0]) < 0.01 && Math.abs(i1.p[2] + 20) < 1.5 && !kw, JSON.stringify({kw, p: i1.p}));
    const mA = await W(() => window.__game.NEEDS.money);
    const used = await pump();
    await shot(pg, "swing_2_end");
    await wphase("result"); const i2 = await info();
    const card = await pg.evaluate(() => ({text: document.getElementById("mgw-card").innerText, shown: getComputedStyle(document.getElementById("mgw-card")).display, pay: document.getElementById("mgw-pay").textContent, last: window.__game.MG.w.last, money: window.__game.NEEDS.money, note: window.__game.NEEDS.lastNote, plays: window.__game.MG.st.plays.pg_swing, earned: window.__game.MG.st.earned.pg_swing}));
    check("pumped with real key presses to the end: the result card is up with the same pay as the overlay (a win pays $2 to $6)", card.shown === "flex" && card.last.result.won === true && card.last.pay >= 2 && card.last.pay <= 6 && card.pay === "+$" + card.last.pay && /Done\./.test(card.text) && used > 3, JSON.stringify({used, last: card.last}));
    check("the pay is settled once through the page's pay: money up by the pay, the bank's line names the game, today's count and pay kept", card.money === mA + card.last.pay && card.note === "Swing" && card.plays === 1 && card.earned === card.last.pay, JSON.stringify({mA, card}));
    check("the rules said so: the end state is over, at or over the bar, and the swings are spent", i2.st.over === "done" && i2.st.swings === 0 && i2.st.amp >= i2.st.target, JSON.stringify({amp: i2.st.amp, target: i2.st.target}));
    await pg.keyboard.press("Space"); await wphase("play"); const i3 = await info();
    check("A on the result card plays again: a new swing from the start, the card gone", i3.phase === "play" && i3.st.swings === i3.st.of && i3.st.amp < 0.2 && await W(() => getComputedStyle(document.getElementById("mgw-card")).display === "none"), JSON.stringify({sw: i3.st.swings, amp: i3.st.amp}));
    // mid-arc, from the rider's seat: pump until the swing is well out, then look at it at the front and the back
    for (let n = 0; n < 30; n++) {
      await pg.waitForFunction(() => window.__game.MG.w.phase !== "play" || document.getElementById("mgw-cue").textContent === "PUSH", null, {timeout: 180000, polling: "raf"});
      if ((await info()).phase !== "play") break; await pg.keyboard.press("Space");
      if ((await info()).st.amp > 0.7) break;
    }
    await pg.waitForFunction(() => window.__game.MG.w.view.angle > 0.5, null, {timeout: 180000, polling: "raf"}); const fr = await info(); await shot(pg, "swing_3_front");
    await pg.waitForFunction(() => window.__game.MG.w.view.angle < -0.5, null, {timeout: 180000, polling: "raf"}); const bk = await info(); await shot(pg, "swing_4_back");
    check("mid-arc the camera really travels: higher and further out than at rest, front and back, and the figure the others see is on the seat", fr.cam[1] > i0.cam[1] + 0.08 && fr.cam[2] - i0.cam[2] > 0.5 && bk.cam[1] > i0.cam[1] + 0.08 && i0.cam[2] - bk.cam[2] > 0.3 && Math.abs(fr.p[2] - bk.p[2]) > 0.8 && Math.abs(fr.p[2] - fr.cam[2]) < 1.2, JSON.stringify({rest: i0.cam, front: fr.cam, back: bk.cam, pf: fr.p, pb: bk.p}));
    await pg.keyboard.press("Escape"); await wphase("leave", ""); await pg.waitForFunction(() => !window.__game.MG.w.active, null, {timeout: 20000}); const i4 = await info();
    const seatBack = await W(() => window.__game.S.root.getObjectByName("Play_swing_seat2").rotation.x);
    check("Esc mid-game leaves: the camera comes back to where the player stood, the swing seat is put back as it was, the player is the page's again", !i4.active && Math.abs(i4.p[0] + 31.6) < 0.05 && Math.abs(i4.p[2] + 17.8) < 0.05 && seatBack === 0 && !i4.mgOpen, JSON.stringify({p: i4.p, seatBack}));
    check("leaving a game that was not finished settled nothing more: one play, and the pay is still the first result's", await W(() => window.__game.MG.st.plays.pg_swing) === 1 && await W(() => window.__game.MG.st.earned.pg_swing) === card.last.pay);
    await W(() => { for (let i = 0; i < 3; i++) window.__game.sim(0.05, i); });
    check("back on foot the swing's placement answers F again, and F rides it again", await W(() => window.__game.mgPrompt()) === "Press F to ride the swing" && await W(() => window.__game.tryMinigame()) === true);
    await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await wphase("play");
    await pg.keyboard.press("Escape"); await pg.waitForFunction(() => !window.__game.MG.w.active, null, {timeout: 20000});
    // a scene with no Play_swing_seat gets a swing of its own, so the activity works anywhere it is asked for
    await W(() => window.__game.loadScene("key_room", {pos: [0, 0, -3.4], face: [0, 1]})); await pg.waitForFunction(() => window.__game.S.id === "key_room" && !window.__game.loading, null, {timeout: 180000});
    await W(() => window.__game.mgGo("pg_swing", {level: 1, seed: 3, at: [0, 0, -3.4]})); await pg.waitForFunction(() => window.__game.MG.w.active, null, {timeout: 30000}); await wphase("play");
    const fb = await info(); await shot(pg, "swing_5_fallback");
    check("where the scene has no Play_swing_seat the view builds its own swing and the rules run the same", fb.fallback === true && fb.st.level === 1 && fb.cam[1] > 0.5, JSON.stringify({fb: fb.fallback, cam: fb.cam}));
    await pg.keyboard.press("Escape"); await pg.waitForFunction(() => !window.__game.MG.w.active, null, {timeout: 20000});
    check("the fallback swing is taken down with the activity", await W(() => !window.__game.S.root.getObjectByName("Swing_fallback")));
    check("no page errors (the swing in the world)", errs.length === 0, errs.join(" | "));
    // ?mgui=1 forces the overlay, and a game with no in-world view is the overlay anyway
    const pu = await cx.newPage(); pu.on("pageerror", e => errs.push(e.message));
    await pu.goto(`http://localhost:${srv.port}/?mg=pg_swing&mgui=1&level=1&seed=7`);
    await pu.waitForFunction(() => window.__game && window.__game.MG.host.phase === "play", null, {timeout: 240000});
    check("?mgui=1 forces the 2D overlay for the swing: the #mg overlay is up with its canvas and the in-world activity is not", await pu.evaluate(() => window.__game.MG.host.isOpen && !window.__game.MG.w.active && !!document.querySelector("#mg-stage canvas") && window.__game.S.id !== "playground"));
    await pu.close();
    const pl = await cx.newPage(); pl.on("pageerror", e => errs.push(e.message));
    await pl.goto(`http://localhost:${srv.port}/?mg=pg_slide&level=1&seed=7`);
    await pl.waitForFunction(() => window.__game && window.__game.MG.host.phase === "play", null, {timeout: 240000});
    check("a game that is not converted (pg_slide) still opens in the overlay from the same dev hook", await pl.evaluate(() => window.__game.MG.host.isOpen && !window.__game.MG.w.active && window.__game.MG.host.id === "pg_slide"));
    await pl.close(); await cx.close();
    check("no page errors (the in-world pages)", errs.length === 0, errs.join(" | "));
    // reduced motion: you are on the seat at once (no walk to it), and the head follows less of the lean
    const cr = await browser.newContext({viewport: {width: 900, height: 700}, deviceScaleFactor: 1, reducedMotion: "reduce"}), pr = await cr.newPage(), errR = []; pr.on("pageerror", e => errR.push(e.message));
    await pr.goto(`http://localhost:${srv.port}/?mg=pg_swing&level=1&seed=7`);
    await pr.waitForFunction(() => window.__game && window.__game.MG.w && window.__game.MG.w.active, null, {timeout: 240000});
    await pr.waitForFunction(() => window.__game.MG.w.phase === "play", null, {timeout: 5000});
    check("with reduced motion the player is on the seat at once and no page errors", errR.length === 0, errR.join(" | "));
    await cr.close();
  }
} finally { await browser.close(); await srv.close(); }
process.exit(failed ? 1 : 0);
