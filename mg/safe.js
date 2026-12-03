// Safe cracking: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). The rules are shared/mg_safe.js: this file only draws them.
//
// Controls: left / right turn the dial (a tap is one number, a hold lets it run); only the way the wheel turns does anything. a sets the dial on the number.
// By touch or mouse: press the left or right half of the dial to turn it, tap the hub in the middle to set.
import {start, act, tick as step, result, feel, STRIKES} from "../shared/mg_safe.js";

const WAY = d => d > 0 ? "right" : "left";

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, wob = 0, pressed = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  const lead = () => `Wheel ${s.at + 1} of ${s.combo.length} turns ${WAY(s.dirs[s.at])}.`;
  api.say(`Turn the dial until the feel is full, then set it. One step past and it is gone. ${lead()}`);

  function apply(input) {                                              // every change goes through the rules; a "set" is answered in words
    if (done) return;
    const n = act(s, input);
    if (n !== s && input.t === "set") {
      if (n.last === "wrong") { api.say(n.over ? "Wrong. The lock jams." : `Nothing drops. Strike ${n.strikes} of ${STRIKES}.`); flash = api.reducedMotion ? 0 : 0.35; }
      else api.say(n.over ? "The last wheel drops. It opens." : `The wheel drops: ${s.pos}. ${`Wheel ${n.at + 1} of ${n.combo.length} turns ${WAY(n.dirs[n.at])}.`}`);
    }
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }
  function turn(d, down) {                                             // one of the two ways, pressed or let go
    if (done) return;
    if (!down) { if (s.hold === d) apply({t: "hold", d: 0}); return; }
    if (d !== s.dirs[s.at]) { api.say(`This wheel only turns ${WAY(s.dirs[s.at])}.`); return; }
    apply({t: "step", d}); apply({t: "hold", d});
  }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, wide = w >= 480;
    const R = Math.max(40, wide ? Math.min((h - 44) / 2, w * 0.24) : Math.min((w - 40) / 2, (h - 24 - 112) / 2));
    return wide ? {w, h, wide, R, cx: w * 0.29, cy: 22 + (h - 22) / 2, px: w * 0.58, pw: w * 0.42 - 16, py: 44}
      : {w, h, wide, R, cx: w / 2, cy: 26 + R + 4, px: 16, pw: w - 32, py: 26 + R * 2 + 16};
  }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), f = feel(s), dir = s.dirs[s.at], n = s.n;
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    // the top line: strikes and the time left
    const left = Math.ceil(s.time - s.t);
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("STRIKES " + "●".repeat(s.strikes) + "○".repeat(STRIKES - s.strikes), 12, 14);
    g.textAlign = "right"; g.fillStyle = left <= 15 ? "#e0705a" : "#a8a898"; g.fillText(left + " s", L.w - 12, 14);
    // the dial: the number under the mark is at the top. It turns smoothly unless less motion was asked for; near the number it trembles
    const part = api.reducedMotion || s.over ? 0 : s.spin * dir, shake = !api.reducedMotion && !s.over && f > 0 ? Math.sin(wob * 50) * f * 0.012 : 0;
    const angle = i => -Math.PI / 2 - ((i - s.pos - part) / n) * Math.PI * 2 + shake;          // the numbers run anticlockwise, as on a real dial: turning right brings the higher ones up
    g.fillStyle = "#1c1d22"; g.strokeStyle = "#3a3a32"; g.lineWidth = 2; g.beginPath(); g.arc(L.cx, L.cy, L.R, 0, Math.PI * 2); g.fill(); g.stroke();
    const every = n > 40 ? 10 : 5; g.font = `600 ${Math.round(Math.max(9, L.R * 0.13))}px ui-monospace, Menlo, monospace`; g.textAlign = "center";
    for (let i = 0; i < n; i++) {
      const a = angle(i), c = Math.cos(a), sn = Math.sin(a), major = i % 5 === 0, r0 = L.R * (major ? 0.84 : 0.9);
      g.strokeStyle = major ? "#a8a898" : "#55564e"; g.lineWidth = major ? 2 : 1; g.beginPath(); g.moveTo(L.cx + c * r0, L.cy + sn * r0); g.lineTo(L.cx + c * L.R * 0.97, L.cy + sn * L.R * 0.97); g.stroke();
      if (i % every === 0) { g.fillStyle = "#c8c8b4"; g.fillText(String(i), L.cx + c * L.R * 0.7, L.cy + sn * L.R * 0.7); }
      if (s.felt[i] > 0) { const v = s.felt[i]; g.fillStyle = v === 1 ? "#ffd58a" : `rgba(224,160,64,${0.35 + v * 0.5})`; g.beginPath(); g.arc(L.cx + c * L.R * 1.06, L.cy + sn * L.R * 1.06, 1.5 + v * 3, 0, Math.PI * 2); g.fill(); }          // what was felt here
    }
    // the hub: the number under the mark, and it is the set button
    g.fillStyle = "#15161a"; g.strokeStyle = f === 1 ? "#e0a040" : "#3a3a32"; g.lineWidth = 2; g.beginPath(); g.arc(L.cx, L.cy, L.R * 0.42, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = f === 1 ? "#ffd58a" : "#e6e6d6"; g.font = `700 ${Math.round(L.R * 0.34)}px ui-monospace, Menlo, monospace`; g.fillText(String(s.pos), L.cx, L.cy - L.R * 0.03);
    g.font = "600 10px system-ui, sans-serif"; g.fillStyle = "#8a8a7c"; g.fillText("A: SET", L.cx, L.cy + L.R * 0.27);
    // the mark at the top, and the way this wheel turns
    g.fillStyle = "#e0a040"; g.beginPath(); g.moveTo(L.cx, L.cy - L.R + 6); g.lineTo(L.cx - 6, L.cy - L.R - 7); g.lineTo(L.cx + 6, L.cy - L.R - 7); g.closePath(); g.fill();
    // the panel: the wheels, the feel, the way to turn
    const bw = Math.min(46, (L.pw - 6 * (s.combo.length - 1)) / s.combo.length), bh = L.wide ? 40 : 30; let y = L.py;
    g.font = "700 13px ui-monospace, Menlo, monospace";
    s.combo.forEach((num, i) => {
      const x = L.px + i * (bw + 6), setp = i < s.at || s.over === "open", cur = i === s.at && !s.over;
      g.fillStyle = "#1c1d22"; g.fillRect(x, y, bw, bh); g.strokeStyle = setp ? "#7dd07a" : cur ? "#e0a040" : "#3a3a32"; g.lineWidth = cur ? 2 : 1; g.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
      g.fillStyle = setp ? "#7dd07a" : cur ? "#e0a040" : "#77786f"; g.textAlign = "center"; g.fillText(setp ? String(num) : s.dirs[i] > 0 ? "?▶" : "◀?", x + bw / 2, y + bh / 2 + 1);
    });
    y += bh + (L.wide ? 26 : 16);
    g.font = "600 12px system-ui, sans-serif"; g.textAlign = "left"; g.fillStyle = "#a8a898"; g.fillText("FEEL" + (f === 1 ? ": ON IT" : f > 0 ? ": something" : ""), L.px, y - 10);
    g.fillStyle = "#1c1d22"; g.fillRect(L.px, y, L.pw, 14);
    g.fillStyle = `rgb(${Math.round(150 + 74 * f)},${Math.round(150 + 10 * f)},${Math.round(150 - 86 * f)})`; g.fillRect(L.px, y, L.pw * f, 14);          // grey to amber, as the lock pick's pin
    g.strokeStyle = "#55564e"; g.lineWidth = 1; g.strokeRect(L.px + L.pw - 3.5, y - 2.5, 3, 19);                                                              // where full is
    y += L.wide ? 44 : 30;
    g.fillStyle = "#e6e6d6"; g.font = `700 ${L.wide ? 15 : 13}px system-ui, sans-serif`; g.textAlign = L.wide ? "left" : "center";
    if (!s.over) g.fillText(dir > 0 ? "TURN RIGHT  ▶" : "◀  TURN LEFT", L.wide ? L.px : L.w / 2, y);
    if (L.wide) { g.font = "600 11px system-ui, sans-serif"; g.fillStyle = "#8a8a7c"; g.fillText("Tap: one number. Hold: it runs.", L.px, y + 24); g.fillText("The dots are what you felt.", L.px, y + 40); }
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, L.w, L.h); }
  }

  // touch and mouse: a half of the dial turns it that way while pressed; the hub sets
  function onDown(e) {
    if (done) return;
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left - L.cx, y = e.clientY - r.top - L.cy, d = Math.hypot(x, y);
    if (d <= L.R * 0.42) return apply({t: "set"});
    if (d > L.R * 1.25) return;
    pressed = x > 0 ? 1 : -1; turn(pressed, true);
    if (cv.setPointerCapture) try { cv.setPointerCapture(e.pointerId); } catch {}
  }
  function onUp() { if (pressed) { const d = pressed; pressed = 0; turn(d, false); } }
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);
  draw();

  return {
    input(action, down) {
      if (done) return;
      if (action === "left" || action === "right") turn(action === "right" ? 1 : -1, down);
      else if (down && action === "a") apply({t: "set"});
    },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); wob += dt; s = step(s, dt); draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onUp); cv.remove(); },
    state: () => s,
  };
}
