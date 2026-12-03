// Merry-go-round: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_merry_go_round.js.
// Controls. Spinning it: a pushes (as a bar passes the mark at the bottom), x or y gets on once it is fast enough. Holding on: up, down, left, right grab the
// handhold that comes up. Touch: tap the wheel to push, tap GET ON, then tap the side of the wheel the handhold is on.
// With reduced motion the wheel is drawn still; the strip under it (the bar coming to the mark) and the handholds say everything.
import {start, act, tick as step, result, bar, canHold, BARS, GRIPS, DIRS} from "../shared/mg_pg_merry_go_round.js";

const VEC = {up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0]};
const SAY = {fumble: "Fumbled between the bars. It slows.", on: "You are on. Grab each handhold as it comes up.", held: "Held.", wrong: "Wrong handhold. You slip.", missed: "Too late. You slip."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, ready = false, upAt = -1;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Push (A) as a bar passes the mark. When it is fast enough, get on (X) and grab each handhold with the arrows.");

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s && SAY[n.last] && n.last !== s.last || n !== s && (n.last === "fumble" || n.last === "held" || n.last === "wrong")) { api.say(SAY[n.last] + (n.last === "wrong" && n.grip > 0 ? ` ${n.grip} left.` : "")); if (n.last !== "held" && n.last !== "on") flash = api.reducedMotion ? 0 : 0.3; }
    s = n; over();
  }
  function over() {
    const r = result(s); if (!r || done) return;
    done = true; draw();
    api.say(s.over === "rode" ? "It winds down. You step off, more or less upright." : s.over === "thrown" ? "It lets go of you. The grass is soft enough." : "It winds down before you are on. Nobody saw.");
    api.end(r);
  }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, R = Math.max(50, Math.min((w - 150) / 2, (h - 96) / 2)), cx = w / 2, cy = 34 + R + 4;
    return {w, h, R, cx, cy, btn: {x: 10, y: h - 42, w: 92, h: 32}};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), {w, h, R, cx, cy} = L;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineCap = "round";
    const spin = s.phase === "spin", e = bar(s), near = spin && !s.pushed && !s.over && Math.abs(e) <= s.tol, can = canHold(s);
    // the top line
    g.fillStyle = "#a8a898"; g.textAlign = "left";
    g.fillText(spin ? "SPIN IT UP" : "GRIP " + "●".repeat(s.grip) + "○".repeat(GRIPS - s.grip), 12, 16);
    g.textAlign = "right"; g.fillText(spin ? Math.ceil(s.spin - s.t) + " s" : "LURCH " + Math.min(s.i + 1, s.lurches.length) + "/" + s.lurches.length, w - 12, 16);
    // the wheel: a deck, a hub, the bars
    g.fillStyle = "#1c1d22"; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#3a3a32"; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    const turn = api.reducedMotion ? 0.5 / BARS : s.a;
    for (let k = 0; k < BARS; k++) {
      const a = Math.PI / 2 + 2 * Math.PI * (turn + k / BARS), atMark = near && Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < Math.PI / BARS;
      g.strokeStyle = atMark || near && api.reducedMotion ? "#e0a040" : "#77786f"; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.18, cy + Math.sin(a) * R * 0.18); g.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); g.stroke();
    }
    g.fillStyle = "#3a3a32"; g.beginPath(); g.arc(cx, cy, R * 0.18, 0, Math.PI * 2); g.fill();
    if (spin) {
      // you, beside it, at the mark
      g.fillStyle = near ? "#e0a040" : "#c8c8b4"; g.beginPath(); g.moveTo(cx, cy + R + 3); g.lineTo(cx - 7, cy + R + 14); g.lineTo(cx + 7, cy + R + 14); g.fill();
      // the strip: the band is "a bar is here", the needle is the nearest bar coming round
      const gw = Math.min(260, w - 150), gx = cx - gw / 2, gy = cy + R + 22;
      g.fillStyle = "#1c1d22"; g.fillRect(gx, gy, gw, 12); g.fillStyle = near ? "#3f8f4a" : "#2c5a33"; g.fillRect(cx - s.tol * gw, gy, s.tol * 2 * gw, 12);
      g.fillStyle = s.pushed ? "#77786f" : "#f0f0e0"; g.fillRect(cx + e * gw - 2, gy - 3, 4, 18);
      g.fillStyle = near ? "#e0a040" : "#a8a898"; g.textAlign = "center"; g.fillText(s.pushed ? (s.last === "fumble" ? "FUMBLED" : "PUSHED") : near ? "PUSH: NOW" : "WAIT FOR THE BAR", cx, gy + 24);
      // getting on
      const b = L.btn; g.fillStyle = can ? "#e0a040" : "#1c1d22"; g.fillRect(b.x, b.y, b.w, b.h); g.strokeStyle = can ? "#e0a040" : "#3a3a32"; g.lineWidth = 1; g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      g.fillStyle = can ? "#0b0c0f" : "#77786f"; g.textAlign = "center"; g.fillText(can ? "GET ON (X)" : "TOO SLOW", b.x + b.w / 2, b.y + b.h / 2);
    } else {
      // the four handholds; the one that is up is amber, with the time it stays as a bar under the top line
      const up = s.open > 0 && !s.over ? s.lurches[s.i].dir : null;
      for (const d of DIRS) {
        const [vx, vy] = VEC[d], x = cx + vx * R * 0.62, y = cy + vy * R * 0.62, r = d === up ? Math.min(20, R * 0.24) : Math.min(11, R * 0.14);
        g.fillStyle = d === up ? "#e0a040" : "#3a3a32"; g.beginPath(); g.moveTo(x + vx * r, y + vy * r); g.lineTo(x - vx * r * 0.7 + vy * r, y - vy * r * 0.7 + vx * r); g.lineTo(x - vx * r * 0.7 - vy * r, y - vy * r * 0.7 - vx * r); g.fill();
      }
      g.fillStyle = "#1c1d22"; g.fillRect(12, 27, w - 68, 5); if (up) { g.fillStyle = "#e0a040"; g.fillRect(12, 27, (w - 68) * Math.max(0, s.open / s.window), 5); }
      const text = s.over === "rode" ? "STILL ON" : s.over === "thrown" ? "THROWN" : up ? "GRAB: " + up.toUpperCase() : s.last === "held" ? "HELD" : s.last === "wrong" || s.last === "missed" ? "SLIPPED" : "HOLD ON";
      g.fillStyle = up ? "#e0a040" : s.last === "held" || s.over === "rode" ? "#7dd07a" : s.last === "wrong" || s.last === "missed" ? "#e0705a" : "#a8a898"; g.textAlign = "center"; g.fillText(text, cx, cy + R + 22);
      g.fillStyle = "#f0f0e0"; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();          // you, at the hub
    }
    // the speed, on the right: the line is fast enough to get on
    const bx = w - 34, by = 34, bh = h - 76;
    g.fillStyle = "#1c1d22"; g.fillRect(bx, by, 12, bh); g.fillStyle = s.v >= s.vmin ? "#7dd07a" : "#77786f"; g.fillRect(bx, by + bh * (1 - s.v), 12, bh * s.v);
    g.fillStyle = "#e0a040"; g.fillRect(bx - 4, by + bh * (1 - s.vmin) - 1, 20, 2);
    g.fillStyle = "#a8a898"; g.textAlign = "center"; g.fillText("SPEED", bx + 6, by + bh + 14);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, w, h); }
  }

  function onPointer(e) {
    e.preventDefault();
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, y = e.clientY - r.top, b = L.btn;
    if (s.phase === "spin") apply(x >= b.x && x <= b.x + b.w && y >= b.y - 6 && y <= b.y + b.h + 6 ? {t: "hold"} : {t: "push"});
    else { const dx = x - L.cx, dy = y - L.cy; apply({t: "grab", d: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"}); }
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (s.phase === "spin") { if (action === "a") apply({t: "push"}); else if (action === "x" || action === "y") apply({t: "hold"}); }
      else if (DIRS.includes(action)) apply({t: "grab", d: action});
    },
    tick(dt) {
      if (done) return;
      const was = s; s = step(s, dt); flash = Math.max(0, flash - dt);
      if (!ready && canHold(s)) { ready = true; api.say("Fast enough: X gets you on. Or keep pushing: faster pays more and holds worse."); }
      if (was.phase === "spin" && s.phase === "hold") api.say("Time. " + SAY.on);
      if (s.phase === "hold" && s.open > 0 && upAt !== s.i) { upAt = s.i; api.say("Grab: " + s.lurches[s.i].dir + "."); }
      if (s.last === "missed" && was.last !== "missed" && !s.over) { api.say(SAY.missed + ` ${s.grip} left.`); flash = api.reducedMotion ? 0 : 0.3; }
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
