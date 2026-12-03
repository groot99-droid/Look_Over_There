// Lone door frame: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_doorframe.js; nothing is decided here.
// Controls: left = round by the left, right = round by the right, up or a = through, x or down = take the last step back. Touch: the four buttons under the frame.
import {start, act, result} from "../shared/mg_doorframe.js";

const BUTTONS = [["L", "ROUND LEFT"], ["T", "THROUGH"], ["R", "ROUND RIGHT"], ["U", "UNDO"]];

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(s.tell === "each" ? "Each mark means left, right or through. Walk the row: the ones you got right glow." : "Each mark means left, right or through. Walk the row: it only says how many were right.");

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s && n.log.length > s.log.length) {
      const w = n.log[n.log.length - 1], left = n.walks - n.log.length;
      api.say(n.over === "open" ? "Every mark glows. The frame is open." : `${w.n} of ${w.lit.length} right. ${left ? `${left} ${left === 1 ? "walk" : "walks"} left.` : "The marks fade."}`);
    }
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, n = s.frame.length, side = 52, col = Math.min(54, (w - 40 - side) / n), gw = col * n, x0 = Math.max(20, (w - gw - side) / 2 + 4);
    const top = 26, lint = 40, bh = 34, by = h - bh - 6, rh = Math.min(28, (by - top - lint - 8) / s.walks);
    return {w, h, n, col, gw, x0, top, lint, bh, by, rh, rows: top + lint + 4, bw: (w - 24 - 18) / 4};
  }
  function mark(k, cx, cy, r, colr) {                                    // the four marks: ring, triangle, cross, bars
    g.strokeStyle = colr; g.lineWidth = 2.2; g.beginPath();
    if (k === 0) g.arc(cx, cy, r, 0, 7);
    else if (k === 1) { g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r * 0.8); g.lineTo(cx - r, cy + r * 0.8); g.closePath(); }
    else if (k === 2) { g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); }
    else { g.moveTo(cx - r, cy - r * 0.5); g.lineTo(cx + r, cy - r * 0.5); g.moveTo(cx - r, cy + r * 0.5); g.lineTo(cx + r, cy + r * 0.5); }
    g.stroke();
  }
  function arrow(m, cx, cy, r, colr) {                                   // a move: an arrow left, right or up
    const [dx, dy] = m === "L" ? [-1, 0] : m === "R" ? [1, 0] : [0, -1];
    g.strokeStyle = colr; g.fillStyle = colr; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx - dx * r, cy - dy * r); g.lineTo(cx + dx * r * 0.4, cy + dy * r * 0.4); g.stroke();
    g.beginPath(); g.moveTo(cx + dx * r, cy + dy * r); g.lineTo(cx + dx * r * 0.2 - dy * r * 0.6, cy + dy * r * 0.2 - dx * r * 0.6); g.lineTo(cx + dx * r * 0.2 + dy * r * 0.6, cy + dy * r * 0.2 + dx * r * 0.6); g.fill();
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const used = s.log.length, open = s.over === "open";
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText(`WALK ${Math.min(used + 1, s.walks)} / ${s.walks}`, 12, 13);
    g.textAlign = "right"; g.fillText(s.tell === "each" ? "RIGHT ONES GLOW" : "IT ONLY COUNTS", w - 12, 13);
    // the frame: a lintel with the marks, two posts down to the ground
    const fy = L.top, fb = L.rows + L.rh * s.walks + 2;
    g.fillStyle = "#2a2b31"; g.fillRect(L.x0 - 12, fy, L.gw + 24, L.lint); g.fillRect(L.x0 - 12, fy, 8, fb - fy); g.fillRect(L.x0 + L.gw + 4, fy, 8, fb - fy);
    g.strokeStyle = open ? "#7dd07a" : "#3a3a32"; g.lineWidth = 1; g.strokeRect(L.x0 - 11.5, fy + 0.5, L.gw + 23, L.lint - 1);
    s.frame.forEach((k, i) => {
      const cx = L.x0 + L.col * (i + 0.5), next = !s.over && i === s.now.length;
      if (next) { g.fillStyle = "#3a2c12"; g.fillRect(L.x0 + L.col * i + 2, fy + 3, L.col - 4, L.lint - 6); }
      mark(k, cx, fy + L.lint / 2, Math.min(10, L.col * 0.26), open ? "#7dd07a" : next ? "#ffd58a" : "#c8c8b4");
    });
    // the walks: the ones made, with the frame's answer, then the one you are on
    for (let r = 0; r < s.walks; r++) {
      const y = L.rows + r * L.rh, cy = y + L.rh / 2, wk = s.log[r], cur = r === used && !s.over;
      g.fillStyle = cur ? "#22241f" : "#1c1d22"; g.fillRect(L.x0, y + 1, L.gw, L.rh - 2);
      if (cur) { g.strokeStyle = "#e0a040"; g.lineWidth = 1; g.strokeRect(L.x0 + 0.5, y + 1.5, L.gw - 1, L.rh - 3); }
      const moves = wk ? wk.moves : cur ? s.now : [];
      moves.forEach((m, i) => {
        const cx = L.x0 + L.col * (i + 0.5), ok = wk && s.tell === "each" && wk.lit[i], all = wk && wk.n === wk.lit.length;
        if (ok || all) { g.fillStyle = "#1f3a24"; g.fillRect(L.x0 + L.col * i + 2, y + 3, L.col - 4, L.rh - 6); }
        arrow(m, cx, cy, Math.min(9, L.rh * 0.3), ok || all ? "#7dd07a" : wk && s.tell === "each" ? "#8a6a60" : "#c8c8b4");
      });
      if (wk) { g.fillStyle = wk.n === wk.lit.length ? "#7dd07a" : "#e0a040"; g.textAlign = "left"; g.fillText(`${wk.n} / ${wk.lit.length}`, L.x0 + L.gw + 18, cy); }
    }
    // the four buttons (also the key to the keys)
    g.font = "600 10px system-ui, sans-serif";
    BUTTONS.forEach(([m, label], i) => {
      const x = 12 + i * (L.bw + 6), off = m === "U" && !s.now.length;
      g.fillStyle = "#202127"; g.fillRect(x, L.by, L.bw, L.bh); g.strokeStyle = "#3a3a32"; g.lineWidth = 1; g.strokeRect(x + 0.5, L.by + 0.5, L.bw - 1, L.bh - 1);
      const colr = off ? "#55564e" : "#e6e6d6";
      if (m === "U") { g.fillStyle = colr; g.textAlign = "center"; g.fillText("X", x + L.bw / 2, L.by + 11); } else arrow(m, x + L.bw / 2, L.by + 11, 6, colr);
      g.fillStyle = off ? "#55564e" : "#a8a898"; g.textAlign = "center"; g.fillText(L.bw < 76 ? label.replace("ROUND ", "") : label, x + L.bw / 2, L.by + 25);
    });
  }

  function onPointer(e) {
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, y = e.clientY - r.top, i = Math.floor((x - 12) / (L.bw + 6));
    if (y < L.by - 4 || i < 0 || i > 3) return;
    apply(BUTTONS[i][0] === "U" ? {t: "undo"} : {t: "go", m: BUTTONS[i][0]});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left") apply({t: "go", m: "L"});
      else if (action === "right") apply({t: "go", m: "R"});
      else if (action === "up" || action === "a") apply({t: "go", m: "T"});
      else if (action === "x" || action === "down" || action === "y") apply({t: "undo"});
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
