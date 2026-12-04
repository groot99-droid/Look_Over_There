// The lone door frame in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_doorframe.js played on foot in the hills. The rules stay the source of truth: they hold
// the row of marks, what each means, and what the frame answers; this stands a frame on the spot (over the scene's own baked one, a little bigger, with the marks on its lintel), walks you
// round it by the left, round it by the right or straight through it for each mark you give, and shows the frame's answers on a board beside it. shared/mgw_doorframe.js is the geometry.
// Controls: left / right walk round the frame, up (or A) walks through it, down (or X) takes your last move back.
import {toWorld, dirYaw, pitchFor} from "../shared/mgw_hills.js";
import {DIST, FRAME, BOARD, EYE, MOVE_S, MARKS, walkAt, lintelOf, boardOf, sayFor, hud as hudOf, endLine} from "../shared/mgw_doorframe.js";
import {kit} from "./w_hills.js";

export const NAME = "Doorframe_equipment";
const MAP = {left: {t: "go", m: "L"}, right: {t: "go", m: "R"}, up: {t: "go", m: "T"}, a: {t: "go", m: "T"}, down: {t: "undo"}, x: {t: "undo"}, y: {t: "undo"}};
const GREEN = "#7dd07a", AMBER = "#ffc15a", GREY = "#9a9a8c", RED = "#8a5a52", INK = "#1d1e22";

// a mark's glyph, drawn centred at (x, y) with size r
function glyph(g, kind, x, y, r) {
  g.beginPath();
  if (kind === "circle") g.arc(x, y, r, 0, Math.PI * 2);
  else if (kind === "triangle") { g.moveTo(x, y - r); g.lineTo(x + r * 0.95, y + r * 0.8); g.lineTo(x - r * 0.95, y + r * 0.8); g.closePath(); }
  else if (kind === "square") g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 0.85, y); g.lineTo(x, y + r * 1.05); g.lineTo(x - r * 0.85, y); g.closePath(); }
}
// a move's arrow: left, right or up, centred at (x, y)
function arrow(g, m, x, y, r) {
  const d = m === "L" ? [-1, 0] : m === "R" ? [1, 0] : [0, -1], p = [-d[1], d[0]];
  g.beginPath(); g.moveTo(x - d[0] * r, y - d[1] * r); g.lineTo(x + d[0] * r * 0.2, y + d[1] * r * 0.2); g.lineWidth = r * 0.34; g.lineCap = "round"; g.stroke();
  g.beginPath(); g.moveTo(x + d[0] * r, y + d[1] * r); g.lineTo(x + d[0] * 0.1 * r + p[0] * r * 0.62, y + d[1] * 0.1 * r + p[1] * r * 0.62); g.lineTo(x + d[0] * 0.1 * r - p[0] * r * 0.62, y + d[1] * 0.1 * r - p[1] * r * 0.62); g.closePath(); g.fill();
}

