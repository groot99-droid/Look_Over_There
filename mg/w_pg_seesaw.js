// The seesaw in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_seesaw.js played from the plank. The rules stay the source of truth: the plank's tilt
// is `th`, how far out you sit is `p`, how far out the groundskeeper sits is `w`. This reads the state each frame and turns the scene's own `Play_seesaw_plank` (its origin on the
// pivot) about z by the tilt, sits you on its -x end looking along it at the groundskeeper (a figure of our own on the other end), and puts the camera on your seat. The geometry is
// shared/mgw_pg_seesaw.js. Where the scene has no Play_seesaw_plank it builds a seesaw of its own in front of the player. Nothing here pays or decides; it is local to this screen.
import {FACE, AHEAD, TOP, dist, rotOf, eyeAt, seatAt, yawOf, pitchOf, hud as hudOf, endLine} from "../shared/mgw_pg_seesaw.js";

export const PLANK_NAME = "Play_seesaw_plank";
const OUT = new Set(["left", "down"]), IN = new Set(["right", "up"]);          // facing along the plank: back is out towards your end, forward is in towards the pivot

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [];
  const mat = c => { const m = new THREE.MeshLambertMaterial({color: c}); mats.push(m); return m; };
  const box = (w, h, d, m, x, y, z, parent) => { const g = new THREE.BoxGeometry(w, h, d); geos.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  let plank = site.find(PLANK_NAME), own = null, pivot, rot0 = 0;
  if (plank) { const v = new THREE.Vector3(); plank.updateWorldMatrix(true, false); plank.getWorldPosition(v); pivot = [v.x, v.y, v.z]; rot0 = plank.rotation.z; }
  else {
    pivot = [site.at[0], 0.6, site.at[2] - 1.8];                         // the playground's seesaw stands 1.8 m beyond its placement
    own = new THREE.Group(); own.name = "Seesaw_fallback"; plank = new THREE.Group(); plank.position.set(pivot[0], pivot[1], pivot[2]); own.add(plank);
    const steel = mat(0x8a8d93), green = mat(0x3f9a4a), red = mat(0xc0392b);
    box(0.3, 0.55, 0.5, steel, pivot[0], 0.275, pivot[2], own);                                    // the fulcrum
    box(4, 0.1, 0.3, green, 0, 0, 0, plank);
    for (const x of [-1.7, 1.7]) { box(0.06, 0.35, 0.3, steel, x, 0.22, 0, plank); box(0.3, 0.05, 0.3, red, x + (x < 0 ? 0.25 : -0.25), 0.4, 0, plank); }
    scene.add(own); added.push(own);
  }
  // you and him, in the plank's frame, so they tip with it. You: thighs either side of the plank, shins down, a bar to hold and your hands on it. Him: seated, facing you, a cap.
  const skin = mat(0x8a5a3c), jeans = mat(0x1a2236), shoe = mat(0x7a7a72), coat = mat(0x5a6a5a), cap = mat(0x3a3a32), steel2 = mat(0x8a8d93);
  const me = new THREE.Group(); me.name = "Seesaw_rider"; plank.add(me);
  box(0.04, 0.3, 0.04, steel2, AHEAD, TOP + 0.15, 0, me);                                        // the bar in front of you, on a post
  const grip = box(0.04, 0.04, 0.4, steel2, AHEAD, TOP + 0.31, 0, me); grip.name = "grip";
  for (const sz of [-1, 1]) {
    box(0.05, 0.05, 0.05, skin, AHEAD, TOP + 0.33, sz * 0.17, me);                              // a hand on the bar
    const arm = box(0.05, 0.05, 0.4, skin, AHEAD * 0.4, TOP + 0.46, sz * 0.2, me); arm.rotation.z = -0.55; arm.rotation.y = sz * -0.18;
    box(0.5, 0.13, 0.13, jeans, 0.12, TOP + 0.07, sz * 0.2, me);                                // a thigh along the plank
    const shin = box(0.12, 0.45, 0.12, jeans, 0.4, TOP - 0.12, sz * 0.24, me); shin.rotation.z = 0.15;
    box(0.26, 0.08, 0.11, shoe, 0.5, TOP - 0.36, sz * 0.24, me);
  }
  const him = new THREE.Group(); him.name = "Seesaw_keeper"; plank.add(him);
  box(0.28, 0.5, 0.34, coat, 0, TOP + 0.38, 0, him);                                             // the body
  const head = box(0.2, 0.22, 0.2, skin, 0, TOP + 0.78, 0, him); head.name = "head";
  box(0.22, 0.07, 0.24, cap, 0, TOP + 0.92, 0, him); box(0.12, 0.03, 0.22, cap, -0.15, TOP + 0.9, 0, him);          // a cap, its brim towards you
  for (const sz of [-1, 1]) { box(0.4, 0.12, 0.12, coat, -0.2, TOP + 0.12, sz * 0.2, him); box(0.1, 0.4, 0.1, coat, -0.42, TOP - 0.1, sz * 0.2, him); box(0.22, 0.07, 0.1, shoe, -0.5, TOP - 0.32, sz * 0.2, him); }
  const facing = yawOf(FACE), held = new Set();
  let rot = 0, p = 0.5, w = 0.5, over = false;
  function update(state) {
    if (state) { rot = rotOf(state.th); p = state.p; w = state.w; over = !!state.over; }
    plank.rotation.z = rot0 + rot;
    me.position.x = -dist(p); him.position.x = dist(w);
  }
  function destroy() {
    if (plank) plank.rotation.z = rot0;                                                            // the scene's own plank goes back as it was
    plank.remove(me); plank.remove(him);
    for (const o of added) { if (o.parent) o.parent.remove(o); }
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  const reset = () => held.clear();
  // two directions are one hold: pressing one while the other is down keeps the last pressed, and letting go of one falls back to the other
  function input(action, down) {
    if (OUT.has(action) || IN.has(action)) { if (down) held.add(action); else held.delete(action); }
    else return null;
    const last = [...held].pop(), d = last ? (OUT.has(last) ? -1 : 1) : 0;
    return {t: "lean", d};
  }
  return {
    update, destroy, reset, facing, help: "Left or Down: slide out · Right or Up: slide in",
    intro: "Hold Left (or Down) to slide out, Right (or Up) to slide in. Sit where he sits and keep the plank level.",
    get rot() { return rot; }, get plank() { return plank; }, get pivot() { return pivot.slice(); }, get fallback() { return !!own; }, get over() { return over; },
    pose: (state, look) => { const r = state ? rotOf(state.th) : 0, pp = state ? state.p : 0.5; return {eye: eyeAt(pivot, r, pp), yaw: look.yaw, pitch: pitchOf(r, look.pitch, site.reduced), roll: 0, feet: seatAt(pivot, r, pp)}; },
    input, feedback: () => "", hud: hudOf, endLine,
  };
}
