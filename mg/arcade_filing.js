// Filing: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). One of the three games on the apartment computer, so it is drawn as an old
// monitor: a title bar, pale phosphor on near-black, scan lines over everything.
// Controls: left / up / right file the form at the front into that tray; down (or x) sends a VOID form to the shredder. A tray can also be tapped.
import {start, act, tick as step, result, DEPTS, SLOTS} from "../shared/mg_arcade_filing.js";

const MONO = "ui-monospace, Menlo, Consolas, monospace";
const COL = ["#6fb7d6", "#e0a040", "#7dd07a"], RED = "#e0705a", ARROW = {left: "◄", up: "▲", right: "►", down: "▼"};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, mark = null;          // mark: the tray the last form went to, and whether it was right: {d, ok, t}
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(s.voids ? "Each form into the tray with its mark. A form stamped VOID goes down, to the shredder." : "Each form into the tray with its mark, before the pile falls over.");

  function apply(input) {
    if (done) return;
    const n = act(s, input); if (n === s) return;
    mark = {d: input.d, ok: n.last !== "wrong", t: 0.3};
    if (n.last === "wrong") api.say("Wrong tray. A correction slip joins the pile.");
    else if (n.last === "memo") api.say(`Memo: ${DEPTS[n.trays[n.swapped[0]]]} and ${DEPTS[n.trays[n.swapped[1]]]} have changed trays.`);
    else if (s.last !== "filed") api.say("Filed.");
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; api.say(s.over === "clear" ? "The desk is clear." : "The pile fell over."); draw(); api.end(r); } }

  // the mark of a department: a square, a triangle, a circle (never the colour alone)
  function sign(d, x, y, r, colour) {
    g.fillStyle = colour; g.beginPath();
    if (d === 0) g.rect(x - r, y - r, r * 2, r * 2);
    else if (d === 1) { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.15, y + r); g.lineTo(x - r * 1.15, y + r); g.closePath(); }
    else g.arc(x, y, r * 1.1, 0, Math.PI * 2);
    g.fill();
  }
  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 24, foot = 18;
    const th = Math.round(Math.min(58, Math.max(34, (h - top - foot) / 5.4))), tw = Math.round(Math.min(132, Math.max(84, (w - 20) * 0.27)));
    const up = {x: (w - tw) / 2, y: top + 6, w: tw, h: th}, down = {x: (w - tw) / 2, y: h - foot - 4 - th, w: tw, h: th};
    const midY = (up.y + th + down.y) / 2, left = {x: 8, y: midY - th / 2, w: tw, h: th}, right = {x: w - 8 - tw, y: midY - th / 2, w: tw, h: th};
    const fh = Math.max(40, Math.min(132, down.y - up.y - th - 16)), fw = Math.max(64, Math.min(150, w - tw * 2 - 44, fh * 1.25));
    return {w, h, top, foot, tray: {left, up, right, down}, form: {x: (w - fw) / 2, y: midY - fh / 2, w: fw, h: fh}};
  }
  function tray(L, slot) {
    const b = L.tray[slot], shred = slot === "down", d = shred ? -1 : s.trays[SLOTS.indexOf(slot)], colour = shred ? RED : COL[d];
    const fresh = !shred && s.hold > 0 && s.swapped.includes(SLOTS.indexOf(slot)), hit = mark && mark.d === slot;
    g.fillStyle = hit ? (mark.ok ? "#16301a" : "#3a1612") : "#101216"; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = hit ? (mark.ok ? "#7dd07a" : RED) : fresh ? "#ffe7b0" : colour; g.lineWidth = hit || fresh ? 3 : 1.5; g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    const small = b.h < 46, cy = b.y + b.h / 2;
    g.textAlign = "left"; g.font = `700 13px ${MONO}`; g.fillStyle = "#d8d8c4"; g.fillText(ARROW[slot], b.x + 7, small ? cy : b.y + b.h * 0.34);
    if (shred) { g.fillStyle = RED; g.textAlign = "center"; g.font = `700 ${b.w < 100 ? 10 : 12}px ${MONO}`; g.fillText("VOID: SHRED", b.x + b.w / 2 + 8, small ? cy : b.y + b.h * 0.6, b.w - 26); return; }
    sign(d, b.x + b.w / 2 + (small ? -b.w * 0.18 : 4), small ? cy : b.y + b.h * 0.34, small ? 7 : 8, colour);
    g.fillStyle = colour; g.font = `700 ${b.w < 100 ? 10 : 12}px ${MONO}`; g.textAlign = "center";
    g.fillText(fresh ? "NEW: " + DEPTS[d] : DEPTS[d], small ? b.x + b.w * 0.64 : b.x + b.w / 2, small ? cy : b.y + b.h * 0.74, small ? b.w * 0.6 : b.w - 8);
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), F = L.form;
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#08090c"; g.fillRect(0, 0, L.w, L.h);
    // the title bar: forms filed, and the pile against its limit
    const narrow = L.w < 420, danger = s.pile.length >= s.limit - 1;
    g.fillStyle = "#1a1c24"; g.fillRect(0, 0, L.w, 20);
    g.font = `700 12px ${MONO}`; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#c8c8b4";
    g.fillText(narrow ? `FILED ${s.filed}/${s.total}` : `FILING.EXE   FILED ${s.filed}/${s.total}`, 8, 10.5);
    g.textAlign = "right"; g.fillStyle = danger ? RED : "#c8c8b4"; const bx = L.w - 8 - s.limit * 9; g.fillText("PILE", bx - 6, 10.5);
    for (let i = 0; i < s.limit; i++) { g.fillStyle = i < s.pile.length ? (danger ? RED : "#d8d4bc") : "#33353c"; g.fillRect(bx + i * 9, 5, 6, 11); }
    for (const slot of SLOTS) tray(L, slot);
    if (s.voids) tray(L, "down");
    // the pile: the sheets waiting behind the form at the front
    const f = s.pile[0];
    for (let k = Math.min(s.pile.length, s.limit + 1) - 1; k >= 1; k--) { g.fillStyle = k % 2 ? "#8f8c7a" : "#a5a28e"; g.fillRect(F.x + k * 3, F.y - k * 3, F.w, F.h); }
    if (f) {
      g.fillStyle = "#d8d4bc"; g.fillRect(F.x, F.y, F.w, F.h);
      g.fillStyle = "#3a3a32"; g.font = `700 ${F.w < 90 ? 9 : 10}px ${MONO}`; g.textAlign = "left"; g.fillText("FORM " + String(100 + s.filed + s.wrong * 7).padStart(4, "0"), F.x + 6, F.y + 10);
      const r = Math.min(F.h * 0.17, 20), sy = F.y + F.h * 0.42;
      sign(f.d, F.x + F.w / 2, sy, r, ["#2f6f8f", "#a86a10", "#2f7f3a"][f.d]);
      g.fillStyle = "#1c1d22"; g.textAlign = "center"; g.font = `700 ${F.w < 90 ? 10 : 12}px ${MONO}`; g.fillText(DEPTS[f.d], F.x + F.w / 2, F.y + F.h * 0.72, F.w - 8);
      g.fillStyle = "#a5a28e"; if (F.h > 90) { g.fillRect(F.x + 10, F.y + F.h - 18, F.w - 20, 2); g.fillRect(F.x + 10, F.y + F.h - 11, F.w * 0.5, 2); }
      if (f.v) {                                                                      // the VOID stamp, across the form
        g.save(); g.translate(F.x + F.w / 2, F.y + F.h / 2); g.rotate(-0.3);
        g.strokeStyle = "#c02a1a"; g.lineWidth = 3; g.strokeRect(-F.w * 0.4, -14, F.w * 0.8, 28); g.fillStyle = "rgba(216,212,188,.82)"; g.fillRect(-F.w * 0.4, -14, F.w * 0.8, 28);
        g.fillStyle = "#c02a1a"; g.font = `700 20px ${MONO}`; g.fillText("VOID", 0, 1); g.restore();
      }
    } else if (!s.over) { g.fillStyle = "#77786f"; g.font = `600 12px ${MONO}`; g.textAlign = "center"; g.fillText("DESK CLEAR", L.w / 2, F.y + F.h / 2 - 8); g.fillText("more coming", L.w / 2, F.y + F.h / 2 + 8); }
    // a memo, while it is read; how it ended
    const label = s.over ? (s.over === "clear" ? "DESK CLEAR" : "THE PILE FELL OVER") : s.hold > 0 ? "MEMO: TRAYS REASSIGNED" : "";
    if (label) {
      g.font = `700 13px ${MONO}`; g.textAlign = "center"; const tw = Math.min(L.w - 12, g.measureText(label).width + 20), lx = (L.w - tw) / 2, ly = F.y + F.h - 30;
      const bad = s.over === "fell";
      g.fillStyle = "rgba(8,9,12,.94)"; g.fillRect(lx, ly, tw, 26); g.strokeStyle = bad ? RED : "#ffe7b0"; g.lineWidth = 1; g.strokeRect(lx + 0.5, ly + 0.5, tw - 1, 25);
      g.fillStyle = bad ? RED : "#ffe7b0"; g.fillText(label, L.w / 2, ly + 13.5, tw - 8);
    }
    g.font = `600 12px ${MONO}`; g.textAlign = "center"; g.fillStyle = "#77786f";
    g.fillText(s.voids ? "Press the arrow of the form's tray. VOID: down." : "Press the arrow of the form's tray, or tap it.", L.w / 2, L.h - 9, L.w - 12);
    // the glass: scan lines and dark corners
    g.fillStyle = "rgba(0,0,0,.16)"; for (let y = 0; y < L.h; y += 3) g.fillRect(0, y, L.w, 1);
    const v = g.createRadialGradient(L.w / 2, L.h / 2, Math.min(L.w, L.h) * 0.45, L.w / 2, L.h / 2, Math.max(L.w, L.h) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = v; g.fillRect(0, 0, L.w, L.h);
  }

  function onPointer(e) {                                              // a tap on a tray (or near it) files the form there
    e.preventDefault(); if (done) return;
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, y = e.clientY - r.top, pad = 10;
    for (const slot of ["left", "up", "right", "down"]) { const b = L.tray[slot]; if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) { apply({t: "file", d: slot}); return; } }
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left" || action === "up" || action === "right" || action === "down") apply({t: "file", d: action});
      else if (action === "x") apply({t: "file", d: "down"});
    },
    tick(dt) {
      if (done) return;
      if (mark && !api.reducedMotion) { mark.t -= dt; if (mark.t <= 0) mark = null; }          // with reduced motion the mark stays until the next form: no flash
      s = step(s, dt); draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
