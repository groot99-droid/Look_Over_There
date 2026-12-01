// Monkey bars: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_monkey_bars.js.
// Controls: a (or up, or right, or a tap on the picture) reaches for the next rung. Reach while the needle is in the green; the bright end of it is a perfect reach.
import {start, act, tick as step, result, need, canReach, PERFECT} from "../shared/mg_pg_monkey_bars.js";

const SAY = {grab: "", perfect: "A clean reach.", early: "Too soon: your hand closes on nothing."};
const GAP = {plain: 1, slick: 1, far: 1.5};          // how far apart the rungs are drawn

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, cam = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  const xs = [0]; for (let i = 1; i < s.rungs.length; i++) xs.push(xs[i - 1] + GAP[s.rungs[i].kind]);          // where each rung is, in rung widths
  api.say("Reach (A) when the swing carries you forward: the needle in the green. Your grip is the clock.");

  function reach() {
    if (done) return;
    const n = act(s, {t: "reach"});
    if (n !== s) { if (SAY[n.last]) api.say(SAY[n.last]); else if (n.rungs[n.at].kind === "slick") api.say("A slick rung. Do not stay."); if (n.last === "early") flash = api.reducedMotion ? 0 : 0.3; }
    s = n; over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; flash = 0; draw(); api.say(r.won ? "Across. Nobody was counting." : "You drop. The sand is soft enough."); api.end(r); } }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 280, h = cv.clientHeight || 200;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineCap = "round";
    const last = s.rungs.length - 1, ok = canReach(s), low = s.grip < 0.3;
    // the top line: the rung you are on, and the grip
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("RUNG " + s.at + " / " + last, 12, 16);
    const bw = Math.min(150, w * 0.34), bx = w - 12 - bw;
    g.textAlign = "right"; g.fillStyle = low ? "#e0705a" : "#a8a898"; g.fillText("GRIP" + (low ? ": GOING" : ""), bx - 8, 16);
    g.fillStyle = "#1c1d22"; g.fillRect(bx, 10, bw, 12); g.fillStyle = low ? "#e0705a" : s.grip < 0.6 ? "#e0a040" : "#7dd07a"; g.fillRect(bx, 10, bw * s.grip, 12);
    g.strokeStyle = "#3a3a32"; g.lineWidth = 1; g.strokeRect(bx + 0.5, 10.5, bw - 1, 11);
    // the bars: a rail, the rungs across it, a post at each end. The picture follows you along.
    const u = Math.max(44, Math.min(64, w / 7)), barY = 46, gy = h - 62, arm = Math.min(34, (gy - barY) * 0.3), body = Math.min(40, (gy - barY) * 0.36);
    const X = i => w * 0.36 + (xs[i] - cam) * u;
    g.fillStyle = "#1c1d22"; g.fillRect(0, gy, w, 4);
    g.strokeStyle = "#3a3a32"; g.lineWidth = 5; g.beginPath(); g.moveTo(X(0) - 10, barY); g.lineTo(X(last) + 10, barY); g.stroke();
    for (const i of [0, last]) { g.beginPath(); g.moveTo(X(i) + (i ? 10 : -10), barY); g.lineTo(X(i) + (i ? 10 : -10), gy); g.stroke(); }
    s.rungs.forEach((r, i) => {
      const x = X(i); if (x < -20 || x > w + 20) return;
      const next = i === s.at + 1 && !s.over;
      g.fillStyle = i <= s.at ? "#5a5a4e" : next ? (ok ? "#e0a040" : "#c8c8b4") : r.kind === "slick" ? "#6f9fb8" : "#8a8a7c";
      g.beginPath(); g.arc(x, barY, next ? 7 : 5, 0, Math.PI * 2); g.fill();
      if (r.kind === "slick") { g.strokeStyle = "#6f9fb8"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, barY + 9); g.lineTo(x, barY + 15); g.stroke(); }          // it drips
      if (i > s.at && r.kind !== "plain") { g.fillStyle = r.kind === "slick" ? "#6f9fb8" : "#a8a898"; g.textAlign = "center"; g.fillText(r.kind === "slick" ? "SLICK" : "FAR", x - (r.kind === "far" ? u * 0.4 : 0), barY - 16); }
      if (i === last) { g.fillStyle = "#7dd07a"; g.textAlign = "center"; g.fillText("END", x, barY - 16); }
    });
    // you: an arm to the rung, a body that swings under it (with less motion asked for, the body hangs straight and the needle below does the telling)
    const hx = X(s.at), a = (s.over === "drop" || api.reducedMotion ? 0 : s.swing) * 0.62, dropped = s.over === "drop";
    const sx = hx + Math.sin(a) * arm, sy = dropped ? gy - body - 8 : barY + Math.cos(a) * arm, fx = sx + Math.sin(a * 1.5) * body, fy = sy + Math.cos(a * 1.5) * body;
    g.strokeStyle = dropped ? "#77786f" : s.stun > 0 ? "#e0705a" : ok ? "#e0a040" : "#c8c8b4"; g.fillStyle = g.strokeStyle; g.lineWidth = 3;
    g.beginPath(); if (!dropped) { g.moveTo(hx, barY); g.lineTo(sx, sy); } g.moveTo(sx, sy); g.lineTo(fx, fy); g.stroke();
    if (ok && !api.reducedMotion) { g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (X(s.at + 1) - sx) * 0.55, sy + (barY - sy) * 0.55); g.stroke(); }          // the other hand goes out
    g.beginPath(); g.arc(sx + Math.sin(a) * 2, sy - 2, 6, 0, Math.PI * 2); g.fill();
    // the swing gauge: back on the left, forward on the right, the reach in green, the perfect end of it bright
    const gx = 18, gw = w - 36, gyy = h - 42, at = v => gx + (v + 1) / 2 * gw, nd = s.over ? 1 : need(s);
    g.fillStyle = "#1c1d22"; g.fillRect(gx, gyy, gw, 14);
    g.fillStyle = ok ? "#3f8f4a" : "#2c5a33"; g.fillRect(at(nd), gyy, at(1) - at(nd), 14);
    g.fillStyle = ok && s.swing >= PERFECT ? "#b6f0a0" : "#7dd07a"; g.fillRect(at(PERFECT), gyy, at(1) - at(PERFECT), 14);
    g.fillStyle = s.stun > 0 ? "#e0705a" : "#f0f0e0"; g.fillRect(at(s.swing) - 2, gyy - 4, 4, 22);
    g.fillStyle = s.stun > 0 ? "#e0705a" : ok ? "#7dd07a" : "#a8a898"; g.textAlign = "left"; g.fillText(s.stun > 0 ? "MISSED" : "SWING" + (ok ? ": REACH NOW" : ""), gx, gyy + 26);
    g.textAlign = "right"; g.fillStyle = "#a8a898"; g.fillText(s.perfect ? "CLEAN " + s.perfect : "", w - 18, gyy + 26);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, w, h); }
  }

  const onPointer = e => { e.preventDefault(); reach(); };
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) { if (down && !done && (action === "a" || action === "up" || action === "right")) reach(); },
    tick(dt) {
      if (done) return;
      flash = Math.max(0, flash - dt); s = step(s, dt);
      cam = api.reducedMotion ? xs[s.at] : cam + (xs[s.at] - cam) * Math.min(1, dt * 9);
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
