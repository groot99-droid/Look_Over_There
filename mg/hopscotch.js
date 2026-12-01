// Hopscotch: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_hopscotch.js; nothing is decided here.
// Controls: up = one foot on a single square, a = both feet, left / right = one foot on that square of a pair, x = pick the stone up. Touch: the five buttons.
import {start, act, tick as step, result, WOBBLES} from "../shared/mg_hopscotch.js";

const BUTTONS = [["C", "ONE FOOT", "UP"], ["B", "BOTH FEET", "A"], ["L", "LEFT SQUARE", "LEFT"], ["R", "RIGHT SQUARE", "RIGHT"], ["P", "PICK UP STONE", "X"]];

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, red = 0;            // red: seconds left of the mark after a wobble (not with reduced motion)
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("One square, one foot. Two squares, both feet. Never the stone's square; pick it up coming back.");

  function tell(n) {
    if (n.wobbles > s.wobbles) { api.say((n.last === "slow" ? "Too slow: a wobble." : "Wrong landing: a wobble.") + (n.over ? "" : n.wobbles === WOBBLES - 1 ? " One more and you are out." : "")); red = api.reducedMotion ? 0 : 0.35; }
    else if (n.last === "court" && n.round > s.round && !n.over) api.say(`Court ${n.round} done. A new one: read it, then go.`);
    else if (n.last === "turn" && s.last !== "turn") api.say("The top. Back down, and mind the stone.");
    else if (n.last === "pick" && s.last !== "pick") api.say("You have the stone.");
  }
  function apply(m) { if (done) return; const n = act(s, m === "P" ? {t: "pick"} : {t: "hop", m}); if (n !== s) tell(n); s = n; draw(); over(); }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, rows = s.courts[0].rows.length, top = 26, bottom = h - 22, rh = Math.min(30, (bottom - top - 8) / (rows + 0.6)), sq = Math.min(rh * 1.5, 44);
    const narrow = w < 430, cx = narrow ? 22 + sq : w * 0.3, px = cx + sq + (narrow ? 18 : 40), pw = Math.min(260, w - px - 10), bh = Math.min(30, (bottom - top - 44) / 5 - 4);
    return {w, h, rows, top, bottom, rh, sq, cx, px, pw, bh, by: top + 44, rowY: r => bottom - rh * 0.6 - r * rh};          // rowY(r): the top of row r's square is rowY(r), row 1 lowest
  }
  function foot(x, y) { g.beginPath(); g.ellipse(x, y, 4.5, 7, 0, 0, 7); g.fill(); }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const c = s.courts[Math.min(s.round, s.courts.length - 1)], to = s.over ? -1 : s.pos + s.dir, lying = row => c.stones.find((st, i) => st.row === row && !s.picked[i]);
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText(`COURT ${Math.min(s.round + 1, s.courts.length)} / ${s.courts.length}${s.over ? "" : s.dir > 0 ? "  ▲ UP" : "  ▼ BACK"}`, 12, 13);
    g.textAlign = "right"; g.fillText("WOBBLES " + "●".repeat(s.wobbles) + "○".repeat(WOBBLES - s.wobbles), w - 12, 13);
    // the court: chalk squares, row 1 at the bottom
    c.rows.forEach((t, i) => {
      const row = i + 1, y = L.rowY(row), next = row === to, st = lying(row);
      for (const side of t === "S" ? ["C"] : ["L", "R"]) {
        const x = side === "C" ? L.cx - L.sq / 2 : side === "L" ? L.cx - L.sq : L.cx;
        g.fillStyle = next ? "#2a2416" : "#1c1d22"; g.fillRect(x + 1, y + 1, L.sq - 2, L.rh - 2);
        g.strokeStyle = next ? "#e0a040" : "#8a8a7c"; g.lineWidth = next ? 2 : 1; g.strokeRect(x + 1.5, y + 1.5, L.sq - 3, L.rh - 3);
        if (st && st.side === side) { g.fillStyle = "#b8b8a6"; g.beginPath(); g.ellipse(x + L.sq / 2, y + L.rh / 2, Math.min(9, L.sq * 0.26), Math.min(6, L.rh * 0.24), 0.3, 0, 7); g.fill(); }
      }
      g.fillStyle = "#55564e"; g.textAlign = "right"; g.fillText(String(row), L.cx - L.sq - 6, y + L.rh / 2);
    });
    // you: the feet on the row you stand on (both feet on the ground before row 1)
    g.fillStyle = red > 0 ? "#e0705a" : "#f0f0e0";
    const fy = s.pos === 0 ? L.rowY(0) + L.rh * 0.45 : L.rowY(s.pos) + L.rh / 2, t = s.pos ? c.rows[s.pos - 1] : "D", st = s.pos ? lying(s.pos) : null;
    if (t === "S") foot(L.cx, fy); else { if (!st || st.side !== "L") foot(L.cx - L.sq / 2, fy); if (!st || st.side !== "R") foot(L.cx + L.sq / 2, fy); }
    if (to === 0) { g.strokeStyle = "#e0a040"; g.lineWidth = 2; g.strokeRect(L.cx - L.sq + 1.5, L.rowY(0) + 3.5, L.sq * 2 - 3, L.rh * 0.6 - 4); }          // the way off
    // the beat, and the five things you can do (the buttons are also the key to the keys)
    const run = !(s.pos === 0 && s.dir === 1) && !s.over, left = run ? Math.max(0, 1 - s.bt / s.beat) : 1;
    g.textAlign = "left"; g.fillStyle = "#a8a898"; g.fillText(run ? "KEEP MOVING" : s.over ? "" : "READ THE COURT, THEN HOP", L.px, L.top + 14);
    g.fillStyle = "#1c1d22"; g.fillRect(L.px, L.top + 26, L.pw, 8); g.fillStyle = left < 0.3 ? "#e0705a" : "#e0a040"; g.fillRect(L.px, L.top + 26, L.pw * left, 8);
    g.font = "600 11px system-ui, sans-serif";
    BUTTONS.forEach(([m, label, key], i) => {
      const y = L.by + i * (L.bh + 4);
      g.fillStyle = "#202127"; g.fillRect(L.px, y, L.pw, L.bh); g.strokeStyle = "#3a3a32"; g.lineWidth = 1; g.strokeRect(L.px + 0.5, y + 0.5, L.pw - 1, L.bh - 1);
      g.fillStyle = "#e6e6d6"; g.textAlign = "left"; g.fillText(label, L.px + 8, y + L.bh / 2); g.fillStyle = "#e0a040"; g.textAlign = "right"; g.fillText(key, L.px + L.pw - 8, y + L.bh / 2);
    });
  }

  function onPointer(e) {
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, y = e.clientY - r.top, i = Math.floor((y - L.by + 2) / (L.bh + 4));
    if (x >= L.px - 4 && x <= L.px + L.pw + 4 && i >= 0 && i < BUTTONS.length) apply(BUTTONS[i][0]);
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      const m = {up: "C", a: "B", left: "L", right: "R", x: "P", y: "P"}[action];
      if (m) apply(m);
    },
    tick(dt) { if (done) return; red = Math.max(0, red - dt); const n = step(s, dt); if (n !== s) tell(n); s = n; draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
