// The in-world activity runner (docs/MINIGAMES.md, "In-world activities"): a mini-game played IN the 3D world instead of in the #mg overlay. You step onto the equipment, the
// camera becomes the rider's, the equipment's moving parts (the scene's `Play_<equipment>_<part>` objects) animate from the rules' state, and the same rules module
// (shared/mg_<id>.js: start / act / tick / result, rng injected) decides the outcome and the same settle() pays it. The overlay (mg/host.js) stays for every game that has
// no `w_<id>.js` yet, for the gallery and for `?mgui=1`. This file owns what is the same for every game: the phases (board, play, result, leave), the camera, the keyboard,
// the controller and the touch buttons, the minimal HUD, the result card and the pay. A game's view (mg/w_<id>.js) only finds and moves the equipment.
//
//   createWorld({THREE, camera, player, root, canPlay, settle, money, toast, onEnter, onLeave, abort})
//       -> {enter(id, ctx), leave(instant, restore), press(action, down), tick(dt), applyCamera(), active, phase, id, view, state, last, el}
//     THREE      the page's three.js (passed in: the view and this file import none)
//     camera     the page's camera; player: the page's P ({p: Vector3, v, yaw, pitch, eye, moving, ground}); root(): the scene's root group, or null
//     canPlay(id) / settle(id, result, ctx) / money(): the page's (the same ones the host gets); toast(text)
//     onEnter(id) / onLeave(id): the page stands still and gives the keys and the held item back; abort(): true when the page needs the activity gone
//     enter(id, ctx)  ctx: {level, spot, flag, seed, at: [x, y, z] (the placement), reduced}. Resolves true when the activity started or was refused with a toast,
//                     false when this game has no in-world view (the caller opens the overlay instead).
//     tick(dt)        once a frame, FIRST in the page's update(): true while the activity runs (the page then skips the rest of update)
//     applyCamera()   last in the page's frame, after the page set the camera from the player: the rider's camera wins
//
// The view contract (mg/w_<id>.js):
//   export function build(THREE, scene, site) -> {update(state, dt), pose(state, look), input(action, down, state), feedback(prev, next), hud(state), facing, help, destroy()}
//     site     {id, at: [x, y, z] (where the player stood: the placement), root (the scene's group), find(name) (an object of the scene by name, or null), level, reduced}
//     update   the rules' state as it is now -> move the equipment. Called every frame, also once with the first state before the camera comes
//     pose     -> {eye: [x, y, z], yaw, pitch, roll, feet: [x, y, z]}: the rider's camera and where the figure the others see stands. `look` is {yaw, pitch}, the head
//              already clamped to `facing` (the rider's yaw) plus or minus a turn
//     input    a host action ("up" | "down" | "left" | "right" | "a" | "x" | "y"; down true on press) -> a rules input, or null. "b" is the activity's way out and never arrives
//     feedback (prev, next) -> one line for the HUD after an input that changed the state, or ""
//     hud      -> {goal, left, right, cue?, cueDim?}: the goal line, the two score items, and an optional word in the middle of the screen ("PUSH")
//     destroy  put everything back: the equipment's own transforms, and whatever the view added to the scene
import {game as gameOf, isWager, clampLevel, rngFrom} from "../shared/minigames.js";
import {newActivity, advance, toResult, toLeave, again, progress, boardSeconds, blendPose, clampLook, dist3, clamp} from "../shared/mg_world.js";
import {KEYS, PAD} from "./host.js";

