// The timed lap in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_lap.js played from the start line of the racetrack. You sit in a kart on the real start
// line (the scene's Paint_Black) and drive. The rules decide: `pos` and `v` are the rules' own, and this view reads them each frame. The racetrack of the scene has two bends and a 353 m lap,
// the rules' strip has three to seven bends and is far longer, so the view lays the rules' strip out as a road of its own over the asphalt (shared/mgw_lap.js: the straights straight, each
// bend a turn to the right, one scale for the whole of it), with the boards before each bend at 150, 100 and 50 m, red and white curbs round the bends, and a finish gate. The car you see in front of you
// (hood, front wheels, steering wheel) is the view's. Where the scene has no start line it lays the road from where you stood.
import {ROAD_W, EYE, kmh, yawOf, layout, poseAt, boards, mouths, hud as hudOf, endLine, FWD, LEFT} from "../shared/mgw_lap.js";
import {clamp, approach} from "../shared/mgw_sports.js";
import {inputFor} from "../shared/mg_world.js";
import {TOP} from "../shared/mg_lap.js";

export const LINE_NAME = "Paint_Black", ASPHALT_NAME = "Asphalt";
const wrapPi = a => { const t = (a + Math.PI) % (2 * Math.PI); return (t < 0 ? t + 2 * Math.PI : t) - Math.PI; };
const HEAD = 1.25;                                         // the head turns this far from the way the car points (the runner's own limit from the way it first faced)

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [], texs = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const basic = (c, o = {}) => { const m = new THREE.MeshBasicMaterial({color: c, ...o}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  const tex = draw => { const cv = document.createElement("canvas"); cv.width = cv.height = 128; draw(cv.getContext("2d")); const t = new THREE.CanvasTexture(cv); texs.push(t); return t; };
  // where the line is and which way it runs: the scene's start line (a strip across the road), or where you stood
  let start = [site.at[0], site.at[2]], face = [0, -1], bounds = {minX: site.at[0] - 60, maxX: site.at[0] + 60, minZ: site.at[2] - 34, maxZ: site.at[2] + 34}, y0 = site.at[1] || 0, found = false;
  const line = site.find(LINE_NAME), road = site.find(ASPHALT_NAME);
  if (line) {
    line.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(line), sx = b.max.x - b.min.x, sz = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    if (Number.isFinite(sx) && sx > 0) { found = true; start = [cx, cz]; face = sz >= sx ? [site.at[0] <= cx ? 1 : -1, 0] : [0, site.at[2] <= cz ? 1 : -1]; }
  }
  if (found && road) { road.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(road); if (Number.isFinite(b.min.x) && b.max.x - b.min.x > 40) bounds = {minX: b.min.x + 6, maxX: b.max.x - 6, minZ: Math.min(b.min.z + 3, start[1] - 0.5), maxZ: b.max.z - 6}; }
  const facing = yawOf(face);
  let L = null, track = null;
  const world = new THREE.Group(); world.name = "Lap_world"; scene.add(world); added.push(world); world.position.y = y0;

  const colour = h => new THREE.Color(h);
  function ribbon(a, b, y, at) {                              // a strip of the road between two sideways offsets (left positive), coloured per point
    const n = L.xs.length, P = new Float32Array(n * 6), C = new Float32Array(n * 6), I = [];
    for (let i = 0; i < n; i++) {
      const l = LEFT(L.yaws[i]), c = at(i);
      P.set([L.xs[i] + l[0] * a, y, L.zs[i] + l[1] * a, L.xs[i] + l[0] * b, y, L.zs[i] + l[1] * b], i * 6); C.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
      if (i < n - 1) I.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    }
    const g = geo(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(I);
    const m = basic(0xffffff, {vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    const mesh = new THREE.Mesh(g, m); lg.add(mesh); return mesh;
  }
  let lg = null, mark = null;                                   // the road of this lap (a new strip every game: it is taken down and laid again)
  function lay(s) {
    if (lg) { world.remove(lg); for (const g of geos.slice(mark.g)) g.dispose(); for (const m of mats.slice(mark.m)) m.dispose(); for (const x of texs.slice(mark.t)) x.dispose(); geos.length = mark.g; mats.length = mark.m; texs.length = mark.t; }
    mark = {g: geos.length, m: mats.length, t: texs.length}; lg = new THREE.Group(); lg.name = "Lap_road"; world.add(lg);
    track = s.track; L = layout(track, start, facing, bounds); const ms = mouths(track), asphalt = colour(0x2d2d33), white = colour(0xeeeee6), red = colour(0xc0302a);
    const inBend = i => ms.some(m => i >= m.pos && i <= m.end);
    ribbon(ROAD_W / 2, -ROAD_W / 2, 0.05, () => asphalt);
    const stripe = (i, m) => Math.floor(i * L.k / 1.4) % 2 === 0;
    ribbon(ROAD_W / 2 + 0.7, ROAD_W / 2, 0.06, i => inBend(i) ? (stripe(i) ? red : white) : white);
    ribbon(-ROAD_W / 2, -ROAD_W / 2 - 0.7, 0.06, i => inBend(i) ? (stripe(i) ? red : white) : white);
    ribbon(0.12, -0.12, 0.07, i => Math.floor(i * L.k / 1.6) % 2 === 0 ? white : asphalt);
    // posts down both sides, close to the road, so that speed has something to pass
    const step = Math.max(1, Math.round(3 / L.k)), spots = []; for (let i = step; i < L.xs.length - 1; i += step) for (const side of [1, -1]) spots.push([i, side]);
    const posts = new THREE.InstancedMesh(geo(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8)), mat(0xffffff), spots.length); lg.add(posts);
    spots.forEach(([i, side], j) => { const l = LEFT(L.yaws[i]), m = new THREE.Matrix4().makeTranslation(L.xs[i] + l[0] * side * (ROAD_W / 2 + 1.6), 0.45, L.zs[i] + l[1] * side * (ROAD_W / 2 + 1.6)); posts.setMatrixAt(j, m); posts.setColorAt(j, (j >> 1) % 2 ? red : white); });
    posts.instanceMatrix.needsUpdate = true; if (posts.instanceColor) posts.instanceColor.needsUpdate = true;
    // the boards before each bend (150, 100, 50 m: that many bars), on the left, facing you; and an arch with the bend's speed at its mouth
    for (const b of boards(track)) {
      const q = poseAt(L, b.pos), l = LEFT(q.yaw), t = tex(g => { g.fillStyle = "#f3f1e6"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#c0302a"; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118);
        g.fillStyle = "#15161a"; g.font = "bold 54px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(String(kmh(b.limit)), 64, 66); g.font = "bold 18px system-ui,sans-serif"; g.fillText("km/h", 64, 88);
        for (let i = 0; i < b.dist / 50; i++) { g.fillStyle = "#c0302a"; g.fillRect(34 + i * 24, 98, 16, 16); } });
      const o = ROAD_W / 2 + 1.9, post = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6)), mat(0x77786f)); post.position.set(q.x + l[0] * o, 0.75, q.z + l[1] * o); lg.add(post);
      const pl = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.3, 1.3)), basic(0xffffff, {map: t, side: THREE.DoubleSide})); pl.position.set(q.x + l[0] * o, 1.7, q.z + l[1] * o); pl.rotation.y = q.yaw; lg.add(pl);
    }
    for (const m of ms) {
      const q = poseAt(L, m.pos), l = LEFT(q.yaw), t = tex(g => { g.fillStyle = "#c0302a"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#fff"; g.font = "bold 46px system-ui,sans-serif"; g.textAlign = "center"; g.fillText(String(kmh(m.limit)), 64, 62); g.font = "bold 20px system-ui,sans-serif"; g.fillText("BEND km/h", 64, 100); });
      for (const side of [1, -1]) { const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8)), mat(0x77786f)); p.position.set(q.x + l[0] * side * (ROAD_W / 2 + 0.7), 1.3, q.z + l[1] * side * (ROAD_W / 2 + 0.7)); lg.add(p); }
      const bn = new THREE.Mesh(geo(new THREE.PlaneGeometry(ROAD_W + 1.4, 1.0)), basic(0xffffff, {map: t, side: THREE.DoubleSide})); bn.position.set(q.x, 2.55, q.z); bn.rotation.y = q.yaw; lg.add(bn);
      const sl = new THREE.Mesh(geo(new THREE.BoxGeometry(ROAD_W, 0.02, 0.35)), basic(0xffffff)); sl.position.set(q.x, 0.09, q.z); sl.rotation.y = q.yaw; lg.add(sl);
    }
    // the finish: a chequered gate
    { const q = poseAt(L, L.total), l = LEFT(q.yaw), t = tex(g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#f0f0e8" : "#15161a"; g.fillRect(i * 8, 40 + j * 12, 8, 12); } });
      for (const side of [1, -1]) { const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.1, 0.1, 3, 8)), mat(0x77786f)); p.position.set(q.x + l[0] * side * (ROAD_W / 2 + 0.8), 1.5, q.z + l[1] * side * (ROAD_W / 2 + 0.8)); lg.add(p); }
      const g = new THREE.Mesh(geo(new THREE.PlaneGeometry(ROAD_W + 1.6, 0.9)), basic(0xffffff, {map: t, side: THREE.DoubleSide})); g.position.set(q.x, 3, q.z); g.rotation.y = q.yaw; lg.add(g);
      const fl = new THREE.Mesh(geo(new THREE.BoxGeometry(ROAD_W, 0.02, 0.5)), basic(0xffffff, {map: t})); fl.position.set(q.x, 0.1, q.z); fl.rotation.y = q.yaw; lg.add(fl); }
  }
  // the kart you see: a hood, two front wheels and a steering wheel, in its own group that follows the car
  const kart = new THREE.Group(); kart.name = "Lap_kart"; world.add(kart);
  const hood = new THREE.Mesh(geo(new THREE.BoxGeometry(0.9, 0.2, 1.3)), mat(0xc0302a)); hood.position.set(0, 0.33, -1.0); kart.add(hood);
  const nose = new THREE.Mesh(geo(new THREE.BoxGeometry(0.7, 0.14, 0.5)), mat(0xc0302a)); nose.position.set(0, 0.27, -1.8); kart.add(nose);
  for (const sx of [-0.62, 0.62]) { const w = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 14)), mat(0x1a1a1e)); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.22, -1.15); kart.add(w); }
  const wheel = new THREE.Group(); wheel.position.set(0, 0.62, -0.55); wheel.rotation.x = -1.0; kart.add(wheel);
  const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.16, 0.025, 8, 20)), mat(0x1a1a1e)); wheel.add(rim);
  const spoke = new THREE.Mesh(geo(new THREE.BoxGeometry(0.32, 0.03, 0.03)), mat(0x1a1a1e)); wheel.add(spoke);
  const dash = new THREE.Mesh(geo(new THREE.BoxGeometry(0.9, 0.08, 0.3)), mat(0x1a1a1e)); dash.position.set(0, 0.5, -0.35); kart.add(dash);

  let pv = null, flashT = 0, flash = "", flashDim = false, head = 0, prevLook = null, dip = 0, held = {acc: false, brk: false}, clock = 0, q = {x: start[0], z: start[1], yaw: facing, curv: 0}, wrate = 0, vNow = 0, last = null;
  function update(s, dt) {
    if (!s) return; dt = Math.max(0, dt || 0);
    if (!L || track !== s.track) lay(s);
    clock += dt; vNow = s.v; q = poseAt(L, s.pos); kart.position.set(q.x, 0, q.z); kart.rotation.y = q.yaw; last = s;
    wrate = q.curv * s.v * L.k;                                                    // the yaw rate, rad/s (negative: to the right)
    wheel.rotation.z = site.reduced ? 0 : clamp(q.curv * L.k * 160, -1.3, 1.3) * -1;
    if (pv && s.offs > pv.offs) { flash = "WIDE +4 s"; flashDim = true; flashT = 1.4; } else if (pv && s.last === "clean" && pv.last !== "clean") { flash = "CLEAN"; flashDim = false; flashT = 0.9; }
    pv = {offs: s.offs, last: s.last}; flashT = Math.max(0, flashT - dt);
    dip = site.reduced ? 0 : approach(dip, s.pedal < 0 && s.v > 3 ? -0.05 : s.pedal > 0 && s.v < 40 ? 0.02 : 0, 0.5, dt);
  }
  function destroy() {
    for (const o of added) if (o.parent) o.parent.remove(o);
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const t of texs) t.dispose();
  }
  const view = {
    update, destroy, facing, help: "Hold Up (or A): accelerate. Hold Down (or X): brake",
    intro: "Hold up to accelerate and down to brake. The boards count 150, 100 and 50 m to each bend and give its speed: be at it at the mouth, then flat out.",
    reset() { held = {acc: false, brk: false}; pv = null; flashT = 0; },
    get layout() { return L; }, get kart() { return kart; }, get start() { return start.slice(); }, get fallback() { return !found; }, get road() { return world; },
    pose(s, look) {
      if (!L || track !== s.track) lay(s);
      const p = poseAt(L, s.pos); if (prevLook === null) prevLook = look.yaw;
      head = clamp(head + wrapPi(look.yaw - prevLook), -HEAD, HEAD); prevLook = look.yaw;
      const bump = site.reduced ? 0 : Math.sin(clock * 45) * 0.004 * (s.v / TOP), roll = site.reduced ? 0 : clamp(-(p.curv * s.v * L.k) * 0.12, -0.12, 0.12);
      return {eye: [p.x, EYE + bump, p.z], yaw: p.yaw + head, pitch: look.pitch + dip, roll, feet: [p.x, 0, p.z]};
    },
    input(action, down, s) {
      if (action === "up" || action === "a") held.acc = down; else if (action === "down" || action === "x") held.brk = down; else return null;
      return {t: "pedal", d: held.brk ? -1 : held.acc ? 1 : 0};
    },
    feedback: () => "",
    hud: s => ({...hudOf(s), cue: flashT > 0 ? flash : "", cueDim: flashDim}), endLine,
  };
  return view;
}
