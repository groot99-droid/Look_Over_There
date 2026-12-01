// Shell game: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_shell.js: this file draws their state and sends inputs.
//
// Controls: a says "seen it" while the pea is on show; left / right move the pointer (at any time: following the cup with it is allowed); a picks the cup
// pointed at once the cups are still. A tap on a cup points at it, and picks it when it is time.
// Reduced motion: the cups do not slide. Each swap is said instead: the two cups that change places are outlined and named ("1 and 3 change places"),
// at the same pace, and a feint is named as one.
import {start, act, tick as step, result, peaSlot, CUPS, PAYS, LEAD} from "../shared/mg_shell.js";

export function mount(el, api) {
  let s = start(api.rng, api.level, api.stake), done = false, said = -1;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d"), still = !!api.reducedMotion;
  api.say(`The pea is under cup ${s.pea + 1}. Confirm when you have seen it. Then follow that cup.`);

  function apply(input) {
    if (done) return;
    const n = act(s, input); if (n === s) return;
    const was = s.phase; s = n;
    if (was === "show" && s.phase === "mix") api.say(still ? "Each swap is named. Keep the cup in mind." : "Watch the cup. Left / right moves your pointer.");
    const r = result(s);
    if (r) { done = true; draw(); api.say(r.won ? `Cup ${s.picked + 1}. There it is.` : `Not cup ${s.picked + 1}. It was under cup ${peaSlot(s) + 1}.`); api.end(r); } else draw();
  }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200;
    const spread = Math.min((w - 24) / CUPS, 190), cw = Math.min(104, spread - 18, (h - 96) / 1.5), ch = cw * 0.95, table = Math.min(h - 46, h * 0.5 + ch * 0.75);
    return {w, h, spread, cw, ch, table, x: i => w / 2 + (i - (CUPS - 1) / 2) * spread};
  }
  function cup(x, base, L, lift, mark) {                               // a cup stands on `base`; lift 0..1 raises it; mark: an outline colour or null
    const y = base - lift * L.ch * 0.72, tw = L.cw * 0.6, bw = L.cw;
    g.beginPath(); g.moveTo(x - bw / 2, y); g.lineTo(x - tw / 2, y - L.ch + 6); g.quadraticCurveTo(x, y - L.ch - 6, x + tw / 2, y - L.ch + 6); g.lineTo(x + bw / 2, y); g.closePath();
    const sh = g.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0); sh.addColorStop(0, "#7a5638"); sh.addColorStop(0.45, "#a67a52"); sh.addColorStop(1, "#5e4029");
    g.fillStyle = sh; g.fill(); g.strokeStyle = mark || "#3a2a1c"; g.lineWidth = mark ? 3 : 1; g.stroke();
    g.fillStyle = "#4e3522"; g.fillRect(x - bw / 2 - 2, y - 5, bw + 4, 5);          // the rim
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout();
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    const st = s.phase === "mix" && s.lead <= 0 ? s.steps[s.i] : null, over = s.phase === "done", pea = peaSlot(s);
    // the top line: the money on the board, and where the hand is
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#a8a898";
    g.fillText(L.w < 340 ? `$${s.stake}  ·  PAYS $${s.stake * PAYS}` : `STAKE $${s.stake}  ·  RIGHT PAYS $${s.stake * PAYS}`, 12, 16);
    g.textAlign = "right"; g.fillStyle = over ? (s.over === "right" ? "#7dd07a" : "#e0705a") : s.phase === "pick" ? "#ffd58a" : "#a8a898";
    g.fillText(over ? (s.over === "right" ? "RIGHT" : "WRONG") : s.phase === "show" ? "LOOK" : s.phase === "pick" ? "WHICH ONE?" : `SWAP ${Math.min(s.i + 1, s.steps.length)} OF ${s.steps.length}`, L.w - 12, 16);
    // the board
    g.fillStyle = "#1c1d22"; g.fillRect(12, L.table - 4, L.w - 24, 12); g.strokeStyle = "#3a3a32"; g.lineWidth = 1; g.strokeRect(12.5, L.table - 3.5, L.w - 25, 11);
    // where each slot's cup is drawn: in its place, or part of the way through a swap
    const at = Array.from({length: CUPS}, (_, i) => ({x: L.x(i), y: L.table, lift: 0, mark: null, slot: i}));
    if (st && !still) {
      const e = st.feint ? Math.sin(Math.PI * s.u) * 0.42 : s.u * s.u * (3 - 2 * s.u), arc = Math.sin(Math.PI * (st.feint ? Math.min(1, s.u) : s.u)) * L.ch * 0.2;
      at[st.a].x = L.x(st.a) + (L.x(st.b) - L.x(st.a)) * e; at[st.a].y = L.table + arc * 0.6;          // one passes in front,
      at[st.b].x = L.x(st.b) + (L.x(st.a) - L.x(st.b)) * e; at[st.b].y = L.table - arc;                // the other behind
    }
    if (st && still && s.u > 0.1 && s.u < 0.9) { at[st.a].mark = at[st.b].mark = st.feint ? "#77786f" : "#e0a040"; }
    if (s.phase === "show") at[pea].lift = 1;
    else if (s.phase === "mix" && s.lead > 0 && !still) at[pea].lift = s.lead / LEAD;                   // the cup comes down over the pea
    if (over) for (const c of at) { c.lift = 1; if (c.slot === s.picked) c.mark = s.over === "right" ? "#7dd07a" : "#e0705a"; }
    // the pea: seen only while its cup is up
    if (at[pea].lift > 0.15) { g.fillStyle = "#9ccc65"; g.beginPath(); g.arc(L.x(pea), L.table - L.cw * 0.1 - 5, L.cw * 0.1, 0, Math.PI * 2); g.fill(); }
    for (const c of [...at].sort((a, b) => a.y - b.y)) cup(c.x, c.y, L, c.lift, c.mark);
    // the numbers under the board, and your pointer
    g.font = "600 12px system-ui, sans-serif"; g.textAlign = "center";
    for (let i = 0; i < CUPS; i++) {
      const cur = i === s.cur; g.fillStyle = cur ? "#ffd58a" : "#77786f"; g.fillText(String(i + 1), L.x(i), L.table + 34);
      if (cur) { g.fillStyle = "#e0a040"; g.beginPath(); g.moveTo(L.x(i), L.table + 12); g.lineTo(L.x(i) + 8, L.table + 24); g.lineTo(L.x(i) - 8, L.table + 24); g.closePath(); g.fill(); }
    }
    if (st && still) { g.fillStyle = st.feint ? "#a8a898" : "#ffd58a"; g.font = "600 13px system-ui, sans-serif"; g.fillText(st.feint ? `${st.a + 1} and ${st.b + 1}: a feint, nothing moves` : `${st.a + 1} and ${st.b + 1} change places`, L.w / 2, 38); }
  }

  function onPointer(e) {                                              // a tap: "seen it" while the pea is on show; on a cup, point at it, and pick it when it is time
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left;
    const i = Math.min(CUPS - 1, Math.max(0, Math.round((x - L.w / 2) / L.spread + (CUPS - 1) / 2)));
    if (s.phase === "show") apply({t: "go"});
    else if (s.phase === "pick") apply({t: "pick", i});
    else apply({t: "point", i});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left") apply({t: "move", d: -1});
      else if (action === "right") apply({t: "move", d: 1});
      else if (action === "a") apply(s.phase === "show" ? {t: "go"} : {t: "pick"});
    },
    tick(dt) {
      if (done) return;
      const was = s.phase; s = step(s, dt);
      if (still && s.phase === "mix" && s.lead <= 0 && s.i !== said && s.i < s.steps.length) { said = s.i; const st = s.steps[s.i]; api.say(st.feint ? `Swap ${s.i + 1}: ${st.a + 1} and ${st.b + 1}, a feint. Nothing moves.` : `Swap ${s.i + 1}: ${st.a + 1} and ${st.b + 1} change places.`); }
      if (was === "mix" && s.phase === "pick") api.say("Which cup? Left / right, then confirm. Or tap it.");
      draw();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
