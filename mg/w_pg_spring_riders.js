// The spring riders in the world (docs/MINIGAMES.md, "In-world activities"): the view of shared/mg_pg_spring_riders.js played from the toy. The rules stay the source of truth (a bounce is
// a phase 0..1; the buck shows from `cue`; the rivals have a rate); this reads the state each frame and tips and lifts the scene's own `Play_spring_riders_rider<n>` objects
// (docs/renders/playground/README.md: a horse, a duck and a bee on coil springs, origins on the base of the spring). The three are turned to face the way you came in, side by side
// like a race line; yours is the one nearest to where you stood, the other two are the rivals, bouncing at the rate the rules give them. The camera is on your toy and tips with it.
// The geometry is shared/mgw_pg_spring_riders.js. Where the scene has none (a scene that is not the playground) it builds three toys of its own in front of the player.
import {FACE, yawOf, tiltOf, hopOf, rivalPhase, rivalTilt, tailHop, eyeAt, feetAt, pitchOf, rollOf, rivalPivot, hud as hudOf, endLine, bounceSeconds} from "../shared/mgw_pg_spring_riders.js";
import {inputFor} from "../shared/mg_world.js";

const MAP = {left: {t: "lean", d: "left"}, right: {t: "lean", d: "right"}, up: {t: "lean", d: "up"}, down: {t: "lean", d: "down"}};          // the arrows and WASD, the D-pad and the stick: a lean
export const PART_NAME = "Play_spring_riders_rider";

