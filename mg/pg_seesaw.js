// Seesaw: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_seesaw.js.
// Controls: hold left to slide out towards your end, hold right to slide in towards the pivot. Touch: hold the left or the right half of the picture.
import {start, act, tick as step, result, level, BUMPS} from "../shared/mg_pg_seesaw.js";

const TILT = 0.3;                       // the plank's angle with an end on the ground, in radians

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, moved = 0, bumps = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Hold left to slide out, right to slide in. Keep the plank level while the groundskeeper shifts about.");

  function apply(input) { if (!done) s = act(s, input); }
  function over() {
    const r = result(s); if (!r || done) return;
    done = true; draw();
    api.say(s.over === "level" ? "Level long enough. The groundskeeper nods, once." : s.over === "bumps" ? "Three bumps. The groundskeeper gets off without a word." : "Time. The groundskeeper has other equipment to sit on.");
    api.end(r);
  }

  function figure(x, colour, hat) {      // someone sitting on the plank at x: legs, a body, a head; the groundskeeper has a cap
    g.fillStyle = colour; g.fillRect(x - 9, -9, 18, 6); g.fillRect(x - 6, -34, 12, 26); g.beginPath(); g.arc(x, -42, 7, 0, Math.PI * 2); g.fill();
    if (hat) { g.fillStyle = "#3a3a32"; g.fillRect(x - 8, -50, 16, 5); g.fillRect(x - 13, -46, 10, 2.5); }
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 280, h = cv.clientHeight || 200;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const ok = level(s) && !s.over || s.over === "level";
    // the top line: bumps, the time left; under it the count of level seconds
    g.fillStyle = s.bumps ? "#e0a040" : "#a8a898"; g.textAlign = "left"; g.fillText("BUMPS " + "●".repeat(s.bumps) + "○".repeat(BUMPS - s.bumps), 12, 16);
    g.textAlign = "right"; g.fillStyle = s.time - s.t < 8 ? "#e0705a" : "#a8a898"; g.fillText(Math.ceil(s.time - s.t) + " s", w - 12, 16);
    g.fillStyle = "#1c1d22"; g.fillRect(12, 30, w - 24, 10); g.fillStyle = ok ? "#7dd07a" : "#3f8f4a"; g.fillRect(12, 30, (w - 24) * Math.min(1, s.held / s.need), 10);
    g.fillStyle = "#a8a898"; g.textAlign = "center"; g.fillText("LEVEL " + s.held.toFixed(1) + " / " + s.need + " s", w / 2, 52);
    // the ground, the pivot, the plank with the two of you on it
    const half = Math.min(w / 2 - 22, 250), py = Math.min(h - 78, 64 + (h - 64) * 0.52), gy = py + Math.sin(TILT) * half + 5;
    g.fillStyle = "#1c1d22"; g.fillRect(0, gy, w, h - gy); g.fillStyle = "#2a2a26"; g.fillRect(0, gy, w, 1);
    g.fillStyle = "#3a3a32"; g.beginPath(); g.moveTo(w / 2, py); g.lineTo(w / 2 - 16, gy); g.lineTo(w / 2 + 16, gy); g.fill();
    g.save(); g.translate(w / 2, py); g.rotate(s.th * TILT);
    g.fillStyle = ok ? "#7dd07a" : "#77786f"; g.fillRect(-half, -3, half * 2, 6);
    g.fillStyle = "#3a3a32"; g.fillRect(-half, -12, 3, 9); g.fillRect(half - 3, -12, 3, 9);                   // the handles
    const seat = v => (0.24 + 0.68 * v) * half;
    figure(-seat(s.p), "#e0a040", false); figure(seat(s.w), moved > 0 ? "#c8c8b4" : "#8a8a7c", true);
    g.restore();
    g.fillStyle = "#e0a040"; g.textAlign = "left"; g.fillText("YOU", 12, gy + 14); g.fillStyle = "#8a8a7c"; g.textAlign = "right"; g.fillText("GROUNDSKEEPER", w - 12, gy + 14);
    // the spirit level: the band is level, the bubble is the plank
    const bw = Math.min(220, w - 60), bx = (w - bw) / 2, by = h - 22;
    g.fillStyle = "#1c1d22"; g.fillRect(bx, by, bw, 12); g.fillStyle = ok ? "#3f8f4a" : "#2c5a33"; g.fillRect(bx + bw / 2 - s.zone * bw / 2, by, s.zone * bw, 12);
    g.fillStyle = "#f0f0e0"; g.fillRect(bx + bw / 2 + s.th * (bw / 2 - 3) - 3, by - 3, 6, 18);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, w, h); }
  }

  // touch: hold the left half to slide out, the right half to slide in
  const onDown = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* a pen that is already gone */ } const r = cv.getBoundingClientRect(); apply({t: "lean", d: e.clientX - r.left < r.width / 2 ? -1 : 1}); };
  const onUp = () => apply({t: "lean", d: 0});
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);
  draw();

  return {
    input(action, down) {
      if (done || (action !== "left" && action !== "right")) return;
      const d = action === "left" ? -1 : 1;
      if (down) apply({t: "lean", d}); else if (s.hold === d) apply({t: "lean", d: 0});
    },
    tick(dt) {
      if (done) return;
      const m = s.m; s = step(s, dt); flash = Math.max(0, flash - dt); moved = Math.max(0, moved - dt);
      if (s.m !== m) { const mv = s.moves[s.m - 1]; moved = 0.5; api.say(mv.kick ? "He hops." : mv.w > s.w ? "He slides out." : "He slides in."); }
      if (s.bumps !== bumps) { bumps = s.bumps; if (!s.over) api.say(s.th < 0 ? "Bump: your end is on the ground." : "Bump: his end is on the ground."); flash = api.reducedMotion ? 0 : 0.3; }
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onUp); cv.remove(); },
    state: () => s,
  };
}
