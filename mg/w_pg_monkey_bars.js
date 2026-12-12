// The monkey bars in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_monkey_bars.js, hanging from the rungs. The scene's own bars are art with no moving
// part (11 rungs in 4.8 m, and the rules cross 18 to 30), so this builds a ladder of its own, as long as the state needs, in the open ground behind them, and takes it down again on
// leave. The rules stay the source of truth: you hang from rung `at`, the body swings like a pendulum from `swing`, and a reach moves the hands to the next rung. The camera is the
// rider's eyes, tipped up at the next rung; the hands are on the rungs. The geometry is shared/mgw_pg_monkey_bars.js. Nothing here pays or decides; it is local to this screen.
import {FACE, RUNG_Y, WIDTH, rungXs, xAt, eyeAt, pitchOf, reachOf, fallEye, hud as hudOf, endLine, SAY} from "../shared/mgw_pg_monkey_bars.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {a: {t: "reach"}, up: {t: "reach"}, right: {t: "reach"}};          // A, Space, Enter, F, W, the up arrow and the right arrow: one reach
const LOOKS = {plain: 0xcc3b32, slick: 0x6fb8d0, far: 0xe0a040};
const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [];
  const mat = (c, o = {}) => { const m = new THREE.MeshLambertMaterial({color: c, ...o}); mats.push(m); return m; };
  const rowGeos = [], geo = g => { geos.push(g); return g; }, rowGeo = g => { rowGeos.push(g); return g; };
  const root = new THREE.Group(); root.name = "MonkeyBars_own"; scene.add(root); added.push(root);
  const row = new THREE.Group(); row.name = "MonkeyBars_row"; root.add(row);
  // the row starts 2.4 m west of where you stood and runs east (+x), 4.2 m beyond the scene's own bars
  const origin = [site.at[0] - 2.4, 0, site.at[2] - 4.2];
  const steel = mat(0x8a8d93), skin = mat(0x8a5a3c), sleeve = mat(0x2a3a5a), blue = mat(0x3a6ea5);
  let xs = [0], rungMeshes = [], built = null;
  const clearRow = () => { for (const o of [...row.children]) row.remove(o); for (const g of rowGeos.splice(0)) g.dispose(); rungMeshes = []; built = null; };
  function buildRow(state) {                                           // the ladder for this run's rungs (they differ by seed): rails, uprights, the two platforms, the rungs
    clearRow();
    xs = rungXs(state.rungs); const end = xs[xs.length - 1], z = origin[2], x0 = origin[0];
    const put = (g, m, x, y, zz) => { const o = new THREE.Mesh(rowGeo(g), m); o.position.set(x, y, zz); row.add(o); return o; };
    for (const sz of [-1, 1]) {
      put(new THREE.CylinderGeometry(0.03, 0.03, end + 1.2, 8), steel, x0 + end / 2, RUNG_Y, z + sz * (WIDTH / 2 + 0.03)).rotation.z = Math.PI / 2;
      for (let x = -0.5; x <= end + 0.6; x += 4) put(new THREE.CylinderGeometry(0.04, 0.04, RUNG_Y, 8), steel, x0 + Math.min(x, end + 0.5), RUNG_Y / 2, z + sz * (WIDTH / 2 + 0.03));
    }
    rungMeshes = state.rungs.map((r, i) => {
      const m = put(new THREE.CylinderGeometry(0.022, 0.022, WIDTH, 8), mat(LOOKS[r.kind] || LOOKS.plain, r.kind === "slick" ? {emissive: 0x1a3a4a} : {}), x0 + xs[i], RUNG_Y, z);
      m.rotation.x = Math.PI / 2; return m;
    });
    for (const x of [-1.5, end + 1.1]) put(new THREE.BoxGeometry(0.8, 0.75, 1.1), blue, x0 + x, 0.375, z);          // a platform at each end, as the scene's
    built = state.rungs;
  }
  // the rider's hands: the left on the rung you hang from, the right reaching for the next; forearms hang from them to where the shoulders are
  const hand = new THREE.Group(); hand.name = "MonkeyBars_hands"; root.add(hand);
  const mk = (g, m) => { const o = new THREE.Mesh(geo(g), m); hand.add(o); return o; };
  const left = mk(new THREE.BoxGeometry(0.07, 0.06, 0.09), skin), right = mk(new THREE.BoxGeometry(0.07, 0.06, 0.09), skin);
  const lArm = mk(new THREE.BoxGeometry(0.07, 0.5, 0.07), sleeve), rArm = mk(new THREE.BoxGeometry(0.07, 0.5, 0.07), sleeve);
  const facing = yawOf(FACE);
  let vis = 0, fall = 0, state0 = null, dropped = false;                // vis: the rung you hang from, as a fraction while the hands move on; fall: seconds into a drop
  function update(state, dt) {
    if (!state) return;
    if (built !== state.rungs) { buildRow(state); vis = state.at; fall = 0; dropped = false; }
    state0 = state;
    const k = site.reduced ? 1 : Math.min(1, (dt || 0) * 14); vis += (state.at - vis) * k; if (Math.abs(state.at - vis) < 0.002) vis = state.at;
    if (state.over === "drop") { dropped = true; fall += Math.max(0, dt || 0); } else { dropped = false; fall = 0; }
    const x0 = origin[0], z = origin[2], hx = x0 + xAt(xs, vis), nx = x0 + xAt(xs, Math.min(xs.length - 1, vis + 1)), r = reachOf(state);
    left.position.set(hx, RUNG_Y + 0.02, z - 0.2); lArm.position.set(hx, RUNG_Y - 0.28, z - 0.2);
    const rx = hx + (nx - hx) * r, ry = RUNG_Y + 0.02 + 0.06 * Math.sin(Math.PI * r);
    right.position.set(rx, ry, z + 0.2); rArm.position.set(rx - (nx - hx) * r * 0.3, RUNG_Y - 0.28, z + 0.2); rArm.rotation.z = (nx - hx) * r * 0.5;
    const next = state.rungs[Math.min(state.at + 1, state.rungs.length - 1)];
    for (let i = 0; i < rungMeshes.length; i++) rungMeshes[i].scale.set(i === state.at + 1 && next ? 1.5 : 1, 1, i === state.at + 1 && next ? 1.5 : 1);         // the next rung is a little fatter: it is the one to reach for
  }
  function destroy() { clearRow(); for (const o of added) { if (o.parent) o.parent.remove(o); } for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); }
  return {
    update, destroy, facing, help: "A, Space, Up or Right: reach", intro: "Reach (A) when the swing carries you forward: the very top is a clean reach. Your grip is the clock.",
    get at() { return vis; }, get rungs() { return rungMeshes.length; }, get dropped() { return dropped; }, get origin() { return origin.slice(); }, get xs() { return xs.slice(); },
    pose: (state, look) => {
      const s = state || state0, hang = origin[0] + xAt(xs, vis);
      let eye = s ? eyeAt([0, 0, origin[2]], hang, s.swing, site.reduced) : [hang, RUNG_Y - 0.72, origin[2]];
      if (dropped) eye = fallEye(eye, fall);
      return {eye, yaw: look.yaw, pitch: pitchOf(s ? s.swing : -1, look.pitch, site.reduced) + (dropped ? Math.min(0.5, fall) : 0), roll: 0, feet: [eye[0], Math.max(0, eye[1] - 1.5), eye[2]]};
    },
    input: (action, down) => inputFor(MAP, action, down),
    feedback: (prev, next) => next.last !== prev.last ? SAY[next.last] || (next.rungs[next.at].kind === "slick" ? "A slick rung. Do not stay." : "") : "",
    hud: hudOf, endLine,
  };
}
