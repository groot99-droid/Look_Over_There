// Timed lap: the view (docs/MINIGAMES.md; the shape is mg/lockpick.js). The rules are shared/mg_lap.js; nothing is decided here.
// Controls: hold up or a to accelerate, hold down or x to brake, neither coasts. Touch: hold the top half of the road to accelerate, the bottom half to brake.
import {start, act, tick as step, result, where, bot, PENALTY} from "../shared/mg_lap.js";

const kmh = v => Math.round(v * 3.6);

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, touch = 0;
  const held = {acc: false, brk: false};
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(`Hold up to accelerate, down to brake. Be down to a bend's speed before it. Beat ${s.target.toFixed(1)} s.`);

  const pedal = () => { const d = held.brk || touch < 0 ? -1 : held.acc || touch > 0 ? 1 : 0; if (!done) s = act(s, {t: "pedal", d}); };
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 280, h = cv.clientHeight || 200;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const carY = h - 62, top = 26, ppm = (carY - top) / 230, rw = Math.min(120, w * 0.3), cx = w / 2, W = where(s);
    const Y = p => carY - (p - s.pos) * ppm;
    // the road ahead: straights dark, bends amber-edged with their speed; the three boards before each bend at 150, 100 and 50 m
    let a = 0;
    s.track.forEach((seg, i) => {
      const y0 = Y(a), y1 = Y(a + seg.len); a += seg.len;
      if (y0 < top || y1 > h) return;
      const t = Math.max(top, y1), b = Math.min(h - 30, y0);
      g.fillStyle = seg.limit ? "#26221a" : "#1c1d22"; g.fillRect(cx - rw / 2, t, rw, b - t);
      if (seg.limit) {
        g.fillStyle = "#e0a040"; g.fillRect(cx - rw / 2 - 4, t, 4, b - t); g.fillRect(cx + rw / 2, t, 4, b - t);
        if (y0 <= h - 30 && y0 >= top) g.fillRect(cx - rw / 2, y0 - 2, rw, 2);          // the bend's mouth
        const ly = Math.min(b - 12, Math.max(t + 12, (t + b) / 2)); g.textAlign = "center"; g.fillStyle = "#ffd58a"; g.fillText(kmh(seg.limit) + "", cx, ly);
        for (const [m, n] of [[150, 3], [100, 2], [50, 1]]) { const by = y0 + m * ppm; if (by > top + 4 && by < h - 34) { g.fillStyle = "#c8c8b4"; for (let k = 0; k < n; k++) g.fillRect(cx + rw / 2 + 10 + k * 6, by - 6, 3, 12); } }
      } else if (i === s.track.length - 1 && y1 >= top) { g.fillStyle = "#f0f0e0"; for (let k = 0; k < 8; k++) if (k % 2 === 0) g.fillRect(cx - rw / 2 + k * rw / 8, y1, rw / 8, 5); }
    });
    // the centre line moves with the road (not with reduced motion: the bends and the numbers say it all)
    if (!api.reducedMotion) { g.fillStyle = "#3a3a32"; for (let m = Math.ceil((s.pos - 20) / 20) * 20; m < s.pos + 235; m += 20) { const y = Y(m); if (y > top + 8 && y < h - 30 && m < s.total) g.fillRect(cx - 1, y - 8, 2, 8); } }
    // the car
    g.fillStyle = s.last === "wide" && flash > 0 ? "#e0705a" : "#c8c8b4"; g.fillRect(cx - 7, carY - 12, 14, 24);
    g.fillStyle = s.pedal < 0 ? "#e0705a" : "#3a3a32"; g.fillRect(cx - 7, carY + 10, 14, 3);
    // the top line and the lap bar
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText(`TIME ${s.t.toFixed(1)} / ${s.target.toFixed(1)} s`, 12, 13);
    g.textAlign = "right"; g.fillText(s.offs ? `WIDE ×${s.offs} (+${s.offs * PENALTY} s)` : "PAR " + s.par.toFixed(1), w - 12, 13);
    const bx = 12, bw = w - 24, by = h - 20; let p = 0;
    for (const seg of s.track) { g.fillStyle = seg.limit ? "#6b5220" : "#2a2b31"; g.fillRect(bx + p / s.total * bw, by, Math.max(1, seg.len / s.total * bw - 1), 6); p += seg.len; }
    g.fillStyle = "#f0f0e0"; g.fillRect(bx + s.pos / s.total * bw - 1.5, by - 3, 3, 12);
    // the speed, and what is coming
    const nx = W.seg.limit ? null : W.next, fast = nx && s.v > nx.limit;
    g.textAlign = "left"; g.font = "700 22px ui-monospace, Menlo, monospace"; g.fillStyle = W.seg.limit ? "#e0a040" : fast ? "#f0f0e0" : "#7dd07a"; g.fillText(kmh(s.v) + "", 12, carY - 24);
    g.font = "600 12px system-ui, sans-serif"; g.fillStyle = "#a8a898"; g.fillText("km/h", 12, carY - 6);
    g.fillText(s.pedal > 0 ? "ACCELERATE" : s.pedal < 0 ? "BRAKE" : "COAST", 12, carY + 12);
    g.textAlign = "right";
    if (W.seg.limit) { g.fillStyle = "#e0a040"; g.fillText("IN THE BEND", w - 12, carY - 24); g.fillStyle = "#a8a898"; g.fillText(`holds ${kmh(W.seg.limit)}`, w - 12, carY - 6); }
    else if (nx) {
      g.fillStyle = "#ffd58a"; g.fillText(`BEND ${kmh(nx.limit)}`, w - 12, carY - 24); g.fillStyle = "#a8a898"; g.fillText(`in ${Math.round(nx.dist)} m`, w - 12, carY - 6);
      if (s.level === 1 && fast && bot(s) < 0) { g.fillStyle = "#e0705a"; g.fillText("BRAKE NOW", w - 12, carY + 12); }
    } else { g.fillStyle = "#7dd07a"; g.fillText("FLAT OUT", w - 12, carY - 24); g.fillStyle = "#a8a898"; g.fillText(`line in ${Math.round(s.total - s.pos)} m`, w - 12, carY - 6); }
    if (s.last === "wide" && flash > 0) { g.textAlign = "center"; g.fillStyle = "#e0705a"; g.fillText(`WIDE: +${PENALTY} s`, cx, carY - 30); }
  }

  const side = e => { const r = cv.getBoundingClientRect(); return e.clientY - r.top < r.height / 2 ? 1 : -1; };
  const onDown = e => { try { cv.setPointerCapture(e.pointerId); } catch (x) {} touch = side(e); pedal(); };
  const onMove = e => { if (touch) { touch = side(e); pedal(); } };
  const onUp = () => { touch = 0; pedal(); };
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);
  draw();

  return {
    input(action, down) {
      if (done) return;
      if (action === "up" || action === "a") held.acc = down; else if (action === "down" || action === "x") held.brk = down; else return;
      pedal();
    },
    tick(dt) {
      if (done) return;
      const offs = s.offs; s = step(s, dt); flash = Math.max(0, flash - dt);
      if (s.offs > offs) { flash = 1.2; api.say(`You run wide: ${PENALTY} seconds gone.`); }
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onUp); cv.remove(); },
    state: () => s,
  };
}
