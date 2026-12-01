// Corridor: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). One of the three games on the apartment computer, so it is drawn as an
// old monitor: a title bar, phosphor amber on near-black, scan lines over everything.
// Controls: up / down / left / right turn (the first press starts the walk; a starts it too). By touch: swipe, or tap the side of the head you want to turn to.
import {start, act, tick as step, result, W, H} from "../shared/mg_arcade_corridor.js";

const MONO = "ui-monospace, Menlo, Consolas, monospace";
const END = {done: "All the fuses are in.", wall: "You walked into the wall.", pillar: "You walked into a pillar.", trail: "You crossed your own trail.", time: "The lights went out."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, clock = 0, drag = null;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%;touch-action:none"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say(`Pick up ${s.goal} fuses. The walls${s.pillars.length ? ", the pillars" : ""} and your own trail end the walk.`);

  function apply(input) {
    if (done) return;
    s = act(s, input); draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; api.say(END[s.over] || ""); draw(); api.end(r); } }

  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 24, foot = 18;
    const cell = Math.max(8, Math.floor(Math.min((w - 20) / W, (h - top - foot - 10) / H)));
    return {w, h, top, foot, cell, x0: Math.round((w - cell * W) / 2), y0: Math.round(top + (h - top - foot - cell * H) / 2)};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), c = L.cell;
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#0b0a06"; g.fillRect(0, 0, L.w, L.h);
    // the title bar
    g.fillStyle = "#2a210c"; g.fillRect(0, 0, L.w, 20);
    g.font = `700 12px ${MONO}`; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = "#e0a040";
    g.fillText(L.w < 420 ? "CORRIDOR" : "CORRIDOR.EXE", 8, 10.5);
    g.textAlign = "center"; g.fillStyle = "#ffd58a"; g.fillText(`FUSES ${s.got}/${s.goal}`, L.w / 2, 10.5);
    const left = Math.ceil(s.time - s.t); g.textAlign = "right"; g.fillStyle = left <= 10 ? "#e0705a" : "#e0a040"; g.fillText(left + " s", L.w - 8, 10.5);
    // the corridor: a wall along the top and the bottom, no ends
    const fw = c * W, fh = c * H;
    g.fillStyle = "#15130a"; g.fillRect(L.x0, L.y0, fw, fh);
    g.fillStyle = "#2c2710"; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g.fillRect(L.x0 + x * c + c / 2 - 1, L.y0 + y * c + c / 2 - 1, 2, 2);
    g.fillStyle = "#a88a3a"; g.fillRect(L.x0 - 4, L.y0 - 4, fw + 8, 4); g.fillRect(L.x0 - 4, L.y0 + fh, fw + 8, 4);
    g.fillStyle = "#6a5a2a"; g.font = `700 ${Math.max(9, Math.min(13, c * 0.6))}px ${MONO}`; g.textAlign = "center";
    for (let y = 0; y < H; y += 3) { g.fillText("‹", L.x0 - 5, L.y0 + y * c + c / 2); g.fillText("›", L.x0 + fw + 5, L.y0 + y * c + c / 2); }          // the open ends
    // pillars
    for (const p of s.pillars) {
      const x = L.x0 + (p % W) * c, y = L.y0 + Math.floor(p / W) * c;
      g.fillStyle = "#4a4a40"; g.fillRect(x + 1, y + 1, c - 2, c - 2); g.fillStyle = "#77786f"; g.fillRect(x + 1, y + 1, c - 2, 3);
    }
    // the fuse
    if (s.fuse >= 0) {
      const x = L.x0 + (s.fuse % W) * c, y = L.y0 + Math.floor(s.fuse / W) * c, glow = api.reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(clock * 6);
      g.fillStyle = `rgba(125,208,122,${0.18 * glow})`; g.fillRect(x, y, c, c);
      g.fillStyle = "#c8c8b4"; g.fillRect(x + c * 0.18, y + c * 0.36, c * 0.64, c * 0.28);
      g.fillStyle = `rgba(125,208,122,${glow})`; g.fillRect(x + c * 0.32, y + c * 0.3, c * 0.36, c * 0.4);
    }
    // the trail, the head last and brightest
    const n = s.body.length, bad = s.over && s.over !== "done";
    for (let k = n - 1; k >= 0; k--) {
      const b = s.body[k], x = L.x0 + (b % W) * c, y = L.y0 + Math.floor(b / W) * c, f = 1 - k / Math.max(1, n) * 0.6, pad = k ? Math.max(1, c * 0.14) : 1;
      g.fillStyle = k ? `rgb(${Math.round(224 * f)},${Math.round(160 * f)},${Math.round(64 * f)})` : bad ? "#e0705a" : "#ffe7b0";
      g.fillRect(x + pad, y + pad, c - pad * 2, c - pad * 2);
    }
    // what to do, and how it ended
    g.font = `600 12px ${MONO}`; g.textAlign = "center"; g.fillStyle = "#8a7a4a";
    g.fillText("Arrows or swipe to turn. Left and right wrap.", L.w / 2, L.h - 9, L.w - 12);
    const label = s.over ? (s.over === "done" ? "ALL FUSES IN" : s.over === "time" ? "LIGHTS OUT" : "END OF WALK") : !s.go ? "PRESS A DIRECTION TO WALK" : "";
    if (label) {
      g.font = `700 14px ${MONO}`; const tw = g.measureText(label).width + 24, bx = (L.w - tw) / 2, by = L.y0 + fh / 2 - c * 2.2 - 14;
      g.fillStyle = "rgba(11,10,6,.92)"; g.fillRect(bx, by, tw, 28); g.strokeStyle = s.over && s.over !== "done" ? "#e0705a" : "#e0a040"; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, tw - 1, 27);
      g.fillStyle = s.over && s.over !== "done" ? "#e0705a" : "#ffd58a"; g.fillText(label, L.w / 2, by + 14.5);
    }
    // the glass: scan lines and dark corners
    g.fillStyle = "rgba(0,0,0,.16)"; for (let y = 0; y < L.h; y += 3) g.fillRect(0, y, L.w, 1);
    const v = g.createRadialGradient(L.w / 2, L.h / 2, Math.min(L.w, L.h) * 0.45, L.w / 2, L.h / 2, Math.max(L.w, L.h) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = v; g.fillRect(0, 0, L.w, L.h);
  }

  // touch: a swipe turns that way; a tap turns towards the side of the head it is on
  const turn = (dx, dy, alt) => {
    const horiz = Math.abs(dx) >= Math.abs(dy), a = horiz ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down"), b = horiz ? (dy < 0 ? "up" : "down") : (dx < 0 ? "left" : "right");
    const before = s; apply({t: "turn", d: a});
    if (alt && !done && s.queue.length === before.queue.length && s.dir === before.dir && before.go) apply({t: "turn", d: b});          // straight ahead or straight back: take the other axis
  };
  function onDown(e) { drag = {x: e.clientX, y: e.clientY, swiped: false}; e.preventDefault(); }
  function onMove(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) >= 22) { turn(dx, dy, false); drag = {x: e.clientX, y: e.clientY, swiped: true}; }
  }
  function onUp(e) {
    if (!drag) return;
    const was = drag; drag = null;
    if (was.swiped || done) return;
    const r = cv.getBoundingClientRect(), L = layout(), head = s.body[0];
    turn(e.clientX - r.left - (L.x0 + (head % W + 0.5) * L.cell), e.clientY - r.top - (L.y0 + (Math.floor(head / W) + 0.5) * L.cell), true);
  }
  function onCancel() { drag = null; }
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onCancel);
  draw();

  return {
    input(action, down) {
      if (done || !down) return;
      if (action === "up" || action === "down" || action === "left" || action === "right") apply({t: "turn", d: action});
      else if (action === "a") apply({t: "go"});
    },
    tick(dt) {
      if (done) return;
      clock += dt; const got = s.got; s = step(s, dt);
      if (s.got > got && !s.over) api.say(`Fuse ${s.got} of ${s.goal}.`);
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointermove", onMove); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onCancel); cv.remove(); },
    state: () => s,
  };
}
