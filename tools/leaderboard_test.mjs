// The leaderboard screen (session 5, step 4): three browsers each finish the Original in a room of one with the server watching, then one opens the board from the
// lobby: three rows in the server's order, its own row marked with its rank, the other boards empty, and paging. Uses the real server (in-memory store).
// Usage: node tools/leaderboard_test.mjs     (needs Playwright + Chromium; run from the repo root)
import {createRequire} from "node:module";
import {createServer} from "../server/server.js";
const {chromium} = createRequire(import.meta.url)("playwright");
let failed = 0; const check = (name, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
const srv = await createServer({port: 0, countdownMs: 300, sessionSecret: "test-secret-not-a-real-one-0123456789abcdef", leaderboardPage: 2, log: () => {}});
const browser = await chromium.launch({args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]}), errors = [], base = `http://localhost:${srv.port}`;
const open = async name => { const page = await (await browser.newContext({viewport: {width: 900, height: 700}})).newPage(); page.on("pageerror", e => errors.push(`${name}: ${e.message}`)); await page.goto(base + "/"); await page.waitForSelector("#lobby", {state: "visible", timeout: 120000}); return page; };
// one round of the Original in a room of one, through the page's own socket (so it carries the page's session cookie); `wait` ms pass before walking out
const play = (page, room, name, wait) => page.evaluate(([room, name, wait]) => new Promise(resolve => { const ws = new WebSocket(`ws://${location.host}/ws`); ws.onopen = () => ws.send(JSON.stringify({t: "join", room, name}));
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === "welcome") ws.send(JSON.stringify({t: "ready", ready: true})); if (m.t === "start") { ws.send(JSON.stringify({t: "s", scene: "L4"})); ws.send(JSON.stringify({t: "power"})); } if (m.t === "power") setTimeout(() => ws.send(JSON.stringify({t: "exit"})), wait); if (m.t === "results") { ws.close(); resolve(m.rows[0].ms); } }; }), [room, name, wait]);
const rows = page => page.evaluate(() => [...document.querySelectorAll("#b-rows tr")].filter(r => r.querySelector("td") && r.children.length > 1).map(r => ({cells: [...r.children].map(c => c.textContent), me: r.classList.contains("me")})));
const shown = (page, n) => page.waitForFunction(n => [...document.querySelectorAll("#b-rows tr")].filter(r => r.querySelector("td") && r.children.length > 1).length === n && document.getElementById("b-page").textContent.length > 0, n, {timeout: 20000}).then(() => true, () => false);
try {
  const pages = [await open("slow"), await open("fast"), await open("mid")];
  const ms = [await play(pages[0], "LB1", "Slow", 900), await play(pages[1], "LB2", "Fast", 0), await play(pages[2], "LB3", "Mid", 400)];
  check("the server timed the three rounds in the order they were played for", ms[1] < ms[2] && ms[2] < ms[0], ms.join(" "));
  const p = pages[0];          // the slowest player looks at the board
  await p.click("#l-board");
  check("the board opens with the first page of two rows", await shown(p, 2));
  let r = await rows(p);
  check("fastest first, with rank, name and the server's time", r.length === 2 && r[0].cells[0] === "1" && r[0].cells[1] === "Fast" && r[1].cells[1] === "Mid", JSON.stringify(r));
  check("it says where you are though you are not on this page", /number 3 of 3/.test(await p.evaluate(() => document.getElementById("b-me").textContent)) && !r.some(x => x.me));
  check("page 1 of 2, and Earlier is off", await p.evaluate(() => document.getElementById("b-page").textContent === "1 / 2" && document.getElementById("b-prev").disabled && !document.getElementById("b-next").disabled));
  await p.click("#b-next");
  check("the second page has your own row, marked", await shown(p, 1) && await p.waitForFunction(() => document.getElementById("b-page").textContent === "2 / 2", null, {timeout: 20000}).then(() => true, () => false));
  r = await rows(p); check("your row: rank 3, your name", r.length === 1 && r[0].me && r[0].cells[0] === "3" && r[0].cells[1] === "Slow", JSON.stringify(r));
  await p.selectOption("#b-size", "2-4");
  check("the board for 2 to 4 players is empty and says so", await p.waitForFunction(() => /Nobody yet/.test(document.getElementById("b-rows").textContent), null, {timeout: 20000}).then(() => true, () => false));
  await p.selectOption("#b-size", "solo"); await p.selectOption("#b-by", "score");
  check("by score the board has rows again", await shown(p, 2));
  await p.click("#b-close");
  check("Close hides it and the lobby is still there", await p.evaluate(() => getComputedStyle(document.getElementById("board")).display === "none" && !!document.getElementById("l-solo")));
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { console.log("ERROR", e.message); failed++; }
await browser.close(); await srv.close(); console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
