// Sandbox: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_sandbox.js.
// Controls: up / down / left / right move the trowel, a digs. A square can also be tapped to dig it.
import {start, act, result, hint, left, THINGS} from "../shared/mg_pg_sandbox.js";

const HEAT = ["#7dd07a", "#f0c060", "#e0a040", "#c08a50", "#9a8a6c", "#8a8a7c"];          // the colour of a number: 1 is nearly on it

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Dig (A). A number is the steps, across and down, to the nearest thing still buried.");

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s && input.t === "dig") {
      if (n.last === "found") { const more = left(n); api.say(`You find ${THINGS[n.things[n.found].name]}.` + (more ? ` ${more} still buried: the numbers have changed.` : "")); flash = api.reducedMotion ? 0 : 0.35; }
      else { const d = hint(n, n.cur); api.say(d === 1 ? "Sand. It sounds hollow right beside you." : `Sand. Something is ${d} steps off.`); }
    }
    s = n; draw(); over();
  }
  function over() { const r = result(s); if (r && !done) { done = true; flash = 0; draw(); api.say(r.won ? "That is everything. You leave it all on the edge of the box." : "No digs left. The sand keeps the rest."); api.end(r); } }

  // where the box is drawn, shared by the drawing and by a tap
  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 30, side = Math.floor(Math.min(w - 24, h - top - 30)), cell = side / s.size;
    const wide = w - side >= 190;                                        // room beside the box for the list of what came out
    return {w, h, top, side, cell, wide, x0: wide ? 14 : Math.round((w - side) / 2)};
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), n = s.size;
    if (cv.width !== Math.round(L.w * dpr) || cv.height !== Math.round(L.h * dpr)) { cv.width = Math.round(L.w * dpr); cv.height = Math.round(L.h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.w, L.h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle";
    const few = s.digs <= 2 && !s.over;
    g.fillStyle = few ? "#e0705a" : "#a8a898"; g.textAlign = "left"; g.fillText("DIGS " + s.digs + " / " + s.max, 12, 16);
    g.fillStyle = "#a8a898"; g.textAlign = "right"; g.fillText("BURIED " + left(s), L.w - 12, 16);
    // the box: a wooden edge, then a square each
    g.fillStyle = "#3a3024"; g.fillRect(L.x0 - 4, L.top - 4, L.side + 8, L.side + 8);
    for (let at = 0; at < n * n; at++) {
      const x = L.x0 + (at % n) * L.cell, y = L.top + Math.floor(at / n) * L.cell, c = L.cell, thing = s.things.find(t => t.at === at), dug = s.dug.includes(at);
      if (!dug) {
        g.fillStyle = (at % n + Math.floor(at / n)) % 2 ? "#8a7448" : "#917a4c"; g.fillRect(x, y, c, c);
        g.fillStyle = "#a08858"; for (let k = 0; k < 3; k++) g.fillRect(x + ((at * 7 + k * 13) % 17) / 17 * (c - 4) + 1, y + ((at * 11 + k * 5) % 13) / 13 * (c - 4) + 1, 2, 2);          // a few grains, always the same ones
        if (s.over && thing) { g.strokeStyle = "#e0705a"; g.lineWidth = 2; g.strokeRect(x + c * 0.3, y + c * 0.3, c * 0.4, c * 0.4); }          // when it is over: where the rest was
      } else if (thing) {
        g.fillStyle = "#1f3322"; g.fillRect(x, y, c, c); g.fillStyle = "#7dd07a";
        g.beginPath(); g.moveTo(x + c / 2, y + c * 0.22); g.lineTo(x + c * 0.78, y + c / 2); g.lineTo(x + c / 2, y + c * 0.78); g.lineTo(x + c * 0.22, y + c / 2); g.closePath(); g.fill();
      } else {
        const d = hint(s, at);
        g.fillStyle = "#2a2318"; g.fillRect(x, y, c, c);
        if (d > 0) { g.fillStyle = HEAT[Math.min(HEAT.length, d) - 1]; g.font = `700 ${Math.round(Math.min(22, c * 0.5))}px ui-monospace, Menlo, monospace`; g.textAlign = "center"; g.fillText(String(d), x + c / 2, y + c / 2 + 1); g.font = "600 12px system-ui, sans-serif"; }
      }
      g.strokeStyle = "#1c1d22"; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, c - 1, c - 1);
    }
    if (!s.over) { const x = L.x0 + (s.cur % n) * L.cell, y = L.top + Math.floor(s.cur / n) * L.cell; g.strokeStyle = "#e0a040"; g.lineWidth = 3; g.strokeRect(x + 1.5, y + 1.5, L.cell - 3, L.cell - 3); }
    // what came out: a list beside the box when there is room, a line under it when there is not
    const got = s.things.filter(t => t.found);
    if (L.wide) {
      const x = L.x0 + L.side + 18; g.textAlign = "left"; g.fillStyle = "#a8a898"; g.fillText("ON THE EDGE OF THE BOX", x, L.top + 8);
      s.things.forEach((t, i) => { g.fillStyle = t.found ? "#7dd07a" : "#5a5a4e"; g.fillText(t.found ? "◆ " + THINGS[t.name] : "◇ still buried", x, L.top + 30 + i * 20); });
      g.fillStyle = "#8a8a7c"; ["1 is right beside it.", "The numbers change when", "something comes out."].forEach((t, i) => g.fillText(t, x, L.top + L.side - 40 + i * 16));
    } else { g.textAlign = "center"; g.fillStyle = got.length ? "#7dd07a" : "#8a8a7c"; g.fillText(got.length ? "◆".repeat(got.length) + "◇".repeat(left(s)) + "  FOUND " + got.length + " OF " + s.things.length : "1 IS RIGHT BESIDE IT", L.w / 2, L.top + L.side + 16); }
    if (flash > 0) { g.fillStyle = `rgba(125,208,122,${flash * 0.5})`; g.fillRect(0, 0, L.w, L.h); }
  }

  function onPointer(e) {                                              // a tap on a square digs it
    e.preventDefault();
    const r = cv.getBoundingClientRect(), L = layout(), c = Math.floor((e.clientX - r.left - L.x0) / L.cell), row = Math.floor((e.clientY - r.top - L.top) / L.cell);
    if (c >= 0 && c < s.size && row >= 0 && row < s.size) apply({t: "dig", at: row * s.size + c});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (!down || done) return;
      if (action === "left") apply({t: "move", dx: -1, dy: 0}); else if (action === "right") apply({t: "move", dx: 1, dy: 0});
      else if (action === "up") apply({t: "move", dx: 0, dy: -1}); else if (action === "down") apply({t: "move", dx: 0, dy: 1});
      else if (action === "a") apply({t: "dig"});
    },
    tick(dt) { if (done) return; if (flash > 0) flash = Math.max(0, flash - dt); draw(); },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
