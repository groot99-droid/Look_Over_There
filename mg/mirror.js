// The right mirror: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). The rules are shared/mg_mirror.js: this file only draws them.
//
// Controls: left / right (and up / down between rows) move the hand over the mirrors, a chooses the one it is on; after a right choice a goes on to the next wall.
// By touch or mouse: tap a mirror to put the hand on it, tap it again to choose it.
import {start, act, tick as step, result, diff, CRACKS} from "../shared/mg_mirror.js";

const WRONG = {same: "not turned", upside: "upside down", missing: "one missing", extra: "one too many", moved: "one moved", changed: "one changed", handed: "wrong way"};
const INK = ["", "#d8d8c4", "#7fa6d8", "#e08a50", "#e08a50", "#b58ae0", "#b58ae0", "#4fc4b8", "#4fc4b8"];          // a colour for each kind of mark; the shape is what tells them apart

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, armed = -1;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("One mirror shows the wall as a mirror would: left and right changed over, arrows and slants turned with them. Choose it.");

  function apply(input) {                                              // every change goes through the rules; a choice is answered in words
    if (done) return;
    const n = act(s, input); if (n === s) return;
    if (input.t === "choose") {
      armed = -1;
      if (n.last === "wrong") { api.say(n.over ? "Not that one. The third crack: the room has had enough." : `Not that one. It cracks. ${CRACKS - n.cracks} more and it is over.`); flash = api.reducedMotion ? 0 : 0.35; }
      else if (n.last === "right") api.say(n.over ? "That is the one." : "That is the one. What was wrong in the others is marked. Confirm for the next wall.");
      else if (n.last === "next") api.say(`Wall ${n.round + 1} of ${n.rounds.length}.`);
    }
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  // where the wall and the mirrors are drawn, shared by the drawing and by a tap
  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, n = s.rounds[s.round].options.length, wide = w >= 480, top = 28, bottom = 22, cap = 14, gap = 8;
    const wall = wide ? Math.min(h - top - bottom - 18, w * 0.3) : Math.min(w * 0.42, (h - top - bottom) * 0.36);
    const area = wide ? {x: 12 + wall + 20, y: top, w: w - 24 - wall - 20, h: h - top - bottom} : {x: 8, y: top + wall + 22, w: w - 16, h: h - top - bottom - wall - 22};
    let best = {side: 0, cols: n};
    for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), side = Math.min((area.w - gap * (cols - 1)) / cols, (area.h - (gap + cap) * rows) / rows); if (side > best.side) best = {side, cols}; }
    const side = Math.max(24, Math.min(best.side, 150)), cols = best.cols, rows = Math.ceil(n / cols), gw = side * cols + gap * (cols - 1), gh = (side + cap + gap) * rows;
    const ox = area.x + (area.w - gw) / 2, oy = area.y + Math.max(0, (area.h - gh) / 2);
    return {w, h, wide, wall, wx: wide ? 12 : (w - wall) / 2, wy: wide ? top + 18 + (h - top - bottom - 18 - wall) / 2 : top + 16, side, cols, cap,
      tiles: Array.from({length: n}, (_, i) => ({x: ox + (i % cols) * (side + gap), y: oy + Math.floor(i / cols) * (side + cap + gap)}))};
  }

  function mark(v, x, y, c) {                                          // one mark in a tile of side c centred on x, y
    if (!v) return;
    g.fillStyle = g.strokeStyle = INK[v]; g.lineWidth = Math.max(2, c * 0.16); g.lineCap = "round";
    const r = c * 0.3;
    if (v === 1) { g.beginPath(); g.arc(x, y, r * 0.75, 0, Math.PI * 2); g.fill(); }
    else if (v === 2) g.fillRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
    else if (v === 5 || v === 6) { const k = v === 5 ? 1 : -1; g.beginPath(); g.moveTo(x - r * k, y + r); g.lineTo(x + r * k, y - r); g.stroke(); }
    else { const pts = v === 3 ? [[r, 0], [-r, -r], [-r, r]] : v === 4 ? [[-r, 0], [r, -r], [r, r]] : v === 7 ? [[0, -r], [-r, r], [r, r]] : [[0, r], [-r, -r], [r, -r]]; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(x + px, y + py) : g.moveTo(x + px, y + py)); g.closePath(); g.fill(); }
  }
  function picture(grid, x, y, side, back, line) {                     // a wall or what a mirror shows of it
    const c = side / s.size;
    g.fillStyle = back; g.fillRect(x, y, side, side);
    g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < s.size; i++) { g.moveTo(x + i * c, y); g.lineTo(x + i * c, y + side); g.moveTo(x, y + i * c); g.lineTo(x + side, y + i * c); } g.stroke();
    grid.forEach((v, i) => mark(v, x + (i % s.size + 0.5) * c, y + (Math.floor(i / s.size) + 0.5) * c, c));
  }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), r = s.rounds[s.round], shown = s.phase === "shown";
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    // the top line: cracks, which wall, the time left
    const left = Math.ceil(s.time - s.t);
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("CRACKS " + "●".repeat(s.cracks) + "○".repeat(CRACKS - s.cracks), 12, 14);
    g.textAlign = "center"; g.fillText(`WALL ${s.round + 1}/${s.rounds.length}`, L.w / 2, 14);
    g.textAlign = "right"; g.fillStyle = left <= 15 ? "#e0705a" : "#a8a898"; g.fillText(left + " s", L.w - 12, 14);
    // the wall itself
    g.fillStyle = "#a8a898"; g.textAlign = "center"; g.font = "600 11px system-ui, sans-serif"; g.fillText("THE WALL", L.wx + L.wall / 2, L.wy - 9);
    picture(r.wall, L.wx, L.wy, L.wall, "#1c1d22", "#2c2d33");
    g.strokeStyle = "#55564e"; g.lineWidth = 2; g.strokeRect(L.wx - 1, L.wy - 1, L.wall + 2, L.wall + 2);
    // the mirrors
    r.options.forEach((o, i) => {
      const {x, y} = L.tiles[i], cur = i === s.cur && !shown && !s.over, right = shown && i === r.answer, cracked = r.cracked[i];
      picture(o, x, y, L.side, cracked ? "#16171b" : "#1d2630", cracked ? "#22232a" : "#2b3644");
      if (cracked) { g.fillStyle = "rgba(11,12,15,.6)"; g.fillRect(x, y, L.side, L.side); g.strokeStyle = "#8a8a7c"; g.lineWidth = 1.5; g.beginPath(); const q = L.side;          // a crack across it
        [[0.15, 0], [0.4, 0.35], [0.3, 0.55], [0.62, 0.7], [0.55, 1]].forEach(([a, b], j) => j ? g.lineTo(x + a * q, y + b * q) : g.moveTo(x + a * q, y + b * q)); g.moveTo(x + 0.4 * q, y + 0.35 * q); g.lineTo(x + 0.85 * q, y + 0.2 * q); g.stroke(); }
      if (shown && !right) { const c = L.side / s.size; g.strokeStyle = "#e0705a"; g.lineWidth = 2; for (const d of diff(o, r.options[r.answer])) g.strokeRect(x + (d % s.size) * c + 1.5, y + Math.floor(d / s.size) * c + 1.5, c - 3, c - 3); }          // what is wrong in it
      g.strokeStyle = right ? "#7dd07a" : cur ? "#e0a040" : i === armed ? "#c8c8b4" : "#4a5666"; g.lineWidth = right || cur ? 3 : 1.5; g.strokeRect(x - 1, y - 1, L.side + 2, L.side + 2);
      g.font = "600 10px system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = right ? "#7dd07a" : cur ? "#e0a040" : "#8a8a7c";
      g.fillText(right ? "RIGHT" : shown ? WRONG[r.kinds[i]] : cracked ? "cracked" : String(i + 1), x + L.side / 2, y + L.side + 9);
    });
    // the bottom line
    g.font = "600 11px system-ui, sans-serif"; g.fillStyle = "#8a8a7c"; g.textAlign = "center";
    g.fillText(s.over ? "" : shown ? "A: the next wall" : L.w < 420 ? "Arrows: move · A: choose this mirror" : "Arrows: move over the mirrors  ·  A: choose this one", L.w / 2, L.h - 10);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, L.w, L.h); }
  }

  function onPointer(e) {                                              // a tap puts the hand on a mirror; a second tap on the same one chooses it
    if (done) return;
    if (s.phase === "shown") return apply({t: "choose"});
    const b = cv.getBoundingClientRect(), L = layout(), x = e.clientX - b.left, y = e.clientY - b.top, i = L.tiles.findIndex(t => x >= t.x && x <= t.x + L.side && y >= t.y && y <= t.y + L.side + L.cap);
    if (i < 0 || s.rounds[s.round].cracked[i]) return;
    if (armed === i && s.cur === i) return apply({t: "choose"});
    armed = i; apply({t: "cursor", i}); api.say(`Mirror ${i + 1}. Tap it again to choose it.`); draw();
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "a") return apply({t: "choose"});
      armed = -1;
      if (action === "left" || action === "right") apply({t: "select", d: action === "right" ? 1 : -1});
      else if (action === "up" || action === "down") { const L = layout(); apply({t: "cursor", i: s.cur + (action === "down" ? L.cols : -L.cols)}); }
    },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); s = step(s, dt); draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
