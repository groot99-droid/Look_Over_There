// Wire splice: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). The rules are shared/mg_wires.js: this file only draws them.
//
// Controls: the arrows move the cursor; a picks up the wire under it (at a terminal, or at any square of a wire already run) and puts it down again;
// with a wire in hand the arrows run it square by square, and stepping back takes a square back; x takes a wire off the panel.
// By touch or mouse: press on a terminal and drag to its other terminal.
import {start, act, tick as step, result, isLive, liveCount, terminalAt, wireAt, FUSES} from "../shared/mg_wires.js";

const COLOURS = ["#e0705a", "#5aa0e0", "#7dd07a", "#e6d25a", "#b58ae0", "#4fc4b8", "#e08ab8"], LETTERS = "ABCDEFG";
const SAY = {live: "Joined. That one is live now.", short: "A short. A fuse goes.", cut: "The loose wire comes off."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, dragging = false;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Run each wire from one terminal to the other of its letter. Do not run into a wire that is already joined: it is live.");

  function apply(input) {                                              // every change goes through the rules
    if (done) return false;
    const n = act(s, input); if (n === s) return false;
    if (n.last && (n.last !== s.last || n.fuses < s.fuses || liveCount(n) > liveCount(s))) { api.say(SAY[n.last] + (n.last === "short" && n.fuses > 0 ? ` ${n.fuses} left.` : n.last === "live" && !n.over ? ` ${liveCount(n)} of ${n.pairs.length}.` : "")); if (n.last === "short" && !api.reducedMotion) flash = 0.35; }
    s = n; draw(); over(); return true;
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 28, bottom = 24, cell = Math.max(16, Math.min((w - 16) / s.w, (h - top - bottom) / s.h, 60));
    return {w, h, cell, x0: (w - cell * s.w) / 2, y0: top + (h - top - bottom - cell * s.h) / 2};
  }
  const centre = (L, i) => [L.x0 + (i % s.w + 0.5) * L.cell, L.y0 + (Math.floor(i / s.w) + 0.5) * L.cell];

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), n = s.w * s.h;
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    // the top line: fuses, wires joined, the time left
    const left = Math.ceil(s.time - s.t);
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("FUSES " + "●".repeat(s.fuses) + "○".repeat(FUSES - s.fuses), 12, 14);
    g.textAlign = "center"; g.fillText(`JOINED ${liveCount(s)}/${s.pairs.length}`, L.w / 2, 14);
    g.textAlign = "right"; g.fillStyle = left <= 15 ? "#e0705a" : "#a8a898"; g.fillText(left + " s", L.w - 12, 14);
    // the panel
    for (let i = 0; i < n; i++) { const [x, y] = centre(L, i); g.fillStyle = "#1c1d22"; g.fillRect(x - L.cell / 2 + 1, y - L.cell / 2 + 1, L.cell - 2, L.cell - 2); }
    // the wires: a loose one thin and dull, a live one thick and bright with a light core
    g.lineCap = "round"; g.lineJoin = "round";
    s.paths.forEach((p, k) => {
      if (p.length < 2) return;
      const live = isLive(s, k), line = (width, style) => { g.lineWidth = width; g.strokeStyle = style; g.beginPath(); p.forEach((i, j) => { const [x, y] = centre(L, i); j ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
      g.globalAlpha = live || s.held === k ? 1 : 0.6; line(L.cell * (live ? 0.34 : 0.22), COLOURS[k]); g.globalAlpha = 1;
      if (live) line(L.cell * 0.08, "#f0f0e0");
    });
    // the terminals: a disc of the wire's colour with its letter (the letter is what tells them apart without colour)
    g.font = `700 ${Math.round(Math.max(10, L.cell * 0.34))}px system-ui, sans-serif`; g.textAlign = "center";
    s.pairs.forEach((e, k) => { for (const i of [e.a, e.b]) { const [x, y] = centre(L, i); g.fillStyle = COLOURS[k]; g.beginPath(); g.arc(x, y, L.cell * 0.34, 0, Math.PI * 2); g.fill(); if (isLive(s, k)) { g.strokeStyle = "#f0f0e0"; g.lineWidth = 2; g.stroke(); } g.fillStyle = "#15161a"; g.fillText(LETTERS[k], x, y + 1); } });
    // the cursor: an amber frame; with a wire in hand, a frame of the wire's colour round its end
    if (!s.over) { const [x, y] = centre(L, s.cur), c = L.cell / 2 - 2; g.strokeStyle = s.held >= 0 ? COLOURS[s.held] : "#e0a040"; g.lineWidth = s.held >= 0 ? 3 : 2; g.strokeRect(x - c, y - c, c * 2, c * 2); if (s.held >= 0) { g.strokeStyle = "#f0f0e0"; g.lineWidth = 1; g.strokeRect(x - c - 2.5, y - c - 2.5, c * 2 + 5, c * 2 + 5); } }
    // the bottom line: what a does here
    const on = terminalAt(s, s.cur) >= 0 || wireAt(s, s.cur);
    g.font = "600 11px system-ui, sans-serif"; g.fillStyle = "#8a8a7c"; g.textAlign = "center";
    g.fillText(s.held >= 0 ? `Wire ${LETTERS[s.held]} in hand · arrows run it · A put down · X take off` : on ? "A pick up this wire · X take it off" : "Move to a terminal · A pick up", L.w / 2, L.h - 11);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, L.w, L.h); }
  }

  // touch and mouse: press on a wire or a terminal, drag it along, let go
  function cellAt(e) { const r = cv.getBoundingClientRect(), L = layout(), x = Math.floor((e.clientX - r.left - L.x0) / L.cell), y = Math.floor((e.clientY - r.top - L.y0) / L.cell); return x >= 0 && y >= 0 && x < s.w && y < s.h ? x + y * s.w : -1; }
  function onDown(e) {
    const i = cellAt(e); if (done || i < 0) return;
    if (s.held >= 0) apply({t: "drop"});
    apply({t: "cell", i}); apply({t: "grab"}); dragging = s.held >= 0;
    if (dragging && cv.setPointerCapture) try { cv.setPointerCapture(e.pointerId); } catch {}
  }
  function onMove(e) {
    if (!dragging || done || s.held < 0) return;
    const i = cellAt(e); if (i < 0) return;
    for (let guard = 0; guard < 8 && s.held >= 0; guard++) {          // a fast finger skips squares: follow it along a straight row or column, a square at a time
      const p = s.paths[s.held], head = p[p.length - 1]; if (head === i) break;
      const dx = i % s.w - head % s.w, dy = Math.floor(i / s.w) - Math.floor(head / s.w); if (dx && dy) break;
      const before = s.fuses; if (!apply({t: "cell", i: head + Math.sign(dx) + Math.sign(dy) * s.w}) || s.fuses < before) { if (s.fuses < before) { dragging = false; apply({t: "drop"}); } break; }
    }
  }
  function onUp() { if (dragging) { dragging = false; apply({t: "drop"}); } }
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "up" || action === "down" || action === "left" || action === "right") apply({t: "move", d: action});
      else if (action === "a") apply({t: "toggle"});
      else if (action === "x") apply({t: "clear"});
    },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); s = step(s, dt); draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onUp); cv.remove(); },
    state: () => s,
  };
}
