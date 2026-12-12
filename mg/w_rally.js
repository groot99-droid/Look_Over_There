// The rally in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_rally.js played from the baseline of the tennis court in the `sports` scene. You stand behind
// the baseline looking over the net (Net_Tennis); a practice wall stands in the far half of the court, five metres past the net. The rules decide: you serve, the ball flies to the wall
// ("out") and comes back down one of three lanes ("in"), and you swing as it reaches you. This view reads the state each frame: it slides you between the lanes, draws the ball on its
// legs (the rules' own clock), lights the lane the ball will come back down, and swings the racket you see at the bottom of the screen. The geometry is shared/mgw_rally.js.
// Where the scene has no tennis net (any scene that is not `sports`) it builds a net of its own, so the activity works wherever it is asked for.
import {EYE, LANE_W, BALL_R, SAY, courtOf, ballAt, hud as hudOf, endLine, yawOf} from "../shared/mgw_rally.js";
import {approach} from "../shared/mgw_sports.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {left: {t: "move", d: -1}, right: {t: "move", d: 1}, a: {t: "swing"}, up: {t: "swing"}};      // left/right: the lane; A (or up): serve, then swing
export const NET_NAME = "Net_Tennis";
const SLIDE = 13, SWING_S = 0.3;

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const basic = (c, o = {}) => { const m = new THREE.MeshBasicMaterial({color: c, ...o}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  // the net: the scene's, or one of our own (the court then runs 12 m ahead of where you stood)
  let net = null, own = null; const obj = site.find(NET_NAME);
  if (obj) { obj.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(obj); if (Number.isFinite(b.min.x) && b.max.x > b.min.x) net = {minX: b.min.x, maxX: b.max.x, z: (b.min.z + b.max.z) / 2}; }
  if (!net) {
    net = {minX: site.at[0] - 6.35, maxX: site.at[0] + 6.35, z: site.at[2] - 12}; own = new THREE.Group(); own.name = "Tennis_fallback";
    const post = mat(0x77786f), mesh = basic(0xf0f0e8, {transparent: true, opacity: 0.55, side: THREE.DoubleSide});
    for (const x of [net.minX, net.maxX]) { const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 8)), post); p.position.set(x, 0.535, net.z); own.add(p); }
    const m = new THREE.Mesh(geo(new THREE.PlaneGeometry(net.maxX - net.minX, 0.95)), mesh); m.position.set((net.minX + net.maxX) / 2, 0.58, net.z); own.add(m);
    scene.add(own); added.push(own);
  }
  const c = courtOf(net, site.at), face = [0, c.dirZ], facing = yawOf(face), laneLen = Math.abs(c.baseZ - c.wallZ), laneMid = (c.baseZ + c.wallZ) / 2;
  const world = new THREE.Group(); world.name = "Rally_world"; scene.add(world); added.push(world);
  // the practice wall, with a target square at each lane
  const WW = LANE_W * 3 + 1.6, wall = new THREE.Mesh(geo(new THREE.BoxGeometry(WW, 3.4, 0.3)), mat(0x5a7160)); wall.position.set(c.cx, 1.7, c.wallZ + c.dirZ * 0.15); world.add(wall);
  const cap = new THREE.Mesh(geo(new THREE.BoxGeometry(WW + 0.1, 0.12, 0.4)), mat(0xd8d8cc)); cap.position.set(c.cx, 3.46, c.wallZ + c.dirZ * 0.15); world.add(cap);
  const faceZ = c.wallZ - c.dirZ * 0.01, patches = [], flash = [];
  c.lanes.forEach((x, i) => {
    const p = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.7, 1.7)), mat(0x3a4d41)); p.position.set(x, 1.5, faceZ); p.rotation.y = c.dirZ > 0 ? Math.PI : 0; world.add(p); patches.push(p);
    const f = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.5, 1.5)), basic(0xffd58a, {transparent: true, opacity: 0, depthWrite: false})); f.position.set(x, 1.5, faceZ - c.dirZ * 0.01); f.rotation.y = c.dirZ > 0 ? Math.PI : 0; world.add(f); flash.push(f);
  });
  // the lanes, painted over the court: the lane the ball comes back down glows gold; yours is a little brighter than the rest
  const lanes = c.lanes.map(x => { const l = new THREE.Mesh(geo(new THREE.PlaneGeometry(LANE_W - 0.3, laneLen)), basic(0xffffff, {transparent: true, opacity: 0.06, depthWrite: false})); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.06, laneMid); world.add(l); return l; });
  // the ball, its shadow, and the racket
  const ball = new THREE.Mesh(geo(new THREE.SphereGeometry(BALL_R, 12, 10)), basic(0xd7f23a)); world.add(ball);
  const shadow = new THREE.Mesh(geo(new THREE.CircleGeometry(0.13, 14)), basic(0x101010, {transparent: true, opacity: 0.45, depthWrite: false})); shadow.rotation.x = -Math.PI / 2; world.add(shadow);
  const rig = new THREE.Group(), pivot = new THREE.Group(); rig.rotation.y = facing; rig.add(pivot); world.add(rig); pivot.position.set(0.42, -0.6, -0.75); pivot.scale.setScalar(0.7);
  const handle = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.02, 0.022, 0.3, 8)), mat(0x1a1a1e)); handle.position.y = 0.15; pivot.add(handle);
  const head = new THREE.Mesh(geo(new THREE.TorusGeometry(0.16, 0.014, 6, 24)), mat(0xc8c8c0)); head.position.y = 0.46; head.scale.set(0.82, 1, 1); pivot.add(head);
  const strings = new THREE.Mesh(geo(new THREE.CircleGeometry(0.15, 20)), basic(0xffffff, {transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false})); strings.position.y = 0.46; strings.scale.set(0.82, 1, 1); pivot.add(strings);

  let eyeX = null, pv = null, swing = 1, wflash = 0, pulse = 0;
  const target = s => c.lanes[s.lanes[Math.min(s.k, s.lanes.length - 1)]];
  function update(s, dt) {
    if (!s) return; dt = Math.max(0, dt || 0);
    eyeX = eyeX === null || site.reduced ? c.lanes[s.lane] : approach(eyeX, c.lanes[s.lane], SLIDE, dt);
    if (pv && (s.hits > pv.hits || s.cool > pv.cool || (pv.phase === "serve" && s.phase === "out"))) swing = 0;
    if (pv && pv.phase !== "in" && s.phase === "in") wflash = 1;
    pv = {hits: s.hits, cool: s.cool, phase: s.phase};
    swing = Math.min(1, swing + dt / SWING_S); wflash = Math.max(0, wflash - dt * 2.5); pulse += dt;
    // the racket, at your right hand and swinging across when you swing (not with reduced motion: it just snaps a little)
    rig.position.set(eyeX, EYE, c.baseZ);
    const k = swing >= 1 ? 0 : Math.sin(Math.PI * swing), sw = swing, sweep = site.reduced || sw >= 1 ? 0 : sw < 0.2 ? sw / 0.2 : sw < 0.6 ? 1 - 2 * (sw - 0.2) / 0.4 : -1 + (sw - 0.6) / 0.4;       // wind up, across, and back
    pivot.rotation.set(-0.35 - 0.7 * k, 0.9 * sweep, -0.3 + 0.5 * k);
    const b = ballAt(s, c); ball.position.set(b.x, b.y, b.z); shadow.position.set(b.x, 0.07, b.z); shadow.scale.setScalar(Math.max(0.5, 1.3 - b.y * 0.35)); shadow.material.opacity = Math.max(0.12, 0.45 - b.y * 0.12);
    ball.visible = !(s.over && s.phase === "serve");
    // the lanes and the wall
    const live = s.phase !== "serve" && !s.over, tl = live ? s.lanes[Math.min(s.k, s.lanes.length - 1)] : -1, glow = site.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(pulse * 6);
    lanes.forEach((l, i) => { const mine = i === s.lane; l.material.color.set(i === tl ? 0xffd58a : mine ? 0x9fd0ff : 0xffffff); l.material.opacity = i === tl ? 0.3 + 0.12 * glow : mine ? 0.16 : 0.07; });
    flash.forEach((f, i) => { f.material.opacity = i === tl ? (s.phase === "out" ? 0.25 + 0.2 * glow : 0.12) + 0.5 * wflash : 0; });
  }
  function destroy() {
    for (const o of added) if (o.parent) o.parent.remove(o);
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  return {
    update, destroy, facing, help: "Left/Right: your lane. A: serve, then swing", reset() { pv = null; swing = 1; wflash = 0; },
    intro: "A serves. The ball goes to the wall and comes back down the glowing lane: left and right take you there, and A swings as it reaches you.",
    get court() { return {...c, lanes: [...c.lanes]}; }, get fallback() { return !!own; }, get ball() { return ball; }, get racket() { return pivot; }, get eyeX() { return eyeX; },
    pose(s, look) {
      if (eyeX === null) eyeX = c.lanes[s.lane];
      return {eye: [eyeX, EYE, c.baseZ], yaw: look.yaw, pitch: look.pitch, roll: 0, feet: [eyeX, 0, c.baseZ]};
    },
    input: (action, down) => inputFor(MAP, action, down),
    feedback: (prev, next) => next.last !== prev.last ? SAY[next.last] || "" : "",
    hud: hudOf, endLine,
  };
}
