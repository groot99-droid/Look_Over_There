// The swing in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_swing.js played from the seat. The rules stay the source of truth ("no physics: the
// seat's place is amp x -cos(phase)"); this reads the state each frame and turns the scene's own `Play_swing_seat<n>` object (the chains and the seat, its origin on the bar,
// docs/renders/playground/README.md) about x by that angle, puts the camera on the seat, and gives the rider hands and knees to look down at. The geometry is
// shared/mgw_pg_swing.js. Where the scene has no Play_swing_seat (a scene that is not the playground) it builds a swing of its own in front of the player.
import {FACE, SAY, angleOf, tailAngle, eyeAt, feetAt, yawOf, pitchOf, turnOf, hud as hudOf, endLine} from "../shared/mgw_pg_swing.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {a: {t: "push"}, up: {t: "push"}};          // A, Space, Enter, F, the up arrow and W, the controller's A and D-pad up: one push
export const SEAT_NAME = "Play_swing_seat";

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [];
  const mat = c => { const m = new THREE.MeshLambertMaterial({color: c}); mats.push(m); return m; };
  const box = (w, h, d, m, x, y, z, parent) => { const g = new THREE.BoxGeometry(w, h, d); geos.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  // the seat: the scene's own nearest to where you stood, or a swing of our own
  let seat = null, pivot = null, own = null, rot0 = 0;
  const found = []; for (let i = 1; i <= 8; i++) { const o = site.find(SEAT_NAME + i); if (o) found.push(o); }
  if (found.length) {
    const v = new THREE.Vector3(); let best = Infinity;
    for (const o of found) { o.updateWorldMatrix(true, false); o.getWorldPosition(v); const d = Math.hypot(v.x - site.at[0], v.z - site.at[2]); if (d < best) { best = d; seat = o; pivot = [v.x, v.y, v.z]; } }
    rot0 = seat.rotation.x;
  } else {
    pivot = [site.at[0], site.at[1] + 2.4, site.at[2] - 3.2];                // behind where you stood, so you ride it facing the way you came from
    own = new THREE.Group(); own.name = "Swing_fallback"; seat = new THREE.Group(); seat.position.set(pivot[0], pivot[1], pivot[2]); own.add(seat);
    const steel = mat(0x8a8d93), rubber = mat(0x1d1d20);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 10), steel); geos.push(bar.geometry); bar.rotation.z = Math.PI / 2; bar.position.set(pivot[0], pivot[1] + 0.06, pivot[2]); own.add(bar);
    for (const sx of [-1.6, 1.6]) for (const sz of [-0.9, 0.9]) {            // two A-frames: legs that lean in to the bar's ends
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), steel); geos.push(leg.geometry);
      leg.position.set(pivot[0] + sx, pivot[1] / 2, pivot[2] + sz / 2); leg.rotation.x = sz > 0 ? 0.35 : -0.35; own.add(leg);
    }
    for (const sx of [-0.24, 0.24]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2, 6), steel); geos.push(ch.geometry); ch.position.set(sx, -1, 0); seat.add(ch); }
    box(0.52, 0.04, 0.26, rubber, 0, -2.01, 0, seat);
    scene.add(own); added.push(own);
  }
  // the rider, as far as the rider can see: hands on the chains and knees over the seat's front. Local to the seat, so they swing with it; the others do not see them.
  const skin = mat(0x8a5a3c), jeans = mat(0x1a2236), shoe = mat(0x7a7a72), rider = new THREE.Group(); rider.name = "Swing_rider"; seat.add(rider);
  for (const sx of [-1, 1]) {
    box(0.055, 0.09, 0.055, skin, sx * 0.25, -1.1, 0.04, rider);                                     // a hand round the chain
    const arm = box(0.045, 0.045, 0.5, skin, sx * 0.22, -1.38, -0.17, rider); arm.rotation.x = 0.6; arm.rotation.y = sx * -0.1;
    box(0.12, 0.12, 0.44, jeans, sx * 0.1, -1.92, 0.17, rider);                                         // a thigh over the seat
    const shin = box(0.1, 0.44, 0.1, jeans, sx * 0.1, -2.15, 0.42, rider); shin.rotation.x = -0.18;
    box(0.11, 0.07, 0.24, shoe, sx * 0.1, -2.4, 0.5, rider);                                         // and a shoe
  }
  let phi = 0, tail = null, over = false;
  const facing = yawOf(FACE);
  function update(state, dt) {
    if (state && state.over) { if (!tail) tail = {t: 0}; tail.t += Math.max(0, dt || 0); phi = tailAngle(state.amp, state.per, tail.t); over = true; }
    else { tail = null; over = false; phi = state ? angleOf(state) : 0; }
    seat.rotation.x = turnOf(phi, FACE);
  }
  function destroy() {
    if (found.length && seat) seat.rotation.x = rot0;                                                // the scene's own seat goes back as it was
    if (seat && rider) seat.remove(rider);
    for (const o of added) { if (o.parent) o.parent.remove(o); }
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  return {
    update, destroy, facing, help: "A, Space or Up: push", intro: "Push (A) at the top of the back swing, as you start to come forward. Be over the bar when the swings run out.",
    get angle() { return phi; }, get seat() { return seat; }, get pivot() { return pivot.slice(); }, get fallback() { return !!own; }, get over() { return over; },
    pose: (state, look) => ({eye: eyeAt(pivot, FACE, phi), yaw: look.yaw, pitch: pitchOf(phi, look.pitch, site.reduced), roll: 0, feet: feetAt(pivot, FACE, phi)}),
    input: (action, down) => inputFor(MAP, action, down),
    feedback: (prev, next) => next.pushed && !prev.pushed ? SAY[next.last] || "" : "",
    hud: hudOf, endLine,
  };
}
