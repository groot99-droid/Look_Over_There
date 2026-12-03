// Lock pick: the view. THE REFERENCE MINI-GAME: copy this file's shape for a new one (docs/MINIGAMES.md has the whole contract).
//
// The view contract, the same for every mg/<id>.js:
//   export function mount(el, api) -> {input(action, down), tick(dt), destroy(), state()}
//   - el is an empty box the host owns. Put one root element in it and draw there; touch nothing outside it. No libraries, no network, no timers left behind:
//     destroy() must remove every listener the view added.
//   - api = {rng, level, stake, money, reducedMotion, end(result), say(text)}. Start the rules with api.rng and api.level (a wager: api.stake too).
//   - input(action, down): "up" "down" "left" "right" "a" "x" "y", pressed (true) or released (false). The same actions come from the keyboard, an Xbox
//     controller and the on-screen buttons, so a view never reads a key or a gamepad itself. Pointer and touch inside el are the view's own, as an extra.
//   - tick(dt): once a frame, dt in seconds. Advance the rules, then draw.
//   - Call api.end(result(state)) exactly once, when the rules say it is over. After that the host shows the pay; the view gets nothing more.
//   - The view never decides anything: every change goes through the rules' act() and tick(), so what the tests prove about the rules holds on screen.
//   - api.reducedMotion: no shake, no flashing, no sliding. Say the same thing with colour and text.
//
// Controls here: left / right choose a pin, up / down lift and lower it (tap for a small step, hold to move), a sets it. A pin can also be tapped.
import {start, act, tick as step, result, feel, inBand, PICKS} from "../shared/mg_lockpick.js";

const SAY = {set: "Set.", slip: "The lock slips: a pin drops.", bend: "Nothing gives. The pick bends.", snap: "The pick snaps."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0;          // flash: seconds left of the mark over the last event (not with reduced motion)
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
    const pw = Math.min(54, (w - pad * 2 - gap * (n - 1)) / n), x0 = (w - (pw * n + gap * (n - 1))) / 2, top = 34, bottom = h - 58;
    return {w, h, pw, gap, x0, top, bottom, travel: (bottom - top) * 0.62};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout();
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    // the top line: picks left and the time left
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("PICKS " + "●".repeat(s.picks) + "○".repeat(PICKS - s.picks) + (s.bent ? "  (bent)" : ""), 12, 16);
    g.textAlign = "right"; g.fillText(Math.ceil(s.time - s.t) + " s", L.w - 12, 16);
    // the pins: a chamber each; the pin rises from the bottom with the lift
    const bind = feel(s);
    s.pins.forEach((p, i) => {
      const x = L.x0 + i * (L.pw + L.gap), cur = i === s.cur && !s.over;
      g.fillStyle = "#1c1d22"; g.fillRect(x, L.top, L.pw, L.bottom - L.top);
      g.strokeStyle = cur ? "#e0a040" : "#3a3a32"; g.lineWidth = cur ? 2 : 1; g.strokeRect(x + 0.5, L.top + 0.5, L.pw - 1, L.bottom - L.top - 1);
      const lift = p.set ? p.at : cur ? s.lift : 0, shake = cur && bind === 1 && !api.reducedMotion ? Math.sin(s.t * 60) * 1.2 : 0;
      const y = L.bottom - 10 - lift * L.travel, ph = (L.bottom - L.top) * 0.3;
      g.fillStyle = p.set ? "#7dd07a" : cur ? `rgb(${Math.round(150 + 74 * bind)},${Math.round(150 + 10 * bind)},${Math.round(150 - 86 * bind)})` : "#77786f";          // grey to amber as it binds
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
