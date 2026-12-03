// Slide: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_slide.js.
// Controls: left / right move one line over. A tap on a line of the chute goes straight to it.
// The chute is seen from above and runs down the picture; the green line of each stretch is the fast one. With reduced motion nothing scrolls: the stretch you
// are in and the next three are shown as a list, with a bar for how far through the first you are.
import {start, act, tick as step, result, factor} from "../shared/mg_pg_slide.js";

const AHEAD = 15;                       // how much of the slide is in view below the rider, in the rules' units

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, said = -1;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Left and right pick the line. Take the green one: the inside of each bend. Reach the bottom before the clock.");

  function apply(input) { if (!done) s = act(s, input); }
  function over() {
    const r = result(s);
    if (r && !done) { done = true; draw(); api.say(r.won ? "The bottom, with time in hand. Nobody was timing it." : "Time. You come to rest part of the way down."); api.end(r); }
  }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, cw = Math.min(300, w - 128), x0 = (w - cw) / 2, top = 30, ry = top + (h - top) * 0.2;
    return {w, h, cw, x0, lw: cw / 3, top, ry, ppu: (h - ry) / AHEAD};
  }
  // one stretch of the chute between y1 and y2: its three lines by how fast they are, the bend's arrow, the grit
  function band(L, seg, y1, y2, n) {
    const a = Math.max(L.top, y1), b = Math.min(L.h, y2); if (b <= a) return;
    for (let l = -1; l <= 1; l++) {
      const f = factor(seg, l), x = L.x0 + (l + 1) * L.lw, grit = seg.grit === l;
      g.fillStyle = grit ? "#4a3a26" : f >= 0.99 ? "#2c5a33" : f >= 0.6 ? "#24252b" : "#3a2622"; g.fillRect(x, a, L.lw, b - a);
      if (grit) { g.fillStyle = "#8a6a3a"; for (let k = 0; k < 14; k++) { const gx = x + ((k * 37 + n * 11) % 97) / 97 * (L.lw - 4) + 2, gy = y1 + ((k * 53) % 89) / 89 * (y2 - y1); if (gy > a && gy < b - 2) g.fillRect(gx, gy, 2, 2); } }
    }
    g.fillStyle = "#0b0c0f"; g.fillRect(L.x0, a, L.cw, y1 >= L.top ? 1 : 0);                      // the joint between two stretches
    const my = (y1 + y2) / 2;
    if (seg.dir && my > L.top + 10 && my < L.h - 8) {                                            // the bend's arrow, on its inside line
      const ax = L.x0 + (seg.dir + 1) * L.lw + L.lw / 2, r = Math.min(11, (y2 - y1) / 3);
      g.fillStyle = "#7dd07a"; g.beginPath(); g.moveTo(ax + seg.dir * r, my); g.lineTo(ax - seg.dir * r, my - r); g.lineTo(ax - seg.dir * r, my + r); g.fill();
    }
    if (seg.grit !== null && my > L.top + 10 && my < L.h - 8) { g.fillStyle = "#c8a060"; g.textAlign = "center"; g.fillText("GRIT", L.x0 + (seg.grit + 1) * L.lw + L.lw / 2, my); }
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    let ry = L.ry;
    if (api.reducedMotion) {                                                                     // a list: this stretch and the next three, nothing scrolling
      const rh = (h - L.top - 8) / 4;
      for (let k = 0; k < 4 && s.i + k < s.segs.length; k++) band(L, s.segs[s.i + k], L.top + k * rh + 2, L.top + (k + 1) * rh, s.i + k);
      const seg = s.segs[s.i], part = Math.min(1, (s.d - seg.at) / seg.len);
      g.fillStyle = "#e0a040"; g.fillRect(L.x0 - 10, L.top + 2, 4, (rh - 2) * part);            // how far through this stretch
      g.strokeStyle = "#e0a040"; g.lineWidth = 2; g.strokeRect(L.x0 - 1, L.top + 1, L.cw + 2, rh);
      ry = L.top + rh / 2;
    } else {
      for (let i = Math.max(0, s.i - 1); i < s.segs.length; i++) {
        const seg = s.segs[i], y1 = L.ry + (seg.at - s.d) * L.ppu, y2 = y1 + seg.len * L.ppu; if (y1 > h) break;
        band(L, seg, y1, y2, i);
      }
      const fy = L.ry + (s.total - s.d) * L.ppu;                                                 // the bottom: a chequered line
      if (fy < h) { for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? "#0b0c0f" : "#f0f0e0"; g.fillRect(L.x0 + k * L.cw / 12, fy, L.cw / 12, 6); } g.fillStyle = "#0b0c0f"; g.fillRect(L.x0, fy + 6, L.cw, h - fy); }
    }
    // the rails, the lines between the lanes, the rider
    g.fillStyle = "#77786f"; g.fillRect(L.x0 - 4, L.top, 4, h - L.top); g.fillRect(L.x0 + L.cw, L.top, 4, h - L.top);
    g.fillStyle = "rgba(11,12,15,0.6)"; for (const k of [1, 2]) g.fillRect(L.x0 + k * L.lw - 0.5, L.top, 1, h - L.top);
    const rx = L.x0 + (s.lane + 1) * L.lw + L.lw / 2, f = factor(s.segs[s.i], s.lane);
    g.fillStyle = s.over === "time" ? "#77786f" : "#e0a040"; g.beginPath(); g.arc(rx, ry, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#f0f0e0"; g.beginPath(); g.arc(rx, ry - 4, 4, 0, Math.PI * 2); g.fill();
    // the top line, the speed on the right, the way on the left
    g.fillStyle = "#0b0c0f"; g.fillRect(0, 0, w, L.top - 4);
    const bend = Math.min(s.bends, Math.ceil(s.i / 2));
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("BEND " + bend + "/" + s.bends, 12, 16);
    g.textAlign = "right"; g.fillStyle = s.time - s.t < 5 ? "#e0705a" : "#a8a898"; g.fillText(Math.max(0, s.time - s.t).toFixed(1) + " s", w - 12, 16);
    const bx = L.x0 + L.cw + 22, bh = h - L.top - 40, by = L.top + 8;
    g.fillStyle = "#1c1d22"; g.fillRect(bx, by, 12, bh);
    g.fillStyle = f >= 0.99 ? "#7dd07a" : f >= 0.6 ? "#e0a040" : "#e0705a"; g.fillRect(bx, by + bh * (1 - s.v / s.vmax), 12, bh * s.v / s.vmax);
    g.fillStyle = "#a8a898"; g.textAlign = "center"; g.fillText("SPEED", bx + 6, by + bh + 14);
    const px = L.x0 - 28;
    g.fillStyle = "#1c1d22"; g.fillRect(px, by, 6, bh); g.fillStyle = "#c8c8b4"; g.fillRect(px - 3, by + bh * s.d / s.total - 2, 12, 4);
    g.fillStyle = "#a8a898"; g.fillText("WAY", px + 3, by + bh + 14);
  }

  function onPointer(e) {                                              // a tap on a line goes to it; left or right of the chute is the nearest wall
    e.preventDefault();
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left;
    apply({t: "lane", l: Math.max(-1, Math.min(1, Math.floor((x - L.x0) / L.lw) - 1))});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "left") apply({t: "lean", d: -1}); else if (action === "right") apply({t: "lean", d: 1});
    },
    tick(dt) {
      if (done) return;
      s = step(s, dt);
      const seg = s.segs[s.i]; if (s.i !== said && !s.over) { said = s.i; if (seg.dir) api.say(seg.dir < 0 ? "A bend to the left." : "A bend to the right."); else if (seg.grit !== null) api.say("Grit on the " + ["left", "middle", "right"][seg.grit + 1] + "."); }
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