export function build(THREE, scene, site) {
  const added = [], mats = [], geos = [], saved = [];
  const mat = c => { const m = new THREE.MeshLambertMaterial({color: c}); mats.push(m); return m; };
  const box = (w, h, d, m, x, y, z, parent) => { const g = new THREE.BoxGeometry(w, h, d); geos.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
  const toys = [];                                              // {obj, pivot: [x, y, z]}, in order along x
  const found = []; for (let i = 1; i <= 3; i++) { const o = site.find(PART_NAME + i); if (o) found.push(o); }
  let own = null;
  if (found.length === 3) {
    const v = new THREE.Vector3();
    for (const o of found) { o.updateWorldMatrix(true, false); o.getWorldPosition(v); toys.push({obj: o, pivot: [v.x, v.y, v.z]}); saved.push({o, p: o.position.clone(), q: o.quaternion.clone()}); }
    toys.sort((a, b) => a.pivot[0] - b.pivot[0]);
  } else {
    own = new THREE.Group(); own.name = "SpringRiders_fallback"; scene.add(own); added.push(own);          // three toys of our own, in front of the player, the way the scene's are
    const steel = mat(0x8a8d93), cols = [mat(0xd04a4a), mat(0xe0c040), mat(0x4a74d0)];
    toys.push(...[-2, 0, 2].map((dx, k) => {
      const pivot = [site.at[0] + dx, 0.1, site.at[2] + 1.7], g = new THREE.Group(); g.position.set(pivot[0], pivot[1], pivot[2]); own.add(g);
      box(0.6, 0.1, 0.6, steel, 0, -0.05, 0, g); box(0.14, 0.35, 0.14, steel, 0, 0.175, 0, g);
      box(0.9, 0.35, 0.3, cols[k], 0, 0.525, 0, g); box(0.25, 0.3, 0.24, cols[k], 0.42, 0.85, 0, g); box(0.05, 0.05, 0.5, steel, 0.22, 0.88, 0, g);
      return {obj: g, pivot};
    }));
  }
  // which toy is yours: the one nearest to where you stood
  let mineAt = 0, best = Infinity;
  toys.forEach((t, i) => { const d = Math.hypot(t.pivot[0] - site.at[0], t.pivot[2] - site.at[2]); if (d < best) { best = d; mineAt = i; } });
  const mine = toys[mineAt], rivals = toys.filter((_, i) => i !== mineAt);
  for (const r of rivals) r.pivot = rivalPivot(mine.pivot, r.pivot);          // drawn in view: a little ahead and inside (restored with the rest)
  // the rider, as far as the rider can see: hands on the handle, knees and shoes beside the body. Local to the toy, so they tip with it; the others do not see them.
  const skin = mat(0x8a5a3c), jeans = mat(0x1a2236), shoe = mat(0x7a7a72), rider = new THREE.Group(); rider.name = "SpringRider_rider"; mine.obj.add(rider);
  for (const sz of [-1, 1]) {
    box(0.09, 0.09, 0.09, skin, 0.22, 0.88, sz * 0.25, rider);                      // a hand on the handle
    const arm = box(0.5, 0.05, 0.05, skin, 0.06, 1.07, sz * 0.25, rider); arm.rotation.z = -0.86;
    box(0.5, 0.13, 0.14, jeans, 0.1, 0.78, sz * 0.23, rider);                       // a thigh along the body
    const shin = box(0.11, 0.46, 0.11, jeans, 0.36, 0.55, sz * 0.23, rider); shin.rotation.z = 0.12;
    box(0.24, 0.07, 0.11, shoe, 0.42, 0.3, sz * 0.23, rider);                       // and a shoe
  }
  const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);          // the toy's head is +x: turn it to +z
  const qx = new THREE.Quaternion(), qz = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const set = (t, tilt, hop) => {
    qx.setFromAxisAngle(X, tilt[0]); qz.setFromAxisAngle(Z, tilt[1]);
    t.obj.quaternion.copy(qx).multiply(qz).multiply(yawQ); t.obj.position.set(t.pivot[0], t.pivot[1] + hop, t.pivot[2]);
  };
  for (const t of toys) set(t, [0, 0], 0);
  const facing = yawOf(FACE), cur = [0, 0], reduced = !!site.reduced;
  let hop = 0, tail = null, over = false, lastS = null, clock = 0;
  const ease = (a, b, dt) => a + (b - a) * (1 - Math.exp(-Math.max(0, dt) * 16));
  function update(state, dt) {
    if (!state) return;
    lastS = state; clock += Math.max(0, dt || 0);
    let target, per = bounceSeconds(state);
    if (state.over) {                                          // the rules are over: yours runs down by itself, the others keep bouncing (it pays nothing)
      if (!tail) tail = {t: 0, phase: state.phase}; tail.t += Math.max(0, dt || 0); over = true;
      target = [0, 0]; hop = tailHop(tail.t, per, reduced);
    } else { tail = null; over = false; target = tiltOf(state, reduced); hop = hopOf(state.phase, reduced); }
    cur[0] = ease(cur[0], target[0], dt); cur[1] = ease(cur[1], target[1], dt);
    set(mine, cur, hop);
    const t = state.t + (tail ? tail.t : 0);
    rivals.forEach((r, k) => {
      const rate = state.rivals[k] ? state.rivals[k].rate : 0.6, ph = rivalPhase(rate, t);
      set(r, rivalTilt(ph, reduced), hopOf(ph, reduced));
    });
  }
  function destroy() {
    if (rider && rider.parent) rider.parent.remove(rider);
    for (const s of saved) { s.o.position.copy(s.p); s.o.quaternion.copy(s.q); }                  // the scene's own toys go back as they were
    for (const o of added) { if (o.parent) o.parent.remove(o); }
    for (const g of geos) g.dispose(); for (const m of mats) m.dispose();
  }
  const say = s => { const h = hudOf(s); if (s.over || s.phase > 0.6) return h; return s.last === "wrong" ? {...h, left: h.left + "   WRONG WAY"} : s.last === "late" ? {...h, left: h.left + "   TOO LATE"} : h; };
  return {
    update, destroy, facing, help: "Arrows or WASD: lean (up is forward)", intro: "Lean the way your toy tips before the bounce lands. Be first to the line; the other two are bouncing beside you.",
    get tilt() { return cur.slice(); }, get hop() { return hop; }, get fallback() { return !!own; }, get over() { return over; }, get pivot() { return mine.pivot.slice(); }, get rivalPivots() { return rivals.map(r => r.pivot.slice()); }, get mine() { return mine.obj; },
    get rivalObjs() { return rivals.map(r => r.obj); },
    pose: (state, look) => ({eye: eyeAt(mine.pivot, cur, hop), yaw: look.yaw, pitch: pitchOf(look.pitch, cur), roll: rollOf(cur), feet: feetAt(mine.pivot, hop)}),
    input: (action, down) => inputFor(MAP, action, down),
    feedback: () => "",
    hud: say, endLine: r => endLine(r, lastS),
  };
}
