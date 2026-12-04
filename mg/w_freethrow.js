// Free throws in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_freethrow.js played from the line of the basketball court in the `sports` scene. You stand
// at the shooting spot facing the real hoop (Hoop_Orange: a rim 3.05 m up at the end of the court). The rules decide: this view reads the state each frame, puts you `dist` back from
// the hoop for the shot in hand (you step back and forth along the line as the distance changes), draws the ball along the rules' own arc, and gives the ceiling a body (a translucent
// net of cable overhead at the height the rules call the ceiling) and the power meter a body (a post at your right). The geometry is shared/mgw_freethrow.js. Where the scene has no
// hoop (any scene that is not `sports`) it builds a hoop of its own in front of the player.
import {HAND, HOOP_Y, RIM_R, BALL_R, EYE, FLIGHT, SAY, dirTo, yawOf, shooterAt, ballAt, windowOf, guide, hud as hudOf, endLine} from "../shared/mgw_freethrow.js";
import {pitchLatch, approach} from "../shared/mgw_sports.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {up: {t: "angle", d: 1}, right: {t: "angle", d: 1}, down: {t: "angle", d: -1}, left: {t: "angle", d: -1}, a: {t: "go"}};          // up/right: a steeper arc; A: the meter, then the throw
export const HOOP_NAME = "Hoop_Orange";
const BASE_PITCH = 0.2, STEP_SPEED = 5;           // the eyes start a little above level; you step along the line at 5 m/s at most

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const basic = (c, o = {}) => { const m = new THREE.MeshBasicMaterial({color: c, ...o}); mats.push(m); return m; };
  const geo = g => { geos.push(g); return g; };
  // the hoop: the scene's rim (a long thin mesh with a ring at each end of the court), the end nearest to where you stood; or one of our own
  let hoop = null, own = null;
  const obj = site.find(HOOP_NAME);
  if (obj) {
    obj.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(obj), sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
    if (Number.isFinite(sx) && sx > 0) {
      const ends = sz >= sx ? [[(b.min.x + b.max.x) / 2, b.min.z + sx / 2], [(b.min.x + b.max.x) / 2, b.max.z - sx / 2]] : [[b.min.x + sz / 2, (b.min.z + b.max.z) / 2], [b.max.x - sz / 2, (b.min.z + b.max.z) / 2]];
      hoop = ends.sort((p, q) => Math.hypot(p[0] - site.at[0], p[1] - site.at[2]) - Math.hypot(q[0] - site.at[0], q[1] - site.at[2]))[0];
    }
  }
  if (!hoop) {
    hoop = [site.at[0], site.at[2] - 5.05];
    own = new THREE.Group(); own.name = "Hoop_fallback";
    const steel = mat(0x77786f), rim = mat(0xe0702a), net = basic(0xe8e8e0, {transparent: true, opacity: 0.7});
    const pole = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 10)), steel); pole.position.set(hoop[0], 1.8, hoop[1] - 1.7); own.add(pole);
    const arm = new THREE.Mesh(geo(new THREE.BoxGeometry(0.08, 0.08, 1.5)), steel); arm.position.set(hoop[0], 3.4, hoop[1] - 0.95); own.add(arm);
    const board = new THREE.Mesh(geo(new THREE.BoxGeometry(1.8, 1.05, 0.06)), mat(0xd8d8d0)); board.position.set(hoop[0], HOOP_Y + 0.3, hoop[1] - 0.72); own.add(board);
    const ring = new THREE.Mesh(geo(new THREE.TorusGeometry(RIM_R, 0.012, 8, 24)), rim); ring.rotation.x = Math.PI / 2; ring.position.set(hoop[0], HOOP_Y, hoop[1]); own.add(ring);
    const cone = new THREE.Mesh(geo(new THREE.CylinderGeometry(RIM_R, RIM_R * 0.6, 0.4, 12, 1, true)), net); cone.position.set(hoop[0], HOOP_Y - 0.2, hoop[1]); own.add(cone);
    scene.add(own); added.push(own);
  }
  const dir = dirTo([site.at[0], site.at[2]], hoop), facing = yawOf(dir);
  // the shooter's frame: at the shooter's feet, turned to face the hoop: local x is to the right, y up, -z ahead. The ball, the dots, the ceiling and the meter live in it.
  const frame = new THREE.Group(); frame.name = "Freethrow_frame"; frame.rotation.y = facing; scene.add(frame); added.push(frame);
  const ball = new THREE.Mesh(geo(new THREE.SphereGeometry(BALL_R, 16, 12)), mat(0xd2661e)); frame.add(ball);
  const seam = new THREE.Mesh(geo(new THREE.TorusGeometry(BALL_R * 1.005, 0.004, 6, 24)), mat(0x1a1208)); ball.add(seam);
  const dots = [], dotMat = basic(0xfff2c0, {transparent: true, opacity: 0.85});
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(geo(new THREE.SphereGeometry(0.03 + i * 0.002, 8, 6)), dotMat); frame.add(d); dots.push(d); }
  // the ceiling: a flat net of light cable, at the height the rules give this shot, from the shooter to a metre past the hoop
  const ceil = new THREE.Group(); ceil.name = "Freethrow_ceiling"; frame.add(ceil);
  { const panel = new THREE.Mesh(geo(new THREE.PlaneGeometry(1, 1)), basic(0x9fb8ff, {transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false})); panel.rotation.x = -Math.PI / 2; ceil.add(panel);
    const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8 - 0.5; pts.push(u, 0, -0.5, u, 0, 0.5); } for (let i = 0; i <= 12; i++) { const u = i / 12 - 0.5; pts.push(-0.5, 0, u, 0.5, 0, u); }
    const g = geo(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    ceil.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({color: 0xcfe0ff, transparent: true, opacity: 0.55}))); mats.push(ceil.children[1].material); }
  // the power meter: a post at your right, ahead of you; its green is the part of the throw that goes in, its white bar the reading
  const meter = new THREE.Group(); meter.name = "Freethrow_meter"; frame.add(meter);
  const MH = 1.1, track = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, MH, 0.03)), mat(0x1c1d22)); meter.add(track);
  const win = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, 1, 0.04)), basic(0x3f8f4a)); meter.add(win);
  const needle = new THREE.Mesh(geo(new THREE.BoxGeometry(0.22, 0.035, 0.05)), basic(0xf0f0e0)); meter.add(needle);
  const frameBar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.14, MH + 0.06, 0.02)), mat(0x77786f)); frameBar.position.z = -0.02; meter.add(frameBar);
  meter.position.set(0.8, EYE - 0.1, -1.7);

  let cur = null, pitch0 = pitchLatch(BASE_PITCH), lastN = -1, sh = null;
  const shotOf = s => s.shots[Math.min(s.n, s.shots.length - 1)];
  function place(d) { frame.position.set(hoop[0] - dir[0] * d, 0, hoop[1] - dir[1] * d); }
  function update(s, dt) {
    if (!s) return;
    const shot = shotOf(s); if (shot !== sh || cur === null) sh = shot;
    cur = cur === null || site.reduced ? shot.dist : approach(cur, shot.dist, STEP_SPEED, Math.max(0, dt || 0)); place(cur);
    // the ceiling over the shooter's lane
    const len = cur + 1.5; ceil.scale.set(4.4, 1, len); ceil.position.set(0, shot.ceiling, -(len / 2) + 0.5);
    // the ball: in the hand while you aim and set the power (it rises as the power does), then along the rules' arc
    const flying = s.phase === "flight" || s.over;
    if (flying) { const b = ballAt(shot, s.angle, s.shotP, shot.out || s.last, s.over ? 1 : Math.min(1, s.ft / FLIGHT)); ball.position.set(0, b.y, -b.d); ball.rotation.x = -b.d * 3; }
    else { ball.position.set(0.16, 1.4 + (s.phase === "power" ? 0.3 * s.meter : 0), -0.55); ball.rotation.set(0, 0, 0); }
    const showGuide = !flying;
    guide(s.angle).forEach((g, i) => { dots[i].visible = showGuide; dots[i].position.set(0.16, g.y, -g.d); });
    const w = windowOf(s); const lo = Math.max(0, w.lo), hi = w.lo < 0 ? 0 : w.hi;
    win.visible = w.lo >= 0; win.scale.y = Math.max(0.02, (hi - lo) * MH); win.position.y = (lo + hi) / 2 * MH - MH / 2;
    const reading = s.phase === "flight" || s.over ? s.shotP : s.meter; needle.position.y = reading * MH - MH / 2; needle.material.color.set(s.phase === "power" ? 0xffffff : 0x77786f);
  }
  function destroy() {
    for (const o of added) if (o.parent) o.parent.remove(o);
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  return {
    update, destroy, facing, help: "Up/Down: the arc. A: start the power, A again: throw",
    intro: "Up and down set the arc, but keep it under the cable net overhead. A starts the power bar, A again throws: stop it in the green.",
    get hoop() { return hoop.slice(); }, get dir() { return dir.slice(); }, get fallback() { return !!own; }, get shooter() { return [hoop[0] - dir[0] * (cur ?? 0), hoop[1] - dir[1] * (cur ?? 0)]; }, get ball() { return ball; }, get ceiling() { return ceil; }, get meter() { return meter; },
    pose(s, look) {
      if (cur === null) cur = shotOf(s).dist;
      const p = shooterAt(hoop, dir, cur);
      return {eye: [p[0], EYE, p[1]], yaw: look.yaw, pitch: pitch0(look.pitch), roll: 0, feet: [p[0], 0, p[1]]};
    },
    input: (action, down) => inputFor(MAP, action, down),
    feedback: (prev, next) => prev.phase === "power" && next.phase === "flight" ? SAY[next.last] || "" : "",
    hud: hudOf, endLine,
  };
}