const STICK = 0.55, LOOK_PAD = 2.2;
const CSS = `
#mgw{position:fixed;inset:0;z-index:4;display:none;pointer-events:none;color:#e6e6d6;font:14px/1.45 system-ui,sans-serif}
#mgw.on{display:block}
body.mgw #reticle,body.mgw #held,body.mgw #ammo,body.mgw #fusehud,body.mgw #camhud,body.mgw #hp,body.mgw #hud,body.mgw #clock,body.mgw #needs{display:none!important}
#mgw-top{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;gap:12px;padding:10px 14px;background:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,0))}
#mgw-goal{max-width:70%;color:#ffd58a;font-weight:600}
#mgw-money{font:700 14px/1.2 ui-monospace,Menlo,monospace;color:#9ccc65;white-space:nowrap}
#mgw-score{position:absolute;left:0;right:0;top:46px;display:flex;justify-content:space-between;padding:0 14px;font:700 13px/1.2 ui-monospace,Menlo,monospace;letter-spacing:.08em;color:#d8d8c4;text-shadow:0 1px 3px #000}
#mgw-cue{position:absolute;left:0;right:0;top:38%;text-align:center;font:800 34px/1 system-ui,sans-serif;letter-spacing:.2em;color:#9ccc65;text-shadow:0 2px 6px #000;opacity:0}
#mgw-cue.on{opacity:1}#mgw-cue.dim{opacity:.55;color:#e0a040}
#mgw-say{position:absolute;left:0;right:0;bottom:84px;text-align:center;padding:0 14px;color:#fff;text-shadow:0 1px 4px #000;min-height:1.45em}
#mgw-keys{position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:12px;color:#c8c8b4;text-shadow:0 1px 3px #000}
#mgw-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,92vw);box-sizing:border-box;display:none;flex-direction:column;gap:8px;align-items:center;text-align:center;padding:16px;background:rgba(21,22,26,.9);border:1px solid #3a3a32;border-radius:6px;pointer-events:auto}
#mgw-card.on{display:flex}
#mgw-head{font:700 20px/1.2 system-ui,sans-serif}
#mgw-pay{font:700 22px/1.2 ui-monospace,Menlo,monospace}
#mgw-pay.plus{color:#9ccc65}#mgw-pay.zero{color:#a8a898}
#mgw-card .row{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#mgw button{font:600 14px/1 system-ui,sans-serif;padding:11px 14px;color:#e6e6d6;background:#202127;border:1px solid #3a3a32;border-radius:4px;cursor:pointer;pointer-events:auto}
#mgw-touch{position:absolute;left:0;right:0;bottom:14px;display:none;justify-content:space-between;padding:0 18px}
#mgw.touch #mgw-touch{display:flex}
#mgw-touch button{width:72px;height:72px;border-radius:50%;font-size:20px;touch-action:none;user-select:none;-webkit-user-select:none;background:rgba(32,33,39,.75)}
#mgw.touch #mgw-keys{bottom:96px}
`;
const HTML = `<div id="mgw-top"><span id="mgw-goal"></span><span id="mgw-money"></span></div><div id="mgw-score"><span id="mgw-l"></span><span id="mgw-r"></span></div>
<div id="mgw-cue"></div><div id="mgw-say" aria-live="polite"></div><div id="mgw-card" role="status"><div id="mgw-head"></div><div id="mgw-pay"></div><div id="mgw-why"></div><div id="mgw-you"></div>
<div class="row"><button type="button" tabindex="-1" data-act="again">Play again (A)</button><button type="button" tabindex="-1" data-act="leave">Leave (Esc)</button></div></div>
<div id="mgw-keys"></div><div id="mgw-touch"><button type="button" tabindex="-1" data-a="b" aria-label="leave">B</button><button type="button" tabindex="-1" data-a="a" aria-label="act">A</button></div>`;

