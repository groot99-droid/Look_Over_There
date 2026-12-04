// The slide in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_slide.js, ridden down a chute. The scene's own slide has no moving part and is 4 m
// long, and the rules' chute is 160 to 270 m of bends, so this builds the chute the state describes, as a ribbon in the air over the playground: a start platform (over the scene's
// own, at the same spot), three lanes painted as the overlay paints them (the fast line green), yellow rails, posts, a chequered finish. It takes the chute down again on leave. The
// camera is the rider's, sitting on the chute at the rules' distance `d` and lane, leaning into the bends; the legs are in front of you. The geometry is shared/mgw_pg_slide.js; the
// rules decide, this draws. It is built for each run (the bends differ by seed), in reset(state). Nothing here pays or decides; it is local to this screen.
import {FACE, LANE_W, RAIL, STEP, trackOf, pointAt, across, eyeAt, feetAt, yawAt, rollOf, pitchOf, yawOf, rightOf, laneColor, hud as hudOf, endLine, bendSay, SEE} from "../shared/mgw_pg_slide.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {left: {t: "lean", d: -1}, right: {t: "lean", d: 1}};          // the arrows and A, D, the D-pad and the stick: one line over

export function build(THREE, scene, site) {
  const mats = [], geos = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const root = new THREE.Group(); root.name = "Slide_own"; scene.add(root);
  const body = new THREE.Group(); body.name = "Slide_rider"; body.rotation.order = "YXZ"; root.add(body);
  const jeans = mat(0x1a2236), shoe = mat(0x7a7a72), steel = mat(0x8a8d93), yellow = mat(0xe8c040), blue = mat(0x3a6ea5), rubber = mat(0x3b3b40);
  const own = [];                                                         // what a run builds, taken down at the next run and on leave
  const keep = (m, g) => { geos.push(g); own.push(m); root.add(m); return m; };
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return keep(o, g); };
  const legs = [];
  for (const sx of [-0.16, 0.16]) {                                         // the rider's legs in front of the camera, along the chute (local -z is forward)
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.85), jeans); thigh.position.set(sx, 0.18, -0.55); body.add(thigh); legs.push(thigh);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.26), shoe); sh.position.set(sx, 0.2, -1.1); body.add(sh); legs.push(sh);
  }
  const start = [site.at[0] - 5.8, site.at[2] - 1.4];                     // over the scene's own slide platform (5.4 m west and 1.4 m north of its placement)
  const facing = yawOf(FACE);
  let tr = null, segs = null, mesh = null;
  const clear = () => { for (const o of own.splice(0)) { if (o.parent) o.parent.remove(o); } for (const g of geos.splice(0)) g.dispose(); mesh = null; };
  function buildChute(state) {
    clear(); segs = state.segs; tr = trackOf(segs, {p: start, yaw: facing});
    const pos = [], col = [], idx = [], C = new THREE.Color();
    const V = (d, lat, up) => across(tr, d, lat / LANE_W, up);
    const quad = (a, b, c, d, hex, flip) => { const i = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); C.setHex(hex); col.push(C.r, C.g, C.b); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    for (let i = 0; i + 1 < tr.n; i++) {
      const d0 = tr.d[i], d1 = tr.d[i + 1], sg = segs[tr.seg[i]];
      for (const lane of [-1, 0, 1]) { const l0 = (lane - 0.5) * LANE_W, l1 = (lane + 0.5) * LANE_W; quad(V(d0, l0, 0), V(d0, l1, 0), V(d1, l1, 0), V(d1, l0, 0), laneColor(sg, lane)); }
      for (const side of [-1, 1]) { const l = side * 1.5 * LANE_W; quad(V(d0, l, 0), V(d0, l, RAIL), V(d1, l, RAIL), V(d1, l, 0), 0xe0b030); }
    }
    const e = tr.total;                                                    // the finish: a chequered strip across the lanes
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { const l0 = (c - 3) * LANE_W / 2, l1 = l0 + LANE_W / 2, d0 = e - 0.5 + r * 0.25, d1 = d0 + 0.25; quad(V(d0, l0, 0.012), V(d0, l1, 0.012), V(d1, l1, 0.012), V(d1, l0, 0.012), (r + c) % 2 ? 0x15161a : 0xf0f0e0); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    mesh = new THREE.Mesh(g, mat(0xffffff, {vertexColors: true, side: THREE.DoubleSide})); mesh.name = "Slide_chute"; keep(mesh, g);
    // posts under the chute every 6 m, the start platform with its four legs, and a mat where it ends
    for (let d = 3; d < e; d += 6) { const p = pointAt(tr, d).p, h = Math.max(0.1, p[1] - 0.05); add(new THREE.BoxGeometry(0.12, h, 0.12), steel, p[0], h / 2, p[2]); }
    const p0 = pointAt(tr, 0), f = [-Math.sin(p0.yaw), -Math.cos(p0.yaw)], cx = p0.p[0] - f[0] * 1.1, cz = p0.p[2] - f[1] * 1.1, top = p0.p[1];
    const plat = add(new THREE.BoxGeometry(2.2, 0.1, 1.9), yellow, cx, top - 0.05, cz); plat.rotation.y = p0.yaw;
    for (const [a, b] of [[-1, -0.85], [1, -0.85], [-1, 0.85], [1, 0.85]]) { const r = rightOf(p0.yaw); add(new THREE.BoxGeometry(0.12, top, 0.12), steel, cx - f[0] * a * 0.95 + r[0] * b, top / 2, cz - f[1] * a * 0.95 + r[1] * b); }
    const pe = pointAt(tr, e), fe = [-Math.sin(pe.yaw), -Math.cos(pe.yaw)], mt = add(new THREE.BoxGeometry(2.2, 0.04, 4.5), rubber, pe.p[0] + fe[0] * 2.2, 0.02, pe.p[2] + fe[1] * 2.2); mt.rotation.y = pe.yaw;
  }
  let st = null;
  function place(state) {
    if (!tr) return;
    const d = state.d, p = feetAt(tr, d, state.lane), yaw = pointAt(tr, d).yaw;
    body.position.set(p[0], p[1], p[2]); body.rotation.set(0, yaw, 0);
  }
  function update(state) {
    if (!state) return;
    if (segs !== state.segs) buildChute(state);
    st = state; place(state);
  }
  function destroy() { clear(); if (root.parent) root.parent.remove(root); for (const o of [...body.children]) { body.remove(o); if (o.geometry) o.geometry.dispose(); } for (const m of mats) m.dispose(); }
  return {
    update, destroy, facing, help: "Left or Right: change line", intro: "Left and Right pick the line. Take the green one: the inside of each bend. Reach the bottom before the clock.",
    get track() { return tr; }, get mesh() { return mesh; }, get start() { return start.slice(); }, get legs() { return legs.length; },
    pose: (state, look) => {
      const s = state || st; if (!tr || !s) return {eye: [start[0], 1, start[1]], yaw: look.yaw, pitch: look.pitch, roll: 0, feet: [start[0], 0, start[1]]};
      return {eye: eyeAt(tr, s.d, s.lane), yaw: yawAt(tr, s.d) + (look.yaw - facing), pitch: pitchOf(look.pitch), roll: rollOf(tr, s.d, site.reduced), feet: feetAt(tr, s.d, s.lane)};
    },
    input: (action, down) => inputFor(MAP, action, down),
    feedback: (prev, next) => { const sg = next.segs[next.i], ahead = sg.at + sg.len - next.d < SEE && next.i + 1 < next.segs.length ? next.segs[next.i + 1] : sg; return bendSay(ahead); },
    hud: hudOf, endLine,
  };
}
