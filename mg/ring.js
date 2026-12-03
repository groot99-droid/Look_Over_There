// Mushroom ring: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_ring.js; nothing is decided here.
// Controls: left / right walk round the ring, a steps on the mushroom you stand by. Touch: tap a mushroom to step on it.
import {start, act, tick as step, result, lit, TRIES} from "../shared/mg_ring.js";

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, glow = -1, glowT = 0, glowBad = false;          // glow: the mushroom you just stepped on, lit for a moment
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Watch the order they light in. Then left / right to walk round, confirm to step on each.");

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s && (input.t === "step" || input.t === "on")) {
      glow = n.cur; glowT = 0.3; glowBad = n.last === "wrong";
      if (n.last === "wrong") api.say(n.tries > 0 ? `Not that one. The ring goes dark. ${n.tries} ${n.tries === 1 ? "try" : "tries"} left: watch again.` : "Not that one. The ring stays dark.");
      else if (n.last === "round" && !n.over) api.say(`Round ${n.round} done. Watch: one more this time.`);
      else if (n.last === "right") api.say(`${n.at} of ${n.seqs[n.round].length}.`);
    }
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, cx = w / 2, cy = (h + 14) / 2 - 10, rx = Math.min(w / 2 - 36, 230), ry = Math.min((h - 124) / 2, 120), m = Math.max(13, Math.min(22, rx * 2.4 / s.n));
    return {w, h, cx, cy, rx, ry, m, at: i => { const a = -Math.PI / 2 + i * 2 * Math.PI / s.n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; }};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const seq = s.seqs[Math.min(s.round, s.seqs.length - 1)], on = lit(s), yours = s.phase === "step" && !s.over;
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText(`ROUND ${Math.min(s.round + 1, s.seqs.length)} / ${s.seqs.length}`, 12, 14);
    g.textAlign = "right"; g.fillText("TRIES " + "●".repeat(s.tries) + "○".repeat(TRIES - s.tries), w - 12, 14);
    g.strokeStyle = "#22241f"; g.lineWidth = 10; g.beginPath(); g.ellipse(L.cx, L.cy + L.m * 0.6, L.rx, L.ry, 0, 0, 7); g.stroke();          // the worn ring in the grass
    // the middle: whose turn it is, and how far you are
    g.textAlign = "center"; g.fillStyle = s.over === "won" ? "#7dd07a" : yours ? "#e0a040" : "#a8a898";
    g.fillText(s.over === "won" ? "THE RING IS LIT" : s.over ? "DARK" : yours ? "YOUR TURN" : "WATCH", L.cx, L.cy - 8);
    for (let k = 0; k < seq.length; k++) { g.fillStyle = (yours || s.over === "won") && k < s.at ? "#7dd07a" : "#3a3a32"; g.fillRect(L.cx - seq.length * 6 + k * 12 + 1, L.cy + 6, 9, 5); }
    for (let i = 0; i < s.n; i++) {
      const [x, y] = L.at(i), m = L.m, here = i === s.cur && !s.over, hit = i === glow && glowT > 0, bright = i === on || (hit && !glowBad) || s.over === "won";
      g.fillStyle = "#b8b8a6"; g.fillRect(x - m * 0.22, y, m * 0.44, m * 0.75);                                                // the stem
      g.fillStyle = hit && glowBad ? "#e0705a" : bright ? "#ffd58a" : "#5a4a3c"; g.beginPath(); g.ellipse(x, y, m, m * 0.72, 0, Math.PI, 0); g.fill();          // the cap
      if (bright) { g.strokeStyle = "rgba(255,213,138,.35)"; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, m + 4, m * 0.72 + 4, 0, Math.PI, 0); g.stroke(); }
      if (here) { g.strokeStyle = "#e0a040"; g.lineWidth = 2; g.strokeRect(x - m - 5.5, y - m * 0.72 - 6.5, m * 2 + 11, m * 1.47 + 12); }          // where you stand
      g.fillStyle = here ? "#ffd58a" : "#77786f"; g.textAlign = "center"; g.fillText(String(i + 1), x, y + m * 0.75 + 11);
    }
    g.font = "600 11px system-ui, sans-serif"; g.fillStyle = "#77786f"; g.textAlign = "center"; g.fillText("LEFT / RIGHT: WALK   ·   CONFIRM: STEP ON IT", w / 2, h - 9);
  }

  function onPointer(e) {
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, bd = 1e9;
    for (let i = 0; i < s.n; i++) { const [mx, my] = L.at(i), d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = i; } }
    if (bd <= L.m + 16) apply({t: "on", i: best});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left" || action === "down") apply({t: "turn", d: -1});
      else if (action === "right" || action === "up") apply({t: "turn", d: 1});
      else if (action === "a") apply({t: "step"});
    },
    tick(dt) {
      if (done) return;
      const was = s.phase; s = step(s, dt); glowT = Math.max(0, glowT - dt);
      if (was === "show" && s.phase === "step") api.say("Your turn.");
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
