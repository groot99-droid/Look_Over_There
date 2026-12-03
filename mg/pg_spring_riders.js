// Spring riders: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_spring_riders.js.
// Controls: left / right / up / down lean that way (up is forward, down is back). A tap leans towards the side of the picture that was tapped.
import {start, act, tick as step, result, config, buck, wanted, shown, HOLDS, DIRS} from "../shared/mg_pg_spring_riders.js";

const VEC = {left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]};
const PAINT = ["#b8726a", "#d8c070", "#6f9fb8"];          // the three riders, in the faded paint of a playground: the middle one is yours

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0;
  const dirs = DIRS.slice(0, config(s.level).dirs);                  // the leans this level uses: the others do nothing
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(dirs.length > 2 ? "Lean the way the arrow points before the bounce lands. Up is forward." + (s.bucks.some(b => b.against) ? " AGAINST: lean the other way." : "") : "Lean left or right, the way the arrow points, before the bounce lands.");

  function lean(d) {
    if (done || !dirs.includes(d)) return;
    s = act(s, {t: "lean", d});
  }
  function over() {
    const r = result(s); if (!r || done) return;
    done = true; flash = 0; draw();
    api.say(s.over === "first" ? "First to " + s.goal + ". The other two keep going." : s.over === "thrown" ? "Thrown. It is not far to the ground." : "Beaten by a spring with a horse's head.");
    api.end(r);
  }

  function arrow(x, y, d, size, against) {                             // an arrow; an AGAINST one is hollow with a bar across it
    const [dx, dy] = VEC[d], px = -dy, py = dx;
    g.beginPath(); g.moveTo(x + dx * size, y + dy * size); g.lineTo(x + px * size * 0.8 - dx * size * 0.1, y + py * size * 0.8 - dy * size * 0.1); g.lineTo(x + px * size * 0.32 - dx * size * 0.1, y + py * size * 0.32 - dy * size * 0.1);
    g.lineTo(x + px * size * 0.32 - dx * size, y + py * size * 0.32 - dy * size); g.lineTo(x - px * size * 0.32 - dx * size, y - py * size * 0.32 - dy * size); g.lineTo(x - px * size * 0.32 - dx * size * 0.1, y - py * size * 0.32 - dy * size * 0.1);
    g.lineTo(x - px * size * 0.8 - dx * size * 0.1, y - py * size * 0.8 - dy * size * 0.1); g.closePath();
    if (against) { g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(x - size * 0.8, y + size * 0.8); g.lineTo(x + size * 0.8, y - size * 0.8); g.stroke(); } else g.fill();
  }
  function rider(x, ground, size, colour, phase, tilt, live) {         // a spring, a body, a head with an ear: it squashes at the bottom of the bounce
    const squash = live && !api.reducedMotion ? Math.sin(phase * Math.PI) : 0.5, sh = size * (0.35 + 0.4 * squash), top = ground - sh;
    g.strokeStyle = "#77786f"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, ground);
    for (let k = 1; k <= 6; k++) g.lineTo(x + (k % 2 ? 1 : -1) * size * 0.16 + tilt * size * 0.25 * k / 6, ground - sh * k / 6);
    g.stroke();
    g.save(); g.translate(x + tilt * size * 0.25, top); g.rotate(tilt * 0.35);
    g.fillStyle = colour; g.fillRect(-size * 0.5, -size * 0.32, size, size * 0.32);
    g.fillRect(size * 0.28, -size * 0.74, size * 0.24, size * 0.46); g.fillRect(size * 0.3, -size * 0.86, size * 0.08, size * 0.14);
    g.fillStyle = "#0b0c0f"; g.fillRect(size * 0.42, -size * 0.64, size * 0.05, size * 0.05);
    g.restore();
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 280, h = cv.clientHeight || 200;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineCap = "round"; g.lineJoin = "round";
    // the top line: the holds you have left, and the pace
    g.fillStyle = s.holds === 1 ? "#e0705a" : "#a8a898"; g.textAlign = "left"; g.fillText("HOLDS " + "●".repeat(s.holds) + "○".repeat(HOLDS - s.holds), 12, 16);
    const bars = Math.round(s.pace * 8); g.fillStyle = "#a8a898"; g.textAlign = "right"; g.fillText("PACE " + "▮".repeat(bars) + "▯".repeat(8 - bars), w - 12, 16);
    // the ground and the three riders: yours in the middle, a rival each side, every one with its count over it
    const ground = h - 58, size = Math.min(76, w * 0.13, (ground - 64) * 0.4), cx = w / 2, side = Math.min(w * 0.36, 220);
    g.fillStyle = "#1c1d22"; g.fillRect(0, ground, w, 4);
    const b = buck(s), see = shown(s) && !s.over, lead = Math.max(...s.rivals.map(r => r.count));
    s.rivals.forEach((r, k) => {
      const x = cx + (k ? side : -side), ahead = r.count > s.count;
      rider(x, ground, size * 0.72, PAINT[k * 2], (s.t * r.rate) % 1, 0, !s.over);
      g.textAlign = "center"; g.fillStyle = ahead ? "#e0705a" : "#a8a898"; g.fillText(r.count + " / " + s.goal, x, ground - size * 1.75);
      g.fillStyle = "#1c1d22"; g.fillRect(x - 30, ground + 14, 60, 6); g.fillStyle = ahead ? "#e0705a" : "#77786f"; g.fillRect(x - 30, ground + 14, 60 * r.count / s.goal, 6);
    });
    const tilt = s.lean && !api.reducedMotion ? VEC[s.lean][0] || -VEC[s.lean][1] * 0.5 : 0;
    rider(cx, ground, size, PAINT[1], s.phase, tilt, !s.over);
    g.textAlign = "center"; g.font = "700 15px system-ui, sans-serif"; g.fillStyle = s.count >= lead ? "#7dd07a" : "#e0a040"; g.fillText("YOU  " + s.count + " / " + s.goal, cx, 40); g.font = "600 12px system-ui, sans-serif";
    g.fillStyle = "#1c1d22"; g.fillRect(cx - 44, ground + 14, 88, 6); g.fillStyle = s.count >= lead ? "#7dd07a" : "#e0a040"; g.fillRect(cx - 44, ground + 14, 88 * s.count / s.goal, 6);
    // the buck: an arrow over your rider, amber to lean with it, red and hollow with AGAINST to lean the other way; the bar under it is the bounce running out
    const as = Math.min(30, size * 0.62), ay = Math.max(84, ground - size * 1.65 - as - 8);
    if (see) {
      g.fillStyle = g.strokeStyle = s.lean ? "#5a5a4e" : b.against ? "#e0705a" : "#e0a040"; arrow(cx, ay, b.dir, as, b.against);
      if (b.against) { g.fillStyle = s.lean ? "#5a5a4e" : "#e0705a"; g.textAlign = "center"; g.fillText("AGAINST", cx, ay - as - 12); }
    } else if (!s.over) { g.fillStyle = "#5a5a4e"; g.textAlign = "center"; g.fillText("· · ·", cx, ay); }
    if (!s.over) {
      const tw = Math.min(160, w * 0.4); g.fillStyle = "#1c1d22"; g.fillRect(cx - tw / 2, ground + 26, tw, 5);
      g.fillStyle = s.lean ? "#5a5a4e" : "#c8c8b4"; g.fillRect(cx - tw / 2, ground + 26, tw * (1 - s.phase), 5);
    }
    // the bottom line: what you leaned, and how the last bounce went
    g.textAlign = "left"; g.fillStyle = "#a8a898"; g.fillText(s.lean ? "LEANING " + (s.lean === "up" ? "FORWARD" : s.lean === "down" ? "BACK" : s.lean.toUpperCase()) : dirs.length > 2 ? "LEAN: ARROWS (UP IS FORWARD)" : "LEAN: LEFT OR RIGHT", 12, h - 10);
    g.textAlign = "right"; g.fillStyle = s.last === "rode" ? "#7dd07a" : "#e0705a"; g.fillText(s.last === "rode" ? "RODE IT" : s.last === "wrong" ? "WRONG WAY" : s.last === "late" ? "TOO LATE" : "", w - 12, h - 10);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, w, h); }
  }

  function onPointer(e) {                                              // a tap leans towards the side of the picture it is on
    e.preventDefault();
    const r = cv.getBoundingClientRect(), dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    lean(dirs.length > 2 && Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? "up" : "down") : dx < 0 ? "left" : "right");
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) { if (down && !done && DIRS.includes(action)) lean(action); },
    tick(dt) {
      if (done) return;
      const i = s.i, holds = s.holds; flash = Math.max(0, flash - dt); s = step(s, dt);
      if (s.i !== i && s.holds < holds) { flash = api.reducedMotion ? 0 : 0.3; if (s.holds > 0) api.say((s.last === "late" ? "Too late. " : "Wrong way. ") + (s.holds === 1 ? "One hold left." : s.holds + " holds left.")); }
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
