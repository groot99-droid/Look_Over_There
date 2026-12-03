// The mini-game host (docs/MINIGAMES.md): the #mg overlay every mini-game is played in. It owns the frame round a game and everything that is the same for all of
// them: the keyboard, the Xbox controller and the on-screen buttons (all three become the same eight actions), the stake picker of a wager, the result card with
// what the game paid, play again / leave, and the plain card for a game whose view is not built yet. A game's view (mg/<id>.js) only draws inside the element it is
// given and reacts to actions; its rules are shared/mg_<id>.js. The host knows nothing about the page: index.html hands it the few functions below.
//
//   createHost({money, canPlay, settle, onOpen, onClose, abort}) -> {open(id, ctx), close(), press(action, down), isOpen, phase, id, view, last, el}
//     money()                  -> what the player has now
//     canPlay(id)              -> {ok, reason}: may this game start (a shut table, no money for a stake)
//     settle(id, result, ctx)  -> {pay, first, capped, money}: the page applies shared/minigames.js settle and says what it came to
//     onOpen(), onClose()      -> the page pauses and resumes itself
//     abort()                  -> true when the page needs the overlay gone (the scene is changing, the player is down)
//
// The view contract (the same for every mg/<id>.js):
//   export function mount(el, api) -> {input(action, down), tick(dt), destroy(), state?()}
//     el      an empty block element, at least 280 px wide and 200 px high; everything the view makes goes inside it. No libraries, no network.
//     api     {rng, level, stake, money, reducedMotion, end(result), say(text)}. rng: the seeded source for the rules. stake: dollars, 0 unless a wager.
//             end(result): call it exactly once, with what the rules' result() returned. say(text): one line under the game (for a screen reader too).
//     input   action is "up" | "down" | "left" | "right" | "a" | "x" | "y"; down is true on press and false on release. A release only comes for an action
//             whose press the view got. "b" (Esc, Backspace, the B button) never reaches a view: it is the host's way out.
//     tick    dt in seconds (at most 0.05), once a frame while the game is on. After end() the view gets no more input and no more ticks.
//     state   optional: the rules state as it is now. The browser tests read it; nothing else does.
import {game as gameOf, isWager, clampLevel, rngFrom, stakes as stakesFor} from "../shared/minigames.js";

export const ACTIONS = ["up", "down", "left", "right", "a", "b", "x", "y"];
// keyboard: arrows or WASD, Space / Enter / F confirm, Esc / Backspace back, X and Y as the controller's
export const KEYS = {ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Space: "a", Enter: "a", NumpadEnter: "a", KeyF: "a", Escape: "b", Backspace: "b", KeyX: "x", KeyY: "y"};
// Xbox controller (the standard mapping): A B X Y, the D-pad; the left stick counts as the D-pad
export const PAD = {0: "a", 1: "b", 2: "x", 3: "y", 12: "up", 13: "down", 14: "left", 15: "right"};
const STICK = 0.55;

