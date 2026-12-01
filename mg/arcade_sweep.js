// Anomaly sweep: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). One of the three games on the apartment computer, so it is drawn as
// an old monitor: a title bar, phosphor green on near-black, scan lines over everything.
// Controls: up / down / left / right move the cursor, a opens the room (on an open room whose number is flagged: opens the rest round it), x flags it, y scans it.
// By pointer: a tap chooses a room, a tap on the chosen room opens it; the right mouse button flags.
import {start, act, result, count} from "../shared/mg_arcade_sweep.js";

const MONO = "ui-monospace, Menlo, Consolas, monospace";
const NUM = ["", "#7dd07a", "#e0a040", "#e0705a", "#c08ad8", "#6fb7d6", "#f0f0e0", "#f0f0e0", "#f0f0e0"];
const SAY = {flag: "Flagged.", unflag: "Flag off.", "scan-empty": "Scan: empty. It is open.", "scan-found": "Scan: something is in there. Flagged."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(`${s.n} rooms have an anomaly. A number counts the ones round that room. Open the rest.`);

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s && SAY[n.last]) api.say(SAY[n.last] + (n.last.startsWith("scan") ? ` ${n.left} left.` : ""));
    else if (n === s && input.t === "scan") api.say(!s.placed ? "Open a room first." : s.left <= 0 ? "No scans left." : "Nothing to scan here.");
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; api.say(s.over === "clear" ? "The floor is clear." : "That room was not empty."); draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 24, foot = 18;
    const cell = Math.max(12, Math.floor(Math.min((w - 16) / s.w, (h - top - foot - 8) / s.h, 52)));
    return {w, h, top, foot, cell, x0: Math.round((w - cell * s.w) / 2), y0: Math.round(top + (h - top - foot - cell * s.h) / 2)};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), c = L.cell;
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#060b07"; g.fillRect(0, 0, L.w, L.h);
    // the title bar
    const flags = s.flag.reduce((a, b) => a + b, 0), narrow = L.w < 420;
    g.fillStyle = "#12261a"; g.fillRect(0, 0, L.w, 20);
    g.font = `700 12px ${MONO}`; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#7dd07a";
    g.fillText(narrow ? "SWEEP" : "SWEEP.EXE", 8, 10.5);
    g.textAlign = "center"; g.fillStyle = "#c8f0c0"; g.fillText(`${narrow ? "ANOM" : "ANOMALIES"} ${s.n}  FLAGS ${flags}`, L.w / 2, 10.5);
    g.textAlign = "right"; g.fillStyle = s.left ? "#e0a040" : "#5a6a55"; g.fillText("SCAN " + "●".repeat(s.left) + "○".repeat(s.scans - s.left), L.w - 8, 10.5);
    // the floor plan
    g.textAlign = "center";
    for (let i = 0; i < s.open.length; i++) {
      const x = L.x0 + (i % s.w) * c, y = L.y0 + Math.floor(i / s.w) * c, mid = x + c / 2, my = y + c / 2 + 1;
      const shown = s.over === "anomaly" && s.mines[i];                              // at the end every anomaly is shown
      if (s.open[i] && !s.mines[i]) {
        g.fillStyle = "#0d1a11"; g.fillRect(x + 1, y + 1, c - 2, c - 2);
        const k = count(s, i); if (k) { g.font = `700 ${Math.round(c * 0.55)}px ${MONO}`; g.fillStyle = NUM[k]; g.fillText(String(k), mid, my); }
      } else {
        g.fillStyle = shown ? (i === s.hit ? "#5a1c14" : "#2a1410") : "#1c3324"; g.fillRect(x + 1, y + 1, c - 2, c - 2);
        if (!shown) { g.fillStyle = "#2f5238"; g.fillRect(x + 1, y + 1, c - 2, 2); g.fillRect(x + 1, y + 1, 2, c - 2); g.fillStyle = "#0f1f15"; g.fillRect(x + 1, y + c - 3, c - 2, 2); g.fillRect(x + c - 3, y + 1, 2, c - 2); }
        if (shown) { g.font = `700 ${Math.round(c * 0.5)}px ${MONO}`; g.fillStyle = i === s.hit ? "#ff8a70" : "#e0705a"; g.fillText("◆", mid, my); if (s.flag[i]) { g.strokeStyle = "#e0a040"; g.lineWidth = 1; g.strokeRect(x + 3.5, y + 3.5, c - 7, c - 7); } }
        else if (s.flag[i] || s.over === "clear") {                                                        // a flag: an amber warning triangle
          g.fillStyle = "#e0a040"; g.beginPath(); g.moveTo(mid, y + c * 0.22); g.lineTo(x + c * 0.78, y + c * 0.76); g.lineTo(x + c * 0.22, y + c * 0.76); g.closePath(); g.fill();
          g.fillStyle = "#1c1408"; g.font = `700 ${Math.round(c * 0.36)}px ${MONO}`; g.fillText("!", mid, y + c * 0.58);
          if (s.over === "anomaly" && !s.mines[i]) { g.strokeStyle = "#e0705a"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 5, y + 5); g.lineTo(x + c - 5, y + c - 5); g.moveTo(x + c - 5, y + 5); g.lineTo(x + 5, y + c - 5); g.stroke(); }
        }
      }
    }
    if (!s.over) { g.strokeStyle = "#ffd58a"; g.lineWidth = 2; g.strokeRect(L.x0 + s.cx * c + 1, L.y0 + s.cy * c + 1, c - 2, c - 2); }          // the cursor
    g.font = `600 12px ${MONO}`; g.fillStyle = "#5f8a62";
    g.fillText(narrow ? "A open · X flag · Y scan · tap twice to open" : "A open · X flag · Y scan (a safe look) · tap a room twice to open it", L.w / 2, L.h - 9, L.w - 12);
    // the glass: scan lines and dark corners
    g.fillStyle = "rgba(0,0,0,.16)"; for (let y = 0; y < L.h; y += 3) g.fillRect(0, y, L.w, 1);
    const v = g.createRadialGradient(L.w / 2, L.h / 2, Math.min(L.w, L.h) * 0.45, L.w / 2, L.h / 2, Math.max(L.w, L.h) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = v; g.fillRect(0, 0, L.w, L.h);
  }

  function onPointer(e) {
    e.preventDefault(); if (done) return;
    const r = cv.getBoundingClientRect(), L = layout(), x = Math.floor((e.clientX - r.left - L.x0) / L.cell), y = Math.floor((e.clientY - r.top - L.y0) / L.cell);
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
    const here = x === s.cx && y === s.cy;
    if (e.button === 2) { if (!here) apply({t: "at", x, y}); apply({t: "flag"}); }
    else if (here) apply({t: "open"}); else apply({t: "at", x, y});
  }
  const noMenu = e => e.preventDefault();
  cv.addEventListener("pointerdown", onPointer); cv.addEventListener("contextmenu", noMenu);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "up") apply({t: "move", dx: 0, dy: -1});
      else if (action === "down") apply({t: "move", dx: 0, dy: 1});
      else if (action === "left") apply({t: "move", dx: -1, dy: 0});
      else if (action === "right") apply({t: "move", dx: 1, dy: 0});
      else if (action === "a") apply({t: "open"});
      else if (action === "x") apply({t: "flag"});
      else if (action === "y") apply({t: "scan"});
    },
    tick() { if (!done) draw(); },                                    // no clock; drawn every frame so a turned phone is redrawn
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.removeEventListener("contextmenu", noMenu); cv.remove(); },
    state: () => s,
  };
}