export function createWorld(opts = {}) {
  const doc = document, win = window, {THREE, camera, player: P} = opts;
  if (!doc.getElementById("mgw-style")) { const st = doc.createElement("style"); st.id = "mgw-style"; st.textContent = CSS; doc.head.appendChild(st); }
  const el = doc.createElement("div"); el.id = "mgw"; el.innerHTML = HTML; doc.body.appendChild(el);
  const $ = id => el.querySelector("#" + id), card = $("mgw-card");
  if ((win.matchMedia && win.matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0) el.classList.add("touch");
  win.addEventListener("touchstart", () => el.classList.add("touch"), {passive: true, once: true});
  const reduced = () => !!(win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let A = null, entering = false, padNow = {}, lastRun = null;          // A: the running activity, or null; lastRun: how the last game of this page ended ({id, result, pay, first, capped})

  const say = text => { $("mgw-say").textContent = String(text ?? "").slice(0, 200); };
  function hudNow() {
    if (!A || !A.view.hud) return;
    const h = A.view.hud(A.state) || {};
    $("mgw-goal").textContent = h.goal || ""; $("mgw-l").textContent = h.left || ""; $("mgw-r").textContent = h.right || "";
    const cue = $("mgw-cue"); cue.textContent = h.cue || ""; cue.className = h.cue ? (h.cueDim ? "dim" : "on") : ""; $("mgw-money").textContent = "$" + Math.max(0, Math.floor(Number(opts.money ? opts.money() : 0)) || 0);
  }
  const eyeOfStand = () => [A.saved.p[0], A.saved.p[1] + A.saved.eye, A.saved.p[2]];
  const lookNow = () => clampLook(P.yaw, A.view.facing, P.pitch);

  // where the camera is this frame, by phase
  function poseNow(dt) {
    const a = A.act, look = a.phase === "board" ? {yaw: A.view.facing, pitch: 0} : lookNow();
    const ride = A.view.pose(A.state, look), k = progress(a);
    if (a.phase === "board") {
      const bob = A.reduced ? 0 : Math.sin(a.t * 9) * 0.035 * Math.sin(Math.PI * k);
      const c = blendPose(A.from, ride, k); c.eye[1] += bob; return {cam: c, feet: [0, 1, 2].map(i => A.saved.p[i] + (ride.feet[i] - A.saved.p[i]) * smoothK(k)), moving: true, yaw: c.yaw};
    }
    if (a.phase === "leave") {
      const c = blendPose(A.leaveFrom, {eye: eyeOfStand(), yaw: A.saved.yaw, pitch: A.saved.pitch, roll: 0}, k);
      return {cam: c, feet: [0, 1, 2].map(i => A.leaveFeet[i] + (A.saved.p[i] - A.leaveFeet[i]) * smoothK(k)), moving: true, yaw: c.yaw};
    }
    return {cam: ride, feet: ride.feet, moving: false, yaw: look.yaw};
  }
  const smoothK = k => k * k * (3 - 2 * k);
  function place(r) {                                                  // the camera is set at applyCamera; the player (what the others see) is set now
    A.cam = r.cam;
    P.p.set(r.feet[0], r.feet[1], r.feet[2]); P.v.set(0, 0, 0); P.ground = true; P.moving = r.moving; P.running = false;
    if (A.act.phase === "board" || A.act.phase === "leave") { P.yaw = r.cam.yaw; P.pitch = r.cam.pitch; }          // the head you turn from is where the camera is
    else { P.yaw = r.yaw; P.pitch = lookNow().pitch; }
  }

  function startRun(first) {
    const seed = Number.isFinite(A.ctx.seed) ? A.ctx.seed + A.act.run - 1 : (Date.now() ^ (performance.now() * 1000)) >>> 0;
    A.state = A.rules.start(rngFrom(seed), A.level); A.ended = false; A.last = null; card.classList.remove("on"); say(A.view.intro || "");
    if (A.view.reset) A.view.reset(A.state);
    A.view.update(A.state, 0); hudNow();
  }
  function finish(result) {
    A.ended = true; A.act = toResult(A.act); A.held?.clear?.();
    const r = opts.settle ? opts.settle(A.id, result, {spot: A.ctx.spot, flag: A.ctx.flag, stake: 0, level: A.ctx.level}) : {pay: 0, first: false, capped: false, money: 0};
    const won = !!(result && result.won === true), pay = r.pay || 0;
    A.last = lastRun = {id: A.id, result: result ?? null, pay, first: !!r.first, capped: !!r.capped};
    $("mgw-head").textContent = won ? "Done." : "Not this time."; const p = $("mgw-pay"); p.textContent = pay > 0 ? "+$" + pay : "$0"; p.className = pay > 0 ? "plus" : "zero";
    $("mgw-why").textContent = r.first ? "First time here: it pays more." : r.capped ? (pay > 0 ? "That is the last of what this game pays today." : "This game has paid all it pays today.") : !won ? "Only a win pays." : "";
    $("mgw-you").textContent = `You have $${Math.max(0, Math.floor(Number(r.money ?? (opts.money ? opts.money() : 0))) || 0)}.`;
    card.classList.add("on"); say(A.view.endLine ? A.view.endLine(result) : ""); hudNow();
  }
  function teardown(restore = true) {
    const a = A; if (!a) return;
    A = null; padNow = {};
    try { a.view.destroy(); } catch (e) { console.error("mini-game " + a.id + ": destroy failed", e); }
    el.classList.remove("on"); card.classList.remove("on"); doc.body.classList.remove("mgw"); say("");
    if (restore) { P.p.set(a.saved.p[0], a.saved.p[1], a.saved.p[2]); P.v.set(0, 0, 0); P.yaw = a.saved.yaw; P.pitch = a.saved.pitch; P.ground = true; P.moving = false; }
    if (opts.onLeave) opts.onLeave(a.id, a.saved);
  }
  // leave(): the camera goes back to where you stood, then the page has you again. leave(true): at once. leave(true, false): at once and the player is not put back (a scene is changing).
  function leave(instant = false, restore = true) {
    if (!A) return;
    if (instant || A.act.phase === "board" && progress(A.act) < 0.02) return teardown(restore);
    if (A.act.phase === "leave") return;
    A.leaveFrom = A.cam || A.from; A.leaveFeet = P.p.toArray(); A.act = toLeave(A.act); A.held.clear(); card.classList.remove("on"); say("");
  }

  async function enter(id, ctx = {}) {
    const g = gameOf(id);
    if (!g || !g.world || isWager(g) || A || entering || !THREE) return false;
    entering = true;
    try {
      let rules, mod;
      try { [rules, mod] = await Promise.all([import(new URL(`../shared/mg_${id}.js`, import.meta.url).href), import(new URL(`./w_${id}.js`, import.meta.url).href)]); }
      catch (e) { if (e instanceof TypeError) return false; throw e; }          // no view yet: the overlay plays it
      if (typeof mod.build !== "function") return false;
      const can = opts.canPlay ? opts.canPlay(id) : {ok: true, reason: ""};
      if (!can.ok) { if (opts.toast) opts.toast(can.reason); return true; }
      const root = opts.root ? opts.root() : null; if (!root || A) return false;
      const level = clampLevel(ctx.level), red = ctx.reduced ?? reduced();
      const site = {id, at: Array.isArray(ctx.at) ? [...ctx.at] : P.p.toArray(), root, level, reduced: red, find: name => root.getObjectByName(name) || null};
      let view; try { view = mod.build(THREE, root, site); } catch (e) { console.error("mini-game " + id + ": build failed", e); return false; }
      if (!view || typeof view.update !== "function" || typeof view.pose !== "function" || typeof view.destroy !== "function") { try { view && view.destroy && view.destroy(); } catch (e) {} return false; }
      const saved = {p: P.p.toArray(), yaw: P.yaw, pitch: P.pitch, eye: P.eye};
      A = {id, g, ctx: {...ctx, level}, level, rules, view, saved, reduced: red, held: new Set(), cam: null, from: {eye: camera.position.toArray(), yaw: P.yaw, pitch: P.pitch, roll: 0}, state: null, act: null, ended: false, last: null};
      A.act = newActivity(0, 1); startRun(true);
      const ride = view.pose(A.state, {yaw: view.facing, pitch: 0});
      A.act = newActivity(boardSeconds(dist3(A.from.eye, ride.eye), red), 1);
      padNow = padState(); doc.exitPointerLock?.(); doc.body.classList.add("mgw"); el.classList.add("on");
      $("mgw-keys").textContent = (view.help ? view.help + " · " : "") + "Esc or B: leave"; say(view.intro || "");
      if (opts.onEnter) opts.onEnter(id);
      return true;
    } finally { entering = false; }
  }

  function press(action, down) {
    if (!A) return;
    if (!down) { if (A.held.delete(action) && A.act.phase === "play") { const inp = A.view.input ? A.view.input(action, false, A.state) : null; if (inp) applyInput(inp); } return; }
    if (action === "b") return leave();
    const ph = A.act.phase;
    if (ph === "result") { if (action === "a") { A.act = again(A.act); startRun(false); } return; }
    if (ph !== "play") return;
    A.held.add(action);
    const inp = A.view.input ? A.view.input(action, true, A.state) : null; if (inp) applyInput(inp);
  }
  function applyInput(inp) {
    const n = A.rules.act(A.state, inp);
    if (n === A.state) return;
    const line = A.view.feedback ? A.view.feedback(A.state, n) : ""; A.state = n; if (line) say(line); hudNow();
  }
  function padState() {
    const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected), now = {};
    if (!gp) return now;
    for (const [i, a] of Object.entries(PAD)) { const b = gp.buttons[i]; if (b && (b.pressed || b.value > 0.5)) now[a] = true; }
    const x = gp.axes[0] || 0, y = gp.axes[1] || 0;
    if (x < -STICK) now.left = true; if (x > STICK) now.right = true; if (y < -STICK) now.up = true; if (y > STICK) now.down = true;
    now.rx = gp.axes[2] || 0; now.ry = gp.axes[3] || 0;
    return now;
  }

  function tick(dt) {
    if (!A) return false;
    if (opts.abort && opts.abort()) { teardown(); return false; }            // a scene change or a down: nothing is settled
    dt = clamp(Number(dt) || 0, 0, 0.05);
    const now = padState();
    for (const a of ["up", "down", "left", "right", "a", "b", "x", "y"]) if (!!now[a] !== !!padNow[a]) { press(a, !!now[a]); if (!A) return false; }
    if (Math.abs(now.rx || 0) > 0.2) P.yaw -= now.rx * LOOK_PAD * dt;
    if (Math.abs(now.ry || 0) > 0.2) P.pitch -= now.ry * LOOK_PAD * 0.7 * dt;
    padNow = now;
    const ph = A.act.phase;
    if (ph === "play") {
      A.state = A.rules.tick ? A.rules.tick(A.state, dt) : A.state;
      const r = A.rules.result(A.state);
      A.view.update(A.state, dt); hudNow();
      if (r && !A.ended) finish(r);
    } else A.view.update(A.state, dt);                                          // board, result (the equipment runs down on its own) and leave
    A.act = advance(A.act, dt);
    if (A.act.phase === "done") { teardown(); return true; }
    const r2 = poseNow(dt); place(r2);
    return true;
  }
  function applyCamera() {
    if (!A || !A.cam) return;
    const c = A.cam; camera.position.set(c.eye[0], c.eye[1], c.eye[2]); camera.rotation.set(c.pitch, c.yaw, c.roll || 0, "YXZ");
  }

  // the keyboard is the activity's while it runs: nothing reaches the page. A key that is not one of ours keeps what the browser does with it (reload, the dev tools).
  win.addEventListener("keydown", e => {
    if (!A) return;
    e.stopImmediatePropagation();
    const a = KEYS[e.code]; if (!a) return;
    e.preventDefault(); if (!e.repeat) press(a, true);
  }, true);
  win.addEventListener("keyup", e => { if (!A) return; const a = KEYS[e.code]; if (a) press(a, false); }, true);
  win.addEventListener("blur", () => { if (A) for (const a of [...A.held]) press(a, false); });
  for (const b of el.querySelectorAll("#mgw-touch button")) {
    const a = b.dataset.a, up = e => { e.preventDefault(); press(a, false); };
    b.addEventListener("pointerdown", e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} press(a, true); });
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("contextmenu", e => e.preventDefault());
  }
  card.querySelector('[data-act="again"]').onclick = () => press("a", true);
  card.querySelector('[data-act="leave"]').onclick = () => press("b", true);
  return {enter, leave, press, tick, applyCamera, el, get active() { return !!A; }, get phase() { return A ? A.act.phase : ""; }, get id() { return A ? A.id : null; }, get view() { return A ? A.view : null; },
    get state() { return A ? A.state : null; }, get last() { return lastRun; }, get pending() { return entering; }};
}
