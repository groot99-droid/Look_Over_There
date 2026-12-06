// esc-ZINE99's games inside the game (shared/zine99.js; the owner, 2026-12-06): a door per game, each in its place. Solo, at every door: the prompt names the game,
// F opens it in its frame at its loading screen and then its menu, and Back to the world brings you out in front of the door, with no page errors. At one door, a mode
// plays inside the frame, and the game's own way out to the collection's hub ends the visit. Then a room: Ann walks into Dr. Tox from the street of jobs, and Bob's party
// list shows which game she is in.
// Needs Playwright + Chromium and internet for three.js from unpkg. Usage: node tools/zine99_test.mjs
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
import {ZINE_DOORS, zinePlace} from "../shared/zine99.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; return !!ok; };
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]});
const srv = await createServer({port: 0, countdownMs: 400}), errors = [];
// errors from the page and from the games' frames (a font the network does not serve is not the game's error)
const watch = (page, who) => { page.on("pageerror", e => errors.push(`${who}: ${e.message}`)); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::|fonts\.g/.test(m.text())) errors.push(`${who} console: ${m.text()}`); }); };
const settled = (page, id) => page.waitForFunction(i => window.__game.S.id === i && !window.__game.loading, id, {timeout: 180000, polling: 100}).then(() => true, () => false);
const frameOf = page => page.frames().find(f => /games\/zine99\/index\.html/.test(f.url()));
const until = (page, fn, arg, ms = 60000) => page.waitForFunction(fn, arg, {timeout: ms, polling: 100}).then(() => true, () => false);
try {
  const page = await (await browser.newContext({viewport: {width: 900, height: 640}})).newPage(); watch(page, "solo");
  await page.goto(`http://localhost:${srv.port}/`); await page.click("#l-solo");
  await page.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000});
  for (const z of ZINE_DOORS) {
    await page.evaluate(z => window.__game.loadScene(z.scene, {pos: z.at, face: z.face}), z);
    if (!check(`${z.slug}: ${z.scene} loads`, await settled(page, z.scene))) continue;
    check(`${z.slug}: its door stands in the scene`, await page.evaluate(s => !!window.__game.S.root.getObjectByName("Zine_" + s), z.slug));
    const prompt = await page.evaluate(() => window.__game.zinePrompt());
    check(`${z.slug}: in front of the door you are offered ${z.title}`, prompt === `Press F to open ${z.title}`, prompt);
    await page.evaluate(() => window.__game.doAction());
    const open = await until(page, s => window.__game.ZN.open === s, z.slug, 30000);
    const fr = open && await (async () => { for (let i = 0; i < 100 && !frameOf(page); i++) await page.waitForTimeout(100); return frameOf(page); })();
    const menu = !!fr && await fr.waitForFunction(t => { const h = document.querySelector(".menu h1"); return !!h && h.textContent.trim() === t; }, z.title, {timeout: 60000, polling: 200}).then(() => true, () => false);
    check(`${z.slug}: F opens the game: its loading screen, then its menu`, open && menu, JSON.stringify({open, frame: !!fr, url: fr && fr.url()}));
    await page.click("#zineback");
    const back = await until(page, ([s, at]) => { const g = window.__game; return !g.ZN.open && g.S.id === s && !g.loading && Math.hypot(g.P.p.x - at[0], g.P.p.z - at[2]) < 0.3; }, [z.scene, z.at], 120000);
    check(`${z.slug}: Back to the world brings you out in front of the door`, back, JSON.stringify(await page.evaluate(() => ({id: window.__game.S.id, p: window.__game.P.p.toArray()}))));
  }
  // one game further in: a mode plays inside the frame; the game's own way out to the collection's hub ends the visit
  const z = ZINE_DOORS.find(d => d.slug === "wrymwretch");
  await page.evaluate(z => window.__game.loadScene(z.scene, {pos: z.at, face: z.face}), z); await settled(page, z.scene);
  await page.evaluate(() => window.__game.doAction()); await until(page, s => window.__game.ZN.open === s, z.slug, 30000);
  let fr; for (let i = 0; i < 100 && !(fr = frameOf(page)); i++) await page.waitForTimeout(100);
  await fr.waitForSelector(".menu .mode", {timeout: 60000});
  await fr.click(".menu .mode");
  const played = await fr.waitForFunction(s => location.hash.startsWith("#" + s + "--") && !!document.querySelector(".play"), z.slug, {timeout: 60000, polling: 200}).then(() => true, () => false);
  check("a mode plays inside the frame, and the visit goes on", played && await page.evaluate(s => window.__game.ZN.open === s, z.slug), await fr.evaluate(() => location.hash));
  await fr.evaluate(() => { location.hash = ""; });          // the game's own "All games": out to the collection's hub
  check("the game's own way out to the collection's hub brings you back in front of its door", await until(page, ([s, at]) => { const g = window.__game; return !g.ZN.open && g.S.id === s && !g.loading && Math.hypot(g.P.p.x - at[0], g.P.p.z - at[2]) < 0.3; }, [z.scene, z.at], 120000));

  // ---- a room: Ann goes into Dr. Tox from the street of jobs; Bob sees which game she is in
  const CODE = "ZINE99", open2 = async (name, char) => { const ctx = await browser.newContext({viewport: {width: 320, height: 200}}); const p = await ctx.newPage(); watch(p, name); await p.goto(`http://localhost:${srv.port}/?room=${CODE}&name=${name}&char=${char}&auto=1&ready=1`); await p.waitForFunction(() => window.__game && !document.getElementById("load"), null, {timeout: 240000}); return p; };
  const a = await open2("Ann", 0), b = await open2("Bob", 3), dr = ZINE_DOORS.find(d => d.slug === "dr-tox-rise");
  await a.evaluate(z => window.__game.loadScene(z.scene, {pos: z.at, face: z.face}), dr); await settled(a, dr.scene);
  check("in a room, the door says each of you plays your own", /each of you plays your own/.test(await a.evaluate(() => window.__game.zinePrompt())), await a.evaluate(() => window.__game.zinePrompt()));
  await a.evaluate(() => window.__game.doAction());
  check("Ann's game opens", await until(a, s => window.__game.ZN.open === s, dr.slug, 30000));
  const place = zinePlace(dr.slug);
  check("the room learns which game Ann is in", await until(b, p => [...window.__game.net.peers.values()].some(x => x.name === "Ann" && x.scene === p), place, 30000), JSON.stringify(await b.evaluate(() => [...window.__game.net.peers.values()].map(x => [x.name, x.scene]))));
  await b.evaluate(() => window.__game.openParty());
  check("Bob's party list says she is in Dr. Tox: Rise", await until(b, () => /Dr\. Tox: Rise/.test(document.getElementById("pt-rows").textContent), null, 20000), await b.evaluate(() => document.getElementById("pt-rows").textContent));
  check("no page errors", errors.length === 0, errors.slice(0, 6).join(" | "));
} catch (e) { check("the run finished", false, e.stack); } finally { await browser.close(); await srv.close(); }
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
