// Hack terminal: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). The rules are shared/mg_hack.js: this file only draws them.
//
// Three boards in a row: the trace, then firewalls and their keys, then security bots on their loops. A card opens each stage (and when you clear one).
// Controls: the arrows take one step along a link, a holds still for a turn, x pulls out and starts the stage again (it costs the line).
// A tap on a linked node steps there; a tap on your own node holds still; a tap on a card dismisses it. Confirm (a) and any arrow also dismiss the card.
import {start, act, result, check, stepFrom, fwBetween, traceMove, heldKeys, DIRS, LINES, STAGES, ALERT_MAX} from "../shared/mg_hack.js";

const SAY = {caught: "Caught. The line drops.", spent: "Too long on the line. It drops.", reset: "You pull out. The line drops.", in: "You are in. The core is yours."};
const KEYC = ["#e0a040", "#5ab0e0", "#c870e8"], BOTC = ["#4fd1c5", "#8fd36a", "#e8c84a"];
const CARDS = [
  {name: "THE TRACE", rule: "A trace hunts you: two steps to your one, sideways first, then up or down. A cut link stops it too."},
  {name: "FIREWALLS", rule: "Plus firewalls. A coloured bar shuts a link until you hold the key of its colour. A key opens one firewall, once, for you and for the trace."},
  {name: "SECURITY BOTS", rule: "Plus bots. Each walks its loop a step a turn. Hold still or stay near its loop and its eye fills; full, it hunts you for a few turns."},
];
const ONE = ["Trace: 2 steps to your 1, sideways first.", "Firewall bar: needs the key of its colour.", "Bot: lingering fills its eye; full, it hunts you."];
const MONO = "ui-monospace, Menlo, Consolas, monospace";