export function build(THREE, scene, site) {
  const K = kit(THREE, scene, site, NAME), o = [site.at[0], 0, site.at[2]]; o[1] = K.ground(o[0], o[2]);
  const W = (f, u, v, y = 0) => toWorld(o, f, u, v, y), SIDE = {1: [0, -1], "-1": [0, 1]}, f = s => SIDE[s];
  const white = K.mat(0xece8de), slate = K.mat(0x3b3b40), wood = K.mat(0x7a6a58);
  let st = null, shown = 0, side = 1, lside = 1, cur = null, queue = [], t = 0, sig = "";
  // the frame: two posts, the lintel board over them, a doorstep each side
  const post = (sx) => { const m = K.box(FRAME.post, FRAME.h + 0.3, FRAME.depth, white, o[0] + sx * (FRAME.open / 2 + FRAME.post / 2), o[1] + (FRAME.h - 0.3) / 2, o[2]); return m; };
  post(-1); post(1);
  const LW = 2.0;
  K.box(LW, FRAME.lintel, FRAME.depth, slate, o[0], o[1] + FRAME.h + FRAME.lintel / 2, o[2]);
  K.box(LW + 0.1, 0.05, FRAME.depth + 0.06, white, o[0], o[1] + FRAME.h + FRAME.lintel + 0.025, o[2]);
  for (const sz of [-1, 1]) K.box(FRAME.open + 0.5, 0.05, 0.5, K.mat(0x8f8b80), o[0], o[1] + 0.02, o[2] + sz * 0.42);
  // the lintel's marks (and the board's log) are canvas textures, drawn on both faces so they read from either side
  const lin = K.canvasTex(1024, 256, (g, w, h) => drawLintel(g, w, h)), brd = K.canvasTex(512, 640, (g, w, h) => drawBoard(g, w, h));
  const face = (tx, w, h, x, y, z, flip) => { const m = K.add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tx.tex, transparent: true}), K.group); m.position.set(x, y, z); if (flip) m.rotation.y = Math.PI; K.group.userData.m = (K.group.userData.m || 0) + 1; return m; };
  for (const sz of [1, -1]) face(lin, LW - 0.06, FRAME.lintel - 0.06, o[0], o[1] + FRAME.h + FRAME.lintel / 2, o[2] + sz * (FRAME.depth / 2 + 0.006), sz < 0);
  const bx = o[0] + BOARD.u, by = o[1] + BOARD.y;
  K.box(0.09, BOARD.y + 0.4, 0.09, wood, bx - BOARD.w / 2 + 0.1, o[1] + (BOARD.y - 0.4) / 2, o[2]); K.box(0.09, BOARD.y + 0.4, 0.09, wood, bx + BOARD.w / 2 - 0.1, o[1] + (BOARD.y - 0.4) / 2, o[2]);
  K.box(BOARD.w, BOARD.h, 0.07, slate, bx, by, o[2]);
  for (const sz of [1, -1]) face(brd, BOARD.w - 0.1, BOARD.h - 0.1, bx, by, o[2] + sz * 0.041, sz < 0);

  function drawLintel(g, w, h) {
    const s = st; g.fillStyle = "#2a2a2f"; g.fillRect(0, 0, w, h);
    if (!s) return;
    const slots = lintelOf(s, answered()), cw = w / slots.length;
    slots.forEach((c, i) => {
      const x = cw * (i + 0.5), y = h / 2, r = Math.min(cw * 0.3, h * 0.32), kind = MARKS[c.mark % MARKS.length];
      if (c.state === "now") { g.fillStyle = "rgba(255,193,90,.22)"; g.fillRect(cw * i + 6, 8, cw - 12, h - 16); }
      g.fillStyle = c.state === "lit" ? GREEN : c.state === "dim" ? RED : c.state === "now" ? AMBER : "#c9c6b8"; g.strokeStyle = g.fillStyle;
      glyph(g, kind, x, y, r); if (c.state === "lit") { g.shadowColor = GREEN; g.shadowBlur = 24; } g.fill(); g.shadowBlur = 0;
    });
  }
  function drawBoard(g, w, h) {
    const s = st; g.fillStyle = "#2a2a2f"; g.fillRect(0, 0, w, h); g.strokeStyle = "#55564e"; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    if (!s) return;
    const n = s.frame.length, x0 = 118, cw = (w - x0 - 26) / n, rh = 74;
    g.font = "600 24px system-ui, sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = GREY; g.fillText("THE ROW", 22, 50);
    s.frame.forEach((mk, i) => { g.fillStyle = "#c9c6b8"; glyph(g, MARKS[mk % MARKS.length], x0 + cw * (i + 0.5), 50, Math.min(cw * 0.26, 22)); g.fill(); });
    g.strokeStyle = "#55564e"; g.lineWidth = 2; g.beginPath(); g.moveTo(20, 88); g.lineTo(w - 20, 88); g.stroke();
    const rows = boardOf(s, shown);
    rows.forEach((row, ri) => {
      const y = 88 + rh * (ri + 0.5) + 6;
      g.textAlign = "left"; g.font = "600 21px system-ui, sans-serif"; g.fillStyle = row.now ? AMBER : GREY; g.fillText(row.head.replace("WALK ", ""), 30, y);
      for (let i = 0; i < n; i++) {
        const x = x0 + cw * (i + 0.5), m = row.moves[i];
        if (!m) { if (row.now) { g.strokeStyle = "#55564e"; g.lineWidth = 3; g.strokeRect(x - 15, y - 15, 30, 30); } continue; }
        const c = row.lit ? (row.lit[i] ? GREEN : RED) : row.now ? AMBER : "#c9c6b8"; g.fillStyle = c; g.strokeStyle = c; arrow(g, m, x, y, Math.min(cw * 0.3, 20));
      }
      if (!row.now && !row.lit) { g.textAlign = "right"; g.fillStyle = "#e0e0cc"; g.font = "700 22px system-ui, sans-serif"; }
    });
    if (s.tell === "count") rows.forEach((row, ri) => { if (!row.now && row.n !== null) { g.textAlign = "right"; g.font = "700 22px ui-monospace, monospace"; g.fillStyle = "#e0e0cc"; g.fillText(row.n + "/" + row.of, w - 26, 88 + rh * (ri + 0.5) + 6 + 28); } });
  }
  const answered = () => !cur && !queue.length && st && shown === st.log.length;

  const walkPose = () => {                                                  // [x, z, yaw] of you now: at rest on `side`, or part of the way through the move in hand
    if (!cur) { const w = W(f(side), 0, -DIST); return {x: w[0], z: w[2], yaw: dirYaw(f(side)[0], f(side)[1]), walking: false}; }
    const p = walkAt(cur.m, cur.k), w = W(f(cur.s0), p.u, p.v); return {x: w[0], z: w[2], yaw: dirYaw(f(cur.s0)[0], f(cur.s0)[1]) + p.yaw, walking: true};
  };
  function update(state, dt) {
    if (!state) return;
    st = state; t += dt;
    if (state.log.length < shown || (!state.log.length && !state.now.length && !cur && !queue.length && shown)) { shown = state.log.length; }
    // the walks queue: the rules took each move the moment it was given; the walking catches up (faster the longer the queue)
    if (!cur && queue.length) { cur = queue.shift(); cur.k = cur.dir > 0 ? 0 : 1; }
    if (cur) {
      const dur = site.reduced ? 0.12 : MOVE_S / (1 + 0.7 * queue.length);
      cur.k += cur.dir * dt / dur;
      if (cur.dir > 0 ? cur.k >= 1 : cur.k <= 0) { side = cur.dir > 0 ? -cur.s0 : cur.s0; if (cur.done) shown = cur.done; cur = null; }
    }
    const s2 = [state.frame.join(""), state.now.length, shown, answered() ? 1 : 0, state.over || "", state.log.length].join("|");
    if (s2 !== sig) { sig = s2; lin.redraw(); brd.redraw(); }
  }
  function feedback(prev, next) {
    if (next.now.length > prev.now.length || next.log.length > prev.log.length) {
      const m = next.log.length > prev.log.length ? next.log[next.log.length - 1].moves.at(-1) : next.now.at(-1);
      queue.push({m, s0: lside, dir: 1, k: 0, done: next.log.length > prev.log.length ? next.log.length : 0}); lside = -lside;
    } else if (next.now.length < prev.now.length) { const m = prev.now.at(-1); lside = -lside; queue.push({m, s0: lside, dir: -1, k: 1, done: 0}); }
    return sayFor(prev, next);
  }
  function reset() { shown = 0; side = 1; lside = 1; cur = null; queue = []; sig = ""; }
  function pose(state, look) {
    const p = walkPose(), y = K.ground(p.x, p.z), bob = p.walking && !site.reduced ? 0.035 * Math.sin(t * 11) : 0;
    return {eye: [p.x, y + EYE.h + bob, p.z], yaw: look.yaw + p.yaw, pitch: pitchFor(look, EYE.pitch), roll: 0, feet: [p.x, y, p.z]};
  }
  function destroy() { K.destroy(); }

  return {
    update, feedback, reset, destroy, pose, facing: 0,
    input: (action, down) => down && MAP[action] ? {...MAP[action]} : null,
    help: "Left / Right: round the frame · Up or A: through it · X or Down: take a move back",
    intro: "Each mark on the lintel is one move: round the frame by the left, round it by the right, or through it. Walk the row in order; the frame answers.",
    hud: hudOf, endLine,
    get walking() { return !!cur || queue.length > 0; }, get side() { return side; }, get shown() { return shown; }, get origin() { return o.slice(); }, get queued() { return queue.length; },
  };
}
