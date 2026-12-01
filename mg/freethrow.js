// Free throws: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_freethrow.js; nothing is decided here.
// Controls: up / down change the arc, a starts the power meter and a again throws. Touch: the two arrows by the player change the arc, a tap anywhere else is a.
import {start, act, tick as step, result, need, power, judge, apex, FLIGHT} from "../shared/mg_freethrow.js";

const SAY = {in: "In.", short: "Short.", long: "Long. Off the back.", ceiling: "It meets the ceiling."};
const G = 9.8, HAND = 2, RIM = 3.05;

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Up / down: the arc, under the ceiling. Confirm starts the power; confirm again throws.");

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s && n.phase === "flight") api.say(`${SAY[n.last]} ${n.made} of ${n.n + 1}.`);
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  const dims = () => ({w: cv.clientWidth || 280, h: cv.clientHeight || 200});
  const arrows = () => { const {h} = dims(); return {x: 8, w: 34, up: h * 0.36, dn: h * 0.36 + 38, bh: 32}; };
  // the part of the meter that drops the ball in from this angle (the ceiling can cut the top of it off)
  function window_() {
    const shot = s.shots[s.n]; let lo = -1, hi = -1;
    for (let i = 0; i <= 200; i++) if (judge(shot, s.base, s.angle, i / 200) === "in") { if (lo < 0) lo = i / 200; hi = i / 200; }
    return {lo, hi};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), {w, h} = dims();
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const shot = s.shots[s.n], top = 30, floor = h - 56, sx = (w - 64) / (shot.dist + 1.2), sy = (floor - top) / 6.2;
    const X = x => 50 + (x + 0.3) * sx, Y = y => floor - y * sy;
    // the top line
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("SHOTS " + s.shots.map(x => x.out === "in" ? "●" : x.out ? "×" : "○").join(""), 12, 14);
    g.textAlign = "right"; g.fillText(`${s.made} IN · NEED ${s.goal}`, w - 12, 14);
    // the room: the ceiling, the floor, the hoop
    g.fillStyle = "#1c1d22"; g.fillRect(0, top - 6, w, Y(shot.ceiling) - top + 6); g.fillRect(0, floor, w, 4);
    g.strokeStyle = "#3a3a32"; g.lineWidth = 1; g.beginPath(); for (let x = 20; x < w; x += 44) { g.moveTo(x + 0.5, top - 6); g.lineTo(x + 0.5, Y(shot.ceiling)); } g.stroke();
    const hx = X(shot.dist), hy = Y(RIM);
    g.fillStyle = "#77786f"; g.fillRect(hx + 13, hy - 26, 3, floor - hy + 26); g.fillRect(hx + 10, hy - 26, 3, 30);
    g.fillStyle = "#e0a040"; g.fillRect(hx - 9, hy - 1.5, 19, 3);
    // the player and the arc this angle wants
    g.fillStyle = "#c8c8b4"; g.fillRect(X(0) - 9, Y(1.8), 6, Y(0) - Y(1.8)); g.beginPath(); g.arc(X(0) - 6, Y(1.8) - 6, 5, 0, 7); g.fill();
    const path = (p, upTo) => {                                        // the ball's path at a meter reading, up to a fraction of the flight; returns where it is
      const v = power(p), a = s.angle * Math.PI / 180, vx = v * Math.cos(a), vy = v * Math.sin(a), T = (shot.dist + 0.05) / vx; let px = 0, py = HAND;
      g.beginPath();
      for (let i = 0; i <= 40; i++) { const t = T * 1.25 * upTo * i / 40, y = HAND + vy * t - G * t * t / 2, x = vx * t; if (y < 0 || y > shot.ceiling) break; px = x; py = y; i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); if (x >= shot.dist && Math.abs(p - need(s.angle, shot.dist)) < 1e-9) break; }
      return [px, py];
    };
    const want = need(s.angle, shot.dist), clears = judge(shot, s.base, s.angle, want) === "in";
    if (s.phase !== "flight") { g.setLineDash([3, 5]); g.strokeStyle = clears ? "#8a8a7c" : "#e0705a"; g.lineWidth = 1.5; path(want, 1); g.stroke(); g.setLineDash([]); }
    else {
      const made = s.last === "in", p = made ? want : s.shotP, f = api.reducedMotion || s.over ? 1 : Math.min(1, s.ft / (FLIGHT * 0.8));
      g.strokeStyle = made ? "#3f8f4a" : "#6a4a40"; g.lineWidth = 1.5; const [bx, by] = path(p, made ? f * 0.8 : f); g.stroke();
      g.fillStyle = made ? "#7dd07a" : "#e0a040"; g.beginPath(); g.arc(X(bx), Y(by), 5, 0, 7); g.fill();
      g.textAlign = "center"; g.fillStyle = made ? "#7dd07a" : "#e0705a"; g.fillText(SAY[s.last].toUpperCase(), w / 2, top + 10);
    }
    // the arc's angle and its two arrows
    const A = arrows();
    for (const [y, up] of [[A.up, true], [A.dn, false]]) {
      g.fillStyle = "#202127"; g.fillRect(A.x, y, A.w, A.bh); g.strokeStyle = s.phase === "aim" ? "#e0a040" : "#3a3a32"; g.strokeRect(A.x + 0.5, y + 0.5, A.w - 1, A.bh - 1);
      g.fillStyle = "#e6e6d6"; g.beginPath(); const cx = A.x + A.w / 2, cy = y + A.bh / 2, d = up ? -1 : 1; g.moveTo(cx - 7, cy - 4 * d); g.lineTo(cx + 7, cy - 4 * d); g.lineTo(cx, cy + 6 * d); g.fill();
    }
    g.fillStyle = clears ? "#f0f0e0" : "#e0705a"; g.textAlign = "left"; g.fillText(`${s.angle}°${clears ? "" : "  TOO STEEP"}`, A.x, A.up - 12);
    // the power meter: the window for this angle and the needle
    const mx = 18, mw = w - 36, my = h - 40, win = window_(), inWin = s.meter >= win.lo && s.meter <= win.hi;
    g.fillStyle = "#1c1d22"; g.fillRect(mx, my, mw, 14);
    if (win.lo >= 0) { g.fillStyle = s.phase === "power" && inWin ? "#3f8f4a" : "#2c5a33"; g.fillRect(mx + win.lo * mw, my, Math.max(3, (win.hi - win.lo) * mw), 14); }
    const needle = s.phase === "flight" ? s.shotP : s.meter;
    g.fillStyle = s.phase === "aim" ? "#77786f" : "#f0f0e0"; g.fillRect(mx + needle * mw - 2, my - 4, 4, 22);
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("POWER" + (s.phase === "aim" ? ": CONFIRM TO START" : s.phase === "power" ? ": CONFIRM TO THROW" : ""), mx, my + 26);
    g.textAlign = "right"; g.fillText(apex(s.angle, want) < shot.ceiling ? "" : "LOWER THE ARC", w - 18, my + 26);
  }

  function onPointer(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, A = arrows();
    if (x >= A.x - 6 && x <= A.x + A.w + 10 && y >= A.up - 4 && y <= A.dn + A.bh + 4) apply({t: "angle", d: y < A.dn - 3 ? 1 : -1});
    else apply({t: "go"});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "up" || action === "right") apply({t: "angle", d: 1});
      else if (action === "down" || action === "left") apply({t: "angle", d: -1});
      else if (action === "a") apply({t: "go"});
    },
    tick(dt) { if (done) return; s = step(s, dt); draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
