// Stacking stones: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_stones.js; nothing is decided here.
// Controls: left / right choose a place, a lifts its top stone or puts the held one down, x puts the held stone back. Touch: tap a place.
import {start, act, result, PLACES, STEADY} from "../shared/mg_stones.js";

const SAY = {wobble: "It wobbles. The stone goes back.", set: "", lift: "", back: ""};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, cur = s.piles.findIndex(p => p.length), bad = -1, badT = 0;          // cur: the place the hand is over (the view's own)
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(`A stone stands only on a bigger one. Stack them all on the marked place in ${s.limit} moves.`);

  function apply(i) {
    if (done) return;
    const n = act(s, {t: "place", i});
    if (n === s) return;
    if (n.last === "wobble") { api.say(n.steady > 0 ? `${SAY.wobble} ${n.steady === 1 ? "One more and it all comes down." : ""}` : "The pile comes down."); bad = i; badT = api.reducedMotion ? 0 : 0.4; }
    else if (n.last === "set" && !n.over) api.say(`${n.limit - n.moves} ${n.limit - n.moves === 1 ? "move" : "moves"} left.`);
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; if (s.over === "dark") api.say("The light goes before the pile is done."); draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, cw = Math.min(w - 16, 560), x0 = (w - cw) / 2, pw = cw / PLACES, ground = h - 44;
    const sh = Math.min(26, (ground - 78) / (s.n + 0.3));                // a stone's height: the tallest pile and a held stone must fit
    return {w, h, cw, x0, pw, ground, sh, px: i => x0 + pw * (i + 0.5), sw: size => pw * (0.3 + 0.6 * size / s.n) };
  }
  function stone(L, cx, y, size, lit) {
    const sw = L.sw(size), r = Math.min(L.sh / 2, 10), x = cx - sw / 2, t = y - L.sh + 2, hgt = L.sh - 3;
    g.beginPath(); g.moveTo(x + r, t); g.arcTo(x + sw, t, x + sw, t + hgt, r); g.arcTo(x + sw, t + hgt, x, t + hgt, r); g.arcTo(x, t + hgt, x, t, r); g.arcTo(x, t, x + sw, t, r); g.closePath();
    g.fillStyle = `rgb(${96 + size * 9},${97 + size * 9},${92 + size * 8})`; g.fill(); g.strokeStyle = lit ? "#e0a040" : "#3a3a32"; g.lineWidth = lit ? 2 : 1; g.stroke();
    g.fillStyle = "#15161a"; g.textAlign = "center"; g.fillText(String(size), cx, t + hgt / 2 + 0.5);
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText(`MOVES ${s.moves} / ${s.limit}`, 12, 14);
    g.textAlign = "right"; g.fillText("STEADY " + "●".repeat(s.steady) + "○".repeat(STEADY - s.steady), w - 12, 14);
    for (let i = 0; i < PLACES; i++) {
      const cx = L.px(i), on = i === cur && !s.over, goal = i === s.goal;
      g.fillStyle = on ? "#22241f" : "#1c1d22"; g.fillRect(cx - L.pw / 2 + 4, 28, L.pw - 8, L.ground - 22);
      if (on) { g.strokeStyle = "#e0a040"; g.lineWidth = 2; g.strokeRect(cx - L.pw / 2 + 5, 29, L.pw - 10, L.ground - 24); }
      if (i === bad && badT > 0) { g.strokeStyle = `rgba(224,112,90,${badT * 2.5})`; g.lineWidth = 3; g.strokeRect(cx - L.pw / 2 + 5, 29, L.pw - 10, L.ground - 24); }
      g.fillStyle = goal ? "#e0a040" : "#3a3a32"; g.fillRect(cx - L.pw * 0.42, L.ground, L.pw * 0.84, goal ? 4 : 3);          // the flat place; the marked one is amber
      g.fillStyle = goal ? "#ffd58a" : "#77786f"; g.textAlign = "center"; g.fillText(goal ? "STACK HERE" : "", cx, L.ground + 16);
      s.piles[i].forEach((size, k) => stone(L, cx, L.ground - k * L.sh, size, s.over === "done" && goal));
    }
    if (s.held) stone(L, L.px(cur), 36 + L.sh + 8, s.held.size, true);  // the stone in the hand, over the place the hand is at
    g.font = "600 11px system-ui, sans-serif"; g.fillStyle = "#77786f"; g.textAlign = "center";
    g.fillText(s.held ? "CONFIRM: PUT DOWN   ·   X: PUT BACK" : "LEFT / RIGHT: PLACE   ·   CONFIRM: LIFT", w / 2, h - 9);
  }

  function onPointer(e) {
    const r = cv.getBoundingClientRect(), L = layout(), i = Math.floor((e.clientX - r.left - L.x0) / L.pw);
    if (done || i < 0 || i >= PLACES) return;
    cur = i; apply(i); draw();
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left") cur = (cur + PLACES - 1) % PLACES;
      else if (action === "right") cur = (cur + 1) % PLACES;
      else if (action === "a" || (action === "up" && !s.held) || (action === "down" && s.held)) apply(cur);
      else if ((action === "x" || action === "y") && s.held) { cur = s.held.from; apply(cur); }
      draw();
    },
    tick(dt) { if (done || badT <= 0) return; badT = Math.max(0, badT - dt); draw(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
