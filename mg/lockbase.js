// The lock base: the view of every lock-picking mini-game. This is the owner's Lock pick view (pins, pick, tension gauge, picks and time, the controls), moved here once so
// the padlock, the vent grille and the cell door draw and play the same way. A lock's own look is its SKIN: a few lines that draw the frame the pins sit in (behind the
// chambers) and may change the chambers' colours and the room round them. Everything the player needs to feel (amber when a pin binds, the green band, the needle) is
// the base's and the same in every skin. Adding a lock: docs/MINIGAMES.md, "The lock base".
//
// The view contract is the one every mg/<id>.js keeps (see mg/lockpick.js and docs/MINIGAMES.md). Controls: left / right choose a pin, up / down lift and lower it
// (tap for a small step, hold to move), a sets it. A pin can also be tapped.
import {PICKS} from "../shared/lockbase.js";

const SAY = {set: "Set.", slip: "The lock slips: a pin drops.", bend: "Nothing gives. The pick bends.", snap: "The pick snaps."};
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const screw = (g, x, y, r, turn, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = "#16171a"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - r * 0.7 * Math.cos(turn), y - r * 0.7 * Math.sin(turn)); g.lineTo(x + r * 0.7 * Math.cos(turn), y + r * 0.7 * Math.sin(turn)); g.stroke(); };

// A skin: {top, bottom: extra room above / below the pins, chamber, edge, rest (pin colours), back(g, L, s): drawn behind the chambers, front(g, L, s): over everything but the gauge}.
// L is the layout: {w, h, pw, gap, x0, top, bottom}; s is the rules' state (s.pins, s.over, ...). A skin reads the state and keeps none of its own.
export const SKINS = {
  door: {top: 0, chamber: "#1c1d22", edge: "#3a3a32", rest: "#77786f"},          // the Lock pick as it always was: no frame, just the chambers

  padlock: {                       // a brass body with its shackle on top, which lifts as the pins are set
    top: 36, chamber: "#2a2214", edge: "#6a5a30", rest: "#8c7d52",
    back(g, L, s) {
      const n = s.pins.length, done = s.pins.filter(p => p.set).length / n, bx = L.x0 - 12, bw = L.pw * n + L.gap * (n - 1) + 24, by = L.top - 8, bh = L.bottom - L.top + 16;
      const cx = L.w / 2, sw = Math.min(bw * 0.5, 100), lift = done * 8, base = by + 2, ry = 24;
      g.strokeStyle = "#9aa0a8"; g.lineWidth = 7; g.lineCap = "round";            // the shackle: a steel U that rises as the lock gives
      g.beginPath(); g.moveTo(cx - sw / 2, base); g.lineTo(cx - sw / 2, base - 6 - lift); g.ellipse(cx, base - 6 - lift, sw / 2, ry, 0, Math.PI, 0); g.lineTo(cx + sw / 2, base - (done === 1 ? 2 : 0)); g.stroke();
      g.lineCap = "butt";
      const gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, "#b9964a"); gr.addColorStop(1, "#7d6228");
      g.fillStyle = gr; rr(g, bx, by, bw, bh, 10); g.fill(); g.strokeStyle = "#4a3a14"; g.lineWidth = 2; g.stroke();
      g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(bx + 8, by + 4, bw - 16, 3);
    },
  },

  vent: {                          // a louvred grille in a metal frame: slats, corner screws, dust; the screws loosen (turn) as the pins are set
    top: 0, chamber: "#15181c", edge: "#4b5560", rest: "#8d98a3",
    back(g, L, s) {
      const done = s.pins.filter(p => p.set).length / s.pins.length;
      g.fillStyle = "#0e1013"; g.fillRect(0, 22, L.w, L.h - 22);
      for (let y = 30; y < L.h - 30; y += 11) { g.fillStyle = "#2b3037"; g.fillRect(6, y, L.w - 12, 6); g.fillStyle = "#41484f"; g.fillRect(6, y, L.w - 12, 1.5); }          // the slats
      g.strokeStyle = "#59636d"; g.lineWidth = 4; g.strokeRect(5, 25, L.w - 10, L.h - 50);
      for (const [x, y] of [[11, 31], [L.w - 11, 31], [11, L.h - 31], [L.w - 11, L.h - 31]]) screw(g, x, y, 4.5, done * 2.4, done === 1 ? "#7dd07a" : "#8d98a3");
    },
  },

  cell: {                          // a riveted steel door: the observation slot above, the bolts down both sides that draw back as the pins are set
    top: 8, chamber: "#16201d", edge: "#4a5f58", rest: "#7d8b84",
    back(g, L, s) {
      const n = s.pins.length, done = s.pins.filter(p => p.set).length / n, w = L.w;
      g.fillStyle = "#24302c"; g.fillRect(4, 24, w - 8, L.h - 36);
      g.strokeStyle = "#3a4a44"; g.lineWidth = 2; g.strokeRect(10, 30, w - 20, L.h - 48);
      for (let x = 16; x < w - 12; x += 22) for (const y of [36, L.h - 24]) { g.fillStyle = "#566660"; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }          // rivets
      g.fillStyle = "#0b0f0e"; g.fillRect(w / 2 - 26, 27, 52, 6);                                   // the observation slot
      for (const side of [0, 1]) for (let k = 0; k < 3; k++) {                                       // the bolts: out while locked, drawn back as pins are set
        const y = L.top + 8 + k * ((L.bottom - L.top - 24) / 2), out = 1 - done, len = 4 + out * 12, x = side ? w - 4 - len : 4;
        g.fillStyle = out > 0 ? "#9ba8a1" : "#52605a"; g.fillRect(x, y, len, 8);
      }
    },
  },
};