export function mount(el, api) {
  const s0 = start(api.rng, api.level);
  let s = s0, done = false, flash = 0, pulse = 0, card = 1;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Three boards: the trace, then firewalls, then security bots. Reach the core of each. Three lines in all.");

  function note(o, n) {
    if (n.last === "locked") return "A firewall. You need the key of its colour.";
    if (n.stage > o.stage) return `Stage ${o.stage} clear. ${STAGES - o.stage} to go.`;
    if (SAY[n.last]) return SAY[n.last] + (n.last !== "in" && n.lines > 0 ? ` ${n.lines} left.` : "");
    if (n.opened !== o.opened) return "Firewall open. Its key is spent, and the trace can use the door too.";
    if (n.got !== o.got) return "Key. Carry it to its firewall.";
    if (n.bots.some((b, i) => b.mode === "chase" && o.bots[i] && o.bots[i].mode !== "chase")) return "A bot has seen you. It hunts you now.";
    return "";
  }
  function apply(input) {                                              // every change goes through the rules
    if (done) return;
    const n = act(s, input); if (n === s) return;
    const say = note(s, n); if (say) api.say(say);
    if (["caught", "spent", "reset"].includes(n.last) && !api.reducedMotion) flash = 0.35;
    if (n.stage > s.stage) card = n.stage;
    s = n; draw(); over();
  }
  function over() { const r = s.over === "in" ? check(s0, s.log) : result(s); if (s.over && !done) { done = true; draw(); api.end(r || {won: false, score: 0}); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 50, bottom = 36, cell = Math.max(20, Math.min((w - 20) / s.w, (h - top - bottom) / s.h, 64));
    return {w, h, cell, x0: (w - cell * s.w) / 2, y0: top + (h - top - bottom - cell * s.h) / 2};
  }
  const centre = (L, i) => [L.x0 + (i % s.w + 0.5) * L.cell, L.y0 + (Math.floor(i / s.w) + 0.5) * L.cell];
  const wrap = (text, max) => { const out = []; let line = ""; for (const w of text.split(" ")) { if (g.measureText(line + " " + w).width > max && line) { out.push(line); line = w; } else line = line ? line + " " + w : w; } out.push(line); return out; };

  function ghost(x, y, k, col, eye) {                                  // a bot: a ghost with one eye that fills and reddens with its alert
    g.fillStyle = "#14181c"; g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y - k * 0.1, k, Math.PI, 0); g.lineTo(x + k, y + k * 0.8);
    for (let i = 3; i >= 0; i--) g.lineTo(x - k + (i + (i % 2 ? 0.5 : 0)) * k / 2, y + k * (i % 2 ? 0.8 : 1.05)); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#f2f2e8"; g.beginPath(); g.arc(x, y - k * 0.15, k * (0.28 + 0.3 * eye), 0, Math.PI * 2); g.fill();
    g.fillStyle = eye > 0.85 ? "#e0402a" : eye > 0.5 ? "#e08a2a" : "#15161a"; g.beginPath(); g.arc(x, y - k * 0.15, k * (0.12 + 0.16 * eye), 0, Math.PI * 2); g.fill();
  }
  function keyIcon(x, y, k, col, faded) {
    g.save(); g.globalAlpha = faded ? 0.35 : 1; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.5; g.beginPath(); g.arc(x - k * 0.45, y, k * 0.34, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(x - k * 0.1, y); g.lineTo(x + k * 0.7, y); g.moveTo(x + k * 0.45, y); g.lineTo(x + k * 0.45, y + k * 0.35); g.moveTo(x + k * 0.7, y); g.lineTo(x + k * 0.7, y + k * 0.3); g.stroke(); g.restore();
  }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), n = s.w * s.h, r = Math.max(5, L.cell * 0.2);
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = `600 12px ${MONO}`; g.textBaseline = "middle";
    // the top lines: lines left, the stage, the steps this line has; then the keys held and the bots' meters
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("LINES " + "●".repeat(s.lines) + "○".repeat(LINES - s.lines), 12, 14);
    g.textAlign = "center"; g.fillStyle = "#e8e8d8"; g.fillText(`STAGE ${s.stage} of ${STAGES}`, L.w / 2, 14);
    g.textAlign = "right"; g.fillStyle = s.limit - s.moves <= 3 ? "#e0705a" : "#a8a898"; g.fillText(`STEP ${s.moves}/${s.limit}`, L.w - 12, 14);
    g.textAlign = "left"; g.font = `600 11px ${MONO}`; let hx = 12; const held = heldKeys(s);
    if (s.keys.length) { g.fillStyle = "#a8a898"; g.fillText("KEYS", hx, 36); hx += 40; s.keys.forEach((_, k) => { const on = held.includes(k), spent = s.opened & (1 << k); g.strokeStyle = KEYC[k]; g.fillStyle = on ? KEYC[k] : "transparent"; g.lineWidth = 2; g.beginPath(); g.rect(hx, 29, 14, 14); if (on) g.fill(); g.stroke(); if (spent) { g.beginPath(); g.moveTo(hx + 2, 31); g.lineTo(hx + 12, 41); g.stroke(); } hx += 20; }); hx += 10; }
    s.bots.forEach((b, k) => { const f = Math.min(1, b.al / ALERT_MAX); g.fillStyle = BOTC[k]; g.fillText("BOT", hx, 36); g.strokeStyle = "#3a3a32"; g.lineWidth = 1; g.strokeRect(hx + 28, 30, 44, 12); g.fillStyle = b.mode === "chase" ? "#e0402a" : f > 0.66 ? "#e08a2a" : BOTC[k]; g.fillRect(hx + 29, 31, Math.round(42 * (b.mode === "chase" ? 1 : f)), 10); hx += 82; });
    if (!s.keys.length && !s.bots.length) { g.fillStyle = "#8a8a7c"; g.fillText("Reach the CORE before the trace has you.", 12, 36); }
    // the loops of the bots: a faint dashed line, so where each will be is readable
    g.lineCap = "round";
    s.bots.forEach((b, k) => { g.strokeStyle = BOTC[k] + "88"; g.lineWidth = 2; g.setLineDash([4, 5]); g.beginPath(); b.path.forEach((p, j) => { const [x, y] = centre(L, p); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); g.setLineDash([]);
      const nx = b.path[(b.p + 1) % b.path.length]; if (b.mode === "patrol") { const [ax, ay] = centre(L, b.pos), [bx, by] = centre(L, nx), a = Math.atan2(by - ay, bx - ax), mx = ax + (bx - ax) * 0.5, my = ay + (by - ay) * 0.5; g.fillStyle = BOTC[k]; g.beginPath(); g.moveTo(mx + Math.cos(a) * 6, my + Math.sin(a) * 6); g.lineTo(mx + Math.cos(a + 2.5) * 5, my + Math.sin(a + 2.5) * 5); g.lineTo(mx + Math.cos(a - 2.5) * 5, my + Math.sin(a - 2.5) * 5); g.closePath(); g.fill(); } });
    // the links: a line where one is open; a cut one is a short stub with a gap; a firewall is a coloured bar across its link until it is open
    for (let i = 0; i < n; i++) for (const d of ["right", "down"]) {
      const v = DIRS[d], x = i % s.w + v[0], y = Math.floor(i / s.w) + v[1]; if (x >= s.w || y >= s.h) continue;
      const j = x + y * s.w, [ax, ay] = centre(L, i), [bx, by] = centre(L, j), open = stepFrom(s, i, d) >= 0, f = open ? fwBetween(s, i, j) : -1, shut = f >= 0 && !(s.opened & (1 << f));
      g.strokeStyle = open ? "#2f6f4a" : "#2a2a26"; g.lineWidth = open ? 3 : 1.5;
      if (open) { g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
      else for (const [px, py, qx, qy] of [[ax, ay, ax + (bx - ax) * 0.3, ay + (by - ay) * 0.3], [bx, by, bx + (ax - bx) * 0.3, by + (ay - by) * 0.3]]) { g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); }
      if (f >= 0) { const mx = (ax + bx) / 2, my = (ay + by) / 2, px = by - ay, py = ax - bx, pl = Math.hypot(px, py) || 1, k = L.cell * 0.22; g.strokeStyle = KEYC[f]; g.lineWidth = shut ? 5 : 2; if (!shut) g.setLineDash([3, 4]);
        g.beginPath(); g.moveTo(mx + px / pl * k, my + py / pl * k); g.lineTo(mx - px / pl * k, my - py / pl * k); g.stroke(); g.setLineDash([]); if (shut) { g.fillStyle = KEYC[f]; g.fillRect(mx - 4, my - 3, 8, 7); } }
    }
    // where the trace would go if you held still: a faint dotted mark, so the program can be read
    if (!s.over) {
      const t = traceMove(s, s.trace, s.you, s.opened);
      if (t !== s.trace) { const [ax, ay] = centre(L, s.trace), [bx, by] = centre(L, t); g.strokeStyle = "rgba(224,112,90,.55)"; g.lineWidth = 2; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(ax, ay); if (ax !== bx && ay !== by) { if (stepFrom(s, s.trace, bx > ax ? "right" : "left") >= 0) g.lineTo(bx, ay); else g.lineTo(ax, by); } g.lineTo(bx, by); g.stroke(); g.setLineDash([]); }
    }
    // the nodes
    for (let i = 0; i < n; i++) { const [x, y] = centre(L, i), near = !s.over && Object.keys(DIRS).some(d => stepFrom(s, s.you, d) === i); g.fillStyle = "#1c1d22"; g.strokeStyle = near ? "#8a8a7c" : "#3a3a32"; g.lineWidth = 1; g.beginPath(); g.rect(x - r * 0.6, y - r * 0.6, r * 1.2, r * 1.2); g.fill(); g.stroke(); }
    g.font = `700 ${Math.max(9, Math.min(12, L.cell * 0.22))}px ${MONO}`; g.textAlign = "center";
    // the keys on the grid
    s.keys.forEach((at, k) => { if (!(s.got & (1 << k))) { const [x, y] = centre(L, at); keyIcon(x, y, r * 1.1, KEYC[k], false); } });
    // the core: a green diamond
    { const [x, y] = centre(L, s.core), k = r * 1.25; g.fillStyle = s.over === "in" ? "#7dd07a" : "#1f3a24"; g.strokeStyle = "#7dd07a"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k, y); g.lineTo(x, y + k); g.lineTo(x - k, y); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#7dd07a"; g.fillText("CORE", x, y + k + 8); }
    // the trace: a red ring with a dot that looks at you
    { const [x, y] = centre(L, s.trace), [ux, uy] = centre(L, s.you), len = Math.hypot(ux - x, uy - y) || 1, k = r * (1.05 + (api.reducedMotion ? 0 : Math.sin(pulse * 4) * 0.06));
      g.fillStyle = "#2a1512"; g.strokeStyle = "#e0705a"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, k, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = "#e0705a"; g.beginPath(); g.arc(x + (ux - x) / len * k * 0.4, y + (uy - y) / len * k * 0.4, k * 0.3, 0, Math.PI * 2); g.fill(); g.fillText("TRACE", x, y - k - 8); }
    // the bots
    s.bots.forEach((b, k) => { const [x, y] = centre(L, b.pos), eye = b.mode === "chase" ? 1 : Math.min(1, b.al / ALERT_MAX); ghost(x, y, r * 1.15, b.mode === "chase" ? "#e0402a" : BOTC[k], eye); });
    // you: an amber block
    if (s.over !== "in") { const [x, y] = centre(L, s.you); g.fillStyle = "#e0a040"; g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle = "#15161a"; g.fillText(">_", x, y + 0.5); }
    // the bottom lines: the rule of the newest obstacle, then the two buttons that are not a direction
    g.font = `600 11px ${MONO}`; g.fillStyle = "#c8c8b8"; g.textAlign = "center"; g.fillText(ONE[s.stage - 1], L.w / 2, L.h - 23);
    g.fillStyle = "#8a8a7c"; g.fillText(L.w < 420 ? "A hold still · X pull out (a line)" : "A: hold still for a turn  ·  X: pull out and start again (costs a line)", L.w / 2, L.h - 8);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, L.w, L.h); }
    if (card && !s.over) drawCard(L);
  }
  function drawCard(L) {                                               // the card between stages: what this stage adds
    const c = CARDS[card - 1], bw = Math.min(L.w - 24, 360); g.font = `600 12px ${MONO}`; const lines = wrap(c.rule, bw - 28), bh = 78 + lines.length * 17, bx = (L.w - bw) / 2, by = Math.max(8, (L.h - bh) / 2);
    g.fillStyle = "rgba(10,11,14,.93)"; g.strokeStyle = "#7dd07a"; g.lineWidth = 2; g.beginPath(); g.rect(bx, by, bw, bh); g.fill(); g.stroke();
    g.textAlign = "center"; g.fillStyle = "#7dd07a"; g.font = `700 15px ${MONO}`; g.fillText(`STAGE ${card} of ${STAGES}`, L.w / 2, by + 20); g.fillStyle = "#e8e8d8"; g.font = `700 13px ${MONO}`; g.fillText(c.name, L.w / 2, by + 40);
    g.font = `600 12px ${MONO}`; g.fillStyle = "#c8c8b8"; lines.forEach((t, i) => g.fillText(t, L.w / 2, by + 62 + i * 17)); g.fillStyle = "#8a8a7c"; g.fillText("confirm or tap to begin", L.w / 2, by + bh - 12);
  }

  function onPointer(e) {                                              // a tap: dismiss the card, or on a node: step there, or hold still on your own
    if (card) { card = 0; draw(); return; }
    const r = cv.getBoundingClientRect(), L = layout(), x = Math.floor((e.clientX - r.left - L.x0) / L.cell), y = Math.floor((e.clientY - r.top - L.y0) / L.cell);
    if (x >= 0 && y >= 0 && x < s.w && y < s.h) apply({t: "cell", i: x + y * s.w});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (card) { if (Object.hasOwn(DIRS, action) || action === "a") { card = 0; draw(); } return; }          // the first press only closes the card
      if (Object.hasOwn(DIRS, action)) apply({t: "move", d: action});
      else if (action === "a") apply({t: "wait"});
      else if (action === "x") apply({t: "reset"});
    },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); pulse += dt; draw(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => ({...s, card}),
  };
}