const CSS = `
#mg{position:fixed;inset:0;z-index:9;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:10px;box-sizing:border-box;background:rgba(0,0,0,.8);color:#d8d8c4;font:14px/1.45 system-ui,sans-serif;outline:none;overflow:auto}
#mg-card{width:min(680px,100%);box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:14px 16px;background:#15161a;border:1px solid #3a3a32;border-radius:6px}
#mg-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
#mg-title{margin:0;font:700 17px/1.2 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#e0a040}
#mg-money{font:700 14px/1 ui-monospace,Menlo,monospace;color:#9ccc65;white-space:nowrap}
#mg-what{margin:0;color:#a8a898;font-size:13px}
#mg-stage{position:relative;width:100%;height:clamp(200px,44vh,360px);background:#0b0c0f;border:1px solid #2a2a26;border-radius:4px;overflow:hidden;touch-action:none}
#mg-stage:empty{display:none}
#mg-say{min-height:1.45em;color:#e6e6d6;text-align:center}
#mg-panel{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
#mg-panel:empty{display:none}
#mg-panel .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#mg-panel .big{font:700 20px/1.2 system-ui,sans-serif;color:#e6e6d6}
#mg-pay{font:700 22px/1.2 ui-monospace,Menlo,monospace}
#mg-pay.plus{color:#9ccc65}#mg-pay.minus{color:#e0705a}#mg-pay.zero{color:#a8a898}
#mg button{font:600 14px/1 system-ui,sans-serif;padding:11px 14px;color:#e6e6d6;background:#202127;border:1px solid #3a3a32;border-radius:4px;cursor:pointer}
#mg button.on{background:#3a2c12;border-color:#e0a040;color:#ffd58a}
#mg button:disabled{opacity:.45;cursor:default}
#mg-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;color:#8a8a7c;font-size:12px}
#mg-touch{display:none;width:min(680px,100%);justify-content:space-between;align-items:center;user-select:none;-webkit-user-select:none}
#mg.touch #mg-touch{display:flex}
#mg-touch .pad{display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(3,52px);gap:4px}
#mg-touch button{padding:0;font-size:18px;border-radius:50%;touch-action:none}
#mg-touch [data-a=up]{grid-area:1/2}#mg-touch [data-a=left]{grid-area:2/1}#mg-touch [data-a=right]{grid-area:2/3}#mg-touch [data-a=down]{grid-area:3/2}
#mg-touch [data-a=y]{grid-area:1/2}#mg-touch [data-a=x]{grid-area:2/1}#mg-touch [data-a=b]{grid-area:2/3}#mg-touch [data-a=a]{grid-area:3/2}
`;
const HTML = `<div id="mg-card"><div id="mg-head"><h2 id="mg-title"></h2><span id="mg-money"></span></div><p id="mg-what"></p><div id="mg-stage"></div><div id="mg-say" aria-live="polite"></div><div id="mg-panel"></div>
<div id="mg-foot"><span id="mg-keys">Arrows or WASD · Space, Enter or F: confirm · Esc: leave · controller: D-pad, A, B</span><button id="mg-leave" type="button" tabindex="-1">Leave (Esc)</button></div></div>
<div id="mg-touch"><div class="pad">${[["up", "▲"], ["left", "◀"], ["right", "▶"], ["down", "▼"]].map(([a, t]) => `<button type="button" tabindex="-1" data-a="${a}" aria-label="${a}">${t}</button>`).join("")}</div>
<div class="pad">${["y", "x", "b", "a"].map(a => `<button type="button" tabindex="-1" data-a="${a}" aria-label="${a === "a" ? "confirm" : a === "b" ? "leave" : a}">${a.toUpperCase()}</button>`).join("")}</div></div>`;

