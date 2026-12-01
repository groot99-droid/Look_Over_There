// Climbing frame: the view (docs/MINIGAMES.md has the contract; mg/lockpick.js is the model). Every change goes through the rules in shared/mg_pg_climbing_frame.js.
// Controls: left takes the hold up-left, up the one straight up, right the one up-right; down goes back to the hold you came from. A hold can also be tapped.
import {start, act, tick as step, result, holdAt, canMove, REACH} from "../shared/mg_pg_climbing_frame.js";

const SAY = {loose: "It comes off in your hand. You hang there a moment.", slick: "Slick. The next reach is slow."};

export function mount(el, api) {
  let s = start(api.rng, api.level), done = false, flash = 0, cam = 0;
  const cv = document.createElement("canvas"); cv.style.cssText = "display:block;width:100%;height:100%"; el.appendChild(cv);
  const g = cv.getContext("2d");
  api.say("Left, up, right: take a hold above you. A tilted hold is loose. Down goes back. Beat the other climber to the deck.");

  function apply(input) {
    if (done) return;
    const n = act(s, input);
    if (n !== s) { if (SAY[n.last]) api.say(SAY[n.last]); if (n.last === "loose") flash = api.reducedMotion ? 0 : 0.3; }
    else if (input.t === "up" && canMove(s) && holdAt(s, s.row + 1, s.col + input.d) === "none") api.say(dead() ? "Nothing above you. Go back down and try beside it." : "No hold there.");
    s = n; over();
  }
  const dead = () => [-1, 0, 1].every(d => holdAt(s, s.row + 1, s.col + d) === "none");
  function over() { const r = result(s); if (r && !done) { done = true; flash = 0; draw(); api.say(r.won ? "The deck. The other climber stops and climbs back down." : "The other climber is on the deck, looking at nothing."); api.end(r); } }

  const rr = (x, y, w, h, r) => g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);          // an old browser gets square corners
  // where the lattice is drawn, shared by the drawing and by a tap
  function layout() {
    const w = cv.clientWidth || 280, h = cv.clientHeight || 200, top = 30, bottom = h - 22, rail = 46;
    const cw = Math.min(70, (w - rail - 24) / s.cols), ch = Math.max(34, Math.min(52, (bottom - top) / 6.2)), x0 = Math.round((w - rail - cw * s.cols) / 2);
    return {w, h, top, bottom, rail, cw, ch, x0, X: c => x0 + (c + 0.5) * cw, Y: r => bottom - ch * 1.25 - (r - cam) * ch};
  }
  function hold(L, r, c) {
    const kind = holdAt(s, r, c), x = L.X(c), y = L.Y(r), hw = L.cw * 0.3, here = r === s.row && c === s.col;
    const next = !s.over && r === s.row + 1 && Math.abs(c - s.col) <= 1, live = next && canMove(s);
    if (kind === "none") { g.fillStyle = "#24252b"; g.fillRect(x - 1.5, y - 1.5, 3, 3); return; }
    g.save(); g.translate(x, y); if (kind === "loose") g.rotate(0.3);          // the tell: a loose hold sits crooked, with a gap at one bolt
    g.fillStyle = kind === "slick" ? "#5f8fa8" : here ? "#e0a040" : r < s.row ? "#5a5a4e" : live ? "#d8d8c4" : "#9a9a8a";
    g.beginPath(); rr(-hw, -5, hw * 2, 10, 5); g.fill();
    if (kind === "slick") { g.strokeStyle = "#cfe6f2"; g.lineWidth = 1.5; g.beginPath(); for (const k of [-0.5, 0, 0.5]) { g.moveTo(hw * k - 3, 3); g.lineTo(hw * k + 3, -3); } g.stroke(); }
    g.fillStyle = "#0b0c0f"; g.beginPath(); g.arc(-hw + 5, 0, 1.6, 0, Math.PI * 2); if (kind !== "loose") g.arc(hw - 5, 0, 1.6, 0, Math.PI * 2); g.fill();
    g.restore();
    if (live) { g.strokeStyle = "#e0a040"; g.lineWidth = 1.5; g.beginPath(); rr(x - hw - 5, y - 11, hw * 2 + 10, 22, 6); g.stroke(); }
  }
  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), L = layout(), w = L.w, h = L.h;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.font = "600 12px system-ui, sans-serif"; g.textBaseline = "middle"; g.lineCap = "round";
    const behind = s.rival > s.row, hang = s.wait > REACH + 1e-9 && s.last === "loose";
    g.save(); g.beginPath(); g.rect(0, L.top - 4, w, L.bottom - L.top + 8); g.clip();
    const lo = Math.max(0, Math.floor(cam - 2)), hi = Math.min(s.rows, Math.ceil(cam + (L.bottom - L.top) / L.ch + 1));
    // the frame's own tubes, faint: uprights and a rail a row
    g.strokeStyle = "#1c1d22"; g.lineWidth = 2;
    for (let c = 0; c < s.cols; c++) { g.beginPath(); g.moveTo(L.X(c), L.Y(lo)); g.lineTo(L.X(c), L.Y(hi)); g.stroke(); }
    for (let r = lo; r <= hi; r++) { g.beginPath(); g.moveTo(L.X(0), L.Y(r)); g.lineTo(L.X(s.cols - 1), L.Y(r)); g.stroke(); }
    if (lo === 0) { g.fillStyle = "#1c1d22"; g.fillRect(0, L.Y(0) + 32, w - L.rail, 6); }                                    // the ground
    if (hi === s.rows) { g.fillStyle = "#3f8f4a"; g.fillRect(L.x0 - 6, L.Y(s.rows) - 12, L.cw * s.cols + 12, 6); g.fillStyle = "#7dd07a"; g.textAlign = "center"; g.fillText("THE DECK", L.x0 + L.cw * s.cols / 2, L.Y(s.rows) - 24); }
    for (let r = Math.max(1, lo); r <= Math.min(hi, s.rows - 1); r++) for (let c = 0; c < s.cols; c++) hold(L, r, c);
    if (hi === s.rows && s.row === s.rows - 1) for (let c = s.col - 1; c <= s.col + 1; c++) if (c >= 0 && c < s.cols && canMove(s)) { g.strokeStyle = "#e0a040"; g.lineWidth = 1.5; g.beginPath(); rr(L.X(c) - L.cw * 0.3 - 5, L.Y(s.rows) - 11, L.cw * 0.6 + 10, 22, 6); g.stroke(); }
    // you: on the hold you hold, red while you hang from a hold that came off
    const px = L.X(s.col), py = L.Y(s.row);
    g.strokeStyle = g.fillStyle = hang ? "#e0705a" : "#e0a040"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(px - 7, py - 2); g.lineTo(px, py + 8); g.lineTo(px + 7, py - 2); g.moveTo(px, py + 8); g.lineTo(px, py + 22); g.moveTo(px - 6, py + 31); g.lineTo(px, py + 22); g.lineTo(px + 6, py + 31); g.stroke();
    g.beginPath(); g.arc(px, py + 3, 5, 0, Math.PI * 2); g.fill();
    g.restore();
    // the top line: your row, the rival's
    g.fillStyle = "#a8a898"; g.textAlign = "left"; g.fillText("ROW " + s.row + " / " + s.rows + (hang ? "   HANGING" : ""), 12, 16);
    g.textAlign = "right"; g.fillStyle = behind ? "#e0705a" : "#a8a898"; g.fillText("RIVAL " + Math.floor(s.rival) + (behind ? ": AHEAD" : ""), w - 12, 16);
    // the pole beside the frame: the whole climb at a glance, you (amber, left of it) and the other climber (red, right of it)
    const rx = w - L.rail / 2 - 4, ry0 = L.bottom - 6, ry1 = L.top + 10, at = v => ry0 + (ry1 - ry0) * v / s.rows;
    g.strokeStyle = "#3a3a32"; g.lineWidth = 4; g.beginPath(); g.moveTo(rx, ry0); g.lineTo(rx, ry1); g.stroke();
    g.fillStyle = "#3f8f4a"; g.fillRect(rx - 10, ry1 - 3, 20, 3);
    g.fillStyle = "#e0a040"; g.beginPath(); g.moveTo(rx - 4, at(s.row)); g.lineTo(rx - 14, at(s.row) - 6); g.lineTo(rx - 14, at(s.row) + 6); g.closePath(); g.fill();
    g.fillStyle = "#e0705a"; g.beginPath(); g.moveTo(rx + 4, at(s.rival)); g.lineTo(rx + 14, at(s.rival) - 6); g.lineTo(rx + 14, at(s.rival) + 6); g.closePath(); g.fill();
    g.textAlign = "right"; g.fillStyle = "#8a8a7c"; g.fillText("YOU · IT", w - 8, h - 10);
    g.textAlign = "left"; g.fillStyle = "#8a8a7c"; g.fillText(dead() && !s.over ? "NOTHING ABOVE: DOWN" : "TILTED: LOOSE   STRIPED: SLICK", 12, h - 10);
    if (flash > 0) { g.fillStyle = `rgba(224,112,90,${flash})`; g.fillRect(0, 0, w, h); }
  }

  function onPointer(e) {                                              // a tap on a hold above takes it; a tap below you goes back down
    e.preventDefault();
    const r = cv.getBoundingClientRect(), L = layout(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (y > L.Y(s.row) + L.ch * 0.5) return apply({t: "down"});
    const c = Math.floor((x - L.x0) / L.cw); apply({t: "up", d: Math.max(-1, Math.min(1, c - s.col))});
  }
  cv.addEventListener("pointerdown", onPointer);
  draw();

  return {
    input(action, down) {
      if (!down || done) return;
      if (action === "left") apply({t: "up", d: -1}); else if (action === "up" || action === "a") apply({t: "up", d: 0}); else if (action === "right") apply({t: "up", d: 1}); else if (action === "down") apply({t: "down"});
    },
    tick(dt) {
      if (done) return;
      flash = Math.max(0, flash - dt); s = step(s, dt);
      cam = api.reducedMotion ? s.row : cam + (s.row - cam) * Math.min(1, dt * 10);
      draw(); over();
    },
    destroy() { done = true; cv.removeEventListener("pointerdown", onPointer); cv.remove(); },
    state: () => s,
  };
}
