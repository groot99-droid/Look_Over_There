// Rally: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_rally.js; nothing is decided here.
// Controls: left / right change lane, a serves and swings. Touch: tap a lane to stand in it, tap your own lane to swing.
import {start, act, tick as step, result, BALLS, LANES} from "../shared/mg_rally.js";

const SAY = {serve: "", clean: "Clean.", hit: "Returned.", whiff: "A swing at nothing.", miss: "It goes past."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, mark = 0;          // mark: seconds left of the ring round the last return (not with reduced motion)
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Left / right: your lane. Confirm serves, then swings as the ball reaches the line.");

  function tell(n) {
    if (n.last === s.last && n.hits === s.hits && n.balls === s.balls) return;
    if (n.last === "miss") api.say(n.balls > 0 ? `It goes past. ${n.balls} ${n.balls === 1 ? "ball" : "balls"} left. Confirm to serve.` : "It goes past.");
    else if (n.last === "clean" || n.last === "hit") { api.say(`${SAY[n.last]} ${n.hits} of ${n.goal}.`); mark = api.reducedMotion ? 0 : 0.25; }
    else if (SAY[n.last]) api.say(SAY[n.last]);
  }
  function apply(input) { if (done) return; const n = act(s, input); tell(n); s = n; draw(); over(); }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, cw = Math.min(w - 24, 420), x0 = (w - cw) / 2, wall = 30, line = h - 46;
    return {w, h, cw, x0, wall, line, lx: i => x0 + cw * (i + 0.5) / LANES};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText(`RALLY ${s.hits} / ${s.goal}`, 12, 14);
    g.textAlign = "right"; g.fillText("BALLS " + "●".repeat(s.balls) + "○".repeat(BALLS - s.balls), w - 12, 14);
    // the court: the wall, three lanes, the line you swing on
    const to = s.lanes[Math.min(s.k, s.lanes.length - 1)], live = s.phase !== "serve" && !s.over;
    g.fillStyle = "#2a2b31"; g.fillRect(L.x0, L.wall - 6, L.cw, 8);
    for (let i = 0; i < LANES; i++) {
      const x = L.x0 + L.cw * i / LANES;
      g.fillStyle = live && i === to ? "#22241f" : "#1c1d22"; g.fillRect(x + 2, L.wall + 4, L.cw / LANES - 4, L.line - L.wall + 10);
    }
    g.fillStyle = "#3a3a32"; g.fillRect(L.x0, L.line - 1, L.cw, 2);
    // where the ball is: out to the wall, in to its lane
    let bx = L.lx(s.lane), by = L.line - 16, near = 1;
    if (live) {
      const f = s.u / s.leg, wx = (L.lx(s.from) + L.lx(to)) / 2;
      if (s.phase === "out") { bx = L.lx(s.from) + (wx - L.lx(s.from)) * f; by = L.line + (L.wall + 8 - L.line) * f; near = 1 - f; }
      else { bx = wx + (L.lx(to) - wx) * f; by = L.wall + 8 + (L.line - L.wall - 8) * f; near = Math.min(1.15, f); }
      // the mark in the lane it is coming to: a ring that closes on the line as the ball arrives
      const left = s.phase === "out" ? s.leg - s.u + s.leg : s.leg - s.u, open = Math.max(0, left) / (s.leg * 2), ready = s.phase === "in" && Math.abs(left) <= s.win;
      g.strokeStyle = ready ? "#7dd07a" : "#e0a040"; g.lineWidth = 2; g.beginPath(); g.arc(L.lx(to), L.line, 9 + open * 26, 0, 7); g.stroke();
      if (ready) { g.fillStyle = "#7dd07a"; g.textAlign = "center"; g.fillText("NOW", L.lx(to), L.line - 44); }
    }
    // you
    const px = L.lx(s.lane); g.fillStyle = s.cool > 0 ? "#6a4a40" : "#c8c8b4"; g.fillRect(px - 20, L.line + 8, 40, 7); g.fillRect(px - 2, L.line + 15, 4, 12);
    if (mark > 0) { g.strokeStyle = `rgba(125,208,122,${mark * 4})`; g.lineWidth = 3; g.beginPath(); g.arc(px, L.line, 22, 0, 7); g.stroke(); }
    g.fillStyle = "#f0f0e0"; g.beginPath(); g.arc(bx, by, 3 + 4 * near, 0, 7); g.fill();
    g.fillStyle = "#a8a898"; g.textAlign = "center";
    g.fillText(s.over ? "" : s.phase === "serve" ? "CONFIRM TO SERVE" : s.cool > 0 ? "TOO SOON" : "", w / 2, L.wall + 22);
    g.font = "600 11px system-ui, sans-serif"; g.fillStyle = "#77786f"; g.fillText("LEFT / RIGHT: LANE   ·   CONFIRM: SWING", w / 2, h - 9);
  }

  function onPointer(e) {
    const r = cv.getBoundingClientRect(), L = layout(), i = Math.floor((e.clientX - r.left - L.x0) / (L.cw / LANES));
    if (i < 0 || i >= LANES) return;
    apply(i === s.lane ? {t: "swing"} : {t: "lane", i});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left") apply({t: "move", d: -1});
      else if (action === "right") apply({t: "move", d: 1});
      else if (action === "a" || action === "up" || action === "x") apply({t: "swing"});
    },
    tick(dt) { if (done) return; mark = Math.max(0, mark - dt); const n = step(s, dt); tell(n); s = n; draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