export function createHost(opts = {}) {
  const doc = document, win = window;
  if (!doc.getElementById("mg-style")) { const st = doc.createElement("style"); st.id = "mg-style"; st.textContent = CSS; doc.head.appendChild(st); }
  const el = doc.createElement("div"); el.id = "mg"; el.tabIndex = -1; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Mini-game"); el.innerHTML = HTML;
  doc.body.appendChild(el);
  const $ = id => el.querySelector("#" + id), stage = $("mg-stage"), panel = $("mg-panel"), say = $("mg-say");
  const reduced = () => !!(win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if ((win.matchMedia && win.matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0) el.classList.add("touch");
  win.addEventListener("touchstart", () => el.classList.add("touch"), {passive: true, once: true});          // a touch on a laptop screen brings the buttons too

  // phase: "" (shut) | "refused" | "stake" | "loading" | "play" | "missing" | "error" | "result"
  const H = {open: false, phase: "", id: null, g: null, ctx: null, view: null, stake: 0, pick: 0, opts: [], ended: false, confirm: false, last: null, held: new Set(), run: 0, raf: 0, t: 0, pad: {}};
  const money = () => Math.max(0, Math.floor(Number(opts.money ? opts.money() : 0)) || 0);
  const moneyLine = () => { $("mg-money").textContent = "$" + money(); };
  const btn = (label, data, fn) => { const b = doc.createElement("button"); b.type = "button"; b.tabIndex = -1; b.textContent = label; Object.assign(b.dataset, data); b.onclick = fn; return b; };
  const line = (text, cls, id) => { const d = doc.createElement("div"); d.textContent = text; if (cls) d.className = cls; if (id) d.id = id; return d; };
  function setPanel(...nodes) { panel.textContent = ""; for (const n of nodes) panel.appendChild(n); }
  const row = (...nodes) => { const d = doc.createElement("div"); d.className = "row"; d.append(...nodes); return d; };

  function dropView() {
    const v = H.view; H.view = null; H.held.clear();
    if (v) try { v.destroy(); } catch (e) { console.error("mini-game " + H.id + ": destroy failed", e); }
    stage.textContent = "";
  }
  function fail(e) {                                                  // a view that throws does not take the page with it; a wager's stake is not taken
    console.error("mini-game " + H.id + " stopped", e);
    dropView(); H.phase = "error"; say.textContent = "";
    setPanel(line(`${H.g.title} stopped: ${String(e && e.message || e).slice(0, 160)}`, "big", "mg-error"), row(btn("Leave", {act: "leave"}, close)));
  }
  function showStake() {
    H.phase = "stake"; H.opts = stakesFor(money()); H.pick = Math.min(H.pick, H.opts.length - 1); if (H.pick < 0) H.pick = 0; say.textContent = "";
    const draw = () => setPanel(line("Your stake", "big"), row(...H.opts.map((s, i) => { const b = btn("$" + s, {stake: s}, () => { H.pick = i; start(s); }); if (i === H.pick) b.classList.add("on"); return b; })),
      line("Left / right to choose, confirm to play. Leave mid-hand and the stake is lost."));
    H.drawStake = draw; draw();
  }
  function begin() {                                                  // a new game of H.id: ask for a stake first if it is a wager
    dropView(); H.confirm = false; H.ended = false; moneyLine();
    const can = opts.canPlay ? opts.canPlay(H.id) : {ok: true, reason: ""};
    if (!can.ok) { H.phase = "refused"; say.textContent = ""; setPanel(line(can.reason, "big", "mg-refused"), row(btn("Leave", {act: "leave"}, close))); return; }
    if (isWager(H.g)) showStake(); else start(0);
  }
  async function start(stake) {
    const run = ++H.run, id = H.id; H.phase = "loading"; H.stake = stake; setPanel(); say.textContent = "";
    let mod;
    try { mod = await import(new URL(`./${id}.js`, import.meta.url).href); }
    catch (e) {
      if (run !== H.run || !H.open) return;
      if (!(e instanceof TypeError)) return fail(e);                // the file is there but does not load: say so
      H.phase = "missing"; setPanel(line(`${H.g.title}: not built yet.`, "big", "mg-missing"), line("This game has a place in the world and a pay rule, but nobody has made it yet."), row(btn("Leave", {act: "leave"}, close)));
      return;
    }
    if (run !== H.run || !H.open) return;                           // closed, or started again, while the file was loading
    if (typeof mod.mount !== "function") return fail(new Error("mg/" + id + ".js has no mount(el, api)"));
    const seed = Number.isFinite(H.ctx.seed) ? H.ctx.seed + run - 1 : (Date.now() ^ (performance.now() * 1000)) >>> 0;
    const api = {rng: rngFrom(seed), level: clampLevel(H.ctx.level), stake, money: money(), reducedMotion: reduced(),
      say: text => { if (run === H.run) say.textContent = String(text ?? "").slice(0, 200); },
      end: result => { if (run === H.run && H.phase === "play" && !H.ended) finish(result); }};
    H.ended = false; H.phase = "play";
    try { const v = mod.mount(stage, api); if (!v || typeof v.input !== "function" || typeof v.destroy !== "function") throw new Error("mount() must return {input, tick, destroy}"); H.view = v; }
    catch (e) { fail(e); }
  }
  function finish(result) {
    H.ended = true; H.phase = "result"; H.confirm = false; H.held.clear();
    const r = opts.settle ? opts.settle(H.id, result, {spot: H.ctx.spot, flag: H.ctx.flag, stake: H.stake, level: H.ctx.level}) : {pay: 0, first: false, capped: false, money: money()};
    const won = !!(result && result.won === true), pay = r.pay || 0, wager = isWager(H.g);
    H.last = {id: H.id, result: result ?? null, pay, first: !!r.first, capped: !!r.capped};
    moneyLine();
    const head = wager ? (pay > 0 ? "You win." : pay < 0 ? "You lose." : won ? "You win, but the table has paid all it pays today." : "Even.") : won ? "Done." : "Not this time.";
    const payText = pay > 0 ? "+$" + pay : pay < 0 ? "-$" + -pay : "$0";
    const why = r.first ? "First time here: it pays more." : r.capped ? (pay > 0 ? "That is the last of what this game pays today." : "This game has paid all it pays today.") : !won && !wager ? "Only a win pays." : "";
    const p = line(payText, pay > 0 ? "plus" : pay < 0 ? "minus" : "zero", "mg-pay");
    setPanel(line(head, "big", "mg-result"), p, ...(why ? [line(why)] : []), line(`You have $${money()}.`), row(btn("Play again (confirm)", {act: "again"}, begin), btn("Leave (Esc)", {act: "leave"}, close)));
  }
  function back() {                                                   // Esc, Backspace, the B button, the Leave button
    if (H.phase === "play" && isWager(H.g) && H.stake > 0 && !H.ended) {
      if (!H.confirm) { H.confirm = true; say.textContent = `Leave now and you lose your $${H.stake} stake. Press leave again to go.`; return; }
      const r = opts.settle ? opts.settle(H.id, null, {spot: H.ctx.spot, stake: H.stake, level: H.ctx.level}) : {pay: 0};          // no result: the stake is gone
      H.last = {id: H.id, result: null, pay: r.pay || 0, first: false, capped: false};
    }
    close();
  }
  function press(action, down) {
    if (!H.open || !ACTIONS.includes(action)) return;
    if (!down) { if (H.held.delete(action) && H.phase === "play" && H.view) try { H.view.input(action, false); } catch (e) { fail(e); } return; }
    if (action === "b") return back();
    if (H.confirm) { H.confirm = false; say.textContent = ""; }      // anything else: you stay
    if (H.phase === "stake") {
      if (action === "left" || action === "up") { H.pick = (H.pick + H.opts.length - 1) % H.opts.length; H.drawStake(); }
      else if (action === "right" || action === "down") { H.pick = (H.pick + 1) % H.opts.length; H.drawStake(); }
      else if (action === "a") start(H.opts[H.pick]);
    } else if (H.phase === "result") { if (action === "a") begin(); }
    else if (H.phase === "missing" || H.phase === "error" || H.phase === "refused") { if (action === "a") close(); }
    else if (H.phase === "play" && H.view) { H.held.add(action); try { H.view.input(action, true); } catch (e) { fail(e); } }
  }
  function padState() {
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected), now = {};
    if (!gp) return now;
    for (const [i, a] of Object.entries(PAD)) { const b = gp.buttons[i]; if (b && (b.pressed || b.value > 0.5)) now[a] = true; }
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    if (x < -STICK) now.left = true; if (x > STICK) now.right = true; if (y < -STICK) now.up = true; if (y > STICK) now.down = true;
    return now;
  }
  function frame(t) {
    if (!H.open) return;
    H.raf = requestAnimationFrame(frame);
    if (opts.abort && opts.abort()) { close(); return; }               // the page took over: nothing is settled, a stake is not taken
    const now = padState();                                           // the controller: an edge is a press or a release
    for (const a of ACTIONS) if (!!now[a] !== !!H.pad[a]) press(a, !!now[a]);
    H.pad = now;
    const dt = Math.min(0.05, Math.max(0, (t - H.t) / 1000)); H.t = t;
    if (H.phase === "play" && H.view && H.view.tick && dt > 0) try { H.view.tick(dt); } catch (e) { fail(e); }
  }
  // ctx: {level (1..5), spot (the placement's spot key), flag (set on a win), seed (tests: the same game every time)}
  function open(id, ctx = {}) {
    const g = gameOf(id); if (!g || H.open) return false;
    Object.assign(H, {open: true, id, g, ctx: {...ctx}, pick: 0, last: null, pad: padState(), t: performance.now()});          // buttons already down (the X that opened it) are not presses
    $("mg-title").textContent = g.title; $("mg-what").textContent = g.what;
    el.style.display = "flex"; doc.exitPointerLock?.(); el.focus({preventScroll: true});
    if (opts.onOpen) opts.onOpen(id);
    begin();
    H.raf = requestAnimationFrame(frame);
    return true;
  }
  function close() {
    if (!H.open) return;
    H.run++; cancelAnimationFrame(H.raf); dropView(); setPanel(); say.textContent = "";
    const id = H.id; Object.assign(H, {open: false, phase: "", confirm: false, id: null, g: null});
    el.style.display = "none";
    if (opts.onClose) opts.onClose(id);
  }
  // the keyboard is the host's while it is up: nothing reaches the page (capture, like the page's own overlays)
  win.addEventListener("keydown", e => {
    if (!H.open) return;
    e.stopImmediatePropagation();
    const a = KEYS[e.code]; if (!a) return;                         // other keys keep what the browser does with them (reload, the dev tools)
    e.preventDefault(); if (!e.repeat) press(a, true);
  }, true);
  win.addEventListener("keyup", e => { if (!H.open) return; const a = KEYS[e.code]; if (a) press(a, false); }, true);
  win.addEventListener("blur", () => { for (const a of [...H.held]) press(a, false); });
  $("mg-leave").onclick = back;
  for (const b of el.querySelectorAll("#mg-touch button")) {
    const a = b.dataset.a, up = e => { e.preventDefault(); press(a, false); };
    b.addEventListener("pointerdown", e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} press(a, true); });
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up);
    b.addEventListener("contextmenu", e => e.preventDefault());
  }
  return {open, close, press, el, get isOpen() { return H.open; }, get phase() { return H.phase; }, get id() { return H.id; }, get view() { return H.view; }, get last() { return H.last; }, get stake() { return H.stake; }};
}
