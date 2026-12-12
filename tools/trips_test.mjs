// The hotel's shady shop and the four trips, solo (docs/ITEMS.md 7.1 to 7.4; the owner, 2026-12-06 and 2026-12-07). The lobby's Spot_shop_1 is a shop with no
// name: meeting it is remembered with the City's save, it sells the four trips and the two brews into your pocket, and from then on every safe house's shop sells
// the dealer's things too. In a run a trip is chosen in Q's ring and taken with a tap (1 s), one at a time: Green Leaf (slow, the monsters leave you alone until
// you hurt one, the wave), Trippy Paper (fast and the mushrooms' outlines, then a crash with no running), Munchy Mushies (outlines and loot glowing, +10 hunger),
// Sugar Rush (fast, a free run, then a crash that makes your walk heard as running). A death ends the trip.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/trips_test.mjs
import {createRequire} from "node:module";
import fs from "node:fs";
import {createServer} from "../server/server.js";
import {safeHouseOf, STASH_KEY} from "../shared/safehouse.js";
import {SAVE_KEY} from "../shared/save.js";
import {secondsAt} from "../shared/city.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; return !!ok; };
const FIRST = "gbi_L4_1", SAFE = "gbi_L4_2", house = safeHouseOf(JSON.parse(fs.readFileSync(`world/${SAFE}.json`, "utf8")));
const SHOP_AT = JSON.parse(fs.readFileSync("world/lobby.json", "utf8")).spots.find(s => s.name === "Spot_shop_1").position;
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({countdownMs: 60000}), errors = [];
const ctx = await browser.newContext({viewport: {width: 900, height: 640}});
const page = await ctx.newPage(); page.on("pageerror", e => errors.push(e.message));
const settled = id => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
const away = () => page.evaluate(() => { const g = window.__game; g.P.imm = 1e6; g.monsters.forEach(m => { m.cfg = {...m.cfg, patrol: 0, alert: 0, chase: 0}; m.path = []; m.wait = 1e9; m.pos.set(900, m.fy, 900); }); });
const run = s => page.evaluate(s => { const g = window.__game; for (let t = 0; t < s; t += 0.05) g.sim(0.05, t); }, s);
const trip = () => page.evaluate(() => { const g = window.__game; g.GB.trip = g.GB.trip; return {kind: g.GB.trip.kind, crash: g.GB.trip.crash, n: Object.fromEntries(["leaf", "paper", "mush", "sugar"].map(k => [k, g.GB.kit.n[k] || 0]))}; });
const choose = kind => page.evaluate(kind => { const g = window.__game; g.qDown(); g.QR.at -= 0.4; g.qTick(); for (let i = 0; i < 12 && g.qRing()[g.QR.sel] !== kind; i++) g.qMove(1); g.qUp(); return g.GB.qSel; }, kind);
const take = async kind => { await choose(kind); await page.evaluate(() => { const g = window.__game; g.qDown(); g.qUp(); }); await run(1.1); };
const ended = () => page.evaluate(() => { const g = window.__game, now = performance.now() / 1000; if (g.GB.trip.kind) g.GB.trip = {...g.GB.trip, until: now - 0.01}; });          // its time is up
const crashEnded = () => page.evaluate(() => { const g = window.__game, now = performance.now() / 1000; g.GB.trip = {...g.GB.trip, until: g.GB.trip.kind ? now - 0.01 : 0, crash: null, crashUntil: 0, kind: null}; });
let start = null;
const walk = (runKey = false) => page.evaluate(([[sx, sz], r]) => { const g = window.__game; g.P.p.set(sx, g.S.floor + 0.02, sz); g.P.v.set(0, 0, 0); g.P.yaw = Math.PI; g.P.pitch = 0; g.P.stam = 1; g.P.tired = false; g.keys.KeyW = true; if (r) g.keys.KeyR = true; for (let i = 0; i < 5; i++) g.sim(0.05, i); const imm = g.P.imm; g.P.imm = 0; const heard = g.targetList().find(t => t.id === g.net.id); g.P.imm = imm; g.keys.KeyW = false; g.keys.KeyR = false; return {along: g.P.p.z - sz, stam: g.P.stam, running: g.P.running, heard}; }, [start, runKey]);
try {
  await page.goto(`http://localhost:${srv.port}/`); await page.evaluate(ks => { try { ks.forEach(k => localStorage.removeItem(k)); } catch (e) {} }, [STASH_KEY, SAVE_KEY]);
  await page.click("#l-solo"); await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  // ---- the shady shop in the hotel lobby
  await page.evaluate(() => window.__game.loadScene("lobby", null)); check("the hotel lobby loads", await settled("lobby"));
  check("you have not met it", !(await page.evaluate(() => window.__game.SHADYST.met)));
  await page.evaluate(([x, y, z]) => { const g = window.__game; g.teleport([x, y + 0.02, z + 0.6]); g.P.v.set(0, 0, 0); g.NEEDS = {...g.NEEDS, money: 100}; }, SHOP_AT);
  check("at Spot_shop_1: a shop with no name", /no name/.test(await page.evaluate(() => window.__game.shadyPrompt())), await page.evaluate(() => window.__game.shadyPrompt()));
  await page.evaluate(() => window.__game.doAction());
  const sh = await page.evaluate(() => ({met: window.__game.SHADYST.met, open: window.__game.SP.open, rows: [...document.querySelectorAll("[data-shady]")].map(b => b.dataset.shady)}));
  check("F meets it and opens it: the four trips and the two brews", sh.met && sh.open === "shady" && sh.rows.join() === "leaf,paper,mush,sugar,old,spicy", JSON.stringify(sh));
  await page.click('[data-shady="leaf"]'); await page.click('[data-shady="leaf"]'); await page.click('[data-shady="leaf"]').catch(() => {});
  const pk = await page.evaluate(() => ({pocket: window.__game.SHADYST.pocket, money: window.__game.NEEDS.money}));
  check("Green Leaf: $10, into your pocket, two at most", pk.pocket.leaf === 2 && pk.money === 80, JSON.stringify(pk));
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), SAVE_KEY);
  check("the City's save keeps it: met, and the pocket", saved && saved.shady && saved.shady.met === true && saved.shady.pocket.leaf === 2, JSON.stringify(saved && saved.shady));
  await page.evaluate(() => window.__game.closeSafePanel());
  // ---- a run: the trips, from the ring
  await page.evaluate(() => window.__game.startGoingBackIn());
  check("a run starts in L4's first chamber", await settled(FIRST)); await away();
  await page.evaluate(() => { const g = window.__game; for (const k of ["leaf", "paper", "mush", "sugar"]) g.give(k, 2); g.NEEDS = {...g.NEEDS, hunger: 60}; });
  check("the ring holds the four trips", (await page.evaluate(() => window.__game.qRing())).join() === "flash,leaf,paper,mush,sugar");
  start = await page.evaluate(() => [window.__game.P.p.x, window.__game.P.p.z]);
  const base = await walk(), baseRun = await walk(true);
  check("a baseline walk", Math.abs(base.along) > 0.3, JSON.stringify(base));
  // Green Leaf
  await take("leaf");
  check("a tap takes Green Leaf (1 s): one fewer, running", (await trip()).kind === "leaf" && (await trip()).n.leaf === 1, JSON.stringify(await trip()));
  const lw = await walk();
  check("Green Leaf: 0.75 of your speed", Math.abs(lw.along / base.along - 0.75) < 0.03, JSON.stringify({leaf: lw.along, base: base.along}));
  check("and the wave", /hue-rotate/.test(await page.evaluate(() => window.__game.renderer?.domElement?.style.filter ?? document.querySelector("canvas").style.filter)));
  // the calm: a monster beside you leaves you alone; hurt one and it, and those within 16 m, are hostile again
  const calm = await page.evaluate(() => {
    const g = window.__game, [m, n] = g.monsters; if (!m) return {skip: true};
    m.angry = false; m.cfg = {...m.cfg, chase: 1, alert: 1, patrol: 1}; m.wait = 0; m.pos.set(g.P.p.x + 0.4, m.fy, g.P.p.z); g.P.imm = 0; g.HP.h = {hp: 100, hurtAt: 0};
    for (let i = 0; i < 40; i++) g.sim(0.05, i); const hp1 = g.HP.h.hp;
    if (n) n.pos.set(m.pos.x + 30, n.fy, m.pos.z);
    m.hurt(0.01); g.sim(0.05, 0); const angry = !!m.angry, far = n ? !!n.angry : false;
    m.pos.set(g.P.p.x + 0.4, m.fy, g.P.p.z); for (let i = 0; i < 40 && g.HP.h.hp === 100; i++) g.sim(0.05, i);
    return {hp1, angry, far, hp2: g.HP.h.hp};
  });
  check("Green Leaf: a monster right beside you does not hit you", calm.skip || calm.hp1 === 100, JSON.stringify(calm));
  check("hurt it, and it is hostile again (it hits you); one 30 m off stays calm", calm.skip || (calm.angry && !calm.far && calm.hp2 < 100), JSON.stringify(calm));
  await away();
  // Trippy Paper: ends the leaf; fast, outlines; then a crash with no running and loud steps
  await take("paper");
  check("Trippy Paper ends Green Leaf (one at a time)", (await trip()).kind === "paper");
  const pw = await walk();
  check("Trippy Paper: 1.25 of your speed", Math.abs(pw.along / base.along - 1.25) < 0.04, JSON.stringify({paper: pw.along, base: base.along}));
  await page.evaluate(() => { const g = window.__game, p = g.LT.vis.packs[0] || g.LT.vis.lockers[0]; if (p) g.P.p.set(p.o.position.x + 3, g.S.floor + 0.02, p.o.position.z); }); await run(0.1);
  check("the mushrooms' effects: loot glows through walls", await page.evaluate(() => window.__game.TV.marks.some(s => s.visible)));
  await ended(); await run(0.1);
  check("then the crash", (await trip()).crash === "paper" && !(await trip()).kind, JSON.stringify(await trip()));
  const pc = await walk(true);
  check("the crash: 0.7 of your speed, no running, and your walk heard as running", !pc.running && Math.abs(pc.along / base.along - 0.7) < 0.03 && pc.heard && pc.heard.run === true, JSON.stringify(pc));
  await crashEnded(); await run(0.1);
  // Munchy Mushies: +10 hunger, outlines, no wave
  const h0 = await page.evaluate(() => window.__game.NEEDS.hunger);
  await take("mush");
  check("Munchy Mushies: +10 hunger", Math.round(await page.evaluate(() => window.__game.NEEDS.hunger) - h0) === 10);
  check("and no wave, only the colours", !/hue-rotate/.test(await page.evaluate(() => document.querySelector("canvas").style.filter)));
  // Sugar Rush: fast, a free run; its crash: slow, and a crouch heard as a walk
  await take("sugar");
  check("Sugar Rush ends the mushrooms", (await trip()).kind === "sugar");
  const sw = await walk(), sr = await walk(true);
  check("Sugar Rush: 1.3 of your speed", Math.abs(sw.along / base.along - 1.3) < 0.04, JSON.stringify({sugar: sw.along, base: base.along}));
  check("and the run does not drain", sr.running && sr.stam === 1 && baseRun.stam < 1, JSON.stringify({sr, baseRun}));
  await ended(); await run(0.1);
  const sc = await walk();
  check("its crash: 0.75 of your speed and your walk heard as running", (await trip()).crash === "sugar" && Math.abs(sc.along / base.along - 0.75) < 0.03 && sc.heard.run === true, JSON.stringify(sc));
  // a death ends it
  await page.evaluate(() => window.__game.die()); await page.waitForTimeout(200);
  check("a death ends the trip, and takes the ones carried", !(await trip()).kind && !(await trip()).crash && Object.values((await trip()).n).every(v => v === 0), JSON.stringify(await trip()));
  // ---- the safe house's shop: the dealer's things, once you have met the shady shop
  await page.evaluate(id => window.__game.loadScene(id, null), SAFE); check("L4's safe house loads", await settled(SAFE)); await away();
  await page.evaluate(([x, y, z]) => { const g = window.__game; g.teleport([x, y + 0.02, z + 0.4]); g.P.v.set(0, 0, 0); g.NEEDS = {...g.NEEDS, money: 200}; }, house.spots.shop);
  await page.evaluate(() => { const g = window.__game; g.SHADYST = {...g.SHADYST, met: false}; g.openSafePanel("shop"); });
  check("not met: the shop has none of the dealer's things", await page.$$eval("[data-buy]", bs => !bs.some(b => ["leaf", "paper", "mush", "sugar"].includes(b.dataset.buy))));
  await page.evaluate(() => { const g = window.__game; g.SHADYST = {...g.SHADYST, met: true}; g.openSafePanel("shop"); });
  for (const k of ["leaf", "paper", "mush", "sugar"]) await page.click(`[data-buy="${k}"]`);
  const bought = await page.evaluate(() => ({n: window.__game.GB.kit.n, money: window.__game.NEEDS.money}));
  check("met: it sells all four, $10, $12, $8 and $15", ["leaf", "paper", "mush", "sugar"].every(k => bought.n[k] === 1) && bought.money === 155, JSON.stringify(bought));
  await page.evaluate(() => window.__game.closeSafePanel());
  // ---- a reload remembers the shady shop
  await page.reload(); await page.click("#l-solo"); await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  check("after a reload: still met, and the pocket kept", await page.evaluate(() => window.__game.SHADYST.met && window.__game.SHADYST.pocket.leaf === 2));
  // ---- the City: Q's ring is your pocket
  await page.evaluate(() => window.__game.loadScene("lobby", null)); check("back in the hotel lobby", await settled("lobby"));
  const pr = await page.evaluate(() => ({pocket: window.__game.inPocket(), ring: window.__game.qRing(), hud: document.getElementById("needs-j").textContent}));
  check("in the City Q's ring is your pocket, and the HUD shows it", pr.pocket && pr.ring.join() === "leaf" && /GREEN LEAF ×2/.test(pr.hud), JSON.stringify(pr));
  await page.evaluate(() => { const g = window.__game; g.qDown(); g.qUp(); }); await run(1.1);
  const ct = await page.evaluate(k => ({kind: window.__game.GB.trip.kind, left: window.__game.SHADYST.pocket.leaf, saved: JSON.parse(localStorage.getItem(k)).shady.pocket.leaf}), SAVE_KEY);
  check("a tap takes Green Leaf from the pocket, and the save knows", ct.kind === "leaf" && ct.left === 1 && ct.saved === 1, JSON.stringify(ct));
  const drain = await page.evaluate(() => { const g = window.__game, d = () => { g.NEEDS = {...g.NEEDS, hunger: 80}; g.needsTick(20); return 80 - g.NEEDS.hunger; };
    const leaf = d(), was = g.GB.trip; g.GB.trip = {kind: null, until: 0, crash: null, crashUntil: 0}; const plain = d(); g.GB.trip = was; return {leaf, plain}; });
  check("Green Leaf: the City's hunger drains twice as fast", drain.plain > 0 && Math.abs(drain.leaf / drain.plain - 2) < 0.01, JSON.stringify(drain));
  await page.evaluate(() => window.__game.loadScene("street", null)); check("the street loads", await settled("street"));
  const st = await page.evaluate(([night]) => { const g = window.__game; g.CITY.t = night; g.P.yaw = 0; g.CITY.st = {active: true, x: g.P.p.x, z: g.P.p.z + 20, wait: 0, caught: false};          // behind you, 20 m
    g.stalkerTick(0.5); const leaf = Math.hypot(g.CITY.st.x - g.P.p.x, g.CITY.st.z - g.P.p.z);
    const was = g.GB.trip; g.GB.trip = {kind: null, until: 0, crash: null, crashUntil: 0}; g.stalkerTick(0.5); const plain = Math.hypot(g.CITY.st.x - g.P.p.x, g.CITY.st.z - g.P.p.z); g.GB.trip = was;
    g.CITY.st = {active: false, x: 0, z: 0, wait: 6}; return {leaf, plain}; }, [secondsAt(2, 2)]);
  check("Green Leaf: the stalker does not come for you (without it, it does)", Math.abs(st.leaf - 20) < 0.01 && st.plain < 19, JSON.stringify(st));
  // a Spicy Brew in the City: its hunger, and at nothing left you faint (the City has no death)
  await page.evaluate(() => { const g = window.__game; g.SHADYST = {...g.SHADYST, pocket: {...g.SHADYST.pocket, spicy: 1}}; });
  await page.evaluate(() => { const g = window.__game; g.GB.qSel = "spicy"; g.qDown(); g.QR.at -= 0.4; g.qTick(); for (let i = 0; i < 6 && g.qRing()[g.QR.sel] !== "spicy"; i++) g.qMove(1); g.qUp(); g.qDown(); g.qUp(); }); await run(1.1);
  const sp = await page.evaluate(() => ({drinks: window.__game.GB.fx.drinks.length, left: window.__game.SHADYST.pocket.spicy}));
  check("a Spicy Brew from the pocket", sp.left === 0 && sp.drinks === 1, JSON.stringify(sp));
  await page.evaluate(() => { const g = window.__game; g.NEEDS = {...g.NEEDS, hunger: 0.05}; }); await run(1);
  check("its hunger takes the last of you, and you faint: you wake in your apartment, the drinks and the trip slept off", await settled("apartment") && await page.evaluate(() => !window.__game.GB.trip.kind && !window.__game.GB.fx.drinks.length && window.__game.NEEDS.hunger > 0));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("test crashed: " + e.message, false); }
await browser.close(); await srv.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