export function mountLock(el, api, rules, skinName = "door") {
  const {start, act, tick: step, result, feel, inBand} = rules, SK = SKINS[skinName] || SKINS.door;
  let s = start(api.rng, api.level), done = false, flash = 0;          // flash: seconds left of the mark over the last event (not with reduced motion)
  const maxPicks = s.maxPicks || PICKS;                                // the picks this lock started with (the base reads it from the state, so a start draws its rng once)
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Lift the pin until it turns amber, then set it while the needle is in the green band.");

  function apply(input) {                                              // every change goes through the rules; a "set" is answered in words
    if (done) return;
    const n = act(s, input);
    if (n !== s && input.t === "set" && n.last) { api.say(SAY[n.last] + (n.last === "snap" && n.picks > 0 ? ` ${n.picks} left.` : "")); flash = api.reducedMotion ? 0 : 0.35; }
    s = n; over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; draw(); api.end(r); } }

  // where the pins are drawn, shared by the drawing and by a tap
  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, n = s.pins.length, pad = 18, gap = 8;
    const pw = Math.min(54, (w - pad * 2 - gap * (n - 1)) / n), x0 = (w - (pw * n + gap * (n - 1))) / 2, top = 34 + SK.top, bottom = h - 58;
    return {w, h, pw, gap, x0, top, bottom, travel: (bottom - top) * 0.62};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout();
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    if (SK.back) { g.save(); SK.back(g, L, s); g.restore(); g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineCap = "butt"; }
    // the top line: picks left and the time left
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("PICKS " + "●".repeat(s.picks) + "○".repeat(Math.max(0, maxPicks - s.picks)) + (s.bent ? "  (bent)" : ""), 12, 16);
    g.textAlign = "right"; g.fillText(Math.ceil(s.time - s.t) + " s", L.w - 12, 16);
    // the pins: a chamber each; the pin rises from the bottom with the lift
    const bind = feel(s);
    s.pins.forEach((p, i) => {
      const x = L.x0 + i * (L.pw + L.gap), cur = i === s.cur && !s.over;
      g.fillStyle = SK.chamber; g.fillRect(x, L.top, L.pw, L.bottom - L.top);
      g.strokeStyle = cur ? "#e0a040" : SK.edge; g.lineWidth = cur ? 2 : 1; g.strokeRect(x + 0.5, L.top + 0.5, L.pw - 1, L.bottom - L.top - 1);
      const lift = p.set ? p.at : cur ? s.lift : 0, shake = cur && bind === 1 && !api.reducedMotion ? Math.sin(s.t * 60) * 1.2 : 0;
      const y = L.bottom - 10 - lift * L.travel, ph = (L.bottom - L.top) * 0.3;
      g.fillStyle = p.set ? "#7dd07a" : cur ? `rgb(${Math.round(150 + 74 * bind)},${Math.round(150 + 10 * bind)},${Math.round(150 - 86 * bind)})` : SK.rest;          // grey to amber as it binds
      g.fillRect(x + L.pw * 0.25 + shake, y - ph, L.pw * 0.5, ph);
      g.fillStyle = p.set ? "#7dd07a" : "#8a8a7c"; g.textAlign = "center"; g.fillText(p.set ? "SET" : cur ? (bind === 1 ? "BINDS" : "") : "", x + L.pw / 2, L.top + 12);
      if (cur) { g.fillStyle = "#c8c8b4"; g.fillRect(x + L.pw / 2 - 1.5, y, 3, L.bottom - y + 6); }          // the pick under it
    });
    // the tension gauge: the band and the needle
    const gx = 18, gw = L.w - 36, gy = L.h - 42, ok = inBand(s);
    g.fillStyle = "#1c1d22"; g.fillRect(gx, gy, gw, 14);
    g.fillStyle = ok ? "#3f8f4a" : "#2c5a33"; g.fillRect(gx + s.band.lo * gw, gy, (s.band.hi - s.band.lo) * gw, 14);
    g.fillStyle = "#f0f0e0"; g.fillRect(gx + s.tension * gw - 2, gy - 4, 4, 22);
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("TENSION" + (ok ? ": NOW" : ""), gx, gy + 26);
    if (flash > 0 && s.last && s.last !== "set") { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, L.w, L.h); }
  }

  function onPointer(e) {                                              // a tap on a pin moves the pick there
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, i = Math.floor((x - L.x0) / (L.pw + L.gap));
    if (x >= L.x0 && i >= 0 && i < s.pins.length) apply({t: "pin", i});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (done) return;
      if (action === "up" || action === "down") { const d = action === "up" ? 1 : -1; if (down) { apply({t: "nudge", d}); apply({t: "hold", d}); } else if (s.hold === d) apply({t: "hold", d: 0}); }
      else if (!down) return;
      else if (action === "left") apply({t: "select", d: -1});
      else if (action === "right") apply({t: "select", d: 1});
      else if (action === "a") apply({t: "set"});
    },
    tick(dt) { if (done) return; flash = Math.max(0, flash - dt); s = step(s, dt); draw(); over(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
