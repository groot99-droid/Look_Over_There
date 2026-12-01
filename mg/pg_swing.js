// Swing: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_swing.js.
// Controls: a (or up, or a tap on the picture) pushes. One push a swing, at the top of the back swing, which is on the left.
import {start, act, tick as step, result, pos, off, WIDE} from "../shared/mg_pg_swing.js";

const SAY = {clean: "A clean push.", early: "Early: half a push.", late: "Late: half a push.", scuff: "Your feet scuff the ground. You lose height."};
const MAX = 1.25;                       // the swing's angle at full height, in radians

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Push (A) at the top of the back swing, on the left. Be over the bar when the swings run out.");

  function push() {
    if (done) return;
    const n = act(s, {t: "push"});
    if (n !== s) { api.say(SAY[n.last]); flash = api.reducedMotion ? 0 : 0.3; }
    s = n;
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.say(r.won ? "Over the bar. You get off before anyone asks." : "Under the bar. The swing carries on without comment."); api.end(r); } }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 280, h = cv.clientHeight || 200;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineCap = "round";
    const pct = v => Math.round(v * 100) + "%", up = s.amp >= s.target;
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("SWINGS " + s.swings, 12, 16);
    g.textAlign = "right"; g.fillStyle = up ? "#7dd07a" : "#a8a898"; g.fillText("HEIGHT " + pct(s.amp) + "   BAR " + pct(s.target), w - 12, 16);
    // the frame: a top bar, two legs, the ground
    const px = w / 2, len = Math.min(h - 96, (w / 2 - 24) / Math.sin(MAX)), py = 40 + Math.max(0, (h - 96 - len) * 0.6), gy = py + len + 26;
    g.strokeStyle = "#3a3a32"; g.lineWidth = 4; g.beginPath(); g.moveTo(px - len * 0.5, gy); g.lineTo(px - 14, py); g.lineTo(px + 14, py); g.lineTo(px + len * 0.5, gy); g.stroke();
    g.fillStyle = "#1c1d22"; g.fillRect(0, gy, w, h - gy); g.strokeStyle = "#2a2a26"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, gy + 0.5); g.lineTo(w, gy + 0.5); g.stroke();
    const at = (a, r = len) => [px + Math.sin(a) * r, py + Math.cos(a) * r];
    // the arc the seat travels, the bar's height on both sides, and how high it goes now
    g.strokeStyle = "#24252b"; g.lineWidth = 2; g.beginPath(); g.arc(px, py, len, Math.PI / 2 - MAX, Math.PI / 2 + MAX); g.stroke();
    g.strokeStyle = up ? "#3f8f4a" : "#5a5a4e"; g.lineWidth = 3; g.beginPath(); g.arc(px, py, len, Math.PI / 2 - s.amp * MAX, Math.PI / 2 + s.amp * MAX); g.stroke();
    for (const d of [-1, 1]) {
      const [x1, y1] = at(d * s.target * MAX, len - 12), [x2, y2] = at(d * s.target * MAX, len + 12);
      g.strokeStyle = up ? "#7dd07a" : "#e0a040"; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.fillStyle = up ? "#7dd07a" : "#e0a040"; g.textAlign = "center"; g.fillText("BAR", x2 + d * 4, y2 + 12);
    }
    // the seat and its chains; amber while a push would count, as the lock's pin turns amber when it binds
    const a = pos(s) * MAX, [sx, sy] = at(a), near = !s.pushed && !s.over && Math.abs(off(s)) <= s.tol * WIDE;
    g.strokeStyle = "#77786f"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px - 5, py); g.lineTo(sx - 5 * Math.cos(a), sy + 5 * Math.sin(a)); g.moveTo(px + 5, py); g.lineTo(sx + 5 * Math.cos(a), sy - 5 * Math.sin(a)); g.stroke();
    g.save(); g.translate(sx, sy); g.rotate(-a);
    g.fillStyle = near ? "#e0a040" : s.over ? (up ? "#7dd07a" : "#77786f") : "#c8c8b4"; g.fillRect(-13, -3, 26, 6);
    g.fillRect(-4, -25, 8, 22); g.beginPath(); g.arc(0, -31, 6, 0, Math.PI * 2); g.fill();          // the rider: a body and a head, nothing more
    g.restore();
    // the bottom line: where to push, and what the last push did
    g.textAlign = "left"; g.fillStyle = near ? "#e0a040" : "#a8a898"; g.fillText(s.pushed ? "PUSHED" : near ? "PUSH: NOW" : "PUSH AT THE TOP, LEFT", 12, h - 16);
    g.textAlign = "right"; g.fillStyle = s.last === "clean" ? "#7dd07a" : s.last === "scuff" ? "#e0705a" : "#e0a040"; g.fillText(s.last ? s.last.toUpperCase() : "", w - 12, h - 16);
    if (flash > 0 && s.last === "scuff") { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, w, h); }
  }

  const onPointer = e => { e.preventDefault(); push(); };
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) { if (!done && down && (action === "a" || action === "up")) push(); },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); s = step(s, dt); draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
