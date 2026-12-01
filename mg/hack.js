// Hack terminal: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). The rules are shared/mg_hack.js: this file only draws them.
//
// Controls: the arrows take one step along a link, a holds still for a turn, x pulls out and starts the line again (it costs the line).
// A tap on a linked node steps there; a tap on your own node holds still.
import {start, act, result, stepFrom, traceMove, DIRS, LINES} from "../shared/mg_hack.js";

const SAY = {
  caught: "The trace has you. The line drops.", spent: "Too long on the line. It drops.", reset: "You pull out. The line drops.", in: "You are in.",
};
const MONO = "ui-monospace, Menlo, Consolas, monospace";

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, pulse = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Reach the core. The trace takes two steps for each of yours: sideways first, then up or down. A cut link stops it too.");

  function apply(input) {                                              // every change goes through the rules
    if (done) return;
    const n = act(s, input); if (n === s) return;
    if (SAY[n.last]) { api.say(SAY[n.last] + (n.last !== "in" && n.lines > 0 ? ` ${n.lines} left.` : "")); if (n.last !== "in" && !api.reducedMotion) flash = 0.35; }
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  // where the nodes are drawn, shared by the drawing and by a tap
  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 30, bottom = 26, cell = Math.max(20, Math.min((w - 20) / s.w, (h - top - bottom) / s.h, 64));
    return {w, h, cell, x0: (w - cell * s.w) / 2, y0: top + (h - top - bottom - cell * s.h) / 2};
  }
  const centre = (L, i) => [L.x0 + (i % s.w + 0.5) * L.cell, L.y0 + (Math.floor(i / s.w) + 0.5) * L.cell];

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), n = s.w * s.h, r = Math.max(5, L.cell * 0.2);
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = `600 12px ${MONO}`; g.textBaseline = "middle";
    // the top line: lines left and the steps this line has
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("LINES " + "●".repeat(s.lines) + "○".repeat(LINES - s.lines), 12, 16);
    g.textAlign = "right"; g.fillStyle = s.limit - s.moves <= 3 ? "#e0705a" : "#a8a898"; g.fillText(`STEP ${s.moves}/${s.limit}`, L.w - 12, 16);
    // the links: a line where one is open; a cut one is a short stub with a gap
    g.lineCap = "round";
    for (let i = 0; i < n; i++) for (const d of ["right", "down"]) {
      const v = DIRS[d], x = i % s.w + v[0], y = Math.floor(i / s.w) + v[1]; if (x >= s.w || y >= s.h) continue;
      const [ax, ay] = centre(L, i), [bx, by] = centre(L, x + y * s.w), open = stepFrom(s, i, d) >= 0;
      g.strokeStyle = open ? "#2f6f4a" : "#2a2a26"; g.lineWidth = open ? 3 : 1.5;
      if (open) { g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
      else for (const [px, py, qx, qy] of [[ax, ay, ax + (bx - ax) * 0.3, ay + (by - ay) * 0.3], [bx, by, bx + (ax - bx) * 0.3, by + (ay - by) * 0.3]]) { g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); }
    }
    // where the trace would go if you held still: a faint dotted mark, so the program can be read (sideways first when that link is open)
    if (!s.over) {
      const t = traceMove(s, s.trace, s.you);
      if (t !== s.trace) { const [ax, ay] = centre(L, s.trace), [bx, by] = centre(L, t); g.strokeStyle = "rgba(224,112,90,.55)"; g.lineWidth = 2; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(ax, ay); if (ax !== bx && ay !== by) { if (stepFrom(s, s.trace, bx > ax ? "right" : "left") >= 0) g.lineTo(bx, ay); else g.lineTo(ax, by); } g.lineTo(bx, by); g.stroke(); g.setLineDash([]); }
    }
    // the nodes
    for (let i = 0; i < n; i++) { const [x, y] = centre(L, i), near = !s.over && Object.keys(DIRS).some(d => stepFrom(s, s.you, d) === i); g.fillStyle = "#1c1d22"; g.strokeStyle = near ? "#8a8a7c" : "#3a3a32"; g.lineWidth = 1; g.beginPath(); g.rect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2); g.fill(); g.stroke(); }
    g.font = `700 ${Math.max(9, Math.min(12, L.cell * 0.22))}px ${MONO}`; g.textAlign = "center";
    // the core: a green diamond
    { const [x, y] = centre(L, s.core), k = r * 1.25; g.fillStyle = s.over === "in" ? "#7dd07a" : "#1f3a24"; g.strokeStyle = "#7dd07a"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k, y); g.lineTo(x, y + k); g.lineTo(x - k, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#7dd07a"; g.fillText("CORE", x, y + k + 8); }
    // the trace: a red ring with a dot that looks at you
    { const [x, y] = centre(L, s.trace), [ux, uy] = centre(L, s.you), len = Math.hypot(ux - x, uy - y) || 1, k = r * (1.05 + (api.reducedMotion ? 0 : Math.sin(pulse * 4) * 0.06));
      g.fillStyle = "#2a1512"; g.strokeStyle = "#e0705a"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, k, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#e0705a"; g.beginPath(); g.arc(x + (ux - x) / len * k * 0.4, y + (uy - y) / len * k * 0.4, k * 0.3, 0, Math.PI * 2); g.fill(); g.fillText("TRACE", x, y - k - 8); }
    // you: an amber block
    if (s.over !== "in") { const [x, y] = centre(L, s.you); g.fillStyle = "#e0a040"; g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle = "#15161a"; g.fillText(">_", x, y + 0.5); }
    // the bottom line: the two buttons that are not a direction
    g.font = `600 11px ${MONO}`; g.fillStyle = "#8a8a7c"; g.textAlign = "center"; g.fillText(L.w < 420 ? "A hold still · X pull out (a line)" : "A: hold still for a turn  ·  X: pull out and start again (costs a line)", L.w / 2, L.h - 12);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, L.w, L.h); }
  }

  function onPointer(e) {                                              // a tap on a node: step there, or hold still on your own
    const r = cv.getBoundingClientRect(), L = layout(), x = Math.floor((e.clientX - r.left - L.x0) / L.cell), y = Math.floor((e.clientY - r.top - L.y0) / L.cell);
    if (x >= 0 && y >= 0 && x < s.w && y < s.h) apply({t: "cell", i: x + y * s.w});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (Object.hasOwn(DIRS, action)) apply({t: "move", d: action});
      else if (action === "a") apply({t: "wait"});
      else if (action === "x") apply({t: "reset"});
    },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); pulse += dt; draw(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
